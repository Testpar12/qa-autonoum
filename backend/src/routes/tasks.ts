import { Router, Request, Response } from "express";
import { Task } from "../models/Task.js";
import { TestSession } from "../models/TestSession.js";
import { auth, AuthRequest } from "../middleware/auth.js";

const router = Router();

// Protect all task routes
router.use(auth);

// GET /api/tasks — List all tasks for project
router.get("/project/:projectId", async (req: Request, res: Response) => {
    try {
        const tasks = await Task.find({ projectId: req.params.projectId })
            .sort({ createdAt: -1 })
            .lean();
        res.json({ data: tasks });
    } catch (err) {
        res.status(500).json({ error: "Failed to load tasks" });
    }
});

// GET /api/tasks/sessions/project/:projectId — List all sessions for project
router.get("/sessions/project/:projectId", async (req: Request, res: Response) => {
    try {
        const sessions = await TestSession.find({ projectId: req.params.projectId })
            .sort({ startTime: -1 })
            .lean();
        res.json({ data: sessions });
    } catch (err) {
        res.status(500).json({ error: "Failed to load sessions" });
    }
});

// POST /api/tasks — Create a task (Status: Draft by default)
router.post("/", async (req: Request, res: Response) => {
    try {
        const { projectId, name, description, requiredBrowsers, checklist } = req.body;
        const user = (req as AuthRequest).user!;

        // Fetch project to get the default baseUrl if not provided
        const { Project } = await import("../models/Project.js");
        const project = await Project.findById(projectId);
        if (!project) {
            return res.status(404).json({ error: "Associated project not found" });
        }

        const task = await Task.create({
            projectId,
            name,
            baseUrl: req.body.baseUrl || project.url, // Default to project URL
            description,
            requiredBrowsers: requiredBrowsers?.length ? requiredBrowsers : ["chromium", "firefox", "webkit"],
            checklist: checklist || [],
            creatorId: user._id,
            status: "draft"
        });

        res.status(201).json({ data: task, message: "Task created as Draft" });
    } catch (err) {
        console.error("❌ Failed to create task:", err);
        res.status(500).json({ error: "Internal Server Error during task creation" });
    }
});

// PATCH /api/tasks/:id/ready — Mark task as ready for QA
router.patch("/:id/ready", async (req: Request, res: Response) => {
    try {
        const task = await Task.findByIdAndUpdate(
            req.params.id, 
            { status: "ready_for_qa" },
            { new: true }
        );
        res.json({ data: task, message: "Task is now Ready for QA" });
    } catch (err) {
        res.status(500).json({ error: "Failed to update task status" });
    }
});

// POST /api/tasks/:id/session — Start a new session for a task
router.post("/:id/session", async (req: Request, res: Response) => {
    try {
        const task = await Task.findById(req.params.id);
        if (!task) return res.status(404).json({ error: "Task not found" });

        const user = (req as AuthRequest).user!;
        const { browserType } = req.body;

        const session = await TestSession.create({
            taskId: task._id,
            projectId: task.projectId,
            testerId: user._id,
            status: "in_qa",
            startTime: new Date(),
            browserType: browserType || "chromium",
            checklists: task.checklist.map(item => ({ item, isCompleted: false, type: "manual" }))
        });

        // Update task status to in_qa
        task.status = "in_qa";
        await task.save();

        res.status(201).json({ data: session, message: "QA Session Started" });
    } catch (err) {
        console.error("Session creation failed", err);
        res.status(500).json({ error: "Failed to start QA session" });
    }
});

// PATCH /tasks/session/:id — Update session data (Live sync)
router.patch("/session/:id", async (req: Request, res: Response) => {
    try {
        const update: any = {};
        
        // Handle dot notation for nested coverage fields
        for (const [key, value] of Object.entries(req.body)) {
            if (key.startsWith('$')) { // Handle atomic $ operators like $addToSet
                update[key] = value;
            } else {
                update[`$set`] = { ...update[`$set`], [key]: value };
            }
        }

        const session = await TestSession.findByIdAndUpdate(
            req.params.id,
            update,
            { new: true }
        );
        res.json({ data: session });
    } catch (err) {
        console.error("Session sync failed", err);
        res.status(500).json({ error: "Failed to sync session" });
    }
});

// POST /tasks/session/:id/end — Complete session and generate final coverage
router.post("/session/:id/end", async (req: Request, res: Response) => {
    try {
        const session = await TestSession.findById(req.params.id);
        if (!session) return res.status(404).json({ error: "Session not found" });

        session.status = "approved"; // Default to approved for now as per lifecycle
        session.endTime = new Date();
        
        // Calculate final coverage percentage
        if (session.coverage && session.coverage.totalUrls > 0) {
            session.coverage.percentage = Math.round((session.coverage.visitedUrls.length / session.coverage.totalUrls) * 100);
        }

        await session.save();

        // Mark task as completed ONLY if all required browsers have sessions
        if (session.taskId) {
            const task = await Task.findById(session.taskId);
            if (task) {
                // Get all completed sessions for this task
                const completedSessions = await TestSession.find({ 
                    taskId: task._id, 
                    status: "approved" // Or whatever status marks it as done
                });

                const testedBrowsers = new Set(completedSessions.map(s => s.browserType));
                const allBrowsersTested = task.requiredBrowsers.every(b => testedBrowsers.has(b as any));

                if (allBrowsersTested) {
                    task.status = "completed";
                } else {
                    // Stay in ready_for_qa if more browsers need testing
                    task.status = "ready_for_qa";
                }
                await task.save();
            }
        }

        res.json({ data: session, message: "Session finalized and report generated" });
    } catch (err) {
        console.error("End session failed", err);
        res.status(500).json({ error: "Failed to end session" });
    }
});

export default router;
