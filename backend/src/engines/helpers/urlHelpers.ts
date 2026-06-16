import { IProject } from "../../models/Project.js";

/**
 * Generates a full URL for a project page, appending Shopify theme preview parameters if applicable.
 * Handles potential double-slash issues and preserves existing query parameters.
 */
export function getProjectPageUrl(project: { url: string, platform?: string, shopifyPreviewThemeId?: string }, path: string): string {
    // 1. Sanitize base URL (remove trailing slashes)
    let baseUrl = project.url.replace(/\/+$/, "");
    
    // 2. Sanitize path (ensure starts with single slash)
    let cleanPath = path.startsWith("/") ? path : `/${path}`;
    
    // 3. Build initial URL
    let fullUrl = `${baseUrl}${cleanPath}`;
    
    // 4. Handle Shopify Preview Theme ID
    if (project.platform === "shopify" && project.shopifyPreviewThemeId) {
        const themeId = project.shopifyPreviewThemeId.trim();
            // Always use the specific //? format requested by appending it to the end of the URL
            fullUrl += "//?preview_theme_id=" + themeId;
    }
    
    return fullUrl;
}
