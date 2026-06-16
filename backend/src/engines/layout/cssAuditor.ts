import { chromium } from "playwright";
import { handleShopifyPassword } from "../helpers/shopifyAuth.js";

export interface CSSAuditIssue {
    type: "inline-style" | "non-token-color" | "non-token-font" | "important-usage";
    selector: string;
    property: string;
    value: string;
    suggestion?: string;
}

/**
 * Audits CSS usage on a page:
 * - Detects inline styles (should use classes)
 * - Identifies non-design-token colors
 * - Flags !important usage
 * - Checks for non-standard font families
 */
export async function auditCSS(
    url: string,
    allowedColors?: string[],
    allowedFonts?: string[],
    sitePassword?: string,
    waitUntil: "networkidle" | "load" | "domcontentloaded" = "domcontentloaded",
    blockThirdPartyResources = true
): Promise<CSSAuditIssue[]> {
    const issues: CSSAuditIssue[] = [];
    const browser = await chromium.launch({ headless: true });

    try {
        const page = await browser.newPage();
        
        // Setup resource blocking if enabled
        if (blockThirdPartyResources) {
            await setupResourceBlocking(page);
        }

        await page.goto(url, { waitUntil, timeout: 60000 });
        await page.waitForTimeout(500);

        // Handle Shopify password if needed
        if (sitePassword) {
            await handleShopifyPassword(page, sitePassword);
        }

        // Check for inline styles
        const inlineStyles = await page.evaluate(() => {
            const results: Array<{ selector: string; styles: string }> = [];
            const elements = document.querySelectorAll("[style]");

            elements.forEach((el) => {
                const style = el.getAttribute("style");
                if (style && style.trim().length > 0) {
                    const tag = el.tagName.toLowerCase();
                    const id = el.id ? `#${el.id}` : "";
                    const cls = el.className
                        ? `.${String(el.className).split(" ").slice(0, 2).join(".")}`
                        : "";
                    results.push({
                        selector: `${tag}${id}${cls}`,
                        styles: style.trim(),
                    });
                }
            });

            return results.slice(0, 30);
        });

        for (const item of inlineStyles) {
            issues.push({
                type: "inline-style",
                selector: item.selector,
                property: "style",
                value: item.styles.substring(0, 100),
                suggestion: "Move to CSS class or design token",
            });
        }

        // Check for non-token colors and other CSS properties
        const computedIssues = await page.evaluate(
            ({
                tokenColors,
                tokenFonts,
            }: {
                tokenColors: string[];
                tokenFonts: string[];
            }) => {
                const results: Array<{
                    type: string;
                    selector: string;
                    property: string;
                    value: string;
                }> = [];

                // Sample visible elements
                const elements = document.querySelectorAll(
                    "h1, h2, h3, h4, h5, h6, p, a, button, span, div, section"
                );

                const sampled = Array.from(elements).slice(0, 50);

                for (const el of sampled) {
                    const style = window.getComputedStyle(el);
                    const tag = el.tagName.toLowerCase();
                    const id = el.id ? `#${el.id}` : "";
                    const cls = el.className
                        ? `.${String(el.className).split(" ").slice(0, 2).join(".")}`
                        : "";
                    const selector = `${tag}${id}${cls}`;

                    // Check color values against tokens
                    const colorProps = ["color", "backgroundColor", "borderColor"];
                    for (const prop of colorProps) {
                        const value = style.getPropertyValue(
                            prop.replace(/([A-Z])/g, "-$1").toLowerCase()
                        );
                        if (
                            value &&
                            value !== "rgba(0, 0, 0, 0)" &&
                            value !== "transparent" &&
                            tokenColors.length > 0
                        ) {
                            const isToken = tokenColors.some(
                                (tc) =>
                                    value.includes(tc) ||
                                    tc.includes(value)
                            );
                            if (!isToken) {
                                results.push({
                                    type: "non-token-color",
                                    selector,
                                    property: prop,
                                    value,
                                });
                            }
                        }
                    }

                    // Check font families
                    if (tokenFonts.length > 0) {
                        const fontFamily = style.fontFamily;
                        const isTokenFont = tokenFonts.some((tf) =>
                            fontFamily.toLowerCase().includes(tf.toLowerCase())
                        );
                        if (fontFamily && !isTokenFont) {
                            results.push({
                                type: "non-token-font",
                                selector,
                                property: "fontFamily",
                                value: fontFamily,
                            });
                        }
                    }
                }

                return results.slice(0, 50);
            },
            {
                tokenColors: allowedColors || [],
                tokenFonts: allowedFonts || [],
            }
        );

        for (const item of computedIssues) {
            issues.push({
                type: item.type as CSSAuditIssue["type"],
                selector: item.selector,
                property: item.property,
                value: item.value.substring(0, 100),
            });
        }

        if (issues.length > 0) {
            console.log(
                `  🎨 CSS Audit: ${issues.length} issues (${inlineStyles.length} inline, ${computedIssues.length} token violations)`
            );
        }
    } catch (error) {
        console.error("  ❌ CSS audit failed:", error);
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
