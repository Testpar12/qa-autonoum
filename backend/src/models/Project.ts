import mongoose, { Schema, Document } from "mongoose";

export interface IViewportConfig {
    width: number;
    height: number;
    label: string;
}

export interface IMaskConfig {
    selector: string;
    description?: string;
}

export interface IPageConfig {
    path: string;        // e.g. "/", "/collections", "/products/gold-ring"
    label: string;       // e.g. "Home", "Collections", "Gold Ring"
    isActive: boolean;   // toggle per-page testing on/off
    lastCrawledAt?: Date;
}

export interface IProject extends Document {
    name: string;
    url: string;
    owner: mongoose.Types.ObjectId;   // User who created the project
    members: mongoose.Types.ObjectId[]; // List of users with access
    platform: "generic" | "shopify";
    shopifyPreviewThemeId?: string;
    description?: string;
    isPasswordProtected?: boolean;
    sitePassword?: string;
    viewports: IViewportConfig[];
    masks: IMaskConfig[];
    pages: IPageConfig[];
    designTokens?: {
        allowedFonts: string[];
        allowedColors: string[];
    };
    aiTestingEnabled?: boolean;
    waitUntil?: "networkidle" | "load" | "domcontentloaded";
    blockThirdPartyResources?: boolean;
    status: "active" | "archived";
    lastRunAt?: Date;
    lastRunStatus?: "pass" | "warning" | "fail";
    createdAt: Date;
    updatedAt: Date;
}

const ViewportConfigSchema = new Schema<IViewportConfig>(
    {
        width: { type: Number, required: true },
        height: { type: Number, required: true },
        label: { type: String, required: true },
    },
    { _id: false }
);

const MaskConfigSchema = new Schema<IMaskConfig>(
    {
        selector: { type: String, required: true },
        description: { type: String },
    },
    { _id: false }
);

const PageConfigSchema = new Schema<IPageConfig>(
    {
        path: { type: String, required: true },
        label: { type: String, required: true },
        isActive: { type: Boolean, default: true },
        lastCrawledAt: { type: Date },
    },
    { _id: false }
);

const ProjectSchema = new Schema<IProject>(
    {
        name: { type: String, required: true, trim: true },
        url: { type: String, required: true, trim: true },
        owner: { type: Schema.Types.ObjectId, ref: "User", required: true },
        members: [{ type: Schema.Types.ObjectId, ref: "User" }],
        description: { type: String, trim: true },
        isPasswordProtected: { type: Boolean, default: false },
        sitePassword: { type: String, trim: true },
        platform: {
            type: String,
            enum: ["generic", "shopify"],
            default: "generic",
        },
        shopifyPreviewThemeId: { type: String, trim: true },
        viewports: {
            type: [ViewportConfigSchema],
            default: [
                { width: 1440, height: 900, label: "Desktop" },
            ],
        },
        masks: { type: [MaskConfigSchema], default: [] },
        pages: {
            type: [PageConfigSchema],
            default: [{ path: "/", label: "Home", isActive: true }],
        },
        designTokens: {
            allowedFonts: { type: [String], default: [] },
            allowedColors: { type: [String], default: [] },
        },
        aiTestingEnabled: { type: Boolean, default: false },
        waitUntil: { 
            type: String, 
            enum: ["networkidle", "load", "domcontentloaded"], 
            default: "networkidle" 
        },
        blockThirdPartyResources: { type: Boolean, default: true },
        status: {
            type: String,
            enum: ["active", "archived"],
            default: "active",
        },
        lastRunAt: { type: Date },
        lastRunStatus: {
            type: String,
            enum: ["pass", "warning", "fail"],
        },
    },
    { timestamps: true }
);

export const Project = mongoose.model<IProject>("Project", ProjectSchema);
