import sharp from "sharp";
import pixelmatch from "pixelmatch";
import { artifactManager } from "../../services/artifactManager.js";
import { config } from "../../config/index.js";

export interface ComparisonOptions {
    projectId: string;
    runId: string;
    baselineKeyOrUrl: string;
    currentKeyOrUrl: string;
    viewport: string;
    threshold?: number; // Pixelmatch threshold (0-1), default from config
    pagePath?: string;  // Page path for multi-page support
}

export interface ComparisonResult {
    baselinePath: string;
    currentPath: string;
    diffPath: string;
    mismatchPercent: number;
    mismatchPixels: number;
    totalPixels: number;
    severity: "pass" | "warning" | "critical";
    viewport: string;
}

/**
 * Compare a current screenshot against its baseline using Pixelmatch.
 * Generates a diff image highlighting changed pixels in red.
 */
export async function compareScreenshots(
    options: ComparisonOptions
): Promise<ComparisonResult> {
    const {
        projectId,
        runId,
        baselineKeyOrUrl,
        currentKeyOrUrl,
        viewport,
        threshold = config.diff.pixelmatchThreshold,
        pagePath,
    } = options;

    // Read images using sharp (supports WebP, PNG, JPEG)
    const baselineBuffer = await artifactManager.readFile(baselineKeyOrUrl);
    const currentBuffer = await artifactManager.readFile(currentKeyOrUrl);

    // Get metadata to determine target dimensions
    const baselineMeta = await sharp(baselineBuffer).metadata();
    const currentMeta = await sharp(currentBuffer).metadata();

    const width = Math.max(baselineMeta.width || 0, currentMeta.width || 0);
    const height = Math.max(baselineMeta.height || 0, currentMeta.height || 0);

    if (width === 0 || height === 0) {
        throw new Error("Invalid image dimensions for comparison");
    }

    // Normalize images (resize/pad to same size) and get raw pixels
    const baselinePixels = await sharp(baselineBuffer)
        .ensureAlpha()
        .resize({
            width,
            height,
            fit: "contain",
            position: "left top",
            background: { r: 0, g: 0, b: 0, alpha: 0 }
        })
        .raw()
        .toBuffer();

    const currentPixels = await sharp(currentBuffer)
        .ensureAlpha()
        .resize({
            width,
            height,
            fit: "contain",
            position: "left top",
            background: { r: 0, g: 0, b: 0, alpha: 0 }
        })
        .raw()
        .toBuffer();

    // Create buffer for diff image
    const diffData = Buffer.alloc(width * height * 4);

    // Run pixelmatch
    const mismatchPixels = pixelmatch(
        baselinePixels,
        currentPixels,
        diffData,
        width,
        height,
        {
            threshold,
            includeAA: false, // Ignore anti-aliasing differences
            alpha: 0.3,
        }
    );

    const totalPixels = width * height;
    const mismatchPercent = (mismatchPixels / totalPixels) * 100;

    // Save diff image as PNG (or WebP, artifactManager handles conversion)
    const currentBaseName = currentKeyOrUrl.split("/").pop() || "unknown.png";
    const diffFilename = `diff-${currentBaseName.replace(/\.(webp|png|jpg|jpeg)$/i, "")}.png`;
    
    // Convert raw diff data back to image format
    const diffBuffer = await sharp(diffData, {
        raw: {
            width,
            height,
            channels: 4
        }
    })
    .png()
    .toBuffer();

    const diffUrl = await artifactManager.saveScreenshot(
        projectId,
        runId,
        diffFilename,
        diffBuffer,
        pagePath
    );

    // Classify severity
    const severity = classifySeverity(mismatchPercent);

    console.log(
        `  🔍 Diff: ${mismatchPercent.toFixed(2)}% mismatch (${severity})`
    );

    return {
        baselinePath: baselineKeyOrUrl,
        currentPath: currentKeyOrUrl,
        diffPath: diffUrl,
        mismatchPercent,
        mismatchPixels,
        totalPixels,
        severity,
        viewport,
    };
}

/**
 * Classify mismatch severity based on configurable thresholds.
 */
function classifySeverity(
    mismatchPercent: number
): "pass" | "warning" | "critical" {
    if (mismatchPercent < config.diff.passBand) return "pass";
    if (mismatchPercent < config.diff.warningBand) return "warning";
    return "critical";
}
