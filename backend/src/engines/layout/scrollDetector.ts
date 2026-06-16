import { chromium } from "playwright";
import { artifactManager } from "../../services/artifactManager.js";
import { handleShopifyPassword } from "../helpers/shopifyAuth.js";
import { scrollFullPage } from "../helpers/browserUtils.js";

export interface ScrollIssue {
    viewport: string;
    width: number;
    height: number;
    scrollWidth: number;
    pageWidth: number;
    overflowingElements: Array<{
        selector: string;
        tagName: string;
        rect: { left: number; right: number; width: number };
    }>;
    screenshotPath?: string; // annotated screenshot showing overflow
}

/**
 * Detects horizontal scroll issues on responsive pages.
 * Highlights overflowing elements with red borders and captures evidence screenshots.
 */
export async function detectScrollIssues(
    url: string,
    viewports: Array<{ label: string; width: number; height: number }>,
    projectId: string,
    runId: string,
    sitePassword?: string,
    waitUntil: "networkidle" | "load" | "domcontentloaded" = "domcontentloaded",
    blockThirdPartyResources = true
): Promise<ScrollIssue[]> {
    const issues: ScrollIssue[] = [];
    const browser = await chromium.launch({ headless: true });

    try {
        for (const viewport of viewports) {
            // Check if aborted before starting each viewport
            const currentRun = await (await import("../../models/TestRun.js")).TestRun.findById(runId).select("status");
            if (currentRun?.status === "aborted") {
                console.log(`\n🛑 Scroll check aborted for viewport ${viewport.label}.`);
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

                await page.goto(url, { waitUntil, timeout: 60000 });
                await page.waitForTimeout(1000);

                // Handle Shopify password if needed
                if (sitePassword) {
                    await handleShopifyPassword(page, sitePassword);
                }

                // Scroll the whole page to trigger animations and lazy loading
                await scrollFullPage(page);
                await page.waitForTimeout(1000);

                const result = await page.evaluate(() => {
                    const body = document.body;
                    const html = document.documentElement;
                    const scrollWidth = Math.max(body.scrollWidth, html.scrollWidth);
                    const clientWidth = html.clientWidth;

                    const overflowing: Array<{
                        selector: string;
                        tagName: string;
                        rect: { left: number; right: number; width: number };
                    }> = [];

                    if (scrollWidth > clientWidth) {
                        const allElements = document.querySelectorAll("*");
                        allElements.forEach((el) => {
                            // Shopify ignores
                            if (
                                el.classList.contains("shopify-pc__banner") ||
                                el.classList.contains("skip-to-content-link") ||
                                el.id === "preview-bar-iframe"
                            ) {
                                return;
                            }

                            const rect = el.getBoundingClientRect();
                            if (rect.right > clientWidth + 2) {
                                const tag = el.tagName.toLowerCase();
                                const id = el.id ? `#${el.id}` : "";
                                const cls = el.className
                                    ? `.${String(el.className).split(" ").slice(0, 2).join(".")}`
                                    : "";
                                overflowing.push({
                                    selector: `${tag}${id}${cls}`,
                                    tagName: tag,
                                    rect: {
                                        left: Math.round(rect.left),
                                        right: Math.round(rect.right),
                                        width: Math.round(rect.width),
                                    },
                                });
                            }
                        });
                    }

                    return {
                        scrollWidth,
                        clientWidth,
                        overflowing: overflowing.slice(0, 10),
                    };
                });

                if (result.scrollWidth > result.clientWidth) {
                    // Highlight overflowing elements with red borders
                    await page.evaluate((overflowSelectors: string[]) => {
                        for (const sel of overflowSelectors) {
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

                        // Add a viewport boundary line
                        const line = document.createElement("div");
                        line.style.cssText = `position:fixed;top:0;right:0;bottom:0;width:3px;z-index:999999;background:red;box-shadow:0 0 10px rgba(255,0,0,0.8);`;
                        document.body.appendChild(line);

                        // Add a label banner at the top
                        const banner = document.createElement("div");
                        banner.textContent = `⚠️ HORIZONTAL OVERFLOW — Page is ${document.documentElement.scrollWidth}px wide (viewport ${document.documentElement.clientWidth}px)`;
                        banner.style.cssText = "position:fixed;top:0;left:0;right:0;z-index:999999;background:#dc2626;color:white;padding:8px 16px;font-family:monospace;font-size:14px;font-weight:bold;text-align:center;";
                        document.body.prepend(banner);
                    }, result.overflowing.map((o) => o.selector));

                    // Capture the annotated screenshot
                    const safeLabel = viewport.label.replace(/\s+/g, "-").toLowerCase();
                    const filename = `scroll-${safeLabel}-${viewport.width}x${viewport.height}.png`;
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

                    issues.push({
                        viewport: viewport.label,
                        width: viewport.width,
                        height: viewport.height,
                        scrollWidth: result.scrollWidth,
                        pageWidth: result.clientWidth,
                        overflowingElements: result.overflowing,
                        screenshotPath,
                    });

                    console.log(
                        `  📏 Scroll issue: ${viewport.label} — page is ${result.scrollWidth}px wide (viewport ${result.clientWidth}px) (screenshot saved)`
                    );
                }
            } catch (error) {
                console.error(`  ❌ Scroll check failed for ${viewport.label}:`, error);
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
