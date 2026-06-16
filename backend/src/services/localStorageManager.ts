import fs from "fs/promises";
import path from "path";
import sharp from "sharp";
import { config } from "../config/index.js";
import { APIError } from "../errors/APIError.js";
import { StatusCodes } from "http-status-codes";

/**
 * Saves a file to the local filesystem
 */
export const uploadImageToLocal = async (
    targetFolder: string,
    file: Buffer,
    mimetype: string,
    originalname?: string
): Promise<{ url: string; key: string }> => {
    try {
        if (!file) {
            throw new APIError(StatusCodes.BAD_REQUEST, "No file provided");
        }

        // --- Image Compression (Mirroring S3 logic) ---
        let finalBuffer = file;
        if (mimetype.startsWith("image/")) {
            try {
                const image = sharp(file);
                if (mimetype === "image/png") {
                    finalBuffer = await image.png({ palette: true, compressionLevel: 9, quality: 80 }).toBuffer();
                } else if (mimetype === "image/jpeg" || mimetype === "image/jpg") {
                    finalBuffer = await image.jpeg({ quality: 80, progressive: true }).toBuffer();
                } else if (mimetype === "image/webp") {
                    finalBuffer = await image.webp({ quality: 80, lossless: false }).toBuffer();
                }
            } catch (compressErr) {
                console.warn("Compression failed, using original buffer:", compressErr);
                finalBuffer = file;
            }
        }

        const artifactsDir = config.artifactsDir || "./artifacts";
        const fullDir = path.join(process.cwd(), artifactsDir, targetFolder);
        
        // Ensure directory exists
        await fs.mkdir(fullDir, { recursive: true });

        const filename = originalname || `file-${Date.now()}`;
        const filePath = path.join(fullDir, filename);
        
        // Key is the relative path from the artifacts directory
        const relativeKey = path.join(targetFolder, filename).replace(/\\/g, "/");

        await fs.writeFile(filePath, finalBuffer);

        const baseUrl = (process.env.Base_URL || `http://localhost:${config.port}`).replace(/\/$/, "");
        const fullUrl = `${baseUrl}/artifacts/${relativeKey}`;

        return {
            url: fullUrl,
            key: relativeKey
        };
    } catch (error: any) {
        console.error("Local Upload Error:", error);
        if (error instanceof APIError) throw error;
        throw new APIError(
            StatusCodes.INTERNAL_SERVER_ERROR,
            error.message || "Failed to upload image locally"
        );
    }
};

/**
 * Reads a file from local filesystem
 */
export const downloadImageFromLocal = async (key: string): Promise<Buffer> => {
    try {
        const artifactsDir = config.artifactsDir || "./artifacts";
        const filePath = path.join(process.cwd(), artifactsDir, key);
        return await fs.readFile(filePath);
    } catch (error: any) {
        console.error("Local Read Error:", error);
        throw new APIError(
            StatusCodes.NOT_FOUND,
            "File not found on local storage"
        );
    }
};

/**
 * Checks if a file exists locally
 */
export const checkFileExistsLocally = async (key: string): Promise<boolean> => {
    try {
        const artifactsDir = config.artifactsDir || "./artifacts";
        const filePath = path.join(process.cwd(), artifactsDir, key);
        await fs.access(filePath);
        return true;
    } catch {
        return false;
    }
};

/**
 * Deletes a file locally
 */
export const deleteFileLocally = async (key: string): Promise<void> => {
    try {
        const artifactsDir = config.artifactsDir || "./artifacts";
        const filePath = path.join(process.cwd(), artifactsDir, key);
        await fs.unlink(filePath);
    } catch (error: any) {
        console.error("Local Delete Error:", error);
        // If file doesn't exist, we consider it "deleted"
        if (error.code !== "ENOENT") {
            throw new APIError(
                StatusCodes.INTERNAL_SERVER_ERROR,
                "Failed to delete file locally"
            );
        }
    }
};
