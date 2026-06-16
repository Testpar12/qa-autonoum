import mongoose from "mongoose";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import { User } from "../src/models/User.js";
import { Project } from "../src/models/Project.js";
import { connectDatabase } from "../src/database/connection.js";

dotenv.config();

async function adoptProjects() {
    try {
        await connectDatabase();
        console.log("Connected to database.");

        const adminEmail = "admin@sentinel.qa";
        let admin = await User.findOne({ email: adminEmail });

        if (!admin) {
            console.log("Creating default admin user...");
            const passwordHash = await bcrypt.hash("admin123", 8);
            admin = await User.create({
                name: "System Admin",
                email: adminEmail,
                passwordHash,
                role: "system_admin",
            });
            console.log(`Created admin: ${adminEmail} / admin123`);
        } else {
            console.log("Admin user found.");
        }

        const orphanProjects = await Project.find({ owner: { $exists: false } });
        console.log(`Found ${orphanProjects.length} orphan projects.`);

        if (orphanProjects.length > 0) {
            const updates = orphanProjects.map((p) => {
                p.owner = admin!._id;
                p.members = [admin!._id];
                return p.save();
            });

            await Promise.all(updates);
            console.log(`Successfully adopted ${updates.length} projects to ${adminEmail}`);
        } else {
            console.log("No orphan projects to adopt.");
        }

        process.exit(0);
    } catch (error) {
        console.error("Migration failed:", error);
        process.exit(1);
    }
}

adoptProjects();
