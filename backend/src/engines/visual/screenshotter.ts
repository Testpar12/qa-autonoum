import { chromium, type Browser, type Page } from "playwright";
import { artifactManager } from "../../services/artifactManager.js";
import type { IViewportConfig, IMaskConfig } from "../../models/Project.js";
import { handleShopifyPassword } from "../helpers/shopifyAuth.js";
import { preparePageForScreenshot } from "../helpers/playwrightCaptureHelpers.js";

export interface ScreenshotOptions {
    url: string;
    projectId: string;
    runId: string;
    viewports: IViewportConfig[];
    masks?: IMaskConfig[];
    isBaseline?: boolean;
    waitForNetworkIdle?: boolean;
    waitUntil?: "networkidle" | "load" | "domcontentloaded";
    blockThirdPartyResources?: boolean;
    sitePassword?: string;
    platform?: "generic" | "shopify";
    pagePath?: string;
}

export interface ScreenshotResult {
    viewport: string;
    filename: string;
    relativePath: string;
    width: number;
    height: number;
}

/**
 * Captures full-page screenshots at multiple viewports using Playwright.
 */
export async function captureScreenshots(
    options: ScreenshotOptions
): Promise<ScreenshotResult[]> {
    const {
        url,
        projectId,
        runId,
        viewports,
        masks = [],
        isBaseline = false,
        waitUntil = "networkidle",
        blockThirdPartyResources = true,
        sitePassword,
        platform = "generic",
        pagePath,
    } = options;

    const results: ScreenshotResult[] = [];
    let browser: Browser | null = null;

    try {
        browser = await chromium.launch({ headless: true });

        for (const viewport of viewports) {
            // Check if aborted before starting each viewport
            const currentRun = await (await import("../../models/TestRun.js")).TestRun.findById(runId).select("status");
            if (currentRun?.status === "aborted") {
                console.log(`\n🛑 Screenshotting aborted for viewport ${viewport.label}.`);
                throw new Error("RUN_ABORTED");
            }

            const context = await browser.newContext({
                viewport: { width: viewport.width, height: viewport.height },
                deviceScaleFactor: 1,
            });

            const page = await context.newPage();
            
            // Setup resource blocking if enabled
            if (blockThirdPartyResources) {
                await setupResourceBlocking(page);
            }

            try {
                // Navigate to URL
                await page.goto(url, {
                    waitUntil: waitUntil,
                    timeout: 60000,
                });

                // Wait a bit for initial content
                await page.waitForTimeout(1000);

                // Handle Shopify password if needed
                if (platform === "shopify" && sitePassword) {
                    await handleShopifyPassword(page, sitePassword);
                }

                // Prepare page: scroll to trigger all animations, then settle
                // For regression (non-baseline): also disable CSS animations for pixel-perfect consistency
                await preparePageForScreenshot(page, { disableAnimations: !isBaseline });


                // Apply masks — hide dynamic elements before screenshot
                if (masks.length > 0) {
                    await applyMasks(page, masks);
                }

                // Generate filename
                const safeLabel = viewport.label.replace(/\s+/g, "-").toLowerCase();
                const filename = `${safeLabel}-${viewport.width}x${viewport.height}.png`;

                // Capture screenshot
                const buffer = await page.screenshot({
                    fullPage: true,
                    type: "png",
                });

                // Save to appropriate location
                let relativePath: string;
                if (isBaseline) {
                    relativePath = await artifactManager.saveBaseline(
                        projectId,
                        filename,
                        buffer,
                        pagePath
                    );
                } else {
                    relativePath = await artifactManager.saveScreenshot(
                        projectId,
                        runId,
                        filename,
                        buffer,
                        pagePath
                    );
                }

                results.push({
                    viewport: viewport.label,
                    filename,
                    relativePath,
                    width: viewport.width,
                    height: viewport.height,
                });

                console.log(
                    `  📸 Captured: ${viewport.label} (${viewport.width}x${viewport.height})`
                );
            } catch (error) {
                console.error(`  ❌ Failed: ${viewport.label}:`, error);
            } finally {
                await context.close();
            }
        }
    } finally {
        if (browser) await browser.close();
    }

    return results;
}

/**
 * Apply CSS masks to hide dynamic elements before screenshot.
 * Paints elements with a solid gray block so they don't affect diff.
 */
async function applyMasks(page: Page, masks: IMaskConfig[]): Promise<void> {
    for (const mask of masks) {
        try {
            await page.$$eval(mask.selector, (elements) => {
                elements.forEach((el) => {
                    (el as any).style.visibility = "hidden";
                    (el as any).style.background = "#808080";
                });
            });
        } catch {
            // Selector might not exist on this page — skip silently
        }
    }
}

/**
 * Blocks common analytics, tracking, and noisy social widgets 
 * to speed up load times and ensure stable visual state.
 */
async function setupResourceBlocking(page: Page): Promise<void> {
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
        "*customer.io*",
        "*.doubleclick.net*",
        "*.amazon-adsystem.com*",
        "*snapchat.com*",
        "*pinterest.com*",
        "*tiktok.com*"
    ];

    await page.route("**/*", (route) => {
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
