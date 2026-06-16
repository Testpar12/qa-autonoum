// =============================================================================
// SENTINEL QA — viewportSliceCaptureService.ts
// Architecture:
//   1. Accepts an ALREADY OPEN + NAVIGATED Playwright Page to save execution time
//   2. Full-page scroll top→bottom to trigger all animations
//   3. Scroll back to top and settle
//   4. Capture N non-overlapping viewport-sized PNG slices (812px tall each)
//   5. Send each slice to Gemini independently with slice-aware prompt
//   6. Return per-slice results — NO merging, NO deduplication
//      (y-coordinates are absolute page offsets for precise tracking)
// =============================================================================

import { Page } from "playwright";
import { GoogleGenerativeAI } from "@google/generative-ai";
import sharp from "sharp";
import { config } from "../../config/index.js";

const genAI = new GoogleGenerativeAI(config.gemini.apiKey);
// Ensure we use the exact model string the user mentioned or configured
const MODEL_NAME = config.gemini.model || "gemini-1.5-flash-latest";

// -----------------------------------------------------------------------------
// Robust JSON Cleanup / Repair
// -----------------------------------------------------------------------------

function robustParseGeminiJson<T>(raw: string, sliceIndex: number): T {
  const cleaned = raw.trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  // Try standard parse first
  try {
    return JSON.parse(cleaned) as T;
  } catch (e1) {
    console.log(`[Sentinel] 🛠  Attempting JSON repair for Slice ${sliceIndex}...`);
    
    // 1. Try to find the first '{' and last '}'
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      let candidate = match[0];
      try {
        return JSON.parse(candidate) as T;
      } catch (e2) {
        // 2. Performance aggressive cleaning: 
        // - Remove trailing commas in objects/arrays
        // - Fix common unescaped newlines within strings
        try {
            candidate = candidate
                .replace(/,\s*([\}\]])/g, '$1') // remove trailing comma
                .replace(/\n/g, ' ');           // replace internal newlines with spaces
            
            return JSON.parse(candidate) as T;
        } catch (e3) {
            console.error(`[Sentinel] 🚨 JSON repair failed for Slice ${sliceIndex}. Logging raw output for debug.`);
            return { sliceIndex, summary: "AI malformed JSON error", issues: [] } as any;
        }
      }
    }
    return { sliceIndex, summary: "AI returned no JSON block", issues: [] } as any;
  }
}

// -----------------------------------------------------------------------------
// Config
// -----------------------------------------------------------------------------

export interface SliceCaptureConfig {
  /** Height of each viewport slice in px. Default: 812 (iPhone viewport) */
  sliceHeight: number;
  /** Scroll step size in px for animation triggering. Default: 250 */
  scrollStepPx: number;
  /** Delay per scroll step in ms. Default: 100 */
  scrollStepDelayMs: number;
  /** Wait after reaching page bottom before scrolling back. Default: 600 */
  bottomPauseMs: number;
  /** Wait after scrolling back to top before capture begins. Default: 1000 */
  topSettleMs: number;
  /** Device pixel ratio. 2 = retina quality (750px wide). Default: 2 */
  deviceScaleFactor: number;
  waitUntil?: "networkidle" | "load" | "domcontentloaded";
  blockThirdPartyResources?: boolean;
}

const DEFAULT_CONFIG: SliceCaptureConfig = {
  sliceHeight:        812,
  scrollStepPx:       250,
  scrollStepDelayMs:  100,
  bottomPauseMs:      600,
  topSettleMs:        1000,
  deviceScaleFactor:  2,
};

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

export interface QAIssue {
  severity:           "high" | "medium" | "low";
  category:           "overflow" | "typography" | "spacing" | "layout" | "image" | "interactive" | "content" | "navigation";
  element:            string;
  description:        string;
  suggestedFix:       string;
  clientActionNeeded: boolean;
  clientActionNote:   string;
  /** Normalized 0-1000 within THIS SLICE ONLY: [ymin, xmin, ymax, xmax] */
  coordinates: [number, number, number, number];
  /** Absolute px from top of full page = yStart + (coordinates[0]/1000 * sliceHeight) */
  absoluteYPx: number;
}

export interface SliceResult {
  sliceIndex:    number;
  /** Absolute px offset from top of page where this slice starts */
  yStart:        number;
  /** Absolute px offset where this slice ends */
  yEnd:          number;
  /** Actual image width in px (viewportWidth × deviceScaleFactor) */
  imageWidthPx:  number;
  /** Actual image height in px */
  imageHeightPx: number;
  summary:       string;
  issueCount:    { high: number; medium: number; low: number };
  issues:        QAIssue[];
  screenshotBuffer: Buffer;
}

export interface PageQAReport {
  url:               string;
  breakpoint:        string;
  viewportWidth:     number;
  totalSlices:       number;
  totalPageHeightPx: number;
  capturedAt:        string;
  /** Per-slice results — each slice is independent, issues are NOT deduplicated */
  slices:            SliceResult[];
}

// -----------------------------------------------------------------------------
// Step 1: Full-page scroll to trigger all scroll-gated animations
// -----------------------------------------------------------------------------

async function triggerAllAnimations(
  page: Page, 
  cfg: SliceCaptureConfig
): Promise<void> {
  console.log("[Sentinel] Scrolling page to trigger animations...");

  // Setup resource blocking if enabled
  if (cfg.blockThirdPartyResources) {
      await setupResourceBlocking(page);
  }

  // Scroll top → bottom in steps, pausing at each to fire IntersectionObservers
  await page.evaluate(
    async ({ stepPx, delayMs }) => {
      const totalHeight = document.body.scrollHeight;
      let y = 0;
      while (y < totalHeight) {
        window.scrollTo(0, y);
        await new Promise(r => setTimeout(r, delayMs));
        y += stepPx;
      }
      window.scrollTo(0, totalHeight);
    },
    { stepPx: cfg.scrollStepPx, delayMs: cfg.scrollStepDelayMs }
  );

  await page.waitForTimeout(cfg.bottomPauseMs);

  // Force any elements still hidden by animation libraries to become visible
  await page.evaluate(() => {
    const targets = [
      "[data-aos]", ".wow", ".animated", "[data-animate]",
      ".is-hidden", ".hidden-on-load", ".fade-in", ".slide-up", ".reveal",
    ];
    targets.forEach(selector =>
      document.querySelectorAll<HTMLElement>(selector).forEach(el => {
        el.style.opacity         = "1";
        el.style.transform       = "none";
        el.style.visibility      = "visible";
        el.style.animationPlayState = "paused";
        el.setAttribute("data-aos-animate", "true");
        el.classList.add("aos-animate");
      })
    );
    window.dispatchEvent(new Event("scroll"));
  });

  // Scroll back to top and wait for layout to settle
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(cfg.topSettleMs);
  
  // Optional: wait for networkidle with a short timeout
  await page.waitForLoadState("networkidle", { timeout: 10000 }).catch(() => {
      console.log("[Sentinel] ⚠️ Network didn't reach idle after scroll, proceeding.");
  });

  console.log("[Sentinel] ✅ Page settled at top, ready for capture.");
}

// -----------------------------------------------------------------------------
// Step 2: Calculate slice boundaries (no overlap — clean grid)
// -----------------------------------------------------------------------------

function calculateSliceBoundaries(
  fullPageHeight: number,
  sliceHeight: number
): Array<{ yStart: number; yEnd: number }> {
  const slices: Array<{ yStart: number; yEnd: number }> = [];
  let yStart = 0;

  while (yStart < fullPageHeight) {
    const yEnd = Math.min(yStart + sliceHeight, fullPageHeight);
    slices.push({ yStart, yEnd });
    yStart = yEnd; // No overlap — next slice starts exactly where this one ends
  }

  // Edge case for extremely short pages that don't even fill one slice
  if (slices.length === 0 && fullPageHeight > 0) {
      slices.push({ yStart: 0, yEnd: fullPageHeight });
  }

  return slices;
}

// -----------------------------------------------------------------------------
// Step 3: Capture a single slice as PNG buffer
// -----------------------------------------------------------------------------

async function captureSlice(
  page: Page,
  viewportWidth: number,
  yStart: number,
  yEnd: number,
  deviceScaleFactor: number
): Promise<Buffer> {
  // 1. Re-calculate actual height right now to prevent clipping errors
  const currentHeight = await page.evaluate(() => {
    return Math.max(
      document.body.scrollHeight, 
      document.documentElement.scrollHeight,
      document.body.offsetHeight, 
      document.documentElement.offsetHeight,
      document.body.clientHeight, 
      document.documentElement.clientHeight
    );
  });

  // 2. Clamp yStart and yEnd to current height
  const safeYStart = Math.min(yStart, currentHeight - 1);
  const safeYEnd   = Math.min(yEnd, currentHeight);
  const clipHeight = safeYEnd - safeYStart;

  // We explicitly ignore clip logic if the height is wildly invalid to prevent playwright crashes
  if (clipHeight <= 0 || safeYStart < 0) {
      console.warn(`[Sentinel] ⚠️ Empty or invalid clip requested: y=${yStart}-${yEnd}, currentHeight=${currentHeight}.`);
      return Buffer.from("");
  }

  try {
    const buffer = await page.screenshot({
      type: "png",
      fullPage: false,
      clip: {
        x:      0,
        y:      safeYStart,
        width:  viewportWidth,
        height: clipHeight,
      },
    });

    // Validate resolution — catches misconfigured viewport/deviceScaleFactor
    const meta = await sharp(buffer).metadata();
    const actualWidth = meta.width ?? 0;
    const minExpected = viewportWidth * 0.9; // 10% tolerance

    if (actualWidth < minExpected) {
      console.warn(
        `[Sentinel] ⚠️ Slice at y=${safeYStart} is only ${actualWidth}px wide. ` +
        `Expected ~${viewportWidth * deviceScaleFactor}px.`
      );
    }

    return buffer;
  } catch (err) {
    console.error(`[Sentinel] 🚨 Screenshot failed at y=${safeYStart}-${safeYStart + clipHeight}. Page height: ${currentHeight}. Error:`, err);
    // Return empty buffer to let the loop continue rather than crashing the whole run
    return Buffer.from("");
  }
}

// -----------------------------------------------------------------------------
// Step 4: Build the Gemini prompt for a specific slice
// -----------------------------------------------------------------------------

function buildSlicePrompt(params: {
  breakpointName: string;
  viewportWidth:  number;
  sliceIndex:     number;
  totalSlices:    number;
  yStart:         number;
  yEnd:           number;
  pageUrl:        string;
}): string {
  const { breakpointName, viewportWidth, sliceIndex, totalSlices, yStart, yEnd, pageUrl } = params;

  const isFirstSlice = sliceIndex === 0;
  const isLastSlice  = sliceIndex === totalSlices - 1;
  const pagePercent  = Math.round((yStart / Math.max(yEnd, 1)) * 100);

  // ── Viewport-specific rules ──────────────────────────────────────────────
  let viewportRules: string;
  if (viewportWidth <= 375) {
    viewportRules = `
MOBILE VIEWPORT (${viewportWidth}px) — STRICTEST standards:
- Single column layout — no side-by-side elements of any kind
- Navigation: hamburger icon only — no expanded desktop nav links visible
- All images must span 100% of container width — no visible side gutters
- Touch targets: minimum 44×44px for every button, link, icon, and form element
- Font sizes: display/H1 max 32px · section H2 max 26px · card H3 max 18px · body 14-16px
- Zero horizontal overflow permitted
- All button groups: single-column vertical stack — never side-by-side
- Container side padding: 16-20px minimum — text must not touch raw screen edge
- Feature/service cards: minimum 85% viewport width (315px) — flag narrow cards with large gutters
- Body text alignment: left-aligned in containers under 280px wide
- Line-height: 1.5-1.7× font-size`.trim();
  } else if (viewportWidth <= 768) {
    viewportRules = `
TABLET VIEWPORT (${viewportWidth}px):
- Two-column layouts acceptable; three+ column layouts must have collapsed
- Navigation: hamburger or condensed horizontal nav — flag if broken or half-transitioned
- Touch targets: minimum 44×44px
- Images should fill container width
- Font sizes: H1 max 40px · H2 max 32px · body 15-17px
- No horizontal overflow`.trim();
  } else {
    viewportRules = `
DESKTOP VIEWPORT (${viewportWidth}px):
- Multi-column layouts fully expected
- Images must fill container width — flag dead space beside images
- Navigation must be fully expanded — no hamburger menus
- Flag content that is too narrow or over-centred with excess whitespace`.trim();
  }

  // ── Slice position context ───────────────────────────────────────────────
  let sliceContext: string;
  if (isFirstSlice) {
    sliceContext = `SLICE 1 of ${totalSlices} — TOP OF PAGE (y=0 to y=${yEnd}px)
This is the first slice. The navigation bar MUST be visible at the very top.
Pay special attention to: nav visibility, hero image width, hero heading font size.`;
  } else if (isLastSlice && totalSlices > 1) {
    sliceContext = `SLICE ${sliceIndex + 1} of ${totalSlices} — BOTTOM OF PAGE (y=${yStart} to y=${yEnd}px)
This is the last slice. Pay special attention to: CTA section, footer layout,
footer nav stacking, subscribe button size, social media icon touch targets.`;
  } else if (totalSlices === 1) {
    sliceContext = `SLICE 1 of 1 — ENTIRE PAGE (y=0 to y=${yEnd}px)
This slice represents the entire page (very short page). Ensure both nav and footer structures are evaluated.`;
  } else {
    sliceContext = `SLICE ${sliceIndex + 1} of ${totalSlices} — MID-PAGE (y=${yStart}px to y=${yEnd}px, ~${pagePercent}% down the page)
This slice covers a middle section of the page. Examine every element visible
in this slice — do not assume any area is intentional empty space.`;
  }

  return `
You are a Senior Responsive Design QA Engineer for Sentinel QA, an autonomous
web QA platform. Your findings block developer builds from reaching human QA.

PAGE: ${pageUrl}
BREAKPOINT: ${breakpointName} (${viewportWidth}px wide)

${sliceContext}

${viewportRules}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
IMPORTANT — FULL SLICE ANALYSIS:
This screenshot shows exactly one viewport-height slice of the page.
You must examine EVERY PIXEL of this image from top to bottom.
Do not stop after finding the first issue. A single slice may contain
5-8 distinct issues. Report all of them.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

AUDIT CHECKLIST:

${isFirstSlice ? `
0. NAVIGATION (first slice only)
   Check the very top of the image for a nav bar.
   Flag HIGH if: no nav bar visible, hamburger missing on mobile, desktop nav
   links showing on mobile, nav hidden behind hero content (z-index failure).
` : ""}

1. OVERFLOW & CLIPPING
   - Elements extending past right viewport edge (horizontal scroll trigger) = HIGH
   - Text beginning at x=0 with zero left padding (touching raw screen edge) = HIGH
   - Text hard-clipped by container boundary = HIGH
   - Images or sections overflowing their parent = HIGH

2. TYPOGRAPHY
   - CRITICAL: Single letters stacked one per line vertically (writing-mode CSS bug)
     — completely unreadable, occupies hundreds of px of height = CRITICAL
   - Display/hero heading above 32px on mobile = HIGH
   - Section heading above 26px on mobile = MEDIUM
   - Card/feature heading above 18px causing mid-word line breaks = HIGH
     (e.g., "Turnaroun/d", "Solution/s", "Efficienc/y")
   - Body text above 17px on mobile = MEDIUM
   - Body text below 13px = MEDIUM
   - Line-height too loose: space between lines larger than the text itself = MEDIUM
   - Line-height too tight: lines appear to touch or overlap = MEDIUM
   - Center-aligned body text in container narrower than ~280px = MEDIUM

3. SPACING & RHYTHM
   - Solid-color block taller than 80px with ZERO visible content (text, image,
     or UI elements) = HIGH — this is animation-gated content that failed to render,
     NOT intentional spacing. Do not ignore large blank colored areas.
   - Section top/bottom padding above 60px = MEDIUM
   - Inside cards: top padding above icon exceeding 40px = MEDIUM
   - Gap between stacked cards exceeding 32px = LOW

4. LAYOUT & STACKING
   - Any multi-column row on mobile (two elements side by side) = HIGH
   - Feature/service cards narrower than 85% of viewport width = HIGH
   - Two CTA buttons side-by-side on mobile = HIGH
   - Any unintentional element overlap = HIGH
   - Nav header excessively tall = MEDIUM

5. IMAGES & MEDIA
   - Hero, section, gallery, team, or blog image with visible background color
     on its left or right side (not spanning full container width) = HIGH
   - Broken image placeholder visible = HIGH
   - Image aspect ratio visibly distorted = MEDIUM

6. INTERACTIVE ELEMENTS
   - Any button or CTA with height visibly below ~44px = HIGH
   - Two or more buttons on the same horizontal line on mobile = HIGH
   - Social media icons, nav icons, or close buttons below 44×44px touch area = HIGH
   - Subscribe/email button below 44px tall = MEDIUM
   - Form field too narrow or too wide = MEDIUM

7. CONTENT INTEGRITY
   Flag ALL of these as HIGH — placeholder text visible to end users:
   [Insert X] · [Your Name] · [Your Email] · [Insert Date] · Option 1 · Option 2
   lorem ipsum · Lorem Ipsum · placeholder@email.com · example.com
   555-XXXX · [Passed All Tests] · test@test.com · any text matching [.+] pattern
   Also flag: sections containing only a background color with zero content.

8. Z-INDEX LAYERING FAILURES
   - A colored rectangle (pink, beige, white, gray) sitting on top of content
     it should not cover = HIGH
   - Any card or decorative element layered over the navigation or hero = HIGH
   - Content visibly "behind" a block that should not be covering it = HIGH

9. SECTION BLEEDING
   - Any element crossing a section boundary — e.g., text from a light section
     continuing into a dark section's background = HIGH

${isLastSlice ? `
10. FOOTER AUDIT (last slice only)
    - Footer nav links displayed horizontally instead of single-column stack = HIGH
    - Social icons below 44×44px touch target = HIGH
    - Subscribe/email form button below 44px tall = MEDIUM
    - Footer body text below 12px = LOW
    - Logo oversized in footer (above ~80px diameter) = LOW
` : ""}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SEVERITY DEFINITIONS:
HIGH   = broken functionality, invisible content, placeholder text visible,
         horizontal overflow, zero left-padding on text, side-by-side buttons,
         images not full-width, animation-gated blank sections, z-index failures
MEDIUM = readability issues, font size slightly off, spacing problems,
         line-height issues, center-aligned text in narrow containers
LOW    = minor polish, <8px misalignments, slightly oversized card gaps
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

COORDINATE RULES:
Coordinates are normalized 0-1000 within THIS SLICE ONLY.
[ymin, xmin, ymax, xmax] where [0,0,1000,1000] = entire slice image.
Wrap the affected element tightly — not the whole section.

DESCRIPTION FORMAT — all three parts required:
1. Specific element name ("hero H1 heading", "services card heading", "footer subscribe button")
2. What is wrong ("renders at ~52px on 375px mobile", "two buttons displayed side by side")
3. Visual impact ("wraps to 6 lines consuming 40% of section height")

BAD:  "Spacing is too big"
GOOD: "Section below the gallery images has ~200px of empty cream-colored space with
       no visible content — likely an animation-gated block that failed to render"

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
OUTPUT — respond ONLY with this exact JSON. No markdown. No preamble. Start with {
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

{
  "sliceIndex": ${sliceIndex},
  "yStart": ${yStart},
  "yEnd": ${yEnd},
  "summary": "one sentence describing the most critical issue visible in this slice",
  "issues": [
    {
      "severity": "high | medium | low",
      "category": "overflow | typography | spacing | layout | image | interactive | content | navigation",
      "element": "short element name",
      "description": "full description: element + what is wrong + visual impact",
      "suggestedFix": "one-line CSS or content fix",
      "clientActionNeeded": false,
      "clientActionNote": "",
      "coordinates": [ymin, xmin, ymax, xmax]
    }
  ]
}

If no issues found in this slice:
{ "sliceIndex": ${sliceIndex}, "yStart": ${yStart}, "yEnd": ${yEnd}, "summary": "No issues detected in this slice", "issues": [] }
  `.trim();
}

// -----------------------------------------------------------------------------
// Step 5: Send ALL slices to Gemini in ONE API call
// -----------------------------------------------------------------------------

async function analyzeAllSlicesWithGemini(
  sliceMeta: Array<{ buffer: Buffer; index: number; yStart: number; yEnd: number }>,
  totalSlices: number,
  breakpointName: string,
  viewportWidth: number,
  sliceHeight: number,
  pageUrl: string
): Promise<SliceResult[]> {

  const model = genAI.getGenerativeModel({
    model: MODEL_NAME,
    systemInstruction:
      "You are a Senior Responsive Design QA Engineer for Sentinel QA. " +
      "You will receive multiple page slice images for a SINGLE page, labelled in order. " +
      "Respond ONLY with a valid JSON array — no markdown, no explanation. " +
      "Start your response with [ and end with ]. " +
      "Each array element corresponds to one slice. " +
      "Escape any double quotes inside string values with a backslash.",
  });

  // Build the viewport-specific rules based on width categories
  let viewportRules: string;
  if (viewportWidth <= 600) {
    viewportRules = `MOBILE VIEWPORT (${viewportWidth}px) — STRICTEST standards:
- Single column layout — no side-by-side elements
- Navigation: hamburger icon only
- All images: 100% container width, no side gutters
- Touch targets: minimum 44×44px
- Font sizes: H1 max 32px · H2 max 26px · H3 max 18px · body 14-16px
- Zero horizontal overflow
- Button groups: single-column vertical stack
- Container side padding: 16-20px minimum`;
  } else if (viewportWidth <= 1024) {
    viewportRules = `TABLET/LAPTOP VIEWPORT (${viewportWidth}px):
- Two-column layouts acceptable; three+ must have collapsed
- Navigation: hamburger or condensed nav — flag if broken
- Touch targets: minimum 44×44px
- Font sizes: H1 max 40px · H2 max 32px · body 15-17px
- No horizontal overflow`;
  } else {
    viewportRules = `DESKTOP VIEWPORT (${viewportWidth}px):
- Multi-column layouts fully expected
- Navigation must be fully expanded
- Flag content that is too narrow or over-centred with excess whitespace`;
  }

  // Build the expanded multi-category audit prompt
  const prompt = `
You are a Senior UI/UX and Responsive Design QA Engineer for Sentinel QA.
Your job is to find ALL visual, layout, accessibility, and content issues in each slice.
Do NOT stop at one issue per slice. A well-designed slice should show 0 issues, a broken slice may show 5-10.

PAGE: ${pageUrl}
BREAKPOINT: ${breakpointName} (${viewportWidth}px wide)

${viewportRules}

You are receiving ${totalSlices} sequential viewport-height slices of the SAME full page.
Analyze EACH slice independently. Return one result object per slice.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DETECTION CATEGORIES — check ALL of these for EVERY slice:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

A. TYPOGRAPHY & FONT CONSISTENCY
   - Heading hierarchy broken: H1 smaller than H2, or H2 same size as body text = HIGH
   - Font size inconsistency within same level (two H2s with visually different sizes) = MEDIUM
   - Hero/display H1 above 32px on mobile = HIGH
   - Section H2 above 26px on mobile / above 36px on tablet = MEDIUM
   - Card H3 above 18px causing mid-word line breaks = HIGH  (e.g., "Turnaroun/d")
   - Body text below 13px (unreadable) = HIGH · body text above 17px on mobile = MEDIUM
   - All-caps body paragraphs (not headings) = MEDIUM
   - Line-height too tight (lines touching) or too loose (>2× font size gap) = MEDIUM
   - Single-letter vertical stacking (writing-mode CSS bug) = HIGH

B. BUTTON & CTA EVALUATION
   - Primary CTA button not visually prominent (same color as bg, tiny text) = HIGH
   - CTA below the fold of a section with no visible call-to-action = HIGH
   - Two or more CTA buttons on the same horizontal row on mobile = HIGH
   - Button text truncated or overflowing its container = HIGH
   - Button touch target below 44px height or width = HIGH
   - Secondary button indistinguishable from primary (same style) = MEDIUM
   - "Ghost" outline-only button with <2px border on dark bg (near-invisible) = MEDIUM

C. SPACING & PADDING CONSISTENCY
   - Inconsistent top/bottom padding between similar sections on the same page = MEDIUM
   - Padding above section heading > 60px = MEDIUM
   - Gap between cards in a grid > 32px on mobile = LOW
   - Zero padding between text and image edge (text touching image) = HIGH
   - Card internal padding inconsistent between cards in same row = MEDIUM
   - Section with 0px bottom margin causing content to collide with next section = HIGH

D. ELEMENT ALIGNMENT
   - Horizontally misaligned elements that should share a baseline = MEDIUM
   - Grid/flex column counts mismatched in same row (3 items in row 1, 2 in row 2, expected 3) = MEDIUM
   - Icon and text in same component not vertically centered = LOW
   - List items with inconsistent left indentation = LOW
   - Form labels not vertically aligned with their fields = MEDIUM
   - Center-aligned text in narrow containers (<280px) unreadable = MEDIUM

E. OVERLAPPING & CLIPPED ELEMENTS
   - Any element visually overlapping another it should not = HIGH
   - Text clipped by its container (bottom or right edge cut off) = HIGH
   - Image overlapping text or CTA = HIGH
   - Dropdown/modal partially off-screen = HIGH
   - Sticky header covering page content below it = HIGH
   - Z-index layering failure (wrong element on top) = HIGH

F. VISUAL HIERARCHY
   - Section has no clear focal point — all elements same visual weight = MEDIUM
   - Primary action (CTA) visually weaker than secondary actions = HIGH  
   - Hero section lacks a visible heading or clear message = HIGH
   - Decorative elements (icons, illustrations) visually dominate over text content = MEDIUM
   - Too many elements compete for attention (>4 visually distinct focal points per slice) = MEDIUM

G. COLOR CONTRAST & READABILITY
   - White or light text on a light background (text nearly invisible) = HIGH
   - Dark text on a dark background = HIGH
   - Gray text on white background that appears faint/washed out = MEDIUM
   - Text over a busy/patterned image without overlay (unreadable) = HIGH
   - Colored button text with insufficient contrast against button bg = HIGH
   - Error/warning states using only color with no icon or text label = MEDIUM

H. OVERFLOW & STRUCTURAL
   - Horizontal scroll caused by element extending past viewport = HIGH
   - Zero left padding on text — raw edge touching = HIGH
   - Images not spanning full container width (gutters visible) = HIGH
   - Broken image placeholder (missing alt content) = HIGH
   - Blank/solid-color block >80px with no text, image, or UI = HIGH (animation-gated)
   - Multi-column layout on mobile where single-column is required = HIGH

${totalSlices > 1 ? `SPECIAL RULES:
- Slice index 0 (first image): MUST audit navigation bar visibility, logo, hamburger menu
- Slice index ${totalSlices - 1} (last image): MUST audit footer layout, social icons, subscribe form` : ''}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SEVERITY:
HIGH   = broken, invisible, placeholder text, overflow, contrast failure, overlap
MEDIUM = readability/consistency/font size issues, spacing irregularities
Low    = minor polish, <8px misalignments, non-critical visual tweaks
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

COORDINATES: [ymin, xmin, ymax, xmax] normalized 0-1000 within each slice image.
Wrap the specific element tightly — not the entire section.

DESCRIPTION FORMAT: element name + specific defect + visual impact.
Example: "Primary CTA 'Get Started' button uses white text on #f5f5f5 light gray background — text is nearly invisible at this contrast ratio"

━━━ OUTPUT — respond ONLY with this exact JSON array. No markdown. Start with [ ━━━

[
${sliceMeta.map(s => `  {
    "sliceIndex": ${s.index},
    "yStart": ${Math.round(s.yStart)},
    "yEnd": ${Math.round(s.yEnd)},
    "summary": "one sentence naming the most critical of all issues found in this slice",
    "issues": [
      {
        "severity": "high | medium | low",
        "category": "typography | button | spacing | alignment | overlap | hierarchy | contrast | overflow | navigation | content",
        "element": "specific element name (e.g. hero H1, footer subscribe button)",
        "description": "element + specific defect + visual impact",
        "suggestedFix": "one-line actionable CSS or content fix",
        "clientActionNeeded": false,
        "clientActionNote": "",
        "coordinates": [ymin, xmin, ymax, xmax]
      }
    ]
  }`).join(',\n')}
]

If a slice has zero issues: { "sliceIndex": N, "yStart": Y, "yEnd": Y, "summary": "No issues", "issues": [] }
  `.trim();

  // Build multi-part content — one text label + one image per slice
  const imageParts: any[] = [];
  for (const s of sliceMeta) {
    imageParts.push({ text: `--- Slice ${s.index + 1}/${totalSlices} (y=${Math.round(s.yStart)}-${Math.round(s.yEnd)}px) ---` });
    imageParts.push({ inlineData: { mimeType: "image/png", data: s.buffer.toString("base64") } });
  }

  console.log(`[Sentinel] 🚀 Sending all ${totalSlices} slices to Gemini in ONE call...`);

  const result = await model.generateContent({
    contents: [{
      role: "user",
      parts: [
        { text: prompt },
        ...imageParts,
      ],
    }],
    generationConfig: {
      temperature:    0.1,
      topP:           0.8,
      maxOutputTokens: 16384, // More tokens for multi-slice response
    },
  });

  const rawText = result.response.text();

  // Parse the array response
  let parsedArray: any[];
  try {
    const cleaned = rawText.trim()
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```\s*$/i, "")
      .trim();
    parsedArray = JSON.parse(cleaned);
    if (!Array.isArray(parsedArray)) throw new Error("Response is not an array");
  } catch (e1) {
    console.log(`[Sentinel] 🛠 Attempting array JSON repair...`);
    // Try extracting a [...] block
    const match = rawText.match(/\[[\s\S]*\]/);
    if (match) {
      try {
        const repaired = match[0]
          .replace(/,\s*([\}\]])/g, '$1') // remove trailing commas
          .replace(/\n/g, ' ');
        parsedArray = JSON.parse(repaired);
      } catch (e2) {
        console.error(`[Sentinel] 🚨 Batch JSON repair failed. Returning empty results.`);
        parsedArray = [];
      }
    } else {
      console.error(`[Sentinel] 🚨 No JSON array found in Gemini response.`);
      parsedArray = [];
    }
  }

  // Map parsed array back to SliceResult objects
  return sliceMeta.map((s) => {
    const parsed = parsedArray.find((p: any) => p.sliceIndex === s.index)
      ?? { sliceIndex: s.index, yStart: s.yStart, yEnd: s.yEnd, summary: "No data returned for slice", issues: [] };

    const issues: QAIssue[] = (parsed.issues ?? []).map((issue: any) => {
      const ymin = issue.coordinates?.[0] ?? 0;
      const absoluteYPx = Math.round(s.yStart + (ymin / 1000) * (s.yEnd - s.yStart));
      return {
        severity:           issue.severity           ?? "medium",
        category:           issue.category           ?? "layout",
        element:            issue.element            ?? "unknown",
        description:        issue.description        ?? "",
        suggestedFix:       issue.suggestedFix       ?? "",
        clientActionNeeded: issue.clientActionNeeded ?? false,
        clientActionNote:   issue.clientActionNote   ?? "",
        coordinates:        issue.coordinates        ?? [0, 0, 100, 1000],
        absoluteYPx
      };
    });

    const issueCount = {
      high:   issues.filter(i => i.severity === "high").length,
      medium: issues.filter(i => i.severity === "medium").length,
      low:    issues.filter(i => i.severity === "low").length,
    };

    return {
      sliceIndex:     s.index,
      yStart:         s.yStart,
      yEnd:           s.yEnd,
      imageWidthPx:   0,
      imageHeightPx:  0,
      summary:        parsed.summary ?? "",
      issueCount,
      issues,
      screenshotBuffer: s.buffer
    };
  });
}

// -----------------------------------------------------------------------------
// Exposing the logic to be run on an existing Page
// (This replaces runViewportSliceAudit creating its own context)
// -----------------------------------------------------------------------------

async function setupResourceBlocking(page: any): Promise<void> {
    const blockedPatterns = [
        "*google-analytics.com*",
        "*googletagmanager.com*",
        "*facebook.net*",
        "*facebook.com/tr*",
        "*elfsight*",
        "*hotjar.com*",
        "*clarity.ms*",
        "*clickcease.com*",
        "*hubspot.com*",
        "*intercom.io*",
        "*.doubleclick.net*",
        "*.amazon-adsystem.com*"
    ];

    await page.route("**/*", (route: any) => {
        const url = route.request().url().toLowerCase();
        const shouldBlock = blockedPatterns.some(pattern => {
            const regex = new RegExp(pattern.replace(/\*/g, ".*"));
            return regex.test(url);
        });

        if (shouldBlock) {
            return route.abort();
        }
        return route.continue();
    });
}

export async function captureAndAnalyzeSlices(
  page:       Page,
  url:        string,
  breakpoint: { name: string; width: number; height: number },
  config:     Partial<SliceCaptureConfig> = {}
): Promise<PageQAReport> {

  const cfg: SliceCaptureConfig = { ...DEFAULT_CONFIG, ...config };

  console.log(`\n[Sentinel] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  console.log(`[Sentinel] Viewport-slice audit starting (Reusing Page Context)`);
  console.log(`[Sentinel] URL:        ${url}`);
  console.log(`[Sentinel] Breakpoint: ${breakpoint.name} (${breakpoint.width}px)`);
  console.log(`[Sentinel] Slice size: ${cfg.sliceHeight}px × no overlap`);

  // Full-page scroll to trigger all animations
  await triggerAllAnimations(page, cfg);

  // Take ONE full-page screenshot to avoid multiple expensive Playwright calls
  // and bypass "clip outside image" errors by getting the full canvas at once.
  console.log(`[Sentinel] Taking full-page screenshot for slicing...`);
  
  // We use a try-catch because extremely long pages can still fail even fullPage: true
  let fullBuffer: Buffer;
  try {
    fullBuffer = await page.screenshot({ fullPage: true, type: "png" });
  } catch (err) {
    console.error(`[Sentinel] 🚨 Full-page screenshot failed:`, err);
    throw new Error(`Failed to capture full page screenshot. The page may be too large or unresponsive.`);
  }

  // Get physical dimensions to calculate accurate scale factor
  const fullMeta = await sharp(fullBuffer).metadata();
  const physicalWidth = fullMeta.width ?? 0;
  const physicalHeight = fullMeta.height ?? 0;

  // Actual deviceScaleFactor applied by Playwright
  const scale = physicalWidth / breakpoint.width; 
  const cssHeight = physicalHeight / scale;

  console.log(`[Sentinel] Full-page captured: ${physicalWidth}x${physicalHeight}px (CSS Height: ${Math.round(cssHeight)}px)`);

  // Calculate clean non-overlapping slice boundaries based on actual CAPTURED height
  const boundaries = calculateSliceBoundaries(cssHeight, cfg.sliceHeight);
  const totalSlices = boundaries.length;
  console.log(`[Sentinel] Total slices: ${totalSlices}`);

  // Extract ALL slices first
  const sliceMeta: Array<{ buffer: Buffer; index: number; yStart: number; yEnd: number }> = [];

  for (let i = 0; i < boundaries.length; i++) {
    const { yStart, yEnd } = boundaries[i];
    console.log(`\n[Sentinel] ── Extracting Slice ${i + 1}/${totalSlices} (y=${Math.round(yStart)}-${Math.round(yEnd)}px) ──`);

    const extractTop = Math.round(yStart * scale);
    const extractHeight = Math.round((yEnd - yStart) * scale);

    const sliceBuffer = await sharp(fullBuffer)
        .extract({
            left: 0,
            top: extractTop,
            width: physicalWidth,
            height: Math.min(extractHeight, physicalHeight - extractTop)
        })
        .toBuffer();

    console.log(`[Sentinel] Extracted slice (${(sliceBuffer.length / 1024).toFixed(0)} KB)`);
    sliceMeta.push({ buffer: sliceBuffer, index: i, yStart, yEnd });
  }

  // ONE API call for all slices
  const sliceResults = await analyzeAllSlicesWithGemini(
    sliceMeta, totalSlices, breakpoint.name, breakpoint.width, cfg.sliceHeight, url
  );

  // Log per-slice summary
  for (const s of sliceResults) {
    const { issueCount } = s;
    console.log(
      `[Sentinel] Slice ${s.sliceIndex + 1}: ${issueCount.high + issueCount.medium + issueCount.low} issues ` +
      `(🔴 ${issueCount.high} · 🟡 ${issueCount.medium} · 🟢 ${issueCount.low}) — ${s.summary}`
    );
  }

  const report: PageQAReport = {
    url,
    breakpoint:        breakpoint.name,
    viewportWidth:     breakpoint.width,
    totalSlices,
    totalPageHeightPx: cssHeight,
    capturedAt:        new Date().toISOString(),
    slices:            sliceResults,
  };

  const totalIssues = sliceResults.reduce(
    (acc, s) => ({
      high:   acc.high   + s.issueCount.high,
      medium: acc.medium + s.issueCount.medium,
      low:    acc.low    + s.issueCount.low,
    }),
    { high: 0, medium: 0, low: 0 }
  );

  console.log(`\n[Sentinel] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  console.log(`[Sentinel] ✅ Audit complete — ${breakpoint.name}`);
  console.log(`[Sentinel] Total: 🔴 ${totalIssues.high} high · 🟡 ${totalIssues.medium} medium · 🟢 ${totalIssues.low} low`);
  console.log(`[Sentinel] Slices: ${totalSlices} | Page height: ${Math.round(cssHeight)}px`);

  return report;
}
