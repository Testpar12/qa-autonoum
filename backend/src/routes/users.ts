import { Router, Request, Response } from "express";
import { User } from "../models/User.js";
import bcrypt from "bcryptjs";
import { auth, AuthRequest } from "../middleware/auth.js";

const router = Router();

// Protect all user routes
router.use(auth);

// GET /api/users — List all users
router.get("/", async (req: Request, res: Response) => {
    try {
        const users = await User.find({}, "name email role createdAt")
            .sort({ name: 1 })
            .lean();

        res.json({ data: users });
    } catch (error) {
        console.error("Error fetching users:", error);
        res.status(500).json({ error: "Failed to fetch users" });
    }
});

// POST /api/users — Create a new user (System Admin only)
router.post("/", async (req: Request, res: Response) => {
    try {
        const { name, email, password, role } = req.body;
        const currentUser = (req as AuthRequest).user!;

        if (currentUser.role !== "system_admin") {
            return res.status(403).json({ error: "Access denied: Only System Admins can create new users directly" });
        }

        if (!name || !email || !password || !role) {
            return res.status(400).json({ error: "Name, email, password, and role are required" });
        }

        const validRoles = ["system_admin", "pm", "developer_tl", "qa_tl", "developer", "qa"];
        if (!validRoles.includes(role)) {
            return res.status(400).json({ error: "Invalid role" });
        }

        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ error: "Email already in use" });
        }

        const passwordHash = await bcrypt.hash(password, 8);

        const newUser = new User({
            name,
            email,
            passwordHash,
            role,
        });

        await newUser.save();
        
        // Don't send the passwordHash back
        const safeUser = newUser.toObject() as any;
        delete safeUser.passwordHash;

        res.status(201).json({ data: safeUser, message: "User created successfully" });
    } catch (error) {
        console.error("Error creating user:", error);
        res.status(500).json({ error: "Failed to create user" });
    }
});


// PUT /api/users/:id/role — Update user role
router.put("/:id/role", async (req: Request, res: Response) => {
    console.log(`[PUT /users/:id/role] Request from user:`, (req as AuthRequest).user?.email, "Role:", (req as AuthRequest).user?.role);
    console.log(`[PUT /users/:id/role] Target ID: ${req.params.id}, New Role: ${req.body.role}`);

    try {
        const { role } = req.body;
        const user = (req as AuthRequest).user!;
        const targetUserId = req.params.id;

        // 1. Validation: Only System Admin and PM can manage roles
        const allowedRoles = ["system_admin", "pm"];
        if (!allowedRoles.includes(user.role)) {
            return res.status(403).json({ error: "Access denied: Only System Admins and PMs can manage roles" });
        }

        const targetUser = await User.findById(targetUserId);
        if (!targetUser) {
            return res.status(404).json({ error: "User not found" });
        }

        // 2. Hierarchy Check
        if (user.role === "pm") {
            if (targetUser.role === "system_admin") {
                return res.status(403).json({ error: "PMs cannot modify System Admins" });
            }
            if (role === "system_admin") {
                return res.status(403).json({ error: "PMs cannot promote users to System Admin" });
            }
        }

        // 3. Update
        const validRoles = ["system_admin", "pm", "developer_tl", "qa_tl", "developer", "qa"];
        if (!validRoles.includes(role)) {
            return res.status(400).json({ error: "Invalid role" });
        }

        targetUser.role = role;
        await targetUser.save();

        res.json({ data: targetUser, message: "User role updated" });

    } catch (error) {
        console.error("Error updating user role:", error);
        res.status(500).json({ error: "Failed to update user role" });
    }
});

// DELETE /api/users/:id — Delete user account (System Admin only)
router.delete("/:id", async (req: Request, res: Response) => {
    try {
        const currentUser = (req as AuthRequest).user!;
        const targetUserId = req.params.id;

        // 1. Check if user is system admin
        if (currentUser.role !== "system_admin") {
            return res.status(403).json({ error: "Access denied: Only System Admins can delete users" });
        }

        // 2. Prevent self-deletion
        if (currentUser._id.toString() === targetUserId) {
            return res.status(400).json({ error: "You cannot delete your own account" });
        }

        const deletedUser = await User.findByIdAndDelete(targetUserId);
        if (!deletedUser) {
            return res.status(404).json({ error: "User not found" });
        }

        res.json({ message: "User account deleted successfully" });
    } catch (error) {
        console.error("Error deleting user:", error);
        res.status(500).json({ error: "Failed to delete user" });
    }
});

// PUT /api/users/profile/password — Update user password
router.put("/profile/password", async (req: Request, res: Response) => {
    try {
        const { currentPassword, newPassword } = req.body;
        const user = (req as AuthRequest).user!;

        if (!currentPassword || !newPassword) {
            return res.status(400).json({ error: "Current and new password are required" });
        }

        const dbUser = await User.findById(user._id);
        if (!dbUser) {
            return res.status(404).json({ error: "User not found" });
        }

        const isMatch = await bcrypt.compare(currentPassword, dbUser.passwordHash);
        if (!isMatch) {
            return res.status(400).json({ error: "Incorrect current password" });
        }

        dbUser.passwordHash = await bcrypt.hash(newPassword, 8);
        await dbUser.save();

        res.json({ message: "Password updated successfully" });
    } catch (error) {
        console.error("Error updating password:", error);
        res.status(500).json({ error: "Failed to update password" });
    }
});

export default router;
