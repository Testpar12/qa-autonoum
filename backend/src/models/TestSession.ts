import mongoose, { Schema, Document } from "mongoose";

export type SessionStatus = "draft" | "ready_for_qa" | "in_qa" | "rejected" | "approved" | "ready_for_retest";

export interface ITestSession extends Document {
    taskId: mongoose.Types.ObjectId;
    projectId: mongoose.Types.ObjectId;
    testerId: mongoose.Types.ObjectId;
    status: SessionStatus;
    startTime?: Date;
    endTime?: Date;
    browserType: "chromium" | "firefox" | "webkit";
    coverage: {
        totalUrls: number;
        visitedUrls: string[];
        percentage: number;
    };
    checklists: {
        item: string;
        isCompleted: boolean;
        type: "manual" | "auto";
    }[];
    metrics: {
        totalInteractions: number;
        consoleErrors: number;
        networkFailures: number;
    };
    createdAt: Date;
    updatedAt: Date;
}

const TestSessionSchema = new Schema({
    taskId: { type: Schema.Types.ObjectId, ref: "Task", required: true },
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
    testerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    status: { 
        type: String, 
        enum: ["draft", "ready_for_qa", "in_qa", "rejected", "approved", "ready_for_retest"],
        default: "ready_for_qa"
    },
    startTime: { type: Date },
    endTime: { type: Date },
    browserType: { 
        type: String, 
        enum: ["chromium", "firefox", "webkit"],
        default: "chromium"
    },
    coverage: {
        totalUrls: { type: Number, default: 0 },
        visitedUrls: [{ type: String }],
        percentage: { type: Number, default: 0 }
    },
    checklists: [{
        item: { type: String, required: true },
        isCompleted: { type: Boolean, default: false },
        type: { type: String, enum: ["manual", "auto"], default: "manual" }
    }],
    metrics: {
        totalInteractions: { type: Number, default: 0 },
        consoleErrors: { type: Number, default: 0 },
        networkFailures: { type: Number, default: 0 }
    }
}, { timestamps: true });

export const TestSession = mongoose.model<ITestSession>("TestSession", TestSessionSchema);
