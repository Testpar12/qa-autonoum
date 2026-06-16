import axios from "axios";
import type {
    Project,
    TestRun,
    TestResult,
    ApiResponse,
    ResultsSummary,
    ProjectStats,
    Task,
    TestSession,
} from "../types";

// Use the current host to ensure network access works (localhost vs IP)
const currentHost = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
const currentProtocol = typeof window !== 'undefined' ? window.location.protocol : 'http:';

export const BACKEND_URL = currentHost.includes('zooq.app')
    ? `${currentProtocol}//shopifyapi.zooq.app`
    : `http://${currentHost}:4000`;

const api = axios.create({
    baseURL: `${BACKEND_URL}/api`,
    headers: { "Content-Type": "application/json" },
});

// Add auth token to requests
api.interceptors.request.use((config) => {
    const token = localStorage.getItem("token");
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// ─── Projects ────────────────────────────────────
export const projectsApi = {
    list: () =>
        api.get<ApiResponse<Project[]>>("/projects").then((r) => r.data.data),

    get: (id: string) =>
        api.get<ApiResponse<Project>>(`/projects/${id}`).then((r) => r.data.data),

    create: (data: Partial<Project>) =>
        api.post<ApiResponse<Project>>("/projects", data).then((r) => r.data.data),

    update: (id: string, data: Partial<Project>) =>
        api
            .put<ApiResponse<Project>>(`/projects/${id}`, data)
            .then((r) => r.data.data),

    archive: (id: string) =>
        api.delete<ApiResponse<Project>>(`/projects/${id}`).then((r) => r.data.data),

    crawlPages: (id: string) =>
        api.post<ApiResponse<{ discovered: number; total: number; pages: any[] }>>(
            `/projects/${id}/crawl`
        ).then((r) => r.data.data),

    addMember: (id: string, email: string) =>
        api.post<ApiResponse<Project>>(`/projects/${id}/members`, { email }).then((r) => r.data.data),

    removeMember: (id: string, userId: string) =>
        api.delete<ApiResponse<Project>>(`/projects/${id}/members/${userId}`).then((r) => r.data.data),

    getStats: (id: string) =>
        api.get<ApiResponse<ProjectStats>>(`/results/project/${id}/stats`).then((r) => r.data.data),
};

// ─── Runs ────────────────────────────────────────
export const runsApi = {
    trigger: (projectId: string, modules?: string[]) =>
        api
            .post<ApiResponse<TestRun>>(`/runs/${projectId}`, { modules })
            .then((r) => r.data.data),

    listForProject: (projectId: string, limit = 20) =>
        api
            .get<ApiResponse<TestRun[]>>(`/runs/project/${projectId}`, {
                params: { limit },
            })
            .then((r) => r.data.data),

    get: (id: string) =>
        api.get<ApiResponse<TestRun>>(`/runs/${id}`).then((r) => r.data.data),

    abort: (id: string) =>
        api.post<{ message: string }>(`/runs/${id}/abort`).then((r) => r.data),
};

// ─── Results ─────────────────────────────────────
export const resultsApi = {
    listForRun: (runId: string, filters?: Record<string, string>) =>
        api
            .get<ApiResponse<TestResult[]>>(`/results/run/${runId}`, {
                params: filters,
            })
            .then((r) => r.data.data),

    summary: (runId: string) =>
        api
            .get<ApiResponse<ResultsSummary>>(`/results/run/${runId}/summary`)
            .then((r) => r.data.data),

    get: (id: string) =>
        api.get<ApiResponse<TestResult>>(`/results/${id}`).then((r) => r.data.data),

    updateSeverity: (id: string, severity: string) =>
        api.patch(`/results/${id}/severity`, { severity }).then((r) => r.data),

    bulkUpdateSeverity: (ids: string[], severity: string) =>
        api.patch(`/results/bulk-severity`, { ids, severity }).then((r) => r.data),

    listManual: (projectId: string) =>
        api.get<ApiResponse<TestResult[]>>(`/results/project/${projectId}/manual`).then((r) => r.data.data),

    createManual: async (formData: FormData): Promise<TestResult> => {
        const response = await api.post("/results/manual", formData, {
            headers: { "Content-Type": "multipart/form-data" },
        });
        return response.data.data;
    },

    updateManual: async (id: string, formData: FormData): Promise<TestResult> => {
        const response = await api.put(`/results/manual/${id}`, formData, {
            headers: { "Content-Type": "multipart/form-data" },
        });
        return response.data.data;
    },

    deleteManual: async (id: string): Promise<void> => {
        await api.delete(`/results/manual/${id}`);
    },
};

// ─── Baselines ───────────────────────────────────
export interface BaselineInfo {
    viewport: string;
    filename: string;
    relativePath: string;
    exists: boolean;
    pagePath?: string;
}

export const baselinesApi = {
    list: (projectId: string, pagePath = "/") =>
        api
            .get<ApiResponse<BaselineInfo[]>>(`/baselines/${projectId}`, {
                params: { pagePath },
            })
            .then((r) => r.data.data),

    listAllEntries: (projectId: string) =>
        api
            .get<ApiResponse<Record<string, BaselineInfo[]>>>(`/baselines/${projectId}/all-pages`)
            .then((r) => r.data.data),

    upload: (projectId: string, viewport: string, file: File, pagePath = "/") => {
        const formData = new FormData();
        formData.append("baseline", file);
        formData.append("viewport", viewport);
        formData.append("pagePath", pagePath);
        return api
            .post(`/baselines/${projectId}/upload`, formData, {
                headers: { "Content-Type": "multipart/form-data" },
            })
            .then((r) => r.data);
    },

    delete: (projectId: string, viewport: string, pagePath = "/") =>
        api
            .delete(`/baselines/${projectId}/${encodeURIComponent(viewport)}`, {
                params: { pagePath },
            })
            .then((r) => r.data),
};

// ─── Health ──────────────────────────────────────
export const healthApi = {
    check: () => api.get("/health").then((r) => r.data),
};

// ─── Users ───────────────────────────────────────
export const usersApi = {
    getAll: () => api.get<ApiResponse<import("../types").User[]>>("/users").then((r) => r.data.data),

    create: (data: Partial<import("../types").User> & { password?: string }) =>
        api.post<ApiResponse<import("../types").User>>("/users", data).then((r) => r.data.data),

    updateRole: (userId: string, role: string) =>
        api.put<ApiResponse<import("../types").User>>(`/users/${userId}/role`, { role }).then((r) => r.data.data),

    delete: (userId: string) =>
        api.delete<{ message: string }>(`/users/${userId}`).then((r) => r.data),

    updatePassword: (data: any) =>
        api.put<{ message: string }>("/users/profile/password", data).then((r) => r.data),
};

export const resolveArtifactUrl = (url?: string) => {
    if (!url) return "";
    if (url.startsWith("http")) return url;
    return `${BACKEND_URL}/artifacts/${url}`;
};

// ─── Tasks & Sessions ───────────────────────────
export const tasksApi = {
    listForProject: (projectId: string) =>
        api.get<ApiResponse<Task[]>>(`/tasks/project/${projectId}`).then((r) => r.data.data),

    listSessions: (projectId: string) =>
        api.get<ApiResponse<TestSession[]>>(`/tasks/sessions/project/${projectId}`).then((r) => r.data.data),

    create: (data: Partial<Task>) =>
        api.post<ApiResponse<Task>>("/tasks", data).then((r) => r.data.data),

    markReady: (id: string) =>
        api.patch<ApiResponse<Task>>(`/tasks/${id}/ready`).then((r) => r.data.data),
};

export default api;
