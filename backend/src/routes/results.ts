import { Router, Request, Response } from "express";
import { TestResult } from "../models/TestResult.js";
import { TestRun, RunStatus } from "../models/TestRun.js";
import { Project } from "../models/Project.js";
import { auth, AuthRequest } from "../middleware/auth.js";
import { uploadImageToS3 } from "../services/s3Manager.js";
import { filesUpload } from "../middleware/fileUpload.js";

const router = Router();

async function checkAndUpdateRunStatus(runId: string) {
    const run = await TestRun.findById(runId);
    if (!run) return;

    // Automated issues for this run
    const automatedCritical = await TestResult.countDocuments({
        runId,
        severity: "critical",
        module: { $ne: "manual" }
    });
    const automatedWarning = await TestResult.countDocuments({
        runId,
        severity: "warning",
        module: { $ne: "manual" }
    });

    // Project-wide manual issues
    const manualCritical = await TestResult.countDocuments({
        projectId: run.projectId,
        module: "manual",
        severity: "critical"
    });
    const manualWarning = await TestResult.countDocuments({
        projectId: run.projectId,
        module: "manual",
        severity: "warning"
    });

    const totalCritical = automatedCritical + manualCritical;
    const totalWarning = automatedWarning + manualWarning;

    const totalAutomationIssues = await TestResult.countDocuments({
        runId,
        severity: { $in: ["critical", "warning", "info"] }
    });

    let newStatus: RunStatus = "pass";
    if (totalCritical > 0 || totalWarning > 0) {
        newStatus = "fail";
    }

    const hasChanged = 
        run.status !== newStatus || 
        run.criticalIssues !== totalCritical || 
        run.warningIssues !== totalWarning ||
        run.totalIssues !== totalAutomationIssues;

    if (hasChanged) {
        run.status = newStatus;
        run.criticalIssues = totalCritical;
        run.warningIssues = totalWarning;
        run.totalIssues = totalAutomationIssues;
        await run.save();

        // Sync project lastRunStatus if this was the most recent run
        const latestRun = await TestRun.findOne({ projectId: run.projectId })
            .sort({ startedAt: -1 });
            
        if (latestRun && latestRun._id.toString() === run._id.toString()) {
            await Project.findByIdAndUpdate(run.projectId, {
                lastRunStatus: newStatus
            });
        }
    }
}

async function updateAllProjectRuns(projectId: string) {
    const runs = await TestRun.find({ projectId });
    for (const run of runs) {
        await checkAndUpdateRunStatus(run._id.toString());
    }
}


// Protect all result routes
router.use(auth);

// GET /api/results/run/:runId — Get all results for a run
router.get("/run/:runId", async (req: Request, res: Response) => {
    try {
        const { module, severity, category } = req.query;
        const filter: Record<string, unknown> = { runId: req.params.runId };

        if (module) filter.module = module;
        if (severity) filter.severity = severity;
        if (category) filter.category = category;

        const results = await TestResult.find(filter)
            .sort({ severity: 1, createdAt: -1 })
            .lean();

        res.json({ data: results });
    } catch (error) {
        console.error("Error fetching results:", error);
        res.status(500).json({ error: "Failed to fetch results" });
    }
});

// GET /api/results/run/:runId/summary — Aggregated summary
router.get("/run/:runId/summary", async (req: Request, res: Response) => {
    try {
        const results = await TestResult.find({ runId: req.params.runId }).lean();

        const summary = {
            total: results.length,
            bySeverity: {
                critical: results.filter((r) => r.severity === "critical").length,
                warning: results.filter((r) => r.severity === "warning").length,
                info: results.filter((r) => r.severity === "info").length,
                pass: results.filter((r) => r.severity === "pass").length,
            },
            byModule: {
                visual: results.filter((r) => r.module === "visual").length,
                layout: results.filter((r) => r.module === "layout").length,
                functional: results.filter((r) => r.module === "functional").length,
            },
            byCategory: results.reduce(
                (acc, r) => {
                    acc[r.category] = (acc[r.category] || 0) + 1;
                    return acc;
                },
                {} as Record<string, number>
            ),
        };

        res.json({ data: summary });
    } catch (error) {
        console.error("Error fetching summary:", error);
        res.status(500).json({ error: "Failed to fetch summary" });
    }
});

// ─── Bulk Severity Update ──────────────────────────
router.patch("/bulk-severity", async (req: Request, res: Response) => {
    try {
        const { ids, severity } = req.body;
        const allowed = ["critical", "warning", "info", "pass", "ignored"];

        if (!Array.isArray(ids) || ids.length === 0) {
            return res.status(400).json({ error: "IDs must be a non-empty array" });
        }

        if (!severity || !allowed.includes(severity)) {
            return res.status(400).json({
                error: `Invalid severity. Must be one of: ${allowed.join(", ")}`,
            });
        }

        const resultsToUpdate = await TestResult.find({ _id: { $in: ids } });
        const runIds = [...new Set(resultsToUpdate.map(r => r.runId?.toString()).filter(Boolean))];
        const projectIds = [...new Set(resultsToUpdate.map(r => r.projectId?.toString()).filter(Boolean))];
        const hasManual = resultsToUpdate.some(r => r.module === "manual");

        const result = await TestResult.updateMany(
            { _id: { $in: ids } },
            { severity }
        );

        // Update run-specific statuses
        for (const runId of runIds) {
            if (runId) {
                await checkAndUpdateRunStatus(runId);
            }
        }

        // If manual issues were updated, update ALL runs in those projects
        if (hasManual) {
            for (const projectId of projectIds) {
                if (projectId) {
                    await updateAllProjectRuns(projectId);
                }
            }
        }

        res.json({
            data: result,
            message: `Updated ${result.modifiedCount} issues to ${severity}`
        });
    } catch (error) {
        console.error("Error in bulk severity update:", error);
        res.status(500).json({ error: "Failed to perform bulk update" });
    }
});

// PATCH /api/results/:id/severity — Update result severity
router.patch("/:id/severity", async (req: Request, res: Response) => {
    try {
        const { severity } = req.body;
        const allowed = ["critical", "warning", "info", "pass", "ignored"];
        if (!severity || !allowed.includes(severity)) {
            return res.status(400).json({
                error: `Invalid severity. Must be one of: ${allowed.join(", ")}`,
            });
        }

        const result = await TestResult.findByIdAndUpdate(
            req.params.id,
            { severity },
            { new: true }
        ).lean();

        if (!result) {
            return res.status(404).json({ error: "Result not found" });
        }

        if (result.runId) {
            await checkAndUpdateRunStatus(result.runId.toString());
        }

        if (result.module === "manual" && result.projectId) {
            await updateAllProjectRuns(result.projectId.toString());
        }

        res.json({ data: result, message: `Severity updated to ${severity}` });
    } catch (error) {
        console.error("Error updating severity:", error);
        res.status(500).json({ error: "Failed to update severity" });
    }
});


// POST /api/results/manual — Create a manual issue (supports multipart/form-data for image)
router.post("/manual", filesUpload, async (req: Request, res: Response) => {
    try {
        const { projectId, category, severity, title, description, viewport, pageUrl, imageUrl } = req.body;

        if (!projectId || !title || !description) {
            return res.status(400).json({ error: "Project ID, title, and description are required" });
        }

        let finalImageUrl = imageUrl;

        // If file uploaded (middleware puts them in req.body.files)
        const uploadedFiles = req.body.files as Express.Multer.File[];
        if (uploadedFiles && uploadedFiles.length > 0) {
            const file = uploadedFiles[0];
            const uploadResult = await uploadImageToS3(
                `projects/${projectId}/manual`,
                file.buffer,
                file.mimetype,
                file.originalname
            );
            finalImageUrl = uploadResult.url;
        } else if (imageUrl && imageUrl.includes("drive.google.com")) {
            // Convert Drive link on backend for extra safety
            const driveMatch = imageUrl.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([a-zA-Z0-9_-]+)/);
            if (driveMatch) {
                finalImageUrl = `https://drive.google.com/uc?export=view&id=${driveMatch[1]}`;
            }
        }

        const issueData: any = {
            projectId,
            category: category || "manual-bug",
            severity: severity || "warning",
            module: "manual",
            title,
            description,
            viewport,
            pageUrl,
        };

        if (finalImageUrl) {
            issueData.currentScreenshot = finalImageUrl;
            issueData.imageUrl = finalImageUrl;
        }

        const result = await TestResult.create(issueData);

        // Update all runs for this project because a new manual issue was added
        await updateAllProjectRuns(projectId);

        res.status(201).json({ data: result, message: "Manual issue created" });
    } catch (error) {
        console.error("Error creating manual issue:", error);
        res.status(500).json({ error: "Failed to create manual issue" });
    }
});

// GET /api/results/project/:projectId — List ALL issues for a project (Manual + Automated)
router.get("/project/:projectId", async (req: Request, res: Response) => {
    try {
        const results = await TestResult.find({
            projectId: req.params.projectId
        }).sort({ createdAt: -1 }).lean();

        res.json({ data: results });
    } catch (error) {
        console.error("Error fetching project issues:", error);
        res.status(500).json({ error: "Failed to fetch project issues" });
    }
});

// GET /api/results/project/:projectId/manual — List manual issues for a project
router.get("/project/:projectId/manual", async (req: Request, res: Response) => {
    try {
        const results = await TestResult.find({
            projectId: req.params.projectId,
            module: "manual"
        }).sort({ createdAt: -1 }).lean();

        res.json({ data: results });
    } catch (error) {
        console.error("Error fetching manual issues:", error);
        res.status(500).json({ error: "Failed to fetch manual issues" });
    }
});

// PUT /api/results/manual/:id — Update a manual issue
router.put("/manual/:id", filesUpload, async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const { category, severity, title, description, viewport, pageUrl, imageUrl } = req.body;

        const existingIssue = await TestResult.findById(id);
        if (!existingIssue || existingIssue.module !== "manual") {
            return res.status(404).json({ error: "Manual issue not found" });
        }

        let finalImageUrl = existingIssue.imageUrl || existingIssue.currentScreenshot;

        // If file uploaded (middleware puts them in req.body.files)
        const uploadedFiles = req.body.files as Express.Multer.File[];
        if (uploadedFiles && uploadedFiles.length > 0) {
            const file = uploadedFiles[0];
            const uploadResult = await uploadImageToS3(
                `projects/${existingIssue.projectId}/manual`,
                file.buffer,
                file.mimetype,
                file.originalname
            );
            finalImageUrl = uploadResult.url;
        } else if (imageUrl && imageUrl.includes("drive.google.com")) {
            // Convert Drive link on backend for extra safety
            const driveMatch = imageUrl.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([a-zA-Z0-9_-]+)/);
            if (driveMatch) {
                finalImageUrl = `https://drive.google.com/uc?export=view&id=${driveMatch[1]}`;
            } else {
                finalImageUrl = imageUrl;
            }
        } else if (imageUrl) {
             finalImageUrl = imageUrl;
        }

        const updateData: any = {
            category: category || existingIssue.category,
            severity: severity || existingIssue.severity,
            title: title || existingIssue.title,
            description: description || existingIssue.description,
            viewport: viewport || existingIssue.viewport,
            pageUrl: pageUrl || existingIssue.pageUrl,
        };

        if (finalImageUrl) {
            updateData.currentScreenshot = finalImageUrl;
            updateData.imageUrl = finalImageUrl;
        }

        const result = await TestResult.findByIdAndUpdate(id, updateData, { new: true });

        if (existingIssue.projectId) {
            await updateAllProjectRuns(existingIssue.projectId.toString());
        }

        res.json({ data: result, message: "Manual issue updated" });
    } catch (error) {
        console.error("Error updating manual issue:", error);
        res.status(500).json({ error: "Failed to update manual issue" });
    }
});

// DELETE /api/results/manual/:id — Delete a manual issue
router.delete("/manual/:id", async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const existingIssue = await TestResult.findById(id);
        
        if (!existingIssue || existingIssue.module !== "manual") {
            return res.status(404).json({ error: "Manual issue not found" });
        }

        const projectId = existingIssue.projectId;
        await TestResult.findByIdAndDelete(id);

        if (projectId) {
            await updateAllProjectRuns(projectId.toString());
        }

        res.json({ message: "Manual issue deleted successfully" });
    } catch (error) {
        console.error("Error deleting manual issue:", error);
        res.status(500).json({ error: "Failed to delete manual issue" });
    }
});


// GET /api/results/:id — Single result detail
router.get("/:id", async (req: Request, res: Response) => {
    try {
        const result = await TestResult.findById(req.params.id).lean();
        if (!result) {
            return res.status(404).json({ error: "Result not found" });
        }
        res.json({ data: result });
    } catch (error) {
        console.error("Error fetching result:", error);
        res.status(500).json({ error: "Failed to fetch result" });
    }
});

// GET /api/results/project/:projectId/stats — Project-wide statistics
router.get("/project/:projectId/stats", async (req: Request, res: Response) => {
    try {
        const { projectId } = req.params;
        const results = await TestResult.find({ projectId }).lean();

        const critical = results.filter((r) => r.severity === "critical").length;
        const warning = results.filter((r) => r.severity === "warning").length;
        const solved = results.filter((r) => r.severity === "pass" || r.severity === "ignored").length;
        const manual = results.filter((r) => r.module === "manual").length;

        // Unified percentage logic: Resolved / (Critical + Warning + Resolved)
        const totalActionable = critical + warning + solved;
        const percentageSolved = totalActionable > 0 
            ? Number(((solved / totalActionable) * 100).toFixed(2)) 
            : 100;

        // Check if project has ever had a run
        const hasRuns = await TestRun.exists({ 
            projectId, 
            status: { $in: ["pass", "warning", "fail", "error"] } 
        });

        res.json({
            data: {
                total: totalActionable,
                solved,
                critical,
                warning,
                manual,
                percentageSolved,
                hasRuns: !!hasRuns
            },
        });
    } catch (error) {
        console.error("Error fetching project stats:", error);
        res.status(500).json({ error: "Failed to fetch project stats" });
    }
});

export default router;
