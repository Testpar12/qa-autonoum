import { useState, useEffect, useCallback } from "react";
import { resultsApi } from "../services/api";
import type { TestResult, ResultsSummary } from "../types";

export function useResults(runId: string | null, projectId: string | null = null) {
    const [results, setResults] = useState<TestResult[]>([]);
    const [summary, setSummary] = useState<ResultsSummary | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const fetchResults = useCallback(async () => {
        if (!runId && !projectId) return;
        try {
            setLoading(true);
            setError(null);

            const promises: Promise<any>[] = [];

            if (runId) {
                promises.push(resultsApi.listForRun(runId));
                promises.push(resultsApi.summary(runId));
            } else {
                promises.push(Promise.resolve([]));
                promises.push(Promise.resolve(null));
            }

            if (projectId) {
                promises.push(resultsApi.listManual(projectId));
            } else {
                promises.push(Promise.resolve([]));
            }

            const [runResults, , manualResults] = await Promise.all(promises);

            // Combine and sort: Critical first, then Warning, then others.
            const combined = [...runResults, ...manualResults];
            
            // "as the Statuses change, they should automatically move down."
            // "If it's Critical, it brings it up; Warnings and Ignored move down."
            const severityOrder: Record<string, number> = {
                critical: 0,
                warning: 1,
                info: 2,
                pass: 3,
                ignored: 4
            };

            combined.sort((a, b) => {
                const orderA = severityOrder[a.severity] ?? 99;
                const orderB = severityOrder[b.severity] ?? 99;
                if (orderA !== orderB) return orderA - orderB;
                return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
            });

            setResults(combined);

            // Re-calculate summary to include manual results
            // Total Issues = anything that is NOT pass or ignored
            const newSummary: ResultsSummary = {
                total: combined.filter(r => r.severity !== 'pass' && r.severity !== 'ignored').length,
                bySeverity: {
                    critical: combined.filter(r => r.severity === 'critical').length,
                    warning: combined.filter(r => r.severity === 'warning').length,
                    info: combined.filter(r => r.severity === 'info').length,
                    pass: combined.filter(r => r.severity === 'pass').length,
                    ignored: combined.filter(r => r.severity === 'ignored').length,
                },
                byModule: {
                    visual: combined.filter(r => r.module === 'visual').length,
                    layout: combined.filter(r => r.module === 'layout').length,
                    functional: combined.filter(r => r.module === 'functional').length,
                    manual: combined.filter(r => r.module === 'manual').length,
                },
                byCategory: combined.reduce((acc, r) => {
                    acc[r.category] = (acc[r.category] || 0) + 1;
                    return acc;
                }, {} as Record<string, number>)
            };
            setSummary(newSummary);
        } catch (err) {
            setError("Failed to fetch results");
            console.error(err);
        } finally {
            setLoading(false);
        }
    }, [runId, projectId]);

    useEffect(() => {
        fetchResults();
    }, [fetchResults]);

    return { results, summary, loading, error, fetchResults };
}
