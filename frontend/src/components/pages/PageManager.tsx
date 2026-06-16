import { useState, useCallback } from "react";
import { projectsApi } from "../../services/api";
import type { PageConfig } from "../../types";

interface PageManagerProps {
    projectId: string;
    pages: PageConfig[];
    selectedPage: string;
    onSelectPage: (pagePath: string) => void;
    onPagesUpdated: (pages: PageConfig[]) => void;
    onOpenMatrix: () => void;
    isCompact?: boolean;
}

export function PageManager({
    projectId,
    pages,
    selectedPage,
    onSelectPage,
    onPagesUpdated,
    onOpenMatrix,
    isCompact = false
}: PageManagerProps) {
    const [crawling, setCrawling] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [showAddForm, setShowAddForm] = useState(false);
    const [newPath, setNewPath] = useState("");
    const [newLabel, setNewLabel] = useState("");

    const handleCrawl = useCallback(async () => {
        setCrawling(true);
        setError(null);
        try {
            const result = await projectsApi.crawlPages(projectId);
            onPagesUpdated(result.pages);
        } catch (err: any) {
            setError(err?.response?.data?.error || "Crawl failed");
        } finally {
            setCrawling(false);
        }
    }, [projectId, onPagesUpdated]);

    const handleTogglePage = useCallback(
        async (pagePath: string, isActive: boolean) => {
            const updated = pages.map((p) =>
                p.path === pagePath ? { ...p, isActive } : p
            );
            onPagesUpdated(updated);
            try {
                await projectsApi.update(projectId, { pages: updated } as any);
            } catch {
                // Revert on failure
                onPagesUpdated(pages);
            }
        },
        [projectId, pages, onPagesUpdated]
    );

    const handleAddPage = useCallback(async () => {
        if (!newPath) return;
        const path = newPath.startsWith("/") ? newPath : `/${newPath}`;
        const label = newLabel || path.split("/").filter(Boolean).pop() || "Page";

        const newPage: PageConfig = { path, label, isActive: true };
        const updated = [...pages, newPage];
        onPagesUpdated(updated);

        try {
            await projectsApi.update(projectId, { pages: updated } as any);
        } catch {
            onPagesUpdated(pages);
        }

        setNewPath("");
        setNewLabel("");
        setShowAddForm(false);
    }, [projectId, pages, newPath, newLabel, onPagesUpdated]);

    const handleRemovePage = useCallback(
        async (pagePath: string) => {
            if (pagePath === "/") return; // Can't remove homepage
            const updated = pages.filter((p) => p.path !== pagePath);
            onPagesUpdated(updated);
            try {
                await projectsApi.update(projectId, { pages: updated } as any);
            } catch {
                onPagesUpdated(pages);
            }
        },
        [projectId, pages, onPagesUpdated]
    );

    return (
        <div className={isCompact ? "p-4" : "bg-white rounded-xl border border-border p-5"}>
            <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-navy">📄 Pages</h3>
                <div className="flex items-center gap-2">
                    {!isCompact && (
                        <button
                            onClick={onOpenMatrix}
                            className="text-[10px] px-2 py-1.5 bg-green/10 text-green rounded-lg hover:bg-green/20 transition-colors uppercase font-black tracking-widest"
                            title="Manage baselines for all pages"
                        >
                            📸 Baselines
                        </button>
                    )}
                    <button
                        onClick={handleCrawl}
                        disabled={crawling}
                        className="text-[10px] px-2 py-1.5 bg-blue/10 text-blue rounded-lg hover:bg-blue/20 transition-colors disabled:opacity-50 uppercase font-black tracking-widest"
                    >
                        {crawling ? "🕷️ Crawling..." : "🔍 Discover"}
                    </button>
                </div>
            </div>

            {error && (
                <div className="text-xs text-red-500 bg-red-50 rounded-lg p-2 mb-3">
                    {error}
                </div>
            )}

            <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-1 custom-scrollbar">
                {pages.map((page) => (
                    <div
                        key={page.path}
                        onClick={() => onSelectPage(page.path)}
                        className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer transition-all ${selectedPage === page.path
                            ? "border-blue bg-blue/5 ring-1 ring-blue/20"
                            : "border-border hover:border-blue/30"
                            }`}
                    >
                        {/* Toggle */}
                        <label
                            className="relative inline-flex items-center cursor-pointer"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <input
                                type="checkbox"
                                checked={page.isActive}
                                onChange={(e) =>
                                    handleTogglePage(page.path, e.target.checked)
                                }
                                className="sr-only peer"
                            />
                            <div className="w-7 h-4 bg-gray-200 rounded-full peer peer-checked:bg-blue peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all"></div>
                        </label>

                        {/* Page info */}
                        <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium text-navy truncate">
                                {page.label}
                            </div>
                            <div className="text-[11px] text-text-muted truncate">
                                {page.path}
                            </div>
                        </div>

                        {/* Remove button (not for homepage) */}
                        {page.path !== "/" && (
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    handleRemovePage(page.path);
                                }}
                                className="text-text-muted hover:text-red-500 transition-colors p-1"
                                title="Remove page"
                            >
                                <svg
                                    width="14"
                                    height="14"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                >
                                    <path d="M18 6L6 18M6 6l12 12" />
                                </svg>
                            </button>
                        )}
                    </div>
                ))}
            </div>

            {/* Add page form */}
            {showAddForm ? (
                <div className="mt-3 p-3 border border-border rounded-lg space-y-2">
                    <input
                        type="text"
                        placeholder="/path"
                        value={newPath}
                        onChange={(e) => setNewPath(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-sm border border-border rounded-md focus:outline-none focus:ring-1 focus:ring-blue"
                    />
                    <input
                        type="text"
                        placeholder="Label (optional)"
                        value={newLabel}
                        onChange={(e) => setNewLabel(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-sm border border-border rounded-md focus:outline-none focus:ring-1 focus:ring-blue"
                    />
                    <div className="flex gap-2">
                        <button
                            onClick={handleAddPage}
                            className="text-xs px-3 py-1.5 bg-blue text-white rounded-lg hover:bg-blue/90"
                        >
                            Add
                        </button>
                        <button
                            onClick={() => setShowAddForm(false)}
                            className="text-xs px-3 py-1.5 text-text-muted hover:text-navy"
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            ) : (
                <button
                    onClick={() => setShowAddForm(true)}
                    className="mt-3 w-full text-xs text-text-muted hover:text-blue py-2 border border-dashed border-border rounded-lg hover:border-blue/30 transition-colors"
                >
                    + Add page manually
                </button>
            )}

            <div className="mt-2 text-[11px] text-text-muted text-center">
                {pages.filter((p) => p.isActive).length} of {pages.length} active
            </div>
        </div>
    );
}
