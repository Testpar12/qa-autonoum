import { chromium } from "playwright";
import { artifactManager } from "../../services/artifactManager.js";
import { handleShopifyPassword } from "../helpers/shopifyAuth.js";
import { scrollFullPage } from "../helpers/browserUtils.js";

export interface OverlapIssue {
    viewport: string;
    elementA: { selector: string; rect: DOMRect_JSON };
    elementB: { selector: string; rect: DOMRect_JSON };
    overlapArea: number; // in px²
    screenshotPath?: string; // annotated screenshot showing the overlap
}

interface DOMRect_JSON {
    top: number;
    left: number;
    bottom: number;
    right: number;
    width: number;
    height: number;
}

/**
 * Detects significant element overlaps on a page.
 * Highlights overlapping elements with red borders and captures evidence screenshots.
 */
export async function detectOverlaps(
    url: string,
    viewports: Array<{ label: string; width: number; height: number }>,
    projectId: string,
    runId: string,
    sitePassword?: string,
     waitUntil: "networkidle" | "load" | "domcontentloaded" = "load",
     blockThirdPartyResources = true
): Promise<OverlapIssue[]> {
    const issues: OverlapIssue[] = [];
    const browser = await chromium.launch({ headless: true });

    try {
        for (const viewport of viewports) {
            // Check if aborted before starting each viewport
            const currentRun = await (await import("../../models/TestRun.js")).TestRun.findById(runId).select("status");
            if (currentRun?.status === "aborted") {
                console.log(`\n🛑 Overlap check aborted for viewport ${viewport.label}.`);
                throw new Error("RUN_ABORTED");
            }

            const context = await browser.newContext({
                viewport: { width: viewport.width, height: viewport.height },
            });
            const page = await context.newPage();

            try {
                // Setup resource blocking if enabled
                if (blockThirdPartyResources) {
                    await setupResourceBlocking(page);
                }

                // Wait for specified state (default 'load' for layout checks)
                await page.goto(url, { waitUntil, timeout: 90000 });
                
                // Extra wait for any dynamic JS layout adjustments
                await page.waitForTimeout(2000);

                // Handle Shopify password if needed
                if (sitePassword) {
                    await handleShopifyPassword(page, sitePassword);
                }

                // Scroll the whole page to trigger animations, lazy loading AND adjust layout height
                await scrollFullPage(page);
                
                // Allow another moment for everything to settle after scroll-back
                await page.waitForTimeout(1500);

                // Detect overlaps
                const overlaps = await page.evaluate(() => {
                    const elements: Array<{ selector: string; rect: DOMRect; element: Element }> = [];
                    const candidates = document.querySelectorAll(
                        "a, button, input, select, textarea, img, h1, h2, h3, h4, h5, h6, p, div, section, nav, header, footer, main, aside, form, table"
                    );

                    candidates.forEach((el) => {
                        const rect = el.getBoundingClientRect();
                        const style = window.getComputedStyle(el);
                        if (
                            rect.width < 10 ||
                            rect.height < 10 ||
                            style.display === "none" ||
                            style.visibility === "hidden" ||
                            style.opacity === "0" ||
                            // Shopify ignores
                            el.classList.contains("shopify-pc__banner") ||
                            el.classList.contains("skip-to-content-link") ||
                            el.id === "preview-bar-iframe"
                        ) {
                            return;
                        }

                        const tag = el.tagName.toLowerCase();
                        const id = el.id ? `#${el.id}` : "";
                        const cls = el.className
                            ? `.${String(el.className).split(" ").slice(0, 2).join(".")}`
                            : "";

                        elements.push({
                            selector: `${tag}${id}${cls}`,
                            rect,
                            element: el,
                        });
                    });

                    const found: Array<{
                        elementA: { selector: string; rect: { top: number; left: number; bottom: number; right: number; width: number; height: number } };
                        elementB: { selector: string; rect: { top: number; left: number; bottom: number; right: number; width: number; height: number } };
                        overlapArea: number;
                    }> = [];

                    const interactive = elements.filter((e) =>
                        /^(a|button|input|select|textarea)/.test(e.selector)
                    );

                    for (let i = 0; i < interactive.length; i++) {
                        for (let j = i + 1; j < interactive.length; j++) {
                            const a = interactive[i].rect;
                            const b = interactive[j].rect;

                            const overlapX = Math.max(
                                0,
                                Math.min(a.right, b.right) - Math.max(a.left, b.left)
                            );
                            const overlapY = Math.max(
                                0,
                                Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
                            );
                            const overlapArea = overlapX * overlapY;

                            if (overlapArea > 100) {
                                found.push({
                                    elementA: {
                                        selector: interactive[i].selector,
                                        rect: {
                                            top: Math.round(a.top),
                                            left: Math.round(a.left),
                                            bottom: Math.round(a.bottom),
                                            right: Math.round(a.right),
                                            width: Math.round(a.width),
                                            height: Math.round(a.height),
                                        },
                                    },
                                    elementB: {
                                        selector: interactive[j].selector,
                                        rect: {
                                            top: Math.round(b.top),
                                            left: Math.round(b.left),
                                            bottom: Math.round(b.bottom),
                                            right: Math.round(b.right),
                                            width: Math.round(b.width),
                                            height: Math.round(b.height),
                                        },
                                    },
                                    overlapArea: Math.round(overlapArea),
                                });
                            }
                        }
                    }

                    return found.slice(0, 20);
                });

                // If overlaps found, highlight them and take a screenshot
                if (overlaps.length > 0) {
                    // Highlight all overlapping elements with red borders
                    const allSelectors = new Set<string>();
                    for (const o of overlaps) {
                        allSelectors.add(o.elementA.selector);
                        allSelectors.add(o.elementB.selector);
                    }

                    await page.evaluate((selectors: string[]) => {
                        for (const sel of selectors) {
                            // Try to find elements matching the selector pattern
                            const tag = sel.split(/[#.]/)[0];
                            const allOfTag = document.querySelectorAll(tag);
                            allOfTag.forEach((el) => {
                                const elTag = el.tagName.toLowerCase();
                                const elId = el.id ? `#${el.id}` : "";
                                const elCls = el.className
                                    ? `.${String(el.className).split(" ").slice(0, 2).join(".")}`
                                    : "";
                                const elSel = `${elTag}${elId}${elCls}`;
                                if (elSel === sel) {
                                    (el as HTMLElement).style.outline = "3px solid red";
                                    (el as HTMLElement).style.outlineOffset = "-1px";
                                    (el as HTMLElement).style.boxShadow = "0 0 8px rgba(255, 0, 0, 0.5)";
                                }
                            });
                        }

                        // Add a label banner at the top
                        const banner = document.createElement("div");
                        banner.textContent = `⚠️ OVERLAP DETECTED — ${selectors.length} elements highlighted`;
                        banner.style.cssText = "position:fixed;top:0;left:0;right:0;z-index:999999;background:#dc2626;color:white;padding:8px 16px;font-family:monospace;font-size:14px;font-weight:bold;text-align:center;";
                        document.body.prepend(banner);
                    }, Array.from(allSelectors));

                    // Capture the annotated screenshot
                    const safeLabel = viewport.label.replace(/\s+/g, "-").toLowerCase();
                    const filename = `overlap-${safeLabel}-${viewport.width}x${viewport.height}.png`;
                    const screenshotBuffer = await page.screenshot({
                        fullPage: true,
                        type: "png",
                    });

                    const screenshotPath = await artifactManager.saveScreenshot(
                        projectId,
                        runId,
                        filename,
                        screenshotBuffer
                    );

                    console.log(
                        `  🔲 Overlaps: ${viewport.label} — ${overlaps.length} overlapping elements (screenshot saved)`
                    );

                    for (const overlap of overlaps) {
                        issues.push({
                            viewport: viewport.label,
                            ...overlap,
                            screenshotPath,
                        });
                    }
                }
            } catch (error) {
                console.error(`  ❌ Overlap check failed for ${viewport.label}:`, error);
            } finally {
                await context.close();
            }
        }
    } finally {
        await browser.close();
    }

    return issues;
}
/**
 * Blocks common analytics, tracking, and noisy social widgets 
 * to speed up load times and ensure stable visual state.
 */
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
