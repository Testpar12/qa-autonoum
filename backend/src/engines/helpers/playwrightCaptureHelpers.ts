// =============================================================================
// SENTINEL QA — playwrightCaptureHelpers.ts
// Scroll-trigger fix: forces all animation-gated content to render
// before Playwright takes the screenshot
// =============================================================================

import { type Page } from "playwright";

/**
 * Scrolls the entire page from top to bottom in steps, pausing at each step
 * to allow scroll-triggered animations (Intersection Observer, AOS, GSAP, etc.)
 * to fire and render their content. Then scrolls back to top.
 *
 * Call this BEFORE page.screenshot({ fullPage: true })
 */
export async function triggerScrollAnimations(
    page: Page,
    options: {
        /** Pixels to scroll per step. Smaller = more thorough. Default: 300px */
        stepPx?: number;
        /** Ms to wait after each scroll step. Default: 120ms */
        stepDelayMs?: number;
        /** Ms to wait after reaching the bottom before scrolling back up. Default: 500ms */
        bottomPauseMs?: number;
        /** Ms to wait after scrolling back to top before screenshot. Default: 800ms */
        topPauseMs?: number;
    } = {}
): Promise<void> {
    const {
        stepPx        = 300,
        stepDelayMs   = 120,
        bottomPauseMs = 500,
        topPauseMs    = 800,
    } = options;

    // Step 1: scroll top → bottom in increments inside the browser context
    await page.evaluate(
        async ({ stepPx, stepDelayMs }) => {
            const totalHeight = document.body.scrollHeight;
            let currentY = 0;

            while (currentY < totalHeight) {
                window.scrollTo(0, currentY);
                await new Promise(resolve => setTimeout(resolve, stepDelayMs));
                currentY += stepPx;
            }

            // Final scroll to absolute bottom to catch any last elements
            window.scrollTo(0, totalHeight);
        },
        { stepPx, stepDelayMs }
    );

    // Step 2: pause at bottom — let any bottom-triggered animations finish
    await page.waitForTimeout(bottomPauseMs);

    // Step 3: scroll back to top so the screenshot starts from y=0
    await page.evaluate(() => window.scrollTo(0, 0));

    // Step 4: wait for layout to settle after scroll-back
    await page.waitForTimeout(topPauseMs);
}

/**
 * Disables CSS animations and transitions on the page.
 * Use for VISUAL REGRESSION captures only — ensures pixel-perfect consistency
 * between baseline and current screenshots by eliminating timing-dependent
 * rendering differences.
 *
 * Do NOT use for RESPONSIVE AUDIT captures — you want the real rendered state.
 */
export async function disableCSSAnimations(page: Page): Promise<void> {
    await page.addStyleTag({
        content: `
      *, *::before, *::after {
        animation-duration: 0.001ms !important;
        animation-delay: 0.001ms !important;
        transition-duration: 0.001ms !important;
        transition-delay: 0.001ms !important;
      }
    `,
    });
}

/**
 * Forces all Intersection Observer targets to become visible.
 * Targets libraries like AOS, WOW.js, Webflow interactions, and any custom
 * CSS classes that hide elements until they scroll into view.
 *
 * Used as a fallback after triggerScrollAnimations() for anything missed.
 */
export async function forceIntersectionObserverTargets(page: Page): Promise<void> {
    await page.evaluate(() => {
        // Common animation-on-scroll hidden state classes
        const hiddenSelectors = [
            "[data-aos]",       // AOS library
            ".wow",             // WOW.js
            ".animated",        // Animate.css
            "[data-animate]",   // Webflow / generic
            ".is-hidden",
            ".hidden-on-load",
            ".fade-in",
            ".slide-up",
            ".reveal",
        ];

        hiddenSelectors.forEach(selector => {
            document.querySelectorAll(selector).forEach(el => {
                const htmlEl = el as HTMLElement;
                htmlEl.style.opacity        = "1";
                htmlEl.style.transform      = "none";
                htmlEl.style.visibility     = "visible";
                htmlEl.style.animationPlayState = "paused";
                // Force AOS to mark element as already-animated
                htmlEl.setAttribute("data-aos-animate", "true");
                htmlEl.classList.add("aos-animate");
            });
        });

        // Trigger scroll event so any remaining observers fire
        window.dispatchEvent(new Event("scroll"));
    });

    // Wait for any triggered transitions to settle
    await page.waitForTimeout(500);
}

/**
 * Complete pre-screenshot preparation sequence.
 * Use this as a single call before every page.screenshot() in Sentinel.
 *
 * For RESPONSIVE AUDIT captures:
 *   await preparePageForScreenshot(page, { disableAnimations: false });
 *
 * For VISUAL REGRESSION captures:
 *   await preparePageForScreenshot(page, { disableAnimations: true });
 */
export async function preparePageForScreenshot(
    page: Page,
    options: {
        /** Disable CSS animations for regression consistency. Default: false */
        disableAnimations?: boolean;
        /** Scroll step size in px. Default: 300 */
        stepPx?: number;
        /** Delay per scroll step in ms. Default: 120 */
        stepDelayMs?: number;
    } = {}
): Promise<void> {
    const { disableAnimations = false, stepPx = 300, stepDelayMs = 120 } = options;

    // 1. For regression mode: kill animations BEFORE scrolling so
    //    scroll doesn't trigger half-animated states in the screenshot
    if (disableAnimations) {
        await disableCSSAnimations(page);
    }

    // 2. Scroll through the full page to fire all Intersection Observers
    await triggerScrollAnimations(page, { stepPx, stepDelayMs });

    // 3. Force any remaining hidden elements to visible state
    await forceIntersectionObserverTargets(page);

    // 4. Final settle — wait for any lazy-loaded images to finish loading.
    // Use a shorter timeout here so we don't hang if it's just tracking noise.
    await page.waitForLoadState("networkidle", { timeout: 10000 }).catch(() => {
        console.log("  ⚠️ Network didn't reach idle after preparation, proceeding anyway.");
    });
}
