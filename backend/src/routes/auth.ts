import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { User } from "../models/User.js";
import { auth, AuthRequest } from "../middleware/auth.js";

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || "dev_secret_do_not_use_in_prod";

// POST /api/auth/register
router.post("/register", async (req: Request, res: Response) => {
    try {
        const { name, email, password, role } = req.body;

        // Check if user exists
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ error: "Email already in use" });
        }

        // Hash password
        const passwordHash = await bcrypt.hash(password, 8);

        // Create user
        // Default role is 'developer' if not provided (or restricted in future)
        const user = new User({
            name,
            email,
            passwordHash,
            role: role || "developer", // Allow role selection for now
        });

        await user.save();

        // Generate token
        const token = jwt.sign({ id: user._id.toString() }, JWT_SECRET, {
            expiresIn: "7d",
        });

        res.status(201).json({ user, token });
    } catch (error) {
        console.error("Register error:", error);
        res.status(500).json({ error: "Registration failed" });
    }
});

// POST /api/auth/login
router.post("/login", async (req: Request, res: Response) => {
    try {
        const { email, password } = req.body;

        const user = await User.findOne({ email });
        if (!user) {
            return res.status(400).json({ error: "Invalid login credentials" });
        }

        const isMatch = await bcrypt.compare(password, user.passwordHash);
        if (!isMatch) {
            return res.status(400).json({ error: "Invalid login credentials" });
        }

        const token = jwt.sign({ id: user._id.toString() }, JWT_SECRET, {
            expiresIn: "7d",
        });

        res.json({ user, token });
    } catch (error) {
        console.error("Login error:", error);
        res.status(500).json({ error: "Login failed" });
    }
});

// GET /api/auth/me
router.get("/me", auth, async (req: Request, res: Response) => {
    res.json({ user: (req as AuthRequest).user });
});

export default router;
