import mongoose, { Schema, Document } from "mongoose";

export type Severity = "critical" | "warning" | "info" | "pass" | "ignored";
export type IssueCategory =
    | "visual-diff"
    | "horizontal-scroll"
    | "element-overlap"
    | "inline-css"
    | "non-token-usage"
    | "broken-link"
    | "form-failure"
    | "nav-failure"
    | "console-error"
    | "console-warning"
    | "manual-bug"
    | "responsive-layout"
    | "responsive-ux"
    | "responsive-visual";

export interface ITestResult extends Document {
    runId?: mongoose.Types.ObjectId;
    projectId: mongoose.Types.ObjectId;
    category: IssueCategory;
    severity: Severity;
    module: "visual" | "layout" | "functional" | "manual";
    viewport?: string;
    title: string;
    description: string;
    selector?: string; // CSS selector of affected element
    metadata?: Record<string, unknown>;
    // Visual diff specific
    baselineScreenshot?: string;
    currentScreenshot?: string;
    diffImage?: string;
    mismatchPercent?: number;
    // Link checker specific
    url?: string;
    statusCode?: number;
    // Console error specific
    consoleMessage?: string;
    consoleType?: string;
    // Multi-page
    pageUrl?: string;
    aiInsight?: string;
    imageUrl?: string; // For manual link issues
    createdAt: Date;
}

const TestResultSchema = new Schema<ITestResult>(
    {
        runId: {
            type: Schema.Types.ObjectId,
            ref: "TestRun",
            required: false,
            index: true,
        },
        projectId: {
            type: Schema.Types.ObjectId,
            ref: "Project",
            required: true,
            index: true,
        },
        category: {
            type: String,
            enum: [
                "visual-diff",
                "horizontal-scroll",
                "element-overlap",
                "inline-css",
                "non-token-usage",
                "broken-link",
                "form-failure",
                "nav-failure",
                "console-error",
                "console-warning",
                "manual-bug",
                "responsive-layout",
                "responsive-ux",
                "responsive-visual",
            ],
            required: true,
        },
        severity: {
            type: String,
            enum: ["critical", "warning", "info", "pass", "ignored"],
            required: true,
        },
        module: {
            type: String,
            enum: ["visual", "layout", "functional", "manual"],
            required: true,
        },
        viewport: { type: String },
        title: { type: String, required: true },
        description: { type: String, required: true },
        selector: { type: String },
        metadata: { type: Schema.Types.Mixed },
        baselineScreenshot: { type: String },
        currentScreenshot: { type: String },
        diffImage: { type: String },
        mismatchPercent: { type: Number },
        url: { type: String },
        statusCode: { type: Number },
        consoleMessage: { type: String },
        consoleType: { type: String },
        pageUrl: { type: String },
        aiInsight: { type: String }, // AI-generated explanation of the diff
        imageUrl: { type: String },
    },
    { timestamps: true }
);

export const TestResult = mongoose.model<ITestResult>(
    "TestResult",
    TestResultSchema
);
