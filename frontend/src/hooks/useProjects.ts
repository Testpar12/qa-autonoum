import { useState, useEffect, useCallback } from "react";
import { projectsApi } from "../services/api";
import type { Project } from "../types";

export function useProjects() {
    const [projects, setProjects] = useState<Project[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchProjects = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const data = await projectsApi.list();
            setProjects(data);
        } catch (err) {
            setError("Failed to fetch projects");
            console.error(err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchProjects();
    }, [fetchProjects]);

    const createProject = async (data: Partial<Project>) => {
        const project = await projectsApi.create(data);
        setProjects((prev) => [project, ...prev]);
        return project;
    };

    const archiveProject = async (id: string) => {
        await projectsApi.archive(id);
        setProjects((prev) => prev.filter((p) => p._id !== id));
    };

    return { projects, loading, error, fetchProjects, createProject, archiveProject };
}
