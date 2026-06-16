import type { RunStatus } from "../../types";

interface StatusIndicatorProps {
    status: RunStatus;
    showLabel?: boolean;
}

const statusConfig: Record<
    RunStatus,
    { color: string; label: string; pulse: boolean }
> = {
    queued: { color: "bg-text-muted", label: "Queued", pulse: false },
    running: { color: "bg-blue", label: "Running", pulse: true },
    pass: { color: "bg-green", label: "Passed", pulse: false },
    warning: { color: "bg-amber", label: "Warning", pulse: false },
    fail: { color: "bg-red", label: "Failed", pulse: false },
    error: { color: "bg-red", label: "Error", pulse: false },
};

export function StatusIndicator({
    status,
    showLabel = true,
}: StatusIndicatorProps) {
    const config = statusConfig[status];

    return (
        <div className="flex items-center gap-2">
            <span className="relative flex h-3 w-3">
                {config.pulse && (
                    <span
                        className={`animate-ping absolute inline-flex h-full w-full rounded-full ${config.color} opacity-75`}
                    />
                )}
                <span
                    className={`relative inline-flex rounded-full h-3 w-3 ${config.color}`}
                />
            </span>
            {showLabel && (
                <span className="text-sm font-medium text-text-muted">
                    {config.label}
                </span>
            )}
        </div>
    );
}
