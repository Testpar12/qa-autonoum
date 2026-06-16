import { chromium } from "playwright";
import { handleShopifyPassword } from "../helpers/shopifyAuth.js";

export interface BrokenLinkResult {
    url: string;
    text: string;
    status: number | null;
    error?: string;
}

export interface ConsoleErrorResult {
    type: string;
    text: string;
    url?: string;
    lineNumber?: number;
}

export interface FormCheckResult {
    formSelector: string;
    action: string;
    method: string;
    fields: Array<{ name: string; type: string; required: boolean }>;
    hasSubmit: boolean;
}

/**
 * Checks all links on a page for broken or unreachable URLs.
 * Reports 4xx, 5xx, timeout, and network errors.
 */
export async function checkBrokenLinks(
    url: string,
    timeout = 10000,
    sitePassword?: string,
    waitUntil: "networkidle" | "load" | "domcontentloaded" = "domcontentloaded",
    blockThirdPartyResources = true
): Promise<BrokenLinkResult[]> {
    const results: BrokenLinkResult[] = [];
    const browser = await chromium.launch({ headless: true });

    try {
        const page = await browser.newPage();
        
        // Setup resource blocking if enabled
        if (blockThirdPartyResources) {
            await setupResourceBlocking(page);
        }

        await page.goto(url, { waitUntil, timeout: 60000 });

        // Handle Shopify password if needed
        if (sitePassword) {
            await handleShopifyPassword(page, sitePassword);
        }

        // Collect all links
        const links = await page.evaluate(() => {
            const anchors = document.querySelectorAll("a[href]");
            const collected: Array<{ href: string; text: string }> = [];
            const seen = new Set<string>();

            anchors.forEach((a) => {
                const href = (a as HTMLAnchorElement).href;
                const text = (a.textContent || "").trim().substring(0, 50);

                // Skip non-http links, anchors, javascript:
                if (
                    href &&
                    href.startsWith("http") &&
                    !seen.has(href)
                ) {
                    seen.add(href);
                    collected.push({ href, text });
                }
            });

            return collected.slice(0, 50); // Cap at 50 links
        });

        console.log(`  🔗 Checking ${links.length} links...`);

        // Check each link with a HEAD request
        for (const link of links) {
            try {
                const response = await page.request.head(link.href, {
                    timeout,
                    ignoreHTTPSErrors: true,
                });

                if (response.status() >= 400) {
                    results.push({
                        url: link.href,
                        text: link.text,
                        status: response.status(),
                    });
                }
            } catch (error) {
                results.push({
                    url: link.href,
                    text: link.text,
                    status: null,
                    error: (error as Error).message.substring(0, 100),
                });
            }
        }

        if (results.length > 0) {
            console.log(`  🔗 Found ${results.length} broken links`);
        }
    } catch (error) {
        console.error("  ❌ Link check failed:", error);
    } finally {
        await browser.close();
    }

    return results;
}

/**
 * Captures JavaScript console errors from page load.
 */
export async function captureConsoleErrors(
    url: string,
    sitePassword?: string,
    waitUntil: "networkidle" | "load" | "domcontentloaded" = "domcontentloaded",
    blockThirdPartyResources = true
): Promise<ConsoleErrorResult[]> {
    const errors: ConsoleErrorResult[] = [];
    const browser = await chromium.launch({ headless: true });

    try {
        const page = await browser.newPage();

        // Listen for console events
        page.on("console", (msg) => {
            if (msg.type() === "error") {
                const text = msg.text();
                // Ignore recurring Shopify noise
                if (
                    text.includes("web-pixel-sandbox") ||
                    text.includes("Content Security Policy") ||
                    text.includes("ERR_BLOCKED_BY_CLIENT") ||
                    text.includes("the server responded with a status of 4") // 4xx resources often noisy
                ) {
                    return;
                }

                errors.push({
                    type: "console-error",
                    text: text.substring(0, 200),
                    url: msg.location()?.url,
                    lineNumber: msg.location()?.lineNumber,
                });
            }
        });

        // Listen for page errors (uncaught exceptions)
        page.on("pageerror", (error) => {
            errors.push({
                type: "page-error",
                text: error.message.substring(0, 200),
            });
        });

        // Setup resource blocking if enabled
        if (blockThirdPartyResources) {
            await setupResourceBlocking(page);
        }

        await page.goto(url, { waitUntil, timeout: 60000 });

        // Handle Shopify password if needed
        if (sitePassword) {
            await handleShopifyPassword(page, sitePassword);
        }

        await page.waitForTimeout(2000); // Wait for any delayed JS

        if (errors.length > 0) {
            console.log(`  ⚠️ Found ${errors.length} console errors`);
        }
    } catch (error) {
        console.error("  ❌ Console error capture failed:", error);
    } finally {
        await browser.close();
    }

    return errors;
}

/**
 * Inspects forms on the page for accessibility and basic structure.
 */
export async function inspectForms(
    url: string, 
    sitePassword?: string,
    waitUntil: "networkidle" | "load" | "domcontentloaded" = "domcontentloaded",
    blockThirdPartyResources = true
): Promise<FormCheckResult[]> {
    const browser = await chromium.launch({ headless: true });
    const results: FormCheckResult[] = [];

    try {
        const page = await browser.newPage();
        
        // Setup resource blocking if enabled
        if (blockThirdPartyResources) {
            await setupResourceBlocking(page);
        }

        await page.goto(url, { waitUntil, timeout: 60000 });

        // Handle Shopify password if needed
        if (sitePassword) {
            await handleShopifyPassword(page, sitePassword);
        }

        const forms = await page.evaluate(() => {
            const formElements = document.querySelectorAll("form");
            const collected: Array<{
                formSelector: string;
                action: string;
                method: string;
                fields: Array<{ name: string; type: string; required: boolean }>;
                hasSubmit: boolean;
            }> = [];

            formElements.forEach((form, index) => {
                const id = form.id ? `#${form.id}` : "";
                const cls = form.className
                    ? `.${String(form.className).split(" ")[0]}`
                    : "";

                const inputs = form.querySelectorAll(
                    "input, select, textarea"
                );
                const fields: Array<{
                    name: string;
                    type: string;
                    required: boolean;
                }> = [];
                inputs.forEach((input) => {
                    fields.push({
                        name:
                            (input as HTMLInputElement).name ||
                            (input as HTMLInputElement).id ||
                            "unnamed",
                        type: (input as HTMLInputElement).type || input.tagName.toLowerCase(),
                        required: (input as HTMLInputElement).required,
                    });
                });

                const hasSubmit = !!form.querySelector(
                    "button[type='submit'], input[type='submit'], button:not([type])"
                );

                collected.push({
                    formSelector: `form${id}${cls}` || `form:nth-of-type(${index + 1})`,
                    action: form.action || "none",
                    method: (form.method || "GET").toUpperCase(),
                    fields,
                    hasSubmit,
                });
            });

            return collected;
        });

        results.push(...forms);

        if (forms.length > 0) {
            console.log(`  📝 Found ${forms.length} forms`);
        }
    } catch (error) {
        console.error("  ❌ Form inspection failed:", error);
    } finally {
        await browser.close();
    }

    return results;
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
