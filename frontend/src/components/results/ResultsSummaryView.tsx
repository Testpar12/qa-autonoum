import type { ResultsSummary } from "../../types";
import { MetricCard } from "../common/MetricCard";

interface ResultsSummaryViewProps {
    summary: ResultsSummary | null;
    loading: boolean;
    responsiveScore?: number;
}

export function ResultsSummaryView({ summary, loading, responsiveScore }: ResultsSummaryViewProps) {
    if (loading || !summary) {
        return (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="p-5 rounded-xl border border-border animate-pulse">
                        <div className="h-3 bg-surface rounded w-16" />
                        <div className="h-7 bg-surface rounded w-10 mt-2" />
                    </div>
                ))}
            </div>
        );
    }

    return (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
                label="Total Issues"
                value={summary.total}
                variant={summary.total === 0 ? "success" : "default"}
            />
            <MetricCard
                label="Critical"
                value={summary.bySeverity.critical || 0}
                variant={summary.bySeverity.critical > 0 ? "danger" : "success"}
            />
            <MetricCard
                label="Warnings"
                value={summary.bySeverity.warning || 0}
                variant={summary.bySeverity.warning > 0 ? "warning" : "success"}
            />
            <MetricCard
                label="Passed"
                value={summary.bySeverity.pass || 0}
                variant="success"
            />
            {responsiveScore !== undefined && (
                <MetricCard
                    label="Responsive Score"
                    value={`${responsiveScore}%`}
                    variant={responsiveScore >= 90 ? "success" : responsiveScore >= 70 ? "warning" : "danger"}
                />
            )}
        </div>
    );
}
