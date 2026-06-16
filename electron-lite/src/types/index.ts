// ─── Viewport & Mapping ──────────────────────────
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
}

// ─── Project & Stats ─────────────────────────────
export interface User {
    _id: string;
    name: string;
    email: string;
    role: "system_admin" | "pm" | "developer_tl" | "qa_tl" | "developer" | "qa";
    createdAt?: string;
}

export interface ProjectStats {
    total: number;
    solved: number;
    critical: number;
    warning: number;
    manual: number;
    percentageSolved: number;
    hasRuns?: boolean;
    responsiveScore?: number;
}

export interface Project {
    _id: string;
    name: string;
    url: string;
    owner?: User;
    members?: User[];
    description?: string;
    viewports: ViewportConfig[];
    masks: MaskConfig[];
    pages: PageConfig[];
    status: "active" | "archived";
    lastRunAt?: string;
    lastRunStatus?: RunStatus;
    stats?: ProjectStats;
    createdAt: string;
    updatedAt: string;
}

// ─── Test Run ────────────────────────────────────
export type RunStatus = "queued" | "running" | "pass" | "warning" | "fail" | "error";

export interface TestRun {
    _id: string;
    projectId: string;
    status: RunStatus;
    modules: string[];
    totalIssues: number;
    criticalIssues: number;
    warningIssues: number;
    duration: number;
    startedAt: string;
    completedAt?: string;
    createdAt: string;
}

// ─── Test Result ─────────────────────────────────
export type Severity = "critical" | "warning" | "info" | "pass" | "ignored";
export type IssueCategory = string;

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
    metadata?: any;
    baselineScreenshot?: string;
    currentScreenshot?: string;
    diffImage?: string;
    mismatchPercent?: number;
    url?: string;
    pageUrl?: string;
    aiInsight?: string;
    imageUrl?: string;
    createdAt: string;
}

// ─── Task & Session ──────────────────────────────
export interface Task {
    _id: string;
    projectId: string;
    name: string;
    description?: string;
    baseUrl: string;
    status: "draft" | "ready_for_qa" | "in_qa" | "completed";
    requiredBrowsers: string[];
    requiredPages?: string[];
    checklist: string[];
    creatorId: string;
    createdAt: string;
}

export interface TestSession {
    _id: string;
    taskId: string;
    projectId: string;
    testerId: string;
    status: "draft" | "ready_for_qa" | "in_qa" | "rejected" | "approved" | "ready_for_retest";
    startTime?: string;
    endTime?: string;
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
    createdAt: string;
}

// ─── API Responses ───────────────────────────────
export interface ApiResponse<T> {
    data: T;
    message?: string;
}
