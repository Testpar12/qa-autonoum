/**
 * Worker Manager
 * 
 * Spawns child processes to execute test runs off the main thread.
 * Uses child_process.fork() which inherits the parent's tsx loaders,
 * ensuring TypeScript module resolution works correctly.
 */
import { fork } from "child_process";
import path from "path";

/**
 * Detect whether we are running under tsx (TypeScript execution).
 * When running via `tsx`, we load the .ts worker file directly.
 * When running compiled JS (production), we load the .js file from dist.
 */
function getWorkerPath(): string {
    const isTsx = !!process.env.TSX || __filename.endsWith(".ts");

    if (isTsx) {
        return path.resolve(__dirname, "runWorker.ts");
    }

    return path.resolve(__dirname, "runWorker.js");
}

/**
 * Spawn a child process to execute a test run.
 * The child process runs in a completely separate V8 isolate with its own
 * event loop and MongoDB connection, keeping the main Express thread unblocked.
 * 
 * Using fork() instead of worker_threads because fork() inherits the
 * parent's execArgv (including tsx loaders), making TypeScript resolution
 * work seamlessly in both dev and production.
 */
export function spawnRunWorker(runId: string): void {
    const workerPath = getWorkerPath();

    const child = fork(workerPath, [], {
        // Pass runId as an environment variable since fork doesn't have workerData
        env: { ...process.env, RUN_ID: runId },
        // Inherit the parent's execArgv so tsx loaders are active in the child
        execArgv: process.execArgv,
        stdio: ["pipe", "inherit", "inherit", "ipc"],
    });

    console.log(`[WorkerManager] Spawned worker for run ${runId} (pid: ${child.pid})`);

    child.on("message", (msg: any) => {
        if (msg.type === "done") {
            console.log(`[WorkerManager] Run ${msg.runId} completed successfully`);
        } else if (msg.type === "error") {
            console.error(`[WorkerManager] Run ${msg.runId} failed: ${msg.error}`);
        }
    });

    child.on("error", (error) => {
        console.error(`[WorkerManager] Worker error for run ${runId}:`, error);
    });

    child.on("exit", (code) => {
        if (code !== 0) {
            console.error(`[WorkerManager] Worker for run ${runId} exited with code ${code}`);
        }
    });
}
