import { Router, Request, Response } from "express";
import multer from "multer";
import path from "path";
import { PNG } from "pngjs";
import { Project } from "../models/Project.js";
import { artifactManager } from "../services/artifactManager.js";

const router = Router();

// Configure multer for memory storage (we'll save files manually)
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
    fileFilter: (_req, file, cb) => {
        const allowed = [".png", ".jpg", ".jpeg", ".webp"];
        const ext = path.extname(file.originalname).toLowerCase();
        if (allowed.includes(ext)) {
            cb(null, true);
        } else {
            cb(new Error("Only .png, .jpg, .jpeg, .webp files allowed"));
        }
    },
});

// POST /api/baselines/:projectId/upload — Upload baseline image for a viewport
router.post(
    "/:projectId/upload",
    (req: Request, res: Response, next: any) => {
        upload.single("baseline")(req, res, (err) => {
            if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
                return res.status(400).json({ error: "File size is too big. Maximum allowed size is 10MB." });
            } else if (err) {
                return res.status(400).json({ error: err.message });
            }
            next();
        });
    },
    async (req: Request, res: Response) => {
        try {
            const project = await Project.findById(req.params.projectId);
            if (!project) {
                return res.status(404).json({ error: "Project not found" });
            }

            if (!req.file) {
                return res.status(400).json({ error: "No file uploaded" });
            }

            const { viewport, pagePath } = req.body; // e.g. "Desktop", "/"
            if (!viewport) {
                return res.status(400).json({ error: "viewport is required" });
            }

            // Find matching viewport config
            const vpConfig = project.viewports.find((v) => v.label === viewport);
            if (!vpConfig) {
                return res.status(400).json({
                    error: `Viewport "${viewport}" not found in project. Available: ${project.viewports.map((v) => v.label).join(", ")}`,
                });
            }

            // Convert uploaded image to PNG buffer to check dimensions
            const png = PNG.sync.read(req.file.buffer);

            // Check if dimensions match config
            if (vpConfig.width !== png.width) {
                console.log(
                    `  ⚠️ Viewport WIDTH mismatch for ${viewport}: Config=${vpConfig.width}, Upload=${png.width}. Updating width.`
                );
                vpConfig.width = png.width;
                await project.save();
            }
            
            if (vpConfig.height !== png.height) {
                console.log(
                    `  ℹ️ Viewport height differs (${vpConfig.height} config vs ${png.height} upload) but preserving config height for vh scaling.`
                );
            }

            // Use the same naming convention as screenshotter (now with potentially updated dims)
            const safeLabel = vpConfig.label.replace(/\s+/g, "-").toLowerCase();
            const filename = `${safeLabel}-${vpConfig.width}x${vpConfig.height}.png`;

            // Save as baseline (page-scoped if pagePath is provided)
            const relativePath = await artifactManager.saveBaseline(
                project._id.toString(),
                filename,
                req.file.buffer,
                pagePath || "/"
            );

            console.log(`  📤 Baseline uploaded: ${viewport} (${pagePath || "/"}) → ${relativePath}`);

            res.json({
                data: {
                    viewport,
                    pagePath: pagePath || "/",
                    filename,
                    relativePath,
                    size: req.file.size,
                    updatedViewport: vpConfig, // Return updated config to frontend
                },
                message: `Baseline uploaded for ${viewport}`,
            });
        } catch (error) {
            console.error("Error uploading baseline:", error);
            res.status(500).json({ error: "Failed to upload baseline" });
        }
    }
);

// POST /api/baselines/:projectId/upload-multi — Upload multiple baselines at once
router.post(
    "/:projectId/upload-multi",
    (req: Request, res: Response, next: any) => {
        upload.array("baselines", 10)(req, res, (err) => {
            if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
                return res.status(400).json({ error: "File size is too big. Maximum allowed size is 10MB." });
            } else if (err) {
                return res.status(400).json({ error: err.message });
            }
            next();
        });
    },
    async (req: Request, res: Response) => {
        try {
            const project = await Project.findById(req.params.projectId);
            if (!project) {
                return res.status(404).json({ error: "Project not found" });
            }

            const files = req.files as Express.Multer.File[];
            if (!files || files.length === 0) {
                return res.status(400).json({ error: "No files uploaded" });
            }

            // Expect viewports as JSON array in body
            const viewports: string[] = JSON.parse(req.body.viewports || "[]");
            const pagePath: string = req.body.pagePath || "/";
            if (viewports.length !== files.length) {
                return res.status(400).json({
                    error: `Got ${files.length} files but ${viewports.length} viewport labels`,
                });
            }

            const results = [];

            for (let i = 0; i < files.length; i++) {
                const file = files[i];
                const viewport = viewports[i];

                const vpConfig = project.viewports.find((v) => v.label === viewport);
                if (!vpConfig) continue;

                const safeLabel = vpConfig.label.replace(/\s+/g, "-").toLowerCase();
                const filename = `${safeLabel}-${vpConfig.width}x${vpConfig.height}.png`;

                const relativePath = await artifactManager.saveBaseline(
                    project._id.toString(),
                    filename,
                    file.buffer,
                    pagePath
                );

                results.push({ viewport, filename, relativePath });
            }

            res.json({ data: results, message: `${results.length} baselines uploaded` });
        } catch (error) {
            console.error("Error uploading baselines:", error);
            res.status(500).json({ error: "Failed to upload baselines" });
        }
    }
);

// GET /api/baselines/:projectId/all-pages — List baselines for ALL active pages
router.get("/:projectId/all-pages", async (req: Request, res: Response) => {
    try {
        const project = await Project.findById(req.params.projectId);
        if (!project) {
            return res.status(404).json({ error: "Project not found" });
        }

        const activePages = project.pages.filter(p => p.isActive);
        const results: Record<string, any[]> = {};

        for (const page of activePages) {
            const pagePath = page.path;
            const baselines: any[] = [];

            for (const vp of project.viewports) {
                const safeLabel = vp.label.replace(/\s+/g, "-").toLowerCase();
                const filename = `${safeLabel}-${vp.width}x${vp.height}.png`;
                const exists = await artifactManager.hasBaseline(
                    project._id.toString(),
                    filename,
                    pagePath
                );

                baselines.push({
                    viewport: vp.label,
                    filename,
                    relativePath: exists ? artifactManager.getBaselineUrl(project._id.toString(), filename, pagePath) : "",
                    exists,
                    pagePath,
                });
            }
            results[pagePath] = baselines;
        }

        res.json({ data: results });
    } catch (error) {
        console.error("Error listing all baselines:", error);
        res.status(500).json({ error: "Failed to list all baselines" });
    }
});

// GET /api/baselines/:projectId — List existing baselines for a project
// Supports ?pagePath=/collections to list per-page baselines
router.get("/:projectId", async (req: Request, res: Response) => {
    try {
        const project = await Project.findById(req.params.projectId);
        if (!project) {
            return res.status(404).json({ error: "Project not found" });
        }

        const pagePath = (req.query.pagePath as string) || "/";

        const baselines: Array<{
            viewport: string;
            filename: string;
            relativePath: string;
            exists: boolean;
            pagePath: string;
        }> = [];

        for (const vp of project.viewports) {
            const safeLabel = vp.label.replace(/\s+/g, "-").toLowerCase();
            const filename = `${safeLabel}-${vp.width}x${vp.height}.png`;
            const exists = await artifactManager.hasBaseline(
                project._id.toString(),
                filename,
                pagePath
            );

            baselines.push({
                viewport: vp.label,
                filename,
                relativePath: exists ? artifactManager.getBaselineUrl(project._id.toString(), filename, pagePath) : "",
                exists,
                pagePath,
            });
        }

        res.json({ data: baselines });
    } catch (error) {
        console.error("Error listing baselines:", error);
        res.status(500).json({ error: "Failed to list baselines" });
    }
});

// DELETE /api/baselines/:projectId/:viewport — Delete a baseline
// Supports ?pagePath=/collections
router.delete("/:projectId/:viewport", async (req: Request, res: Response) => {
    try {
        const project = await Project.findById(req.params.projectId);
        if (!project) {
            return res.status(404).json({ error: "Project not found" });
        }

        const viewport = decodeURIComponent(req.params.viewport as string);
        const pagePath = (req.query.pagePath as string) || "/";
        const vpConfig = project.viewports.find((v) => v.label === viewport);
        if (!vpConfig) {
            return res.status(404).json({ error: "Viewport not found" });
        }

        const safeLabel = vpConfig.label.replace(/\s+/g, "-").toLowerCase();
        const filename = `${safeLabel}-${vpConfig.width}x${vpConfig.height}.png`;

        try {
            await artifactManager.deleteBaseline(project._id.toString(), filename, pagePath);
            res.json({ message: `Baseline deleted for ${viewport}` });
        } catch (err: any) {
            console.error("Baseline delete error:", err);
            res.status(404).json({ error: "Baseline file not found or failed to delete" });
        }
    } catch (error) {
        console.error("Error deleting baseline:", error);
        res.status(500).json({ error: "Failed to delete baseline" });
    }
});

export default router;
