import type { IMaskConfig } from "../../models/Project.js";

/**
 * Mask configuration management for dynamic elements.
 * 
 * Masks are applied before screenshot capture to hide elements
 * that change between page loads (timestamps, ads, carousels, etc.)
 * 
 * Common mask presets for typical web projects.
 */

export const COMMON_MASKS: Record<string, IMaskConfig[]> = {
    timestamps: [
        { selector: "time", description: "HTML time elements" },
        { selector: "[datetime]", description: "Elements with datetime attr" },
        { selector: ".timestamp", description: "Common timestamp class" },
        { selector: ".date", description: "Common date class" },
    ],
    ads: [
        { selector: "[class*='ad-']", description: "Ad containers" },
        { selector: "[id*='ad-']", description: "Ad elements by ID" },
        { selector: "iframe[src*='ads']", description: "Ad iframes" },
        { selector: ".advertisement", description: "Advertisement class" },
    ],
    carousels: [
        { selector: ".carousel", description: "Carousel containers" },
        { selector: ".slider", description: "Slider containers" },
        { selector: ".swiper", description: "Swiper containers" },
        { selector: "[class*='carousel']", description: "Carousel-like elements" },
    ],
    animations: [
        { selector: ".animated", description: "Animated elements" },
        { selector: "[class*='animate']", description: "Animation classes" },
        { selector: "video", description: "Video elements" },
        { selector: "canvas", description: "Canvas elements" },
    ],
    userContent: [
        { selector: ".avatar", description: "User avatars" },
        { selector: "[class*='profile']", description: "Profile elements" },
        { selector: ".user-content", description: "User-generated content" },
    ],
    shopify: [
        { selector: ".shopify-pc__banner", description: "Shopify preview banner" },
        { selector: ".skip-to-content-link", description: "Skip to content link" },
        { selector: "#preview-bar-iframe", description: "Shopify admin bar" },
        { selector: "iframe[name*='web-pixel']", description: "Shopify web pixels" },
    ],
};

/**
 * Get masks from preset categories.
 */
export function getMasksFromPresets(presets: string[]): IMaskConfig[] {
    const masks: IMaskConfig[] = [];
    for (const preset of presets) {
        if (preset in COMMON_MASKS) {
            masks.push(...COMMON_MASKS[preset]);
        }
    }
    return masks;
}

/**
 * Merge project masks with preset masks, removing duplicates.
 */
export function mergeMasks(
    projectMasks: IMaskConfig[],
    presetMasks: IMaskConfig[]
): IMaskConfig[] {
    const selectorSet = new Set<string>();
    const merged: IMaskConfig[] = [];

    for (const mask of [...projectMasks, ...presetMasks]) {
        if (!selectorSet.has(mask.selector)) {
            selectorSet.add(mask.selector);
            merged.push(mask);
        }
    }

    return merged;
}

/**
 * Validate that CSS selectors are well-formed.
 * Returns invalid selectors.
 */
export function validateSelectors(masks: IMaskConfig[]): string[] {
    const invalid: string[] = [];
    for (const mask of masks) {
        // Basic validation for Node.js environment
        if (!mask.selector.trim() || mask.selector.includes("{{")) {
            invalid.push(mask.selector);
        }
    }
    return invalid;
}
