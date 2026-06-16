import type { TestRun } from "../../types";
import { Badge } from "../common/Badge";

interface RunHistoryProps {
    runs: TestRun[];
    loading: boolean;
    onSelectRun: (runId: string) => void;
    activeRunId?: string;
}

function formatDuration(ms: number): string {
    if (ms < 1000) return `${ms}ms`;
    const seconds = Math.floor(ms / 1000);
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    const remaining = seconds % 60;
    return `${minutes}m ${remaining}s`;
}

function formatTime(dateStr: string): string {
    const date = new Date(dateStr);
    return date.toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

export function RunHistory({ runs, loading, onSelectRun, activeRunId }: RunHistoryProps) {
    if (loading) {
        return (
            <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                    <div key={i} className="p-3 rounded-lg border border-border animate-pulse">
                        <div className="h-4 bg-surface rounded w-24" />
                        <div className="h-3 bg-surface rounded w-16 mt-2" />
                    </div>
                ))}
            </div>
        );
    }

    if (runs.length === 0) {
        return (
            <div className="text-center py-8">
                <p className="text-sm text-text-muted">No runs yet</p>
            </div>
        );
    }

    return (
        <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1 custom-scrollbar">
            {runs.map((run) => (
                <button
                    key={run._id}
                    onClick={() => onSelectRun(run._id)}
                    className={`w-full text-left p-3 rounded-lg border transition-all ${activeRunId === run._id
                        ? "border-blue bg-blue/5"
                        : "border-border hover:border-blue/30 hover:bg-surface"
                        }`}
                >
                    <div className="flex items-center justify-between">
                        <Badge variant={run.status}>
                            {run.status.charAt(0).toUpperCase() + run.status.slice(1)}
                        </Badge>
                        {run.duration > 0 && (
                            <span className="text-xs text-text-muted font-mono">
                                {formatDuration(run.duration)}
                            </span>
                        )}
                    </div>
                    <div className="flex items-center justify-between mt-2">
                        <span className="text-xs text-text-muted">
                            {formatTime(run.createdAt)}
                        </span>
                        <div className="flex items-center gap-2">
                            {run.totalIssues > 0 && (
                                <span className="text-xs text-text-muted">
                                    {run.totalIssues} issue{run.totalIssues !== 1 ? "s" : ""}
                                </span>
                            )}
                            {run.isBlocking && (
                                <span className="text-xs font-medium text-red">BLOCKING</span>
                            )}
                        </div>
                    </div>
                </button>
            ))}
        </div>
    );
}
