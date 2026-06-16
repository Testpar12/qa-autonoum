import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { User, IUser } from "../models/User.js";

// Extend Express Request to include user
export interface AuthRequest extends Request {
    user?: IUser;
    token?: string;
}

const JWT_SECRET = process.env.JWT_SECRET || "dev_secret_do_not_use_in_prod";

export const auth = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const token = req.header("Authorization")?.replace("Bearer ", "");

        if (!token) {
            throw new Error();
        }

        const decoded = jwt.verify(token, JWT_SECRET) as { id: string };
        const user = await User.findById(decoded.id);

        if (!user) {
            throw new Error();
        }

        (req as AuthRequest).user = user;
        (req as AuthRequest).token = token;
        next();
    } catch (error) {
        res.status(401).send({ error: "Please authenticate." });
    }
};

// Middleware to check for specific roles
export const authorize = (roles: string[]) => {
    return (req: Request, res: Response, next: NextFunction) => {
        const user = (req as AuthRequest).user;
        if (!user || !roles.includes(user.role)) {
            return res.status(403).json({ error: "Access denied." });
        }
        next();
    };
};
