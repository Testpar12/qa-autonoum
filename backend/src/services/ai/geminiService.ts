// =============================================================================
// SENTINEL QA — geminiService.ts
// Breakpoint-aware multimodal Gemini Flash service
// Matches BREAKPOINTS config exactly from config/breakpoints.ts
// =============================================================================

import { GoogleGenerativeAI, GenerativeModel } from "@google/generative-ai";
import { config } from "../../config/index.js";

const genAI = new GoogleGenerativeAI(config.gemini.apiKey);
const MODEL_NAME = "gemini-3-flash-preview";

// -----------------------------------------------------------------------------
// Breakpoint type — mirrors config/breakpoints.ts exactly
// -----------------------------------------------------------------------------

export type BreakpointName =
  | "desktop" | "desktop-sm" | "laptop"
  | "tablet" | "tablet-sm"
  | "mobile-lg" | "mobile-xl" | "mobile" | "mobile-sm";

// -----------------------------------------------------------------------------
// Viewport context builder
// Each of Sentinel's 9 breakpoints gets precise, tailored expectations
// -----------------------------------------------------------------------------

function buildViewportContext(breakpointName: string, viewportWidth: number): string {

  // ── desktop (1280px) / desktop-sm (1199px) ──────────────────────────────
  if (viewportWidth >= 1199) {
    return `
DESKTOP VIEWPORT (${breakpointName}, ${viewportWidth}px):
- Multi-column layouts are fully expected — flag any that have incorrectly collapsed
- Images MUST fill their container width — flag any image leaving dead horizontal space beside it
- Navigation must be fully expanded with all links visible — flag any hamburger menu showing
- Content must utilize full available width — flag anything too narrow or over-centred with excess whitespace
- Excessive top/bottom section padding that creates unusable vertical space should be flagged
- Headings may be larger here but flag anything so oversized it breaks the grid or overlaps content
- Font weight on body copy should be regular (400) — flag bold or heavy body text
    `.trim();
  }

  // ── laptop (1024px) ──────────────────────────────────────────────────────
  if (viewportWidth === 1024) {
    return `
LAPTOP VIEWPORT (${breakpointName}, ${viewportWidth}px) — transitional breakpoint:
- Multi-column layouts should still be intact but may be condensing
- Navigation may be full desktop or hamburger — flag if it looks broken or half-transitioned
- Two-column layouts that are too narrow to be readable but haven't stacked yet should be flagged
- Images should still fill their containers
- This viewport is where horizontal overflow bugs most commonly first appear — check carefully
- Flag any elements that appear to be fighting between mobile and desktop styles
    `.trim();
  }

  // ── tablet (768px) ───────────────────────────────────────────────────────
  if (viewportWidth === 768) {
    return `
TABLET VIEWPORT (${breakpointName}, ${viewportWidth}px):
- Two-column layouts are acceptable and expected
- Three or more column layouts MUST have collapsed to max two columns — flag any still showing 3+ cramped columns
- Navigation must be a proper hamburger menu OR a condensed horizontal nav — flag if broken or overlapping
- Touch targets minimum 44×44px — flag any buttons or links that appear smaller
- Images should fill their container width
- Font sizes should be slightly reduced from desktop — flag oversized headings above ~40px
- Text line lengths should not exceed ~80 characters — flag overly wide paragraphs
    `.trim();
  }

  // ── tablet-sm (700px) ────────────────────────────────────────────────────
  if (viewportWidth === 700) {
    return `
SMALL TABLET VIEWPORT (${breakpointName}, ${viewportWidth}px):
- Predominantly single column — flag any two-column layouts that look cramped at this width
- Navigation must be hamburger — flag expanded desktop nav
- Touch targets minimum 44×44px
- Images should fill their container width
- Watch for layouts mid-collapse: elements partially stacked in an awkward half-and-half state
- Font sizes should be stepping down from full tablet — flag headings above ~36px
    `.trim();
  }

  // ── mobile-lg (560px) ────────────────────────────────────────────────────
  if (viewportWidth === 560) {
    return `
LARGE MOBILE VIEWPORT (${breakpointName}, ${viewportWidth}px):
- Single column layout should dominate — flag any remaining two-column layouts that look cramped
- Navigation must be hamburger menu — flag any expanded desktop nav links showing
- Touch targets minimum 44×44px
- All images must be full container width
- Font sizes must have stepped down from tablet — flag headings above ~36px
- Flag side-by-side button groups that should have stacked vertically
    `.trim();
  }

  // ── mobile-xl (434px) ────────────────────────────────────────────────────
  if (viewportWidth === 434) {
    return `
LARGE PHONE VIEWPORT (${breakpointName}, ${viewportWidth}px):
- Everything must be single column — no side-by-side elements
- Navigation MUST be hamburger only — flag any visible desktop nav links
- Touch targets minimum 44×44px — this is a finger-operated device
- All images must be 100% container width — flag any image leaving horizontal dead space
- Headings should be 24–32px max — flag anything larger causing awkward line breaks
- All desktop rows must be fully stacked
- Flag two-column card grids that haven't stacked yet
    `.trim();
  }

  // ── mobile (375px) — the critical iPhone standard breakpoint ─────────────
  if (viewportWidth === 375) {
    return `
STANDARD MOBILE VIEWPORT (${breakpointName}, ${viewportWidth}px — iPhone standard) — STRICTEST:
This is the most important mobile breakpoint in Sentinel's suite. It must be pixel-perfect.
- Absolute single column — no side-by-side elements of any kind
- Navigation MUST be hamburger icon only — flag any visible text nav links
- All images must be 100% container width — no exceptions
- Touch targets minimum 44×44px — every button, link, icon button, and form element
- Hero headings: 24–30px max. Body text: 14–16px minimum
- Zero horizontal overflow — the page must not scroll sideways at all
- All button groups, icon rows, feature grids, and card grids must be fully stacked
- Container side padding: 16–20px — flag if content hits the raw screen edge
- Placeholder text ([Insert X], Option 1, lorem ipsum) is CRITICAL severity at this viewport
    `.trim();
  }

  // ── mobile-sm (320px) — smallest supported viewport ──────────────────────
  if (viewportWidth === 320) {
    return `
SMALL MOBILE VIEWPORT (${breakpointName}, ${viewportWidth}px — smallest supported) — MAXIMUM strictness:
This is the smallest viewport Sentinel tests. Any failure here is automatically critical.
- Absolute single column — no exceptions whatsoever
- All text must be minimum 13px rendered — flag anything smaller
- No element should be wider than 290px (320px viewport minus 2×15px safe margins)
- Touch targets minimum 44×44px
- Buttons should be full-width or clearly thumb-sized
- Watch for text wrapping into very short lines (2–3 words per line) — indicates font still too large
- Zero horizontal overflow — absolute requirement
- Navigation hamburger icon only
- Flag every placeholder text occurrence — they are impossible to miss at this size
    `.trim();
  }

  // Fallback for any unlisted width
  return `
VIEWPORT (${breakpointName}, ${viewportWidth}px):
- Check layout is appropriate for this screen width
- Touch targets minimum 44×44px if width < 1024px
- No horizontal overflow
- Text must be readable and appropriately sized
  `.trim();
}

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

export interface GeminiIssue {
  severity: "high" | "medium" | "low";
  category: "overflow" | "typography" | "spacing" | "layout" | "image" | "interactive" | "content";
  element: string;
  description: string;
  suggestedFix: string;
  clientActionNeeded: boolean;
  clientActionNote: string;
  coordinates: [number, number, number, number]; // [ymin, xmin, ymax, xmax]
}

export interface VisualRegressionResult {
  summary: string;
  issues: Array<{
    severity: "high" | "medium" | "low";
    element: string;
    description: string;
    coordinates: [number, number, number, number];
  }>;
}

export interface ResponsiveAuditResult {
  viewport: string;
  summary: string;
  issueCount: { high: number; medium: number; low: number };
  issues: GeminiIssue[];
}

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

function imagePart(base64Data: string, mimeType: "image/png" | "image/jpeg" = "image/png") {
  return { inlineData: { mimeType, data: base64Data } };
}

function parseGeminiJson<T>(rawText: string): T {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]) as T;
    throw new Error(`Gemini JSON parse failed.\nRaw: ${rawText.slice(0, 400)}`);
  }
}

// -----------------------------------------------------------------------------
// VISUAL REGRESSION ANALYSIS
// -----------------------------------------------------------------------------

export async function analyzeVisualRegression(
  baselineBase64: string,
  currentBase64: string,
  mismatchPercent: number
): Promise<VisualRegressionResult> {

  const model: GenerativeModel = genAI.getGenerativeModel({
    model: MODEL_NAME,
    systemInstruction: `
You are a Senior QA Automation Engineer for Sentinel QA, an autonomous web QA platform.
Your findings directly block or pass developer builds before human QA review.
You receive exactly two images: IMG-1 (baseline) and IMG-2 (current build).
Respond ONLY with a valid JSON object. No markdown, no explanation. Start with { end with }.
    `.trim(),
  });

  const prompt = `
Pixelmatch detected a ${mismatchPercent.toFixed(2)}% mismatch.
IMG-1 = BASELINE (approved reference). IMG-2 = CURRENT (build under test).

Find every change in IMG-2 that is a genuine regression — something correct in the
baseline that is now broken, degraded, or unintentionally different.

IGNORE: dynamic content (timestamps, prices, avatars), sub-pixel anti-aliasing noise (1–3px no layout impact).

HIGH: element shifted >8px, text changed/truncated/disappeared, button/CTA moved or lost label,
image broken/replaced/resized, layout columns collapsed or reflowed, new unintentional overlaps,
section background colors changed, nav/header/footer structural changes.
MEDIUM: font size/weight/color changes, noticeable spacing shifts, icon changes, border/shadow changes on interactive elements.
LOW: minor color shade differences, 2–8px alignment shifts, non-critical decorative changes.

COORDINATES in IMG-2: [ymin, xmin, ymax, xmax] normalized 0–1000, tight around affected element.
If element disappeared: use its expected position from IMG-1.

EACH DESCRIPTION must state: (1) specific element, (2) what changed, (3) visual impact.
BAD: "Header area looks different"
GOOD: "Nav logo shifted 30px right and now overlaps the first nav link"

{
  "summary": "one sentence overview",
  "issues": [
    { "severity": "high|medium|low", "element": "name", "description": "full description", "coordinates": [ymin, xmin, ymax, xmax] }
  ]
}
If no regressions: { "summary": "No visual regressions detected", "issues": [] }
  `.trim();

  // Rate limit: ~1 request per 2s to stay under 5 RPM on free tier
  await new Promise(resolve => setTimeout(resolve, 2000));

  const result = await model.generateContent({
    contents: [{
      role: "user",
      parts: [
        { text: prompt },
        imagePart(baselineBase64), // IMG-1: Baseline
        imagePart(currentBase64),  // IMG-2: Current
      ],
    }],
    generationConfig: { temperature: 0.1, topP: 0.8, maxOutputTokens: 8192 },
  });

  // Log token usage
  const usage = result.response.usageMetadata;
  if (usage) {
    console.log(`    [Gemini] 📊 Tokens: Prompt: ${usage.promptTokenCount} | Completion: ${usage.candidatesTokenCount} | Total: ${usage.totalTokenCount}`);
  }

  return parseGeminiJson<VisualRegressionResult>(result.response.text());
}

// -----------------------------------------------------------------------------
// RESPONSIVE AUDIT
// -----------------------------------------------------------------------------

export async function analyzeResponsiveViewport(
  screenshotBase64: string,
  breakpointName: BreakpointName | string,
  viewportWidth: number,
  pageUrl?: string
): Promise<ResponsiveAuditResult> {

  const viewportContext = buildViewportContext(breakpointName, viewportWidth);

  const model: GenerativeModel = genAI.getGenerativeModel({
    model: MODEL_NAME,
    systemInstruction: `
You are a Senior Responsive Design QA Engineer for Sentinel QA, an autonomous web QA platform.
Your findings block developer builds from reaching human QA.
You receive exactly one screenshot of a webpage at a specific viewport width.
Respond ONLY with a valid JSON object. No markdown, no explanation. Start with { end with }.
    `.trim(),
  });

  const prompt = `
Analyze this screenshot of ${pageUrl ?? "a webpage"} at the ${breakpointName} breakpoint.

IMPORTANT ANALYSIS INSTRUCTION:
Do NOT assume that large solid-color areas with no content are intentional spacers
or design choices. On many websites, content sections are hidden until they scroll
into view (scroll-triggered animations). If the page was captured without fully
scrolling, these sections will appear as blank colored rectangles.
Treat any solid-color block taller than ~80px with zero visible content as a
HIGH severity issue — flag it as a potentially unrendered content section.

${viewportContext}

CHECK EVERY CATEGORY:

1. OVERFLOW & CLIPPING — elements past viewport edge, hard-clipped text, overflowing images/sections
2. TYPOGRAPHY — font too large/small for ${viewportWidth}px, too-heavy body weight, text overlapping elements
3. SPACING & RHYTHM — excessive empty padding, cramped content, empty containers, inconsistent section gaps
4. LAYOUT & STACKING — columns not stacked correctly for ${viewportWidth}px, unintentional overlaps, broken nav, misaligned grid/flex items
5. IMAGES & MEDIA — image not filling container (dead space beside it), overflow, broken placeholder, distorted aspect ratio
6. INTERACTIVE ELEMENTS — touch targets under 44px height, button text overflow, form fields wrong width
7. CONTENT INTEGRITY (HIGH PRIORITY) — flag ANY of these patterns:
   [Insert X], [Your Name], [Your Email], [Insert Date], Option 1, Option 2,
   lorem ipsum, Lorem Ipsum, placeholder@email.com, example.com, 555-XXXX,
   [Passed All Tests], test@test.com, any text matching the pattern \\[.+\\]
   Also flag: empty sections with only a background color and no text or images.

8. BLANK & UNRENDERED SECTIONS — HIGH PRIORITY
   Scrutinize every solid-color region carefully. A large block of solid gray, beige,
   cream, or any background-only color with NO visible text, images, or UI elements
   is almost certainly a section where content failed to render (animation-gating,
   lazy load failure, or JS error).
   Flag as HIGH severity any solid-color rectangle that:
   - Occupies more than 15% of the visible viewport height
   - Contains zero text, images, icons, or interactive elements
   - Appears between two sections that have visible content above and below it
   Do NOT flag intentional thin dividers under ~60px.
   GOOD: "A solid gray rectangle spanning approximately 400px of vertical height appears
          between the hero and features section with no visible content — likely
          animation-gated content that failed to render."

9. BROKEN TEXT RENDERING
   Look for text displaying in any of these broken states:
   - Individual letters stacked vertically one per line (e.g. W/e/p/l/a/n each on own line)
   - Words broken mid-character with letters on separate lines
   - Text with enormous letter-spacing separating characters by hundreds of pixels
   - Any text rendered in a way that makes it completely unreadable
   These are NOT intentional — they are CSS bugs (writing-mode not reset, letter-spacing
   value not overridden, or flex container collapsed to ~1 character width).
   Flag as HIGH severity.
   GOOD: "The tagline text is rendering with each individual letter on its own line,
          creating a ~600px tall vertical column of single characters — likely a
          writing-mode or overflow CSS issue not reset at this breakpoint."

10. SECTION-LEVEL HORIZONTAL OVERFLOW
    Beyond individual element overflow, check whether entire SECTIONS or CONTAINERS
    are wider than the viewport, causing the section background to extend past the edge.
    Signs: card/grid background color cut off at right edge, content clipped mid-text
    at the right boundary, a section whose right border doesn't align with the viewport.
    Flag as HIGH severity.
    GOOD: "The 3-column card section overflows the right viewport edge — the third card is
           partially clipped and the section background extends past the screen boundary.
           The container needs max-width: 100% and overflow: hidden."

SEVERITY:
HIGH   = placeholder text visible, horizontal overflow, overlapping content hidden, broken images,
         large blank unrendered sections, broken letter-by-letter text rendering, section-level overflow
MEDIUM = wrong stacking for viewport, poor readability, excessive spacing, font size issues
LOW    = minor polish, cosmetic misalignment under 8px

ADDITIONAL SEVERITY RULES:
- Large blank gray/beige/cream sections with no content = HIGH (likely failed render)
- Broken letter-by-letter text rendering = HIGH (completely unreadable)
- Section container overflowing viewport = HIGH (content hidden/clipped)
- Heading text touching the raw screen edge with zero left padding = HIGH (not LOW)

COORDINATES: [ymin, xmin, ymax, xmax] normalized 0–1000, tight around the element.

EACH DESCRIPTION must answer: (1) what element, (2) what is wrong, (3) visual impact.
BAD: "Spacing looks too big"
GOOD: "Section below product grid has ~160px empty bottom padding creating a large blank block before the footer"

{
  "viewport": "${breakpointName} (${viewportWidth}px)",
  "summary": "one sentence overview of most critical issues",
  "issueCount": { "high": 0, "medium": 0, "low": 0 },
  "issues": [
    {
      "severity": "high|medium|low",
      "category": "overflow|typography|spacing|layout|image|interactive|content",
      "element": "short element name",
      "description": "full description",
      "suggestedFix": "one-line CSS or content fix",
      "clientActionNeeded": false,
      "clientActionNote": "",
      "coordinates": [ymin, xmin, ymax, xmax]
    }
  ]
}
If no issues:
{ "viewport": "${breakpointName} (${viewportWidth}px)", "summary": "No responsive issues detected", "issueCount": { "high": 0, "medium": 0, "low": 0 }, "issues": [] }
  `.trim();

  // Rate limit
  await new Promise(resolve => setTimeout(resolve, 2000));

  const result = await model.generateContent({
    contents: [{
      role: "user",
      parts: [
        { text: prompt },
        imagePart(screenshotBase64),
      ],
    }],
    generationConfig: { temperature: 0.1, topP: 0.8, maxOutputTokens: 8192 },
  });

  // Log token usage
  const usage = result.response.usageMetadata;
  if (usage) {
    console.log(`    [Gemini] 📊 Tokens: Prompt: ${usage.promptTokenCount} | Completion: ${usage.candidatesTokenCount} | Total: ${usage.totalTokenCount}`);
  }

  const parsed = parseGeminiJson<ResponsiveAuditResult>(result.response.text());

  // Recount from actual issues — Gemini occasionally miscounts its own summary
  if (parsed.issues && Array.isArray(parsed.issues)) {
    parsed.issueCount = {
      high: parsed.issues.filter(i => i.severity === "high").length,
      medium: parsed.issues.filter(i => i.severity === "medium").length,
      low: parsed.issues.filter(i => i.severity === "low").length,
    };
  } else {
    parsed.issueCount = { high: 0, medium: 0, low: 0 };
    parsed.issues = [];
  }

  return parsed;
}

// -----------------------------------------------------------------------------
// Legacy compatibility wrapper
// Drop-in replacement for old generateVisionDescription() call sites
// -----------------------------------------------------------------------------

export async function generateVisionDescription(
  prompt: string,
  imageBase64List: string[]
): Promise<string> {
  const model = genAI.getGenerativeModel({ model: MODEL_NAME });
  const result = await model.generateContent({
    contents: [{
      role: "user",
      parts: [{ text: prompt }, ...imageBase64List.map(b64 => imagePart(b64))],
    }],
    generationConfig: { temperature: 0.1, maxOutputTokens: 8192 },
  });
  return result.response.text();
}
