import { Router, Request, Response } from "express";
import { Project } from "../models/Project.js";
import { User } from "../models/User.js";
import { TestResult } from "../models/TestResult.js";
import { TestRun } from "../models/TestRun.js";
import { crawlPages } from "../engines/discovery/pageCrawler.js";
import { auth, AuthRequest } from "../middleware/auth.js";

const router = Router();

// Protect all project routes
router.use(auth);

// GET /api/projects — List projects (filtered by access)
router.get("/", async (req: Request, res: Response) => {
    try {
        const user = (req as AuthRequest).user!;
        const filter: any = { status: "active" };

        // System Admin and PM see everything
        // Others see projects they own or are members of
        if (user.role !== "system_admin" && user.role !== "pm") {
            filter.$or = [
                { owner: user._id },
                { members: user._id }
            ];
        }

        const projects = await Project.find(filter)
            .populate("owner", "name email")
            .populate("members", "name email role")
            .sort({ updatedAt: -1 })
            .lean();

        // Attach stats to each project
        const projectsWithStats = await Promise.all(projects.map(async (p) => {
            const results = await TestResult.find({ projectId: p._id }).lean();

            const critical = results.filter((r) => r.severity === "critical").length;
            const warning = results.filter((r) => r.severity === "warning").length;
            const solved = results.filter((r) => r.severity === "pass" || r.severity === "ignored").length;
            const manualIssues = results.filter((r) => r.module === "manual").length;

            const lastRun = await TestRun.findOne({ projectId: p._id, status: { $ne: "queued" } }).sort({ createdAt: -1 }).lean();
            const responsiveScore = lastRun?.moduleResults?.responsive?.score;

            const totalActionable = critical + warning + solved;
            let percentageSolved = 0;
            let calculatedStatus = undefined;

            if (lastRun) {
                percentageSolved = totalActionable > 0
                    ? Number(((solved / totalActionable) * 100).toFixed(2))
                    : 100;
                calculatedStatus = percentageSolved === 100 ? "pass" : "fail";
            }

            return {
                ...p,
                lastRunStatus: calculatedStatus,
                stats: {
                    total: totalActionable,
                    solved,
                    percentageSolved,
                    critical,
                    warning,
                    manual: manualIssues,
                    responsiveScore
                }
            };
        }));

        res.json({ data: projectsWithStats });
    } catch (error) {
        console.error("Error fetching projects:", error);
        res.status(500).json({ error: "Failed to fetch projects" });
    }
});

// GET /api/projects/:id — Get single project
router.get("/:id", async (req: Request, res: Response) => {
    try {
        const project = await Project.findById(req.params.id)
            .populate("owner", "name email")
            .populate("members", "name email role")
            .lean();

        if (!project) {
            return res.status(404).json({ error: "Project not found" });
        }

        // Access check
        const user = (req as AuthRequest).user!;
        const isOwner = project.owner._id.toString() === user._id.toString();
        const isMember = project.members.some((m: any) => m._id.toString() === user._id.toString());
        const isAdmin = user.role === "system_admin" || user.role === "pm";

        if (!isOwner && !isMember && !isAdmin) {
            return res.status(403).json({ error: "Access denied" });
        }

        const results = await TestResult.find({ projectId: project._id }).lean();

        const critical = results.filter((r) => r.severity === "critical").length;
        const warning = results.filter((r) => r.severity === "warning").length;
        const solved = results.filter((r) => r.severity === "pass" || r.severity === "ignored").length;
        const manual = results.filter((r) => r.module === "manual").length;

        // Percentage is: Resolved / (Total Unresolved + Resolved)
        const totalActionable = critical + warning + solved;

        const lastRun = await TestRun.findOne({ projectId: project._id, status: { $ne: "queued" } }).sort({ createdAt: -1 }).lean();

        let percentageSolved = 0;
        let calculatedStatus = undefined;

        if (lastRun) {
            percentageSolved = totalActionable > 0
                ? Number(((solved / totalActionable) * 100).toFixed(2))
                : 100;
            calculatedStatus = percentageSolved === 100 ? "pass" : "fail";
        }

        res.json({
            data: {
                ...project,
                lastRunStatus: calculatedStatus,
                stats: {
                    total: totalActionable,
                    solved,
                    percentageSolved,
                    critical,
                    warning,
                    manual,
                }
            }
        });
    } catch (error) {
        console.error("Error fetching project:", error);
        res.status(500).json({ error: "Failed to fetch project" });
    }
});

// POST /api/projects — Create new project
router.post("/", async (req: Request, res: Response) => {
    try {
        const {
            name,
            url,
            description,
            viewports,
            masks,
            designTokens,
            isPasswordProtected,
            sitePassword,
            aiTestingEnabled,
            platform,
            shopifyPreviewThemeId,
        } = req.body;

        const user = (req as AuthRequest).user!;

        if (!name || !url) {
            return res.status(400).json({ error: "Name and URL are required" });
        }

        // 1. Extract hostname
        // 2. Remove 'www.'
        // 3. Lowercase for case-insensitive comparison
        const normalizeUrl = (u: string) => {
            try {
                // Ensure URL has protocol for the constructor
                const preparedUrl = u.startsWith("http") ? u : `https://${u}`;
                const urlObj = new URL(preparedUrl);
                return urlObj.hostname.replace(/^www\./i, "").toLowerCase();
            } catch (err) {
                // Fallback for malformed URLs
                return u
                    .replace(/^https?:\/\//i, "")
                    .split('/')[0]
                    .replace(/^www\./i, "")
                    .replace(/\/+$/, "")
                    .toLowerCase();
            }
        };

        const normalizedIncoming = normalizeUrl(url);

        // Find all projects and check their normalized URLs
        // Note: For large datasets, this should be done via a pre-saved 'normalizedUrl' field in the DB.
        // For current scope, we'll use a regex-based search or fetch all and filter.
        const allProjects = await Project.find({}, "url owner").populate("owner", "name");
        
        const duplicate = allProjects.find(p => normalizeUrl(p.url) === normalizedIncoming);

        if (duplicate) {
            const ownerName = (duplicate.owner as any)?.name || "Unknown Project Owner";
            return res.status(400).json({ 
                error: `This website project is already created please contact the project owner "${ownerName}"`
            });
        }

        const project = await Project.create({
            name,
            url,
            description,
            viewports,
            masks,
            designTokens,
            isPasswordProtected,
            sitePassword,
            aiTestingEnabled,
            platform,
            shopifyPreviewThemeId,
            owner: user._id,
            members: [user._id], // Creator is automatically a member
        });

        res.status(201).json({ data: project });
    } catch (error) {
        console.error("Error creating project:", error);
        res.status(500).json({ error: "Failed to create project" });
    }
});

// PUT /api/projects/:id — Update project
router.put("/:id", async (req: Request, res: Response) => {
    try {
        const user = (req as AuthRequest).user!;

        // Find first to check permissions
        const existing = await Project.findById(req.params.id);
        if (!existing) {
            return res.status(404).json({ error: "Project not found" });
        }

        // Only ownership allows editing settings? Or any member?
        // User implied "Developer A created... and A can add another developer".
        // Let's allow owner and admins/pms to update settings.
        const isOwner = existing.owner.toString() === user._id.toString();
        const isAdmin = user.role === "system_admin" || user.role === "pm";
        const isMember = existing.members.map(m => m.toString()).includes(user._id.toString());

        if (!isOwner && !isAdmin && !isMember) {
            return res.status(403).json({ error: "Access denied" });
        }

        const project = await Project.findByIdAndUpdate(
            req.params.id,
            { $set: req.body },
            { new: true, runValidators: true }
        );

        res.json({ data: project });
    } catch (error) {
        console.error("Error updating project:", error);
        res.status(500).json({ error: "Failed to update project" });
    }
});

// POST /api/projects/:id/members — Add a member
router.post("/:id/members", async (req: Request, res: Response) => {
    try {
        const { email } = req.body; // Add by email
        const user = (req as AuthRequest).user!;

        const project = await Project.findById(req.params.id);
        if (!project) {
            return res.status(404).json({ error: "Project not found" });
        }

        // Permission check: Owner, Admin, PM, or (Developer/TL who is a member)
        const isOwner = project.owner.toString() === user._id.toString();
        const isAdmin = user.role === "system_admin" || user.role === "pm";
        const isMember = project.members.some((m) => m.toString() === user._id.toString());

        // "Developer A can add another developer"
        // So any member can add others? Or just TLs? 
        // User request: "Developer A... can add them".
        // Let's allow any member to add members for now, or restrict to Owner/TL?
        // Detailed plan said: Developer: Add Member ✅
        if (!isOwner && !isAdmin && !isMember) {
            return res.status(403).json({ error: "Access denied" });
        }

        // Find user by email
        const memberToAdd = await User.findOne({ email });
        if (!memberToAdd) {
            return res.status(404).json({ error: "User not found" });
        }

        // Check if already member
        if (project.members.some((m) => m.toString() === memberToAdd._id.toString())) {
            return res.status(400).json({ error: "User is already a member" });
        }

        project.members.push(memberToAdd._id as any);
        await project.save();

        const updated = await Project.findById(project._id)
            .populate("owner", "name email")
            .populate("members", "name email role");

        res.json({ data: updated, message: "Member added successfully" });

    } catch (error) {
        console.error("Error adding member:", error);
        res.status(500).json({ error: "Failed to add member" });
    }
});

// DELETE /api/projects/:id/members/:userId — Remove a member
router.delete("/:id/members/:userId", async (req: Request, res: Response) => {
    try {
        const { id, userId } = req.params;
        const user = (req as AuthRequest).user!;

        const project = await Project.findById(id);
        if (!project) {
            return res.status(404).json({ error: "Project not found" });
        }

        // Permission check: Owner or Admin/PM only can remove members
        const isOwner = project.owner.toString() === user._id.toString();
        const isAdmin = user.role === "system_admin" || user.role === "pm";

        if (!isOwner && !isAdmin) {
            return res.status(403).json({ error: "Access denied: Only project owners or admins can remove members" });
        }

        // Prevent removing the owner
        if (project.owner.toString() === userId) {
            return res.status(400).json({ error: "Cannot remove the project owner" });
        }

        // Remove from members array
        project.members = project.members.filter(m => m.toString() !== userId);
        await project.save();

        const updated = await Project.findById(project._id)
            .populate("owner", "name email")
            .populate("members", "name email role");

        res.json({ data: updated, message: "Member removed successfully" });
    } catch (error) {
        console.error("Error removing member:", error);
        res.status(500).json({ error: "Failed to remove member" });
    }
});



// POST /api/projects/:id/crawl — Discover pages on the site
router.post("/:id/crawl", async (req: Request, res: Response) => {
    try {
        const project = await Project.findById(req.params.id);
        if (!project) {
            return res.status(404).json({ error: "Project not found" });
        }

        // Access check
        const user = (req as AuthRequest).user!;
        const isOwner = project.owner.toString() === user._id.toString();
        const isMember = project.members.map(m => m.toString()).includes(user._id.toString());
        const isAdmin = user.role === "system_admin";

        if (!isOwner && !isMember && !isAdmin) {
            return res.status(403).json({ error: "Access denied" });
        }

        console.log(`🕷️ Starting crawl for project: ${project.name}`);

        const discovered = await crawlPages({
            baseUrl: project.url,
            isPasswordProtected: project.isPasswordProtected,
            sitePassword: project.sitePassword,
            maxPages: 50,
            platform: project.platform,
            shopifyPreviewThemeId: project.shopifyPreviewThemeId,
        });

        // Merge with existing pages: keep existing active state for known pages
        const existingPaths = new Set(project.pages.map((p) => p.path));
        const mergedPages = [...project.pages];

        for (const page of discovered) {
            if (!existingPaths.has(page.path)) {
                mergedPages.push({
                    path: page.path,
                    label: page.label,
                    isActive: true, // Default to true
                    lastCrawledAt: new Date(),
                });
            }
        }

        // Update existing pages with crawl timestamp
        for (const p of mergedPages) {
            if (discovered.some((d) => d.path === p.path)) {
                p.lastCrawledAt = new Date();
            }
        }

        project.pages = mergedPages;
        await project.save();

        res.json({
            data: {
                discovered: discovered.length,
                total: mergedPages.length,
                pages: mergedPages,
            },
            message: `Discovered ${discovered.length} pages`,
        });
    } catch (error) {
        console.error("Error crawling pages:", error);
        res.status(500).json({ error: "Failed to crawl pages" });
    }
});

// DELETE /api/projects/:id — Permanent Hard Delete
router.delete("/:id", async (req: Request, res: Response) => {
    try {
        const user = (req as AuthRequest).user!;
        const project = await Project.findById(req.params.id);

        if (!project) {
            return res.status(404).json({ error: "Project not found" });
        }

        // Only Owner or Admin can delete
        const isOwner = project.owner.toString() === user._id.toString();
        const isAdmin = user.role === "system_admin";

        if (!isOwner && !isAdmin) {
            return res.status(403).json({ error: "Only the project owner can delete it" });
        }

        // 1. Delete all associated results
        await TestResult.deleteMany({ projectId: project._id });
        
        // 2. Delete all associated runs
        await TestRun.deleteMany({ projectId: project._id });

        // 3. Delete the project itself
        await Project.findByIdAndDelete(project._id);

        res.json({ message: "Project and all associated data deleted permanently" });
    } catch (error) {
        console.error("Error deleting project:", error);
        res.status(500).json({ error: "Failed to delete project" });
    }
});

export default router;
