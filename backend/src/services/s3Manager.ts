import { S3 } from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import { StatusCodes } from "http-status-codes";
import { APIError } from "../errors/APIError.js";
import sharp from "sharp";

/* =========================
   Upload Image to S3
========================= */
export const uploadImageToS3 = async (
    bucketFolder: string,
    file: Buffer,
    mimetype: string,
    originalname?: string
): Promise<{ url: string; key: string }> => {
    try {
        if (!file) {
            throw new APIError(StatusCodes.BAD_REQUEST, "No file provided");
        }

        // --- Image Compression ---
        let finalBuffer = file;
        if (mimetype.startsWith("image/")) {
            try {
                const image = sharp(file);
                if (mimetype === "image/png") {
                    // PNG: Use moderate compression to preserve clarity for diffs
                    finalBuffer = await image.png({ palette: true, compressionLevel: 9, quality: 80 }).toBuffer();
                } else if (mimetype === "image/jpeg" || mimetype === "image/jpg") {
                    // JPEG: 80% quality is usually the sweet spot for file size vs quality
                    finalBuffer = await image.jpeg({ quality: 80, progressive: true }).toBuffer();
                } else if (mimetype === "image/webp") {
                    // WebP: 80% quality for excellent compression
                    finalBuffer = await image.webp({ quality: 80, lossless: false }).toBuffer();
                }
            } catch (compressErr) {
                console.warn("Compression failed, using original buffer:", compressErr);
                finalBuffer = file;
            }
        }

        const endpoint = process.env.S3_END_POINT;
        const region = process.env.AWS_REGION || "blr1";
        const accessKeyId = process.env.AWS_ACCESS_KEY_DO;
        const secretAccessKey = process.env.AWS_SECRET_KEY_DO;
        const bucket = process.env.AWS_BUCKET_NAME;

        if (!accessKeyId || !secretAccessKey || !bucket || !endpoint) {
            console.warn("S3 Configuration is missing keys/endpoint/bucket");
        }

        const s3 = new S3({
            endpoint: endpoint,
            region: region,
            credentials: {
                accessKeyId: accessKeyId || "placeholder",
                secretAccessKey: secretAccessKey || "placeholder",
            },
        });

        if (originalname?.includes("octet-stream")) {
            originalname = "image.jpg";
        }

        const fileKey = `${bucketFolder}/${originalname || `file-${Date.now()}`}`;

        const uploadResult = await new Upload({
            client: s3,
            params: {
                Bucket: bucket || "placeholder",
                Key: fileKey,
                Body: finalBuffer,
                ContentType: mimetype,
                ACL: "public-read",
            },
        }).done();

        const baseUrl = (process.env.Base_URL || `https://${bucket}.blr1.digitaloceanspaces.com`).replace(/\/$/, "");
        const fullUrl = `${baseUrl}/${fileKey}`;

        return {
            url: fullUrl,
            key: fileKey
        };
    } catch (error: any) {
        console.error("S3 Upload Error:", error);
        if (error instanceof APIError) throw error;
        throw new APIError(
            StatusCodes.INTERNAL_SERVER_ERROR,
            error.message || "Failed to upload image"
        );
    }
};

/**
 * Downloads a file from S3 to a Buffer (needed for comparison)
 */
export const downloadImageFromS3 = async (key: string): Promise<Buffer> => {
    try {
        const endpoint = process.env.S3_END_POINT;
        const region = process.env.AWS_REGION || "blr1";
        const accessKeyId = process.env.AWS_ACCESS_KEY_DO;
        const secretAccessKey = process.env.AWS_SECRET_KEY_DO;
        const bucket = process.env.AWS_BUCKET_NAME;

        const s3 = new S3({
            endpoint: endpoint,
            region: region,
            credentials: {
                accessKeyId: accessKeyId || "placeholder",
                secretAccessKey: secretAccessKey || "placeholder",
            },
        });

        const response = await s3.getObject({
            Bucket: bucket || "placeholder",
            Key: key,
        });

        const bytes = await response.Body?.transformToByteArray();
        if (!bytes) throw new Error("Empty body from S3");
        
        return Buffer.from(bytes);
    } catch (error: any) {
        console.error("S3 Download Error:", error);
        throw new APIError(
            StatusCodes.INTERNAL_SERVER_ERROR,
            error.message || "Failed to download image"
        );
    }
};

/**
 * Checks if a file exists in S3
 */
export const checkFileExistsInS3 = async (key: string): Promise<boolean> => {
    try {
        const endpoint = process.env.S3_END_POINT;
        const region = process.env.AWS_REGION || "blr1";
        const accessKeyId = process.env.AWS_ACCESS_KEY_DO;
        const secretAccessKey = process.env.AWS_SECRET_KEY_DO;
        const bucket = process.env.AWS_BUCKET_NAME;

        const s3 = new S3({
            endpoint: endpoint,
            region: region,
            credentials: {
                accessKeyId: accessKeyId || "placeholder",
                secretAccessKey: secretAccessKey || "placeholder",
            },
        });

        await s3.headObject({
            Bucket: bucket || "placeholder",
            Key: key,
        });

        return true;
    } catch (error: any) {
        if (error.name === "NotFound" || error.$metadata?.httpStatusCode === 404) {
            return false;
        }
        console.error("S3 Exists Check Error:", error);
        return false;
    }
};

/**
 * Deletes a file from S3
 */
export const deleteFileFromS3 = async (key: string): Promise<void> => {
    try {
        const endpoint = process.env.S3_END_POINT;
        const region = process.env.AWS_REGION || "blr1";
        const accessKeyId = process.env.AWS_ACCESS_KEY_DO;
        const secretAccessKey = process.env.AWS_SECRET_KEY_DO;
        const bucket = process.env.AWS_BUCKET_NAME;

        const s3 = new S3({
            endpoint: endpoint,
            region: region,
            credentials: {
                accessKeyId: accessKeyId || "placeholder",
                secretAccessKey: secretAccessKey || "placeholder",
            },
        });

        await s3.deleteObject({
            Bucket: bucket || "placeholder",
            Key: key,
        });
    } catch (error: any) {
        console.error("S3 Delete Error:", error);
        throw new APIError(
            StatusCodes.INTERNAL_SERVER_ERROR,
            error.message || "Failed to delete image"
        );
    }
};
