import { useState, useEffect, useCallback } from "react";
import type { TestRun } from "../types/index";
import { BACKEND_URL } from "../services/api";

/**
 * Real-time run status hook using SSE.
 * Connects to the backend's SSE endpoint and provides live updates.
 */
export function useRunStatus(runId: string | null) {
    const [run, setRun] = useState<TestRun | null>(null);
    const [isLive, setIsLive] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!runId) {
            setRun(null);
            setIsLive(false);
            return;
        }

        setIsLive(true);
        setError(null);

        const eventSource = new EventSource(`${BACKEND_URL}/api/runs/${runId}/status`);

        eventSource.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                if (data.error) {
                    setError(data.error);
                    setIsLive(false);
                    eventSource.close();
                    return;
                }
                setRun(data);

                // Close when run is complete
                if (["pass", "warning", "fail", "error"].includes(data.status)) {
                    setIsLive(false);
                    eventSource.close();
                }
            } catch {
                setError("Failed to parse run status");
            }
        };

        eventSource.onerror = () => {
            setIsLive(false);
            eventSource.close();
        };

        return () => {
            eventSource.close();
            setIsLive(false);
        };
    }, [runId]);

    const refresh = useCallback(async () => {
        if (!runId) return;
        try {
            const res = await fetch(`${BACKEND_URL}/api/runs/${runId}`);
            const json = await res.json();
            setRun(json.data);
        } catch {
            setError("Failed to refresh run");
        }
    }, [runId]);

    return { run, isLive, error, refresh };
}
