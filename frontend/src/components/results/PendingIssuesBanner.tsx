import React from "react";
import type { ProjectStats } from "../../types";

interface Props {
    stats: ProjectStats | null;
    loading?: boolean;
}

export function PendingIssuesBanner({ stats, loading }: Props) {
    if (loading || !stats) {
        return (
            <div className="mb-6 rounded-xl border border-border bg-surface/60 animate-pulse h-24" />
        );
    }

    if (!stats.hasRuns) {
        return null;
    }

    const pending = stats.critical + stats.warning;
    const infoCount = Math.max(0, stats.total - stats.critical - stats.warning - stats.solved);

    // All resolved — green state
    if (pending === 0 && stats.total === 0) {
        return (
            <div className="flex items-center gap-3 px-4 py-3 mb-6 rounded-xl bg-green/5 border border-green/20">
                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-green/10 shrink-0">
                    <svg className="w-4 h-4 text-green" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                    </svg>
                </div>
                <div>
                    <p className="text-sm font-semibold text-green">All issues resolved</p>
                    <p className="text-xs text-green/70 mt-0.5">No pending issues remain across the entire project.</p>
                </div>
            </div>
        );
    }

    if (pending === 0 && stats.total > 0) {
        return (
            <div className="flex items-center gap-3 px-4 py-3 mb-6 rounded-xl bg-green/5 border border-green/20">
                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-green/10 shrink-0">
                    <svg className="w-4 h-4 text-green" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                    </svg>
                </div>
                <div>
                    <p className="text-sm font-semibold text-green">No blocking issues — {stats.solved} resolved</p>
                    <p className="text-xs text-green/70 mt-0.5">{stats.percentageSolved.toFixed(0)}% completion across the entire project.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="mb-6 rounded-xl border border-border bg-gradient-to-r from-surface/80 to-white overflow-hidden shadow-sm">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-border/60">
                <div className="flex items-center gap-2.5">
                    <div className="flex items-center justify-center w-7 h-7 rounded-full bg-amber/10 shrink-0">
                        <svg className="w-3.5 h-3.5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5}
                                d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                        </svg>
                    </div>
                    <span className="text-sm font-bold text-navy">
                        {pending} pending issue{pending !== 1 ? "s" : ""} remaining
                    </span>
                </div>
                <div className="flex items-center gap-2">
                    {/* Progress bar */}
                    <div className="w-28 h-1.5 rounded-full bg-border overflow-hidden">
                        <div
                            className="h-full rounded-full bg-green transition-all duration-500"
                            style={{ width: `${stats.percentageSolved}%` }}
                        />
                    </div>
                    <span className="text-[10px] font-semibold text-text-muted tabular-nums">
                        {stats.percentageSolved.toFixed(0)}% done
                    </span>
                </div>
            </div>

            {/* Stat cells */}
            <div className="flex items-stretch divide-x divide-border/60">
                <StatCell
                    count={stats.critical}
                    label="Critical"
                    activeClasses="bg-red/5 text-red"
                    icon={
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                        </svg>
                    }
                />
                <StatCell
                    count={stats.warning}
                    label="Warning"
                    activeClasses="bg-amber/5 text-amber-600"
                    icon={
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                d="M12 9v2m0 4h.01" />
                        </svg>
                    }
                />
                <StatCell
                    count={infoCount}
                    label="Info"
                    activeClasses="bg-blue/5 text-blue"
                    icon={
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                d="M13 16h-1v-4h-1m1-4h.01" />
                        </svg>
                    }
                />
                <StatCell
                    count={stats.manual}
                    label="Manual QA"
                    activeClasses="bg-purple-50 text-purple-600"
                    icon={
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                    }
                />
                <StatCell
                    count={stats.solved}
                    label="Resolved"
                    activeClasses="bg-green/5 text-green"
                    icon={
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                        </svg>
                    }
                />
            </div>
        </div>
    );
}

// ─── StatCell ─────────────────────────────────────────────────────
interface StatCellProps {
    count: number;
    label: string;
    activeClasses: string;
    icon: React.ReactNode;
}

function StatCell({ count, label, activeClasses, icon }: StatCellProps) {
    const isActive = count > 0;
    return (
        <div className={`flex-1 flex flex-col items-center justify-center gap-1 px-3 py-3 transition-colors
            ${isActive ? activeClasses : "text-text-muted"}`}>
            <div className="flex items-center gap-1.5">
                <span className={isActive ? "" : "opacity-25"}>{icon}</span>
                <span className={`text-xl font-bold tabular-nums ${isActive ? "" : "opacity-25"}`}>
                    {count}
                </span>
            </div>
            <span className={`text-[10px] font-semibold uppercase tracking-wider ${isActive ? "opacity-80" : "opacity-25"}`}>
                {label}
            </span>
        </div>
    );
}
