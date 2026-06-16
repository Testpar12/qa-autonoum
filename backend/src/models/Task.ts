import mongoose, { Schema, Document } from "mongoose";

export interface ITask extends Document {
    projectId: mongoose.Types.ObjectId;
    name: string;
    description: string;
    baseUrl: string;
    status: "draft" | "ready_for_qa" | "in_qa" | "completed";
    requiredBrowsers: string[];
    requiredPages?: string[];
    checklist: string[];
    creatorId: mongoose.Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}

const TaskSchema = new Schema({
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
    name: { type: String, required: true },
    description: { type: String },
    baseUrl: { type: String, required: true },
    status: { 
        type: String, 
        enum: ["draft", "ready_for_qa", "in_qa", "completed"],
        default: "draft"
    },
    requiredBrowsers: [{ 
        type: String, 
        enum: ["chromium", "firefox", "webkit"],
        default: ["chromium"]
    }],
    requiredPages: [{ type: String }],
    checklist: [{ type: String }],
    creatorId: { type: Schema.Types.ObjectId, ref: "User", required: true }
}, { timestamps: true });

export const Task = mongoose.model<ITask>("Task", TaskSchema);
