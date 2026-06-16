// ─── Viewport & Mask Config ──────────────────────
export interface ViewportConfig {
    width: number;
    height: number;
    label: string;
}

export interface MaskConfig {
    selector: string;
    description?: string;
}

export interface PageConfig {
    path: string;
    label: string;
    isActive: boolean;
    lastCrawledAt?: string;
}

// ─── Project ─────────────────────────────────────
export interface User {
    _id: string;
    name: string;
    email: string;
    role: "system_admin" | "pm" | "developer_tl" | "qa_tl" | "developer" | "qa";
}

export interface ProjectStats {
    total: number;
    solved: number;
    critical: number;
    warning: number;
    manual: number;
    responsiveScore?: number;
    percentageSolved: number;
    hasRuns?: boolean;
}

export interface Project {
    _id: string;
    name: string;
    url: string;
    owner?: User;
    members?: User[];
    description?: string;
    isPasswordProtected?: boolean;
    sitePassword?: string;
    viewports: ViewportConfig[];
    masks: MaskConfig[];
    pages: PageConfig[];
    designTokens?: {
        allowedFonts: string[];
        allowedColors: string[];
    };
    aiTestingEnabled?: boolean;
    waitUntil?: "networkidle" | "load" | "domcontentloaded";
    blockThirdPartyResources?: boolean;
    platform?: "generic" | "shopify";
    shopifyPreviewThemeId?: string;
    status: "active" | "archived";
    lastRunAt?: string;
    lastRunStatus?: RunStatus;
    stats?: ProjectStats;
    createdAt: string;
    updatedAt: string;
}

// ─── Test Run ────────────────────────────────────
export type RunStatus = "queued" | "running" | "pass" | "warning" | "fail" | "error";

export interface ModuleResults {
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

export interface TestRun {
    _id: string;
    projectId: string;
    status: RunStatus;
    modules: string[];
    moduleResults: ModuleResults;
    totalIssues: number;
    criticalIssues: number;
    warningIssues: number;
    duration: number;
    triggeredBy: string;
    isBlocking: boolean;
    startedAt: string;
    completedAt?: string;
    createdAt: string;
    updatedAt: string;
}

// ─── Test Result ─────────────────────────────────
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

export interface TestResult {
    _id: string;
    runId: string;
    projectId: string;
    category: IssueCategory;
    severity: Severity;
    module: "visual" | "layout" | "functional" | "manual";
    viewport?: string;
    title: string;
    description: string;
    selector?: string;
    metadata?: {
        isAI?: boolean;
        [key: string]: any;
    };
    baselineScreenshot?: string;
    currentScreenshot?: string;
    diffImage?: string;
    mismatchPercent?: number;
    url?: string;
    statusCode?: number;
    consoleMessage?: string;
    consoleType?: string;
    pageUrl?: string;
    aiInsight?: string;
    imageUrl?: string;
    createdAt: string;
}

// ─── API Responses ───────────────────────────────
export interface ApiResponse<T> {
    data: T;
    message?: string;
}

export interface ResultsSummary {
    total: number;
    bySeverity: Record<Severity, number>;
    byModule: Record<string, number>;
    byCategory: Record<string, number>;
}

// ─── Manual QA (Tasks & Sessions) ────────────────

export interface Task {
    _id: string;
    projectId: string;
    name: string;
    description: string;
    status: "draft" | "ready_for_qa" | "in_qa" | "completed";
    browserEnforcement?: string;
    checklist: string[];
    baseUrl?: string;
}

export interface TestSession {
    _id: string;
    taskId?: string;
    projectId: string;
    browserType: string;
    startTime: string;
    endTime?: string;
    status: "draft" | "approved" | "rejected";
    coverage: {
        totalUrls: number;
        visitedUrls: string[];
        percentage: number;
    };
    activityLogs: Array<{
        type: string;
        timestamp: string;
        details: any;
    }>;
}
