import express from "express";
import cors from "cors";
import path from "path";
import { config } from "./config/index.js";
import { connectDatabase } from "./database/connection.js";
import projectRoutes from "./routes/projects.js";
import runRoutes from "./routes/runs.js";
import resultRoutes from "./routes/results.js";
import baselineRoutes from "./routes/baselines.js";
import authRoutes from "./routes/auth.js";
import usersRoutes from "./routes/users.js";
import tasksRoutes from "./routes/tasks.js";

const app = express();

// Middleware
app.use(cors({
    origin: [
        "http://localhost:80",
        "http://localhost:5173",
        "http://shopify.zooq.app",
        "https://shopify.zooq.app",
        "http://localhost",
        "http://localhost:5173"
    ],
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
}));
app.use(express.json());

// Serve artifacts statically
app.use("/artifacts", express.static(path.join(process.cwd(), config.artifactsDir || "artifacts")));

// API Routes
app.use("/api/projects", projectRoutes);
app.use("/api/runs", runRoutes);
app.use("/api/results", resultRoutes);
app.use("/api/baselines", baselineRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/tasks", tasksRoutes);

// Health check
app.get("/api/health", (_req, res) => {
    res.json({
        status: "ok",
        name: "Sentinel QA",
        version: "1.0.0",
        uptime: process.uptime(),
    });
});

// Start server
async function start() {
    await connectDatabase();

    app.listen(config.port, "0.0.0.0", () => {
        console.log(`
  ╔═══════════════════════════════════════════╗
  ║          🛡️  Sentinel QA Backend          ║
  ║                                           ║
  ║   Server:  http://0.0.0.0:${config.port}            ║
  ║   Env:     ${config.nodeEnv.padEnd(28)}║
  ╚═══════════════════════════════════════════╝
    `);
    });
}

start().catch(console.error);

export default app;
