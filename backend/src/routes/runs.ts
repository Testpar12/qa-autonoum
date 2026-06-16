import { Router, Request, Response } from "express";
import { TestRun } from "../models/TestRun.js";
import { TestResult } from "../models/TestResult.js";
import { Project } from "../models/Project.js";
import { spawnRunWorker } from "../services/workerManager.js";

const router = Router();

// POST /api/runs/:projectId — Trigger a new test run
router.post("/:projectId", async (req: Request, res: Response) => {
    try {
        const project = await Project.findById(req.params.projectId);
        if (!project) {
            return res.status(404).json({ error: "Project not found" });
        }

        const { modules = ["visual", "layout", "functional"] } = req.body;

        const run = await TestRun.create({
            projectId: project._id,
            modules,
            status: "queued",
            triggeredBy: req.body.triggeredBy || "manual",
        });

        // Respond immediately — run executes in a worker thread
        res.status(201).json({ data: run });

        // Spawn a worker thread to execute the run (fully off the main thread)
        spawnRunWorker(run._id.toString());
    } catch (error) {
        console.error("Error creating run:", error);
        res.status(500).json({ error: "Failed to create run" });
    }
});

// GET /api/runs/project/:projectId — List runs for a project
router.get("/project/:projectId", async (req: Request, res: Response) => {
    try {
        const limit = parseInt(req.query.limit as string) || 20;
        const runs = await TestRun.find({ projectId: req.params.projectId })
            .sort({ createdAt: -1 })
            .limit(limit)
            .lean();
        res.json({ data: runs });
    } catch (error) {
        console.error("Error fetching runs:", error);
        res.status(500).json({ error: "Failed to fetch runs" });
    }
});

// GET /api/runs/:id — Get single run details
router.get("/:id", async (req: Request, res: Response) => {
    try {
        const run = await TestRun.findById(req.params.id).lean();
        if (!run) {
            return res.status(404).json({ error: "Run not found" });
        }
        res.json({ data: run });
    } catch (error) {
        console.error("Error fetching run:", error);
        res.status(500).json({ error: "Failed to fetch run" });
    }
});

// GET /api/runs/:id/status — SSE endpoint for real-time progress
router.get("/:id/status", async (req: Request, res: Response) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    const runId = req.params.id;

    const sendUpdate = async () => {
        try {
            const run = await TestRun.findById(runId).lean();
            if (!run) {
                res.write(`data: ${JSON.stringify({ error: "Run not found" })}\n\n`);
                res.end();
                return;
            }

            res.write(`data: ${JSON.stringify(run)}\n\n`);

            if (
                run.status === "pass" ||
                run.status === "warning" ||
                run.status === "fail" ||
                run.status === "error"
            ) {
                res.end();
                return;
            }
        } catch {
            res.end();
            return;
        }
    };

    // Poll every 2 seconds
    const interval = setInterval(sendUpdate, 2000);
    sendUpdate();

    req.on("close", () => {
        clearInterval(interval);
    });
});

// POST /api/runs/:id/abort — Stop an active run
router.post("/:id/abort", async (req: Request, res: Response) => {
    try {
        const run = await TestRun.findById(req.params.id);
        if (!run) {
            return res.status(404).json({ error: "Run not found" });
        }

        if (run.status !== "running" && run.status !== "queued") {
            return res.status(400).json({ error: "Only running or queued tests can be aborted" });
        }

        run.status = "aborted";
        run.completedAt = new Date();
        await run.save();

        res.json({ message: "Run abortion signal sent" });
    } catch (error) {
        console.error("Error aborting run:", error);
        res.status(500).json({ error: "Failed to abort run" });
    }
});

export default router;
