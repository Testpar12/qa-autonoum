import { useState, useEffect } from "react";
import type { TestResult, Severity, PageConfig, ViewportConfig } from "../../types";
import { Badge } from "../common/Badge";
import { resultsApi, resolveArtifactUrl, BACKEND_URL } from "../../services/api";
import { Lightbox } from "../common/Lightbox";
import { ManualIssueModal } from "./ManualIssueModal";
import { viewportLabel } from "../../config/breakpoints";
import { Modal } from "../common/Modal";

const getImageUrl = (path: string | undefined) => {
    if (!path) return "";
    
    // Always resolve the artifact URL first (handles S3 absolute vs local)
    const resolved = resolveArtifactUrl(path);

    // If it's a Google Drive link, apply specific conversion
    if (resolved.includes("drive.google.com")) {
        const driveMatch = resolved.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([a-zA-Z0-9_-]+)/);
        if (driveMatch) {
            return `https://drive.google.com/uc?export=view&id=${driveMatch[1]}`;
        }
    }

    return resolved;
};

interface IssueListProps {
    results: TestResult[];
    loading: boolean;
    onResultUpdated?: () => void;
    onResultSelect?: (result: TestResult) => void;
    /** Needed to support the edit modal for manual issues */
    pages?: PageConfig[];
    viewports?: ViewportConfig[];
    projectId?: string;
}

const categoryLabels: Record<string, string> = {
    "visual-diff": "Visual Diff",
    "horizontal-scroll": "Horizontal Scroll",
    "element-overlap": "Element Overlap",
    "inline-css": "Inline CSS",
    "non-token-usage": "Non-Token Usage",
    "broken-link": "Broken Link",
    "form-failure": "Form Failure",
    "nav-failure": "Navigation Failure",
    "console-error": "Console Error",
    "console-warning": "Console Warning",
    "manual-bug": "Manual Bug",
    "responsive-layout": "Responsive Layout",
    "responsive-ux": "Responsive UX",
    "responsive-visual": "Responsive Visual",
};

const severityOptions: { value: Severity; label: string; color: string }[] = [
    { value: "critical", label: "Critical", color: "#ef4444" },
    { value: "warning", label: "Warning", color: "#f59e0b" },
    { value: "info", label: "Info", color: "#3b82f6" },
    { value: "pass", label: "Pass", color: "#22c55e" },
    { value: "ignored", label: "Ignored", color: "#94a3b8" },
];

export function IssueList({ results, loading, onResultUpdated, onResultSelect, pages = [], viewports = [], projectId = "" }: IssueListProps) {
    const [updatingId, setUpdatingId] = useState<string | null>(null);
    const [localResults, setLocalResults] = useState<TestResult[]>(results);
    const [lightboxImage, setLightboxImage] = useState<{ src: string; alt: string } | null>(null);
    const [categoryFilter, setCategoryFilter] = useState<string>("all");
    const [severityFilter, setSeverityFilter] = useState<string>("all");
    const [sourceFilter, setSourceFilter] = useState<string>("all");
    const [pageFilter, setPageFilter] = useState<string>("all");
    const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
    const [expandedPages, setExpandedPages] = useState<Set<string>>(new Set());
    const [editingIssue, setEditingIssue ] = useState<TestResult | null>(null);

    // Modal state
    const [confirmModal, setConfirmModal] = useState<{
        isOpen: boolean;
        title: string;
        message: string;
        confirmLabel: string;
        onConfirm: () => void;
        variant: 'danger' | 'info' | 'success';
    }>({
        isOpen: false,
        title: '',
        message: '',
        confirmLabel: '',
        onConfirm: () => {},
        variant: 'info'
    });
    const [error, setError] = useState('');

    // Sync local state when props change (new run selected, etc.)
    useEffect(() => {
        setLocalResults(results);
    }, [results]);

    const handleSeverityChange = async (resultId: string, newSeverity: Severity) => {
        setUpdatingId(resultId);
        // Optimistic update — immediately reflect in UI
        setLocalResults((prev) =>
            prev.map((r) => (r._id === resultId ? { ...r, severity: newSeverity } : r))
        );
        try {
            await resultsApi.updateSeverity(resultId, newSeverity);
            onResultUpdated?.();
        } catch (err) {
            console.error("Failed to update severity:", err);
            // Revert on error
            setLocalResults(results);
        } finally {
            setUpdatingId(null);
        }
    };

    const categories = ["all", ...Array.from(new Set(results.map(r => r.category)))];
    const severities = ["all", ...severityOptions.map(o => o.value)];
    // Derive unique page list from actual results
    const pageOptions = Array.from(new Set(results.map(r => r.pageUrl || "General/Other")));

    const handlePageFilter = (page: string) => {
        setPageFilter(page);
        if (page !== "all") {
            // Auto-expand only the selected page, collapse others
            setExpandedPages(new Set([page]));
        }
    };

    const filteredResults = localResults.filter(r => {
        const categoryMatch = categoryFilter === "all" || r.category === categoryFilter;
        const severityMatch = severityFilter === "all" || r.severity === severityFilter;
        const sourceMatch = sourceFilter === "all" || (sourceFilter === "manual" ? r.module === "manual" : r.module !== "manual");
        const pageMatch = pageFilter === "all" || (r.pageUrl || "General/Other") === pageFilter;
        return categoryMatch && severityMatch && sourceMatch && pageMatch;
    });

    // Group results by pageUrl/label
    const groupedResults: Record<string, TestResult[]> = {};
    filteredResults.forEach(r => {
        const pageKey = r.pageUrl || "General/Other";
        if (!groupedResults[pageKey]) groupedResults[pageKey] = [];
        groupedResults[pageKey].push(r);
    });

    const handleBulkResolve = async (pageUrl: string) => {
        const pageResults = groupedResults[pageUrl].filter(r => r.severity !== "pass" && r.severity !== "ignored");
        if (pageResults.length === 0) return;

        setConfirmModal({
            isOpen: true,
            title: "Resolve All Issues",
            message: `Are you sure you want to mark all ${pageResults.length} issues on this page as resolved?`,
            confirmLabel: "Resolve All",
            variant: "success",
            onConfirm: async () => {
                const ids = pageResults.map(r => r._id);
                setLocalResults(prev => prev.map(r => ids.includes(r._id) ? { ...r, severity: "pass" as Severity } : r));
                try {
                    await resultsApi.bulkUpdateSeverity(ids, "pass");
                    onResultUpdated?.();
                } catch (err: any) {
                    setError(err.response?.data?.error || err.message || "Bulk resolve failed");
                    setLocalResults(results);
                }
            }
        });
    };

    const togglePage = (pageUrl: string) => {
        setExpandedPages(prev => {
            const next = new Set(prev);
            if (next.has(pageUrl)) next.delete(pageUrl);
            else next.add(pageUrl);
            return next;
        });
    };

    const toggleExpand = (id: string) => {
        setExpandedIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const toggleAll = (expand: boolean) => {
        if (expand) {
            setExpandedIds(new Set(filteredResults.map(r => r._id)));
        } else {
            setExpandedIds(new Set());
        }
    };

    if (loading) {
        return (
            <div className="space-y-3">
                {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="p-4 rounded-lg border border-border animate-pulse">
                        <div className="h-4 bg-surface rounded w-48" />
                        <div className="h-3 bg-surface rounded w-full mt-2" />
                    </div>
                ))}
            </div>
        );
    }

    if (results.length === 0) {
        return (
            <div className="text-center py-12">
                <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-green/5 flex items-center justify-center">
                    <svg className="w-6 h-6 text-green" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                </div>
                <p className="text-sm font-medium text-navy">All clear</p>
                <p className="text-xs text-text-muted mt-1">No issues found in this run.</p>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {/* Filter Bar */}
            <div className="flex flex-wrap items-center gap-4 pb-4 border-b border-border/50 sticky top-0 z-20 bg-white/95 backdrop-blur-sm pt-1 -mx-5 px-5 shadow-[0_2px_8px_-2px_rgba(0,0,0,0.06)]">
                <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-text-muted uppercase tracking-wider">Category:</span>
                    <div className="flex flex-wrap gap-1">
                        {categories.map(cat => (
                            <button
                                key={cat}
                                onClick={() => setCategoryFilter(cat)}
                                className={`px-2 py-1 text-[11px] font-medium rounded-md transition-all ${categoryFilter === cat
                                    ? "bg-navy text-white shadow-sm"
                                    : "bg-surface text-text-muted hover:bg-surface-hover hover:text-navy border border-border/50"
                                    }`}
                            >
                                {cat === "all" ? "All Categories" : (categoryLabels[cat] || cat)}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="h-4 w-px bg-border/50 mx-1 hidden md:block" />

                <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-text-muted uppercase tracking-wider">Severity:</span>
                    <div className="flex gap-1">
                        {severities.map(sev => (
                            <button
                                key={sev}
                                onClick={() => setSeverityFilter(sev)}
                                className={`px-2 py-1 text-[11px] font-medium rounded-md transition-all ${severityFilter === sev
                                    ? "bg-navy text-white shadow-sm"
                                    : "bg-surface text-text-muted hover:bg-surface-hover hover:text-navy border border-border/50"
                                    }`}
                            >
                                {sev === "all" ? "All Severities" : sev.charAt(0).toUpperCase() + sev.slice(1)}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="h-4 w-px bg-border/50 mx-1 hidden md:block" />

                <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-text-muted uppercase tracking-wider">Source:</span>
                    <div className="flex gap-1">
                        {[
                            { value: "all", label: "All" },
                            { value: "auto", label: "Automated" },
                            { value: "manual", label: "Manual QA" }
                        ].map(src => (
                            <button
                                key={src.value}
                                onClick={() => setSourceFilter(src.value)}
                                className={`px-2 py-1 text-[11px] font-medium rounded-md transition-all ${sourceFilter === src.value
                                    ? "bg-navy text-white shadow-sm"
                                    : "bg-surface text-text-muted hover:bg-surface-hover hover:text-navy border border-border/50"
                                    }`}
                            >
                                {src.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Page Filter Dropdown */}
                {pageOptions.length > 1 && (
                    <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold text-text-muted uppercase tracking-wider whitespace-nowrap">Page:</span>
                        <div className="relative">
                            <select
                                value={pageFilter}
                                onChange={(e) => handlePageFilter(e.target.value)}
                                className={`appearance-none pl-2.5 pr-7 py-1 text-[11px] font-medium rounded-md border transition-all cursor-pointer focus:outline-none
                                    ${pageFilter !== "all"
                                        ? "bg-navy text-white border-navy shadow-sm"
                                        : "bg-surface text-text-muted border-border/50 hover:border-blue/40 hover:text-navy"
                                    }`}
                            >
                                <option value="all">All Pages</option>
                                {pageOptions.map(p => (
                                    <option key={p} value={p}>{p}</option>
                                ))}
                            </select>
                            <svg
                                className={`absolute right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 pointer-events-none ${pageFilter !== "all" ? "text-white/70" : "text-text-muted"}`}
                                fill="none" stroke="currentColor" viewBox="0 0 24 24"
                            >
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                            </svg>
                        </div>
                        {pageFilter !== "all" && (
                            <button
                                onClick={() => setPageFilter("all")}
                                className="text-[10px] text-text-muted hover:text-red transition-colors"
                                title="Clear page filter"
                            >
                                ✕
                            </button>
                        )}
                    </div>
                )}

                {/* Bulk Actions */}
                <div className="flex items-center gap-2 ml-2">
                    <button
                        onClick={() => toggleAll(true)}
                        className="text-[10px] font-bold text-blue hover:text-blue-dark transition-colors"
                    >
                        Expand All
                    </button>
                    <span className="text-border">|</span>
                    <button
                        onClick={() => toggleAll(false)}
                        className="text-[10px] font-bold text-blue hover:text-blue-dark transition-colors"
                    >
                        Collapse All
                    </button>
                </div>

                {/* Counter */}
                <div className="ml-auto text-[10px] font-medium text-text-muted bg-surface px-2 py-1 rounded border border-border/50">
                    Showing {filteredResults.length} of {localResults.length} issues
                </div>
            </div>

            <div className="space-y-6">
                {Object.entries(groupedResults).length === 0 ? (
                    <div className="text-center py-8 bg-surface/30 rounded-lg border border-dashed border-border">
                        <p className="text-xs text-text-muted">No issues match the selected filters.</p>
                        <button
                            onClick={() => { setCategoryFilter("all"); setSeverityFilter("all"); setSourceFilter("all"); }}
                        className="mt-2 text-[10px] font-bold text-blue hover:underline"
                    >
                        Reset filters
                    </button>
                    </div>
                ) : (
                    Object.entries(groupedResults).map(([pageUrl, issues]) => {
                        const pageLabel = pageUrl.replace(BACKEND_URL, "").replace("http://", "").replace("https://", "");
                        const unresolvedCount = issues.filter(r => r.severity !== "pass" && r.severity !== "ignored").length;
                        const isPageExpanded = expandedPages.has(pageUrl);

                        return (
                            <div key={pageUrl} className="space-y-3">
                                {/* Page Section Header */}
                                <div 
                                    className="flex items-center justify-between px-1 cursor-pointer group/page"
                                    onClick={() => togglePage(pageUrl)}
                                >
                                    <div className="flex items-center gap-3">
                                        <div className={`transition-transform duration-200 ${isPageExpanded ? 'rotate-180' : 'rotate-0'}`}>
                                            <svg className="w-3.5 h-3.5 text-text-muted group-hover/page:text-blue" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                            </svg>
                                        </div>
                                        <div className={`w-1.5 h-1.5 rounded-full ${isPageExpanded ? 'bg-blue' : 'bg-text-muted'}`} />
                                        <h3 className="text-xs font-bold text-navy uppercase tracking-widest flex items-center gap-2">
                                            Page: <span className="text-navy-light lowercase font-medium tracking-normal">{pageLabel}</span>
                                        </h3>
                                        <span className="text-[10px] font-medium text-text-muted bg-surface px-2 py-0.5 rounded-full border border-border/50">
                                            {issues.length} {issues.length === 1 ? 'issue' : 'issues'}
                                        </span>
                                    </div>
                                    
                                    <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                                        {unresolvedCount > 0 && (
                                            <button
                                                onClick={() => handleBulkResolve(pageUrl)}
                                                className="px-3 py-1 bg-green/10 hover:bg-green/20 text-green text-[10px] font-bold rounded-full transition-colors flex items-center gap-1.5 border border-green/20"
                                            >
                                                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                                </svg>
                                                Resolve All
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {isPageExpanded && (
                                    <div className="space-y-2 animate-in fade-in slide-in-from-top-1 duration-200">
                                        {issues.map((result) => {
                                            const isExpanded = expandedIds.has(result._id);
                                        return (
                                            <div
                                                key={result._id}
                                                className={`rounded-lg border transition-all ${result.severity === "ignored"
                                                    ? "border-border/50 opacity-80 bg-surface/30"
                                                    : isExpanded ? "border-blue/30 bg-blue/5 shadow-sm" : "border-border hover:border-blue/20 bg-white"
                                                    }`}
                                            >
                                                {/* Header / Summary */}
                                                <div
                                                    className="p-3 flex items-start justify-between gap-3 cursor-pointer group"
                                                    onClick={() => toggleExpand(result._id)}
                                                >
                                                    <div className="flex-1 min-w-0 flex items-start gap-3">
                                                        <div className={`mt-0.5 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}>
                                                            <svg className="w-4 h-4 text-text-muted group-hover:text-blue" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                                            </svg>
                                                        </div>
                                                        <div className="flex-1 min-w-0">
                                                            <div className="flex items-center gap-2 mb-1">
                                                                <Badge variant={result.severity}>{result.severity}</Badge>
                                                                <span className="text-[10px] font-bold text-text-muted uppercase tracking-wider">
                                                                    {categoryLabels[result.category] || result.category}
                                                                </span>
                                                                {result.viewport && (
                                                                    <span className="text-[10px] font-medium text-text-muted">
                                                                        · {viewportLabel(result.viewport)}
                                                                    </span>
                                                                )}
                                                                {result.metadata?.isAI && (
                                                                    <Badge variant="info">
                                                                        🤖 AI Generated
                                                                    </Badge>
                                                                )}
                                                            </div>
                                                            <h4 className={`text-sm font-medium truncate ${result.severity === "ignored" ? "text-text-muted line-through" : "text-navy"}`}>
                                                                {result.title}
                                                            </h4>
                                                            {!isExpanded && (
                                                                <p className="text-[11px] text-text-muted mt-0.5 truncate opacity-70">
                                                                    {result.description}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center gap-4 shrink-0" onClick={e => e.stopPropagation()}>
                                                        {result.mismatchPercent !== undefined && (
                                                            <div className="text-right">
                                                                <p className="text-sm font-bold text-navy font-mono">
                                                                    {result.mismatchPercent.toFixed(1)}%
                                                                </p>
                                                                <p className="text-[10px] text-text-muted uppercase tracking-tight">mismatch</p>
                                                            </div>
                                                        )}

                                                        {/* Severity dropdown */}
                                                        <div className="relative">
                                                            <select
                                                                value={result.severity}
                                                                onChange={(e) => handleSeverityChange(result._id, e.target.value as Severity)}
                                                                disabled={updatingId === result._id}
                                                                className="appearance-none pl-2 pr-6 py-1 text-[11px] font-semibold rounded-lg border border-border bg-white hover:border-blue/30 focus:border-blue focus:outline-none cursor-pointer transition-colors disabled:opacity-50 shadow-sm"
                                                                title="Change severity"
                                                            >
                                                                {severityOptions.map((opt) => (
                                                                    <option key={opt.value} value={opt.value}>
                                                                        {opt.label}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                            <svg
                                                                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 text-text-muted pointer-events-none"
                                                                fill="none"
                                                                stroke="currentColor"
                                                                viewBox="0 0 24 24"
                                                            >
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                                            </svg>
                                                        </div>

                                                        {/* Manual Issue Actions */}
                                                        {result.module === "manual" && (
                                                            <div className="relative group/menu border-l border-border/50 pl-4 ml-1">
                                                                <button
                                                                    className="p-1 rounded-md text-text-muted hover:text-navy hover:bg-surface transition-colors"
                                                                    title="Issue Actions"
                                                                >
                                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                                                                    </svg>
                                                                </button>
                                                                <div className="absolute right-0 top-full mt-1 w-40 bg-white border border-border rounded-lg shadow-xl opacity-0 invisible group-hover/menu:opacity-100 group-hover/menu:visible transition-all z-10 py-1 overflow-hidden transform origin-top-right scale-95 group-hover/menu:scale-100">
                                                                    {/* Edit */}
                                                                    <button
                                                                        onClick={() => setEditingIssue(result)}
                                                                        className="w-full text-left px-4 py-2 text-[11px] font-medium text-navy hover:bg-surface transition-colors flex items-center gap-2"
                                                                    >
                                                                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                                                        </svg>
                                                                        Edit Issue
                                                                    </button>
                                                                    {/* Delete */}
                                                                    <button
                                                                        onClick={() => {
                                                                            setConfirmModal({
                                                                                isOpen: true,
                                                                                title: "Delete Manual Issue",
                                                                                message: "Are you sure you want to delete this manual issue? This action cannot be undone.",
                                                                                confirmLabel: "Delete Issue",
                                                                                variant: "danger",
                                                                                onConfirm: async () => {
                                                                                    try {
                                                                                        setUpdatingId(result._id);
                                                                                        await resultsApi.deleteManual(result._id);
                                                                                        setLocalResults(prev => prev.filter(r => r._id !== result._id));
                                                                                        onResultUpdated?.();
                                                                                    } catch (err: any) {
                                                                                        setError(err.response?.data?.error || err.message || "Failed to delete manual issue");
                                                                                    } finally {
                                                                                        setUpdatingId(null);
                                                                                    }
                                                                                }
                                                                            });
                                                                        }}
                                                                        className="w-full text-left px-4 py-2 text-[11px] font-medium text-red hover:bg-red/5 transition-colors flex items-center gap-2"
                                                                    >
                                                                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                                        </svg>
                                                                        Delete Issue
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Expanded Content */}
                                                {isExpanded && (
                                                    <div className="px-10 pb-4 border-t border-blue/10 animate-in fade-in slide-in-from-top-1 duration-200">
                                                        <div className="pt-3">
                                                            {/* Consolidated AI Issues — render structured cards */}
                                                            {result.metadata?.aiIssues && result.metadata.aiIssues.length > 0 ? (
                                                                <div className="space-y-2">
                                                                    <p className="text-[10px] font-bold text-text-muted uppercase tracking-wider mb-2">
                                                                        🤖 AI Detected {result.metadata.aiIssues.length} Issue{result.metadata.aiIssues.length > 1 ? "s" : ""} in this Viewport Section
                                                                    </p>
                                                                    {result.metadata.aiIssues.map((finding: any, idx: number) => {
                                                                        const sevColor =
                                                                            finding.severity === "high"
                                                                                ? "border-red/30 bg-red/5 text-red"
                                                                                : finding.severity === "medium"
                                                                                ? "border-amber/30 bg-amber/5 text-amber-700"
                                                                                : "border-green/30 bg-green/5 text-green-700";
                                                                        const sevLabel =
                                                                            finding.severity === "high" ? "Critical"
                                                                            : finding.severity === "medium" ? "Warning"
                                                                            : "Info";
                                                                        return (
                                                                            <div key={idx} className={`rounded-lg border px-3 py-2 ${sevColor}`}>
                                                                                <div className="flex items-center gap-2 mb-1">
                                                                                    <span className="text-[10px] font-bold uppercase tracking-tight">
                                                                                        {idx + 1}. {sevLabel}
                                                                                    </span>
                                                                                    <span className="text-[10px] font-mono opacity-70">{finding.element}</span>
                                                                                </div>
                                                                                <p className="text-xs leading-relaxed opacity-90">{finding.description}</p>
                                                                            </div>
                                                                        );
                                                                    })}
                                                                </div>
                                                            ) : result.description.includes('\n') || result.description.includes('•') ? (
                                                                <ul className="list-disc list-inside space-y-1">
                                                                    {result.description.split(/[\n•]/).filter(line => line.trim()).map((line, idx) => (
                                                                        <li key={idx} className="text-xs text-text-muted leading-relaxed">
                                                                            {line.trim().replace(/^-\s*/, '')}
                                                                        </li>
                                                                    ))}
                                                                </ul>
                                                            ) : (
                                                                <p className="text-xs text-text-muted leading-relaxed max-w-2xl">{result.description}</p>
                                                            )}
                                                            {result.selector && (
                                                                <div className="mt-3">
                                                                    <p className="text-[10px] font-bold text-text-muted uppercase mb-1">Selector</p>
                                                                    <code className="inline-block px-2 py-1 bg-surface rounded text-[11px] font-mono text-navy-lighter break-all border border-border/50">
                                                                        {result.selector}
                                                                    </code>
                                                                </div>
                                                            )}
                                                        </div>

                                                        {/* Visual diff thumbnails */}
                                                        {result.diffImage && (
                                                            <div className="mt-4">
                                                                <p className="text-[10px] font-bold text-text-muted uppercase mb-2">Visual Comparison</p>
                                                                <div className="flex gap-3">
                                                                    {result.baselineScreenshot && (
                                                                        <div className="space-y-1">
                                                                            <img
                                                                                src={getImageUrl(result.baselineScreenshot)}
                                                                                alt="Baseline"
                                                                                className="w-32 h-20 object-cover rounded-lg border border-border cursor-pointer hover:border-blue/40 transition-all shadow-sm"
                                                                                onClick={() => setLightboxImage({
                                                                                    src: getImageUrl(result.baselineScreenshot),
                                                                                    alt: "Baseline Screenshot"
                                                                                })}
                                                                            />
                                                                            <p className="text-[9px] text-center font-bold text-text-muted uppercase">Baseline</p>
                                                                        </div>
                                                                    )}
                                                                    {result.currentScreenshot && (
                                                                        <div className="space-y-1">
                                                                            <img
                                                                                src={getImageUrl(result.currentScreenshot)}
                                                                                alt="Current"
                                                                                className="w-32 h-20 object-cover rounded-lg border border-border cursor-pointer hover:border-blue/40 transition-all shadow-sm"
                                                                                onClick={() => setLightboxImage({
                                                                                    src: getImageUrl(result.currentScreenshot),
                                                                                    alt: "Current Screenshot"
                                                                                })}
                                                                            />
                                                                            <p className="text-[9px] text-center font-bold text-text-muted uppercase">Current</p>
                                                                        </div>
                                                                    )}
                                                                        <div className="space-y-1">
                                                                            <img
                                                                                src={getImageUrl(result.diffImage)}
                                                                                alt="Diff"
                                                                                className="w-32 h-20 object-cover rounded-lg border-2 border-red/40 cursor-pointer hover:border-red transition-all shadow-sm"
                                                                                onClick={() => setLightboxImage({
                                                                                    src: getImageUrl(result.diffImage as string),
                                                                                    alt: "Visual Diff"
                                                                                })}
                                                                            />
                                                                            <p className="text-[9px] text-center font-bold text-red uppercase">Difference</p>
                                                                        </div>
                                                                    </div>
                                                                    {onResultSelect && (
                                                                        <div className="mt-3">
                                                                            <button 
                                                                                onClick={() => onResultSelect(result)}
                                                                                className="px-3 py-1.5 bg-blue/10 hover:bg-blue border border-blue/20 hover:border-blue text-blue hover:text-white rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all duration-200 w-full sm:w-auto"
                                                                            >
                                                                                Open Side-by-Side Diff Viewer
                                                                            </button>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            )}

                                                        {/* AI Insight */}
                                                        {result.aiInsight && (
                                                            <div className="mt-4 p-3 bg-white border border-blue/10 rounded-xl shadow-sm">
                                                                <div className="flex items-center gap-2 mb-2">
                                                                    <span className="text-[10px] font-bold text-blue uppercase tracking-wider flex items-center gap-1.5">
                                                                        <div className="p-1 bg-blue/10 rounded">
                                                                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                                                                            </svg>
                                                                        </div>
                                                                        AI Analysis
                                                                    </span>
                                                                </div>
                                                                <p className="text-xs text-navy-light leading-relaxed">{result.aiInsight}</p>
                                                            </div>
                                                        )}

                                                        {/* Layout or Manual issue evidence screenshot */}
                                                        {!result.diffImage && (result.currentScreenshot || (result as any).imageUrl) && (
                                                            <div className="mt-4">
                                                                <p className="text-[10px] font-bold text-text-muted uppercase mb-2">Evidence Screenshot</p>
                                                                <div className="relative group max-w-md">
                                                                    <img
                                                                        src={getImageUrl(result.currentScreenshot || (result as any).imageUrl)}
                                                                        alt={`Evidence: ${result.title}`}
                                                                        className={`w-full rounded-xl border-2 transition-all shadow-lg hover:shadow-xl cursor-pointer ${result.severity === 'critical' ? 'border-red/10 hover:border-red/30' :
                                                                            result.severity === 'warning' ? 'border-amber/10 hover:border-amber/30' :
                                                                                'border-blue/10 hover:border-blue/30'
                                                                            }`}
                                                                        onClick={() => setLightboxImage({
                                                                            src: getImageUrl(result.currentScreenshot || (result as any).imageUrl),
                                                                            alt: `Evidence: ${result.title}`
                                                                        })}
                                                                    />
                                                                    <div className="absolute inset-0 bg-navy/5 opacity-0 group-hover:opacity-100 transition-opacity rounded-xl pointer-events-none flex items-center justify-center">
                                                                        <span className="px-3 py-1.5 bg-white/90 backdrop-blur-sm rounded-full text-[10px] font-bold text-navy shadow-sm">Click to Enlarge</span>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                                )}
                            </div>
                        );
                    })
                )}
            </div>

            {lightboxImage && (
                <Lightbox
                    src={lightboxImage.src}
                    alt={lightboxImage.alt}
                    onClose={() => setLightboxImage(null)}
                />
            )}

            {/* Edit Manual Issue Modal */}
            {editingIssue && (
                <ManualIssueModal
                    projectId={projectId}
                    pages={pages.length > 0 ? pages : [{ path: editingIssue.pageUrl || "/", label: editingIssue.pageUrl || "Home", isActive: true }]}
                    viewports={viewports}
                    editingIssue={editingIssue}
                    onClose={() => setEditingIssue(null)}
                    onSuccess={(updated) => {
                        setLocalResults(prev => prev.map(r => r._id === updated._id ? updated : r));
                        setEditingIssue(null);
                        onResultUpdated?.();
                    }}
                />
            )}

            {/* Confirmation Modal */}
            <Modal
                isOpen={confirmModal.isOpen}
                onClose={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
                onConfirm={confirmModal.onConfirm}
                title={confirmModal.title}
                message={confirmModal.message}
                confirmLabel={confirmModal.confirmLabel}
                variant={confirmModal.variant}
            />

            {/* Error Message */}
            {error && (
                <div className="fixed bottom-4 right-4 z-[100] animate-in slide-in-from-bottom-2 duration-300">
                    <div className="bg-red-500 text-white px-4 py-3 rounded-lg shadow-2xl flex items-center gap-3">
                        <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <p className="text-sm font-medium">{error}</p>
                        <button onClick={() => setError('')} className="p-1 hover:bg-white/10 rounded">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
