import mongoose, { Schema, Document } from "mongoose";

export type RunStatus = "queued" | "running" | "pass" | "warning" | "fail" | "error" | "aborted";

export interface IModuleResults {
    visual?: {
        totalScreenshots: number;
        totalDiffs: number;
        maxMismatchPercent: number;
        status: RunStatus;
    };
    layout?: {
        totalIssues: number;
        criticalIssues: number;
        status: RunStatus;
    };
    functional?: {
        brokenLinks: number;
        consoleErrors: number;
        formFailures: number;
        navFailures: number;
        status: RunStatus;
    };
    responsive?: {
        score: number;
        totalIssues: number;
        status: RunStatus;
    };
}

export interface ITestRun extends Document {
    projectId: mongoose.Types.ObjectId;
    status: RunStatus;
    modules: string[]; // which modules were run: ["visual", "layout", "functional"]
    moduleResults: IModuleResults;
    totalIssues: number;
    criticalIssues: number;
    warningIssues: number;
    duration: number; // milliseconds
    triggeredBy: string;
    isBlocking: boolean; // handoff gate: true if critical failures exist
    startedAt: Date;
    completedAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

const TestRunSchema = new Schema<ITestRun>(
    {
        projectId: {
            type: Schema.Types.ObjectId,
            ref: "Project",
            required: true,
            index: true,
        },
        status: {
            type: String,
            enum: ["queued", "running", "pass", "warning", "fail", "error", "aborted"],
            default: "queued",
        },
        modules: {
            type: [String],
            default: ["visual", "layout", "functional", "responsive"],
        },
        moduleResults: {
            type: Schema.Types.Mixed,
            default: {},
        },
        totalIssues: { type: Number, default: 0 },
        criticalIssues: { type: Number, default: 0 },
        warningIssues: { type: Number, default: 0 },
        duration: { type: Number, default: 0 },
        triggeredBy: { type: String, default: "manual" },
        isBlocking: { type: Boolean, default: false },
        startedAt: { type: Date, default: Date.now },
        completedAt: { type: Date },
    },
    { timestamps: true }
);

export const TestRun = mongoose.model<ITestRun>("TestRun", TestRunSchema);
