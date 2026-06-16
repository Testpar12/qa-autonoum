import { useEffect } from "react";
import { useRunStatus } from "../../hooks/useRunStatus";
import type { TestRun } from "../../types";

interface RunProgressPanelProps {
    runId: string | null;
    onComplete?: () => void;
    onStatusUpdate?: (run: TestRun) => void;
}

/**
 * Real-time run progress panel.
 * Shows live status updates during test execution.
 */
export function RunProgressPanel({ runId, onComplete, onStatusUpdate }: RunProgressPanelProps) {
    const { run, isLive, error } = useRunStatus(runId);

    // Notify parent of status updates
    useEffect(() => {
        if (run && onStatusUpdate) {
            onStatusUpdate(run);
        }
    }, [run, onStatusUpdate]);

    if (!runId) return null;

    // Notify parent when run completes
    if (run && !isLive && onComplete) {
        // Use a timeout to avoid calling during render
        setTimeout(onComplete, 100);
    }

    const getStatusColor = (status?: string) => {
        switch (status) {
            case "running": return "var(--blue)";
            case "pass": return "var(--green)";
            case "warning": return "var(--amber)";
            case "fail": return "var(--red)";
            case "error": return "var(--red)";
            default: return "var(--text-muted)";
        }
    };

    const getStatusIcon = (status?: string) => {
        switch (status) {
            case "queued": return "⏳";
            case "running": return "🔄";
            case "pass": return "✅";
            case "warning": return "⚠️";
            case "fail": return "❌";
            case "error": return "💥";
            default: return "•";
        }
    };

    const getModuleLabel = (module: string) => {
        switch (module) {
            case "visual": return "Visual Regression";
            case "layout": return "Layout Analysis";
            case "functional": return "Functional Testing";
            default: return module;
        }
    };

    const getModuleStatus = (module: string) => {
        if (!run?.moduleResults) return null;
        const result = run.moduleResults[module as keyof typeof run.moduleResults];
        return result?.status || null;
    };

    return (
        <div className="run-progress-panel" style={{
            background: "var(--bg-secondary)",
            border: "1px solid var(--border)",
            borderRadius: "12px",
            padding: "20px",
            marginBottom: "16px",
        }}>
            {/* Header */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <span style={{ fontSize: "20px" }}>{getStatusIcon(run?.status)}</span>
                    <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 600 }}>
                        Test Run {run?.status === "running" ? "In Progress......" : run?.status?.toUpperCase()}
                    </h3>
                </div>
                {isLive && (
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                        <button
                            onClick={async (e) => {
                                e.stopPropagation();
                                if (!runId) return;
                                try {
                                    const { runsApi } = await import("../../services/api");
                                    await runsApi.abort(runId);
                                } catch (err) {
                                    console.error("Failed to abort run", err);
                                }
                            }}
                            style={{
                                display: "inline-flex", alignItems: "center", gap: "6px",
                                fontSize: "11px", fontWeight: 800, color: "var(--red)",
                                background: "rgba(239, 68, 68, 0.08)", border: "1px solid rgba(239, 68, 68, 0.2)",
                                padding: "5px 12px", borderRadius: "10px", cursor: "pointer",
                                textTransform: "uppercase", letterSpacing: "0.05em",
                                transition: "all 0.2s ease"
                            }}
                            onMouseOver={(e) => {
                                e.currentTarget.style.background = "rgba(239, 68, 68, 0.15)";
                                e.currentTarget.style.borderColor = "rgba(239, 68, 68, 0.4)";
                            }}
                            onMouseOut={(e) => {
                                e.currentTarget.style.background = "rgba(239, 68, 68, 0.08)";
                                e.currentTarget.style.borderColor = "rgba(239, 68, 68, 0.2)";
                            }}
                        >
                            🛑 Abort
                        </button>
                        <span style={{
                            display: "inline-flex", alignItems: "center", gap: "6px",
                            fontSize: "12px", color: "var(--green)",
                            background: "rgba(34, 197, 94, 0.1)",
                            padding: "4px 10px", borderRadius: "12px",
                        }}>
                            <span style={{
                                width: "6px", height: "6px", borderRadius: "50%",
                                background: "var(--green)",
                                animation: "pulse 1.5s infinite",
                            }} />
                            LIVE
                        </span>
                    </div>
                )}
            </div>

            {error && (
                <div style={{
                    padding: "10px 14px", borderRadius: "8px",
                    background: "rgba(239, 68, 68, 0.1)",
                    color: "var(--red)", fontSize: "13px", marginBottom: "12px",
                }}>
                    {error}
                </div>
            )}

            {/* Module Progress */}
            {run?.modules && (
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    {run.modules.map((mod) => {
                        const modStatus = getModuleStatus(mod);
                        return (
                            <div key={mod} style={{
                                display: "flex", alignItems: "center", justifyContent: "space-between",
                                padding: "10px 14px", borderRadius: "8px",
                                background: "var(--bg-primary)",
                                border: `1px solid ${modStatus ? getStatusColor(modStatus) : "var(--border)"}`,
                                transition: "all 0.3s ease",
                            }}>
                                <span style={{ fontSize: "14px", fontWeight: 500 }}>
                                    {getModuleLabel(mod)}
                                </span>
                                <span style={{
                                    fontSize: "12px", fontWeight: 600,
                                    color: modStatus ? getStatusColor(modStatus) : "var(--text-muted)",
                                    textTransform: "uppercase",
                                }}>
                                    {modStatus || (run.status === "running" ? "pending" : "—")}
                                </span>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Results summary */}
            {run && !isLive && run.totalIssues !== undefined && (
                <div style={{
                    marginTop: "16px", padding: "12px 14px", borderRadius: "8px",
                    background: `${getStatusColor(run.status)}15`,
                    border: `1px solid ${getStatusColor(run.status)}40`,
                }}>
                    <div style={{ display: "flex", gap: "20px", fontSize: "13px" }}>
                        <span><strong>{run.totalIssues}</strong> total issues</span>
                        {run.criticalIssues > 0 && (
                            <span style={{ color: "var(--red)" }}>
                                <strong>{run.criticalIssues}</strong> critical
                            </span>
                        )}
                        {run.warningIssues > 0 && (
                            <span style={{ color: "var(--amber)" }}>
                                <strong>{run.warningIssues}</strong> warnings
                            </span>
                        )}
                        {run.duration && (
                            <span style={{ color: "var(--text-muted)" }}>
                                {(run.duration / 1000).toFixed(1)}s
                            </span>
                        )}
                    </div>
                    {run.isBlocking && (
                        <div style={{
                            marginTop: "8px", fontSize: "12px", color: "var(--red)",
                            fontWeight: 600,
                        }}>
                            🚫 BLOCKING — Critical issues detected. QA handoff blocked.
                        </div>
                    )}
                </div>
            )}

            <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
      `}</style>
        </div>
    );
}
