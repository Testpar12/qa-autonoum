import { uploadImageToLocal, downloadImageFromLocal, deleteFileLocally, checkFileExistsLocally } from "./localStorageManager.js";

/**
 * Convert a page path to a safe directory slug.
 * "/" → "_home", "/collections" → "collections", "/products/gold-ring" → "products--gold-ring"
 */
function pagePathToSlug(pagePath: string): string {
    if (!pagePath || pagePath === "/") return "_home";
    return pagePath
        .replace(/^\//, "")      // remove leading slash
        .replace(/\/$/, "")      // remove trailing slash
        .replace(/\//g, "--")    // sub-paths use --
        .replace(/[^a-zA-Z0-9\-_]/g, "_"); // sanitize
}

/**
 * Manages artifact file storage (screenshots, diffs) – LOCAL STORAGE
 */
export class ArtifactManager {
    /**
     * Helper to get local folder for a page-scoped run
     */
    private getRunFolder(projectId: string, runId: string, pagePath?: string): string {
        const slug = pagePath ? pagePathToSlug(pagePath) : "";
        return slug 
            ? `projects/${projectId}/runs/${runId}/${slug}`
            : `projects/${projectId}/runs/${runId}`;
    }

    /**
     * Helper to get local folder for baselines
     */
    private getBaselineFolder(projectId: string, pagePath?: string): string {
        const slug = pagePath ? pagePathToSlug(pagePath) : "";
        return slug
            ? `projects/${projectId}/baselines/${slug}`
            : `projects/${projectId}/baselines`;
    }

    /**
     * Helper to get relative path (key) for a baseline.
     * Automatically converts .png/.jpg/.jpeg to .webp to match storage format.
     */
    getBaselineKey(projectId: string, filename: string, pagePath?: string): string {
        const folder = this.getBaselineFolder(projectId, pagePath);
        const webpFilename = filename.replace(/\.(png|jpg|jpeg)$/i, "") + ".webp";
        return `${folder}/${webpFilename}`;
    }

    /**
     * Helper to get absolute URL for a baseline
     */
    getBaselineUrl(projectId: string, filename: string, pagePath?: string): string {
        const key = this.getBaselineKey(projectId, filename, pagePath);
        const baseUrl = (process.env.Base_URL || "http://localhost:4000").replace(/\/$/, "");
        return `${baseUrl}/artifacts/${key}`;
    }

    /**
     * Save a screenshot locally. Returns absolute URL.
     */
    async saveScreenshot(
        projectId: string,
        runId: string,
        filename: string,
        buffer: Buffer,
        pagePath?: string
    ): Promise<string> {
        const folder = this.getRunFolder(projectId, runId, pagePath);
        const webpFilename = filename.replace(/\.(png|jpg|jpeg)$/i, "") + ".webp";
        const { url } = await uploadImageToLocal(folder, buffer, "image/webp", webpFilename);
        return url;
    }

    /**
     * Save a baseline screenshot locally. Returns absolute URL.
     */
    async saveBaseline(
        projectId: string,
        filename: string,
        buffer: Buffer,
        pagePath?: string
    ): Promise<string> {
        const folder = this.getBaselineFolder(projectId, pagePath);
        const webpFilename = filename.replace(/\.(png|jpg|jpeg)$/i, "") + ".webp";
        const { url } = await uploadImageToLocal(folder, buffer, "image/webp", webpFilename);
        return url;
    }

    /**
     * Save a manual issue image locally. Returns absolute URL.
     */
    async saveManualImage(
        projectId: string,
        filename: string,
        buffer: Buffer
    ): Promise<string> {
        const folder = `projects/${projectId}/manual`;
        const webpFilename = filename.replace(/\.(png|jpg|jpeg)$/i, "") + ".webp";
        const { url } = await uploadImageToLocal(folder, buffer, "image/webp", webpFilename);
        return url;
    }

    /**
     * Read a file from local storage
     */
    async readFile(keyOrUrl: string): Promise<Buffer> {
        let key = keyOrUrl;
        if (keyOrUrl.startsWith("http")) {
            try {
                const url = new URL(keyOrUrl);
                // Key is the pathname after /artifacts/
                key = url.pathname.replace(/^\/artifacts\//, "").replace(/^\//, "");
            } catch (err) {
                console.warn("Failed to parse URL in readFile, using raw string:", keyOrUrl);
            }
        }
        return downloadImageFromLocal(key);
    }

    /**
     * Check if a baseline exists locally.
     */
    async hasBaseline(projectId: string, filename: string, pagePath?: string): Promise<boolean> {
        const key = this.getBaselineKey(projectId, filename, pagePath);
        return checkFileExistsLocally(key);
    }

    /**
     * Deletes a baseline locally.
     */
    async deleteBaseline(projectId: string, filename: string, pagePath?: string): Promise<void> {
        const key = this.getBaselineKey(projectId, filename, pagePath);
        await deleteFileLocally(key);
    }
}

export { pagePathToSlug };
export const artifactManager = new ArtifactManager();
