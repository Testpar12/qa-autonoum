/**
 * Worker Process Entry Point
 * 
 * This script runs inside a forked child process.
 * It establishes its own MongoDB connection, executes the test run,
 * and posts completion/error status back to the parent process.
 */
import mongoose from "mongoose";
import { config } from "../config/index.js";
import { executeRun } from "./runOrchestrator.js";

const runId = process.env.RUN_ID;

if (!runId) {
    console.error("[Worker] No RUN_ID provided");
    process.exit(1);
}

async function main() {
    try {
        // Each worker gets its own Mongoose connection
        await mongoose.connect(config.mongoUri);
        console.log(`[Worker] Connected to MongoDB for run ${runId}`);

        await executeRun(runId!);

        process.send?.({ type: "done", runId });
    } catch (error: any) {
        console.error(`[Worker] Run ${runId} failed:`, error);
        process.send?.({
            type: "error",
            runId,
            error: error.message || String(error),
        });
    } finally {
        // Clean up the connection before exiting
        await mongoose.disconnect();
        console.log(`[Worker] Disconnected from MongoDB for run ${runId}`);
        process.exit(0);
    }
}

main();
