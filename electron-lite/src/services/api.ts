import axios from "axios";
import type {
    Project,
    TestRun,
    TestResult,
    ApiResponse,
    ProjectStats,
    User,
    Task,
    TestSession,
} from "../types/index.ts";

// Connect to central PC host node automatically:
export const BACKEND_URL = "http://172.168.17.212:4000";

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
};

// ─── Results ─────────────────────────────────────
export const resultsApi = {
    listForRun: (runId: string, filters?: Record<string, string>) =>
        api
            .get<ApiResponse<TestResult[]>>(`/results/run/${runId}`, {
                params: filters,
            })
            .then((r) => r.data.data),

    get: (id: string) =>
        api.get<ApiResponse<TestResult>>(`/results/${id}`).then((r) => r.data.data),

    listAllForProject: (projectId: string) =>
        api.get<ApiResponse<TestResult[]>>(`/results/project/${projectId}`).then((r) => r.data.data),

    listManualForProject: (projectId: string) =>
        api.get<ApiResponse<TestResult[]>>(`/results/project/${projectId}/manual`).then((r) => r.data.data),

    createManual: (formData: FormData) =>
        api.post<ApiResponse<TestResult>>("/results/manual", formData, {
            headers: { "Content-Type": "multipart/form-data" },
        }).then((r) => r.data.data),
};

// ─── Users & Team ───────────────────────────────
export const usersApi = {
    list: () =>
        api.get<ApiResponse<User[]>>("/users").then((r) => r.data.data),

    updateRole: (id: string, role: string) =>
        api.put<ApiResponse<User>>(`/users/${id}/role`, { role }).then((r) => r.data.data),
};

// ─── Tasks & Sessions ───────────────────────────
export const tasksApi = {
    listForProject: (projectId: string) =>
        api.get<ApiResponse<Task[]>>(`/tasks/project/${projectId}`).then((r) => r.data.data),

    listSessionsForProject: (projectId: string) =>
        api.get<ApiResponse<TestSession[]>>(`/tasks/sessions/project/${projectId}`).then((r) => r.data.data),

    create: (taskData: Partial<Task>) =>
        api.post<ApiResponse<Task>>("/tasks", taskData).then((r) => r.data.data),

    markReady: (id: string) =>
        api.patch<ApiResponse<Task>>(`/tasks/${id}/ready`).then((r) => r.data.data),

    startSession: (taskId: string, browserType: string) =>
        api.post<ApiResponse<TestSession>>(`/tasks/${taskId}/session`, { browserType }).then((r) => r.data.data),

    updateSession: (id: string, data: Partial<TestSession>) =>
        api.patch<ApiResponse<TestSession>>(`/tasks/session/${id}`, data).then((r) => r.data.data),

    endSession: (id: string) =>
        api.post<ApiResponse<TestSession>>(`/tasks/session/${id}/end`).then((r) => r.data.data),
};

// ─── Auth (Lite) ─────────────────────────────────
export const authApi = {
    login: (credentials: any) => 
        api.post<{ token: string; user: any }>("/auth/login", credentials).then(r => r.data),
};

export const resolveArtifactUrl = (path?: string) => {
    if (!path) return "";
    if (path.startsWith("http")) return path;
    return `${BACKEND_URL}/artifacts/${path}`;
};

export default api;
