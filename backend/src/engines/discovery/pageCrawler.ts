import { chromium, type Page } from "playwright";
import { handleShopifyPassword } from "../helpers/shopifyAuth.js";
import { getProjectPageUrl } from "../helpers/urlHelpers.js";

export interface CrawlResult {
    path: string;
    label: string;
}

/**
 * Crawls a website's homepage to discover internal page links.
 * Uses Playwright to render the page (handles JS-rendered content).
 * Handles Shopify password-protected storefronts.
 */
export async function crawlPages(options: {
    baseUrl: string;
    isPasswordProtected?: boolean;
    sitePassword?: string;
    maxPages?: number;
    waitUntil?: "networkidle" | "load" | "domcontentloaded";
    blockThirdPartyResources?: boolean;
    platform?: "generic" | "shopify";
    shopifyPreviewThemeId?: string;
}): Promise<CrawlResult[]> {
    const {
        baseUrl,
        isPasswordProtected = false,
        sitePassword = "",
        maxPages = 50,
        waitUntil = "domcontentloaded",
        blockThirdPartyResources = true,
        platform = "generic",
        shopifyPreviewThemeId = "",
    } = options;

    console.log(`🕷️ Crawling pages on: ${baseUrl}`);

    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        ignoreHTTPSErrors: true,
    });
    const page = await context.newPage();

    try {
        // Setup resource blocking if enabled
        if (blockThirdPartyResources) {
            await setupResourceBlocking(page);
        }

        // Navigate to the base URL using theme preview ID if applicable
        const targetUrl = getProjectPageUrl({ url: baseUrl, platform, shopifyPreviewThemeId }, "/");
        await page.goto(targetUrl, {
            waitUntil: waitUntil,
            timeout: 30000,
        });

        // Handle password protection
        if (isPasswordProtected && sitePassword) {
            await handleShopifyPassword(page, sitePassword);
        }

        // Wait for content to render
        await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => { });
        await page.waitForTimeout(2000);

        // Extract all internal links
        const links = await extractInternalLinks(page, baseUrl);

        console.log(`  🔗 Found ${links.length} internal pages`);

        // Limit results
        const limited = links.slice(0, maxPages);

        return limited;
    } catch (error) {
        console.error("❌ Crawl failed:", error);
        return [{ path: "/", label: "Home" }];
    } finally {
        await browser.close();
    }
}

/**
 * Extract and normalize all internal links from the page.
 */
async function extractInternalLinks(
    page: Page,
    baseUrl: string
): Promise<CrawlResult[]> {
    const baseOrigin = new URL(baseUrl).origin;

    const rawLinks: string[] = await page.evaluate((origin: string) => {
        const anchors = document.querySelectorAll("a[href]");
        const hrefs: string[] = [];

        anchors.forEach((a) => {
            const href = (a as HTMLAnchorElement).href;
            if (!href) return;

            try {
                const url = new URL(href);
                // Only internal links
                if (url.origin === origin) {
                    hrefs.push(url.pathname);
                }
            } catch {
                // Relative URLs are already caught by href resolution
            }
        });

        return hrefs;
    }, baseOrigin);

    // Normalize and deduplicate
    const seen = new Set<string>();
    const results: CrawlResult[] = [];

    // Always include homepage first
    seen.add("/");
    results.push({ path: "/", label: "Home" });

    for (const rawPath of rawLinks) {
        const normalized = normalizePath(rawPath);
        if (!normalized || seen.has(normalized)) continue;

        // Skip non-page paths
        if (shouldSkipPath(normalized)) continue;

        seen.add(normalized);
        results.push({
            path: normalized,
            label: pathToLabel(normalized),
        });
    }

    return results;
}

/**
 * Normalize a URL path: remove trailing slash, lowercase, strip fragments/params.
 */
function normalizePath(p: string): string {
    // Remove query and hash
    let clean = p.split("?")[0].split("#")[0];
    // Remove trailing slash (except root)
    if (clean.length > 1 && clean.endsWith("/")) {
        clean = clean.slice(0, -1);
    }
    return clean;
}

/**
 * Skip non-page paths (assets, admin, etc.)
 */
function shouldSkipPath(p: string): boolean {
    const skipPatterns = [
        /^\/(cdn|assets|admin|checkout|cart|account)\b/i,
        /\.(js|css|png|jpg|jpeg|gif|svg|ico|webp|woff|woff2|ttf|eot|map|json)$/i,
        /^\/password$/i,
        /^\/policies\//i,
        /^\/#/,
    ];
    return skipPatterns.some((re) => re.test(p));
}

/**
 * Convert a URL path into a human-readable label.
 * e.g. "/collections/gold-rings" → "Gold Rings"
 */
function pathToLabel(p: string): string {
    const parts = p.split("/").filter(Boolean);
    if (parts.length === 0) return "Home";

    // Take the last segment and humanize it
    const lastSegment = parts[parts.length - 1];
    return lastSegment
        .replace(/[-_]/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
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
