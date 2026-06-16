import { useState, useEffect, useCallback } from "react";
import { runsApi } from "../services/api";
import type { TestRun } from "../types";

export function useRuns(projectId: string | null) {
    const [runs, setRuns] = useState<TestRun[]>([]);
    const [activeRun, setActiveRun] = useState<TestRun | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const fetchRuns = useCallback(async () => {
        if (!projectId) return [];
        try {
            setLoading(true);
            setError(null);
            const data = await runsApi.listForProject(projectId);
            setRuns(data);
            return data;
        } catch (err) {
            setError("Failed to fetch runs");
            console.error(err);
            return [];
        } finally {
            setLoading(false);
        }
    }, [projectId]);

    useEffect(() => {
        fetchRuns();
    }, [fetchRuns]);

    const triggerRun = async (modules?: string[]) => {
        if (!projectId) return;
        try {
            const run = await runsApi.trigger(projectId, modules);
            setRuns((prev) => [run, ...prev]);
            setActiveRun(run);
            return run;
        } catch (err) {
            setError("Failed to trigger run");
            console.error(err);
        }
    };

    const selectRun = async (runId: string) => {
        try {
            const run = await runsApi.get(runId);
            setActiveRun(run);
        } catch (err) {
            console.error(err);
        }
    };

    const updateRun = (updatedRun: TestRun) => {
        setRuns((prev) => prev.map((r) => (r._id === updatedRun._id ? updatedRun : r)));
        if (activeRun?._id === updatedRun._id) {
            setActiveRun(updatedRun);
        }
    };

    return { runs, activeRun, loading, error, fetchRuns, triggerRun, selectRun, updateRun };
}
