import { useState, useEffect, useRef } from "react";
import { baselinesApi, projectsApi, type BaselineInfo } from "../../services/api";
import type { ViewportConfig, PageConfig } from "../../types";
import {
    CheckCircle2,
    Upload,
    Trash2,
    Monitor,
    Smartphone,
    Tablet,
    AlertCircle,
    X,
    Loader2,
    RefreshCw,
    Search,
    Plus,
    Eye,
    EyeOff,
    Edit2,
    Save,
    AlertTriangle,
    Info
} from 'lucide-react';

interface GlobalBaselineMatrixProps {
    projectId: string;
    viewports: ViewportConfig[];
    activePages: PageConfig[];
    onUpdateViewports?: (viewports: ViewportConfig[]) => Promise<void>;
    onClose?: () => void;
    isEmbedded?: boolean;
}

interface ConfirmConfig {
    title: string;
    message: string;
    confirmText?: string;
    onConfirm: () => void;
    type?: 'danger' | 'info' | 'warning';
}

export function GlobalBaselineMatrix({
    projectId,
    viewports: initialViewports,
    activePages: initialPages,
    onUpdateViewports,
    onClose,
    isEmbedded = false
}: GlobalBaselineMatrixProps) {
    const [statusMap, setStatusMap] = useState<Record<string, BaselineInfo[]>>({});
    const [pages, setPages] = useState<PageConfig[]>(initialPages);
    const [viewports, setViewports] = useState<ViewportConfig[]>(initialViewports);
    const [loading, setLoading] = useState(true);
    const [crawling, setCrawling] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [uploading, setUploading] = useState<{ page: string; viewport: string } | null>(null);
    const [searchQuery, setSearchQuery] = useState("");

    // Viewport Editing state
    const [editingVpIdx, setEditingVpIdx] = useState<number | null>(null);
    const [editVpDraft, setEditVpDraft] = useState<ViewportConfig | null>(null);
    const [isAddingVp, setIsAddingVp] = useState(false);

    // Custom Confirmation Dialog state
    const [confirmConfig, setConfirmConfig] = useState<ConfirmConfig | null>(null);

    // Add page form state
    const [showAddForm, setShowAddForm] = useState(false);
    const [newPath, setNewPath] = useState("");
    const [newLabel, setNewLabel] = useState("");

    const fileInputRef = useRef<HTMLInputElement>(null);
    const activeUploadRef = useRef<{ page: string; viewport: string } | null>(null);

    const fetchAllStatus = async () => {
        setLoading(true);
        try {
            const data = await baselinesApi.listAllEntries(projectId);
            setStatusMap(data);
            setError(null);
        } catch (err) {
            setError("Failed to load baseline coverage matrix.");
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAllStatus();
    }, [projectId]);

    useEffect(() => {
        setPages(initialPages);
    }, [initialPages]);

    useEffect(() => {
        setViewports(initialViewports);
    }, [initialViewports]);

    const handleUploadClick = (pagePath: string, viewport: string) => {
        activeUploadRef.current = { page: pagePath, viewport };
        fileInputRef.current?.click();
    };

    const onFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        const target = activeUploadRef.current;
        if (!file || !target) return;

        setUploading(target);
        try {
            const response = await baselinesApi.upload(projectId, target.viewport, file, target.page);

            if (response.data?.updatedViewport && onUpdateViewports) {
                const updated = viewports.map(v =>
                    v.label === response.data.updatedViewport.label ? response.data.updatedViewport : v
                );
                await onUpdateViewports(updated);
            }

            await fetchAllStatus();
        } catch (err: any) {
            setConfirmConfig({
                title: "Upload Failed",
                message: err.response?.data?.error || "We couldn't upload the baseline image. Please try again.",
                type: 'danger',
                onConfirm: () => setConfirmConfig(null)
            });
        } finally {
            setUploading(null);
            activeUploadRef.current = null;
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    };

    const handleDelete = async (pagePath: string, viewport: string) => {
        setConfirmConfig({
            title: "Delete Baseline?",
            message: `This will permanently remove the golden baseline for ${viewport} on ${pagePath}. You will need to re-upload it to re-enable difference detection.`,
            confirmText: "Delete",
            type: 'danger',
            onConfirm: async () => {
                try {
                    await baselinesApi.delete(projectId, viewport, pagePath);
                    await fetchAllStatus();
                    setConfirmConfig(null);
                } catch (err: any) {
                    alert("Delete failed");
                }
            }
        });
    };

    const handleCrawl = async () => {
        setCrawling(true);
        try {
            const result = await projectsApi.crawlPages(projectId);
            setPages(result.pages);
            await fetchAllStatus();
        } catch (err: any) {
            setConfirmConfig({
                title: "Crawl Incomplete",
                message: err?.response?.data?.error || "The crawler encountered an issue exploring your project's pages.",
                type: 'warning',
                onConfirm: () => setConfirmConfig(null)
            });
        } finally {
            setCrawling(false);
        }
    };

    const handleUpdatePages = async (updatedPages: PageConfig[]) => {
        setPages(updatedPages);
        try {
            await projectsApi.update(projectId, { pages: updatedPages } as any);
        } catch (err) {
            console.error("Failed to update pages", err);
        }
    };

    const handleTogglePage = (pagePath: string, isActive: boolean) => {
        const updated = pages.map(p => p.path === pagePath ? { ...p, isActive } : p);
        handleUpdatePages(updated);
    };

    const handleRemovePage = (pagePath: string) => {
        if (pagePath === "/") return;

        setConfirmConfig({
            title: "Remove Page Scope?",
            message: `Are you sure you want to remove "${pagePath}"? This page will no longer be tracked in your global matrix or test runs.`,
            confirmText: "Remove",
            type: 'danger',
            onConfirm: () => {
                const updated = pages.filter(p => p.path !== pagePath);
                handleUpdatePages(updated);
                setConfirmConfig(null);
            }
        });
    };

    const handleAddPage = async () => {
        if (!newPath) return;
        const path = newPath.startsWith("/") ? newPath : `/${newPath}`;
        const label = newLabel || path.split("/").filter(Boolean).pop() || "Page";

        const newPage: PageConfig = { path, label, isActive: true };
        const updated = [...pages, newPage];
        handleUpdatePages(updated);

        setNewPath("");
        setNewLabel("");
        setShowAddForm(false);
        await fetchAllStatus();
    };

    const startEditViewport = (idx: number) => {
        setEditingVpIdx(idx);
        setEditVpDraft({ ...viewports[idx] });
    };

    const saveViewportEdit = async () => {
        if (editingVpIdx === null || !editVpDraft || !onUpdateViewports) return;

        const updated = [...viewports];
        updated[editingVpIdx] = editVpDraft;

        try {
            await onUpdateViewports(updated);
            setEditingVpIdx(null);
            setEditVpDraft(null);
        } catch (err) {
            setConfirmConfig({
                title: "Update Failed",
                message: "Failed to update viewport properties. Please check your network connection.",
                type: 'warning',
                onConfirm: () => setConfirmConfig(null)
            });
        }
    };

    const deleteViewport = async (label: string) => {
        setConfirmConfig({
            title: "Destroy Viewport?",
            message: `Permanently remove "${label}"? All associated golden baseline images for this viewport will be destroyed across all pages.`,
            confirmText: "Destroy",
            type: 'danger',
            onConfirm: async () => {
                if (!onUpdateViewports) return;
                const updated = viewports.filter(v => v.label !== label);
                try {
                    await onUpdateViewports(updated);
                    await fetchAllStatus();
                    setConfirmConfig(null);
                } catch (err) {
                    alert("Failed to remove viewport");
                }
            }
        });
    };

    const addViewport = async () => {
        if (!editVpDraft?.label || !editVpDraft?.width || !onUpdateViewports) return;

        if (viewports.some(v => v.label === editVpDraft.label)) {
            setConfirmConfig({
                title: "Duplicate Label",
                message: "A viewport with this label already exists. Use a unique name like 'Mobile S' or 'Tablet Pro'.",
                onConfirm: () => setConfirmConfig(null)
            });
            return;
        }

        const updated = [...viewports, editVpDraft];
        try {
            await onUpdateViewports(updated);
            setIsAddingVp(false);
            setEditVpDraft(null);
            await fetchAllStatus();
        } catch (err) {
            alert("Failed to add viewport");
        }
    };

    const getViewportIcon = (width: number) => {
        if (width >= 1024) return <Monitor className="w-3.5 h-3.5" />;
        if (width >= 768) return <Tablet className="w-3.5 h-3.5" />;
        return <Smartphone className="w-3.5 h-3.5" />;
    };

    const filteredPages = pages.filter(p =>
        p.path.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.label.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const totalSlots = pages.filter(p => p.isActive).length * viewports.length;
    let uploadedCount = 0;
    Object.values(statusMap).forEach(list => {
        uploadedCount += list.filter(b => b.exists).length;
    });
    const coveragePercent = totalSlots > 0 ? Math.round((uploadedCount / totalSlots) * 100) : 0;

    const content = (
        <div className={`bg-white w-full max-h-full flex flex-col relative ${isEmbedded ? 'rounded-2xl border border-border shadow-sm mb-6' : 'max-w-6xl rounded-3xl shadow-2xl overflow-hidden border border-white/20 animate-in zoom-in-95 slide-in-from-bottom-4 duration-300'}`}>

            {/* Custom Confirm Dialog Overlay */}
            {confirmConfig && (
                <div className="absolute inset-0 z-[150] flex items-center justify-center bg-navy/40 backdrop-blur-[2px] animate-in fade-in duration-200">
                    <div className="bg-white rounded-3xl p-8 max-w-sm w-full mx-4 shadow-2xl border border-border animate-in zoom-in-95 slide-in-from-top-4 duration-300">
                        <div className="flex flex-col items-center text-center">
                            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-6 ${confirmConfig.type === 'danger' ? 'bg-red/10 text-red' :
                                    confirmConfig.type === 'warning' ? 'bg-amber/10 text-amber' : 'bg-blue/10 text-blue'
                                }`}>
                                {confirmConfig.type === 'danger' ? <Trash2 className="w-8 h-8" /> :
                                    confirmConfig.type === 'warning' ? <AlertTriangle className="w-8 h-8" /> : <Info className="w-8 h-8" />}
                            </div>
                            <h4 className="text-xl font-black text-navy uppercase tracking-tighter mb-2">{confirmConfig.title}</h4>
                            <p className="text-sm text-text-muted font-medium leading-relaxed mb-8">{confirmConfig.message}</p>

                            <div className="flex items-center gap-3 w-full">
                                <button
                                    onClick={() => setConfirmConfig(null)}
                                    className="flex-1 px-6 py-3 rounded-xl border border-border text-sm font-black uppercase tracking-widest text-text-muted hover:bg-surface transition-all"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={confirmConfig.onConfirm}
                                    className={`flex-1 px-6 py-3 rounded-xl text-sm font-black uppercase tracking-widest text-white shadow-xl transition-all hover:-translate-y-0.5 active:translate-y-0 ${confirmConfig.type === 'danger' ? 'bg-red shadow-red/20 hover:bg-red-light' :
                                            confirmConfig.type === 'warning' ? 'bg-amber shadow-amber/20 hover:bg-amber-light' : 'bg-blue shadow-blue/20 hover:bg-blue-light'
                                        }`}
                                >
                                    {confirmConfig.confirmText || 'OK'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Header */}
            <div className="px-8 py-6 border-b border-border bg-surface/30 flex items-center justify-between">
                <div>
                    <div className="flex items-center gap-3 mb-1">
                        <h2 className="text-xl font-black text-navy uppercase tracking-tighter">Project Scope & Baselines</h2>
                        <div className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${coveragePercent === 100 ? 'bg-green/10 text-green border-green/20' : 'bg-amber/10 text-amber border-amber/20'
                            }`}>
                            {coveragePercent}% Coverage
                        </div>
                    </div>
                    <p className="text-[10px] text-text-muted font-bold uppercase tracking-wide">Bird's-eye view of all testing targets</p>
                </div>
                {!isEmbedded && onClose && (
                    <button
                        onClick={onClose}
                        className="p-2 hover:bg-surface-dark/10 rounded-full transition-colors text-text-muted"
                    >
                        <X className="w-6 h-6" />
                    </button>
                )}
            </div>

            {/* Toolbar */}
            <div className="px-8 py-4 border-b border-border bg-white flex flex-col sm:flex-row gap-4 justify-between items-center text-navy font-bold">
                <div className="flex items-center gap-4 flex-1">
                    <div className="relative w-full sm:w-80">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                        <input
                            type="text"
                            placeholder="Filter pages..."
                            className="w-full pl-10 pr-4 py-2 bg-surface rounded-xl border border-border text-sm focus:outline-none focus:ring-2 focus:ring-blue/20 transition-all font-medium"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={handleCrawl}
                            disabled={crawling}
                            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue/5 text-blue text-[10px] font-black uppercase tracking-widest hover:bg-blue/10 transition-all disabled:opacity-50"
                        >
                            {crawling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                            {crawling ? 'Crawling...' : 'Discover Pages'}
                        </button>
                        <button
                            onClick={() => setShowAddForm(true)}
                            className="flex items-center gap-2 px-4 py-2 rounded-xl border border-dashed border-border text-text-muted text-[10px] font-black uppercase tracking-widest hover:border-blue hover:text-blue transition-all"
                        >
                            <Plus className="w-3.5 h-3.5" />
                            Add Page
                        </button>
                    </div>
                </div>

                <div className="flex items-center gap-4">
                    <button
                        onClick={fetchAllStatus}
                        disabled={loading}
                        className="px-4 py-2 bg-surface rounded-xl text-[10px] font-black uppercase tracking-widest text-navy border border-border hover:bg-surface-dark/10 transition-all flex items-center gap-2"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                        Refresh Matrix
                    </button>
                </div>
            </div>

            {/* Viewport Add Form */}
            {isAddingVp && (
                <div className="px-8 py-5 border-b border-navy/10 bg-surface flex flex-col gap-4 animate-in slide-in-from-top-2 duration-300">
                    <div className="flex items-center gap-2">
                        <div className="w-1.5 h-6 bg-navy rounded-full"></div>
                        <h3 className="text-sm font-black text-navy uppercase tracking-tighter">New Testing Target</h3>
                    </div>
                    <div className="grid grid-cols-3 gap-6">
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-text-muted px-1">Label</label>
                            <input type="text" placeholder="Desktop, Mobile, etc." value={editVpDraft?.label || ""} onChange={(e) => setEditVpDraft({ ...editVpDraft!, label: e.target.value })} className="w-full px-4 py-2.5 bg-white border border-border rounded-xl text-sm font-bold focus:ring-2 focus:ring-navy/5 outline-none transition-all" />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-text-muted px-1">Width (px)</label>
                            <input type="number" value={editVpDraft?.width || ""} onChange={(e) => setEditVpDraft({ ...editVpDraft!, width: parseInt(e.target.value) || 0 })} className="w-full px-4 py-2.5 bg-white border border-border rounded-xl text-sm font-mono focus:ring-2 focus:ring-navy/5 outline-none transition-all" />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-text-muted px-1">Height (px)</label>
                            <input type="number" value={editVpDraft?.height || ""} onChange={(e) => setEditVpDraft({ ...editVpDraft!, height: parseInt(e.target.value) || 0 })} className="w-full px-4 py-2.5 bg-white border border-border rounded-xl text-sm font-mono focus:ring-2 focus:ring-navy/5 outline-none transition-all" />
                        </div>
                    </div>
                    <div className="flex items-center justify-end gap-3 pt-2">
                        <button onClick={() => { setIsAddingVp(false); setEditVpDraft(null); }} className="px-6 py-2.5 text-xs font-black uppercase tracking-widest text-text-muted hover:text-navy transition-all">Cancel</button>
                        <button onClick={addViewport} className="px-8 py-2.5 bg-navy text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-xl shadow-navy/20 hover:bg-navy-light hover:-translate-y-0.5 transition-all active:translate-y-0">Save Viewport</button>
                    </div>
                </div>
            )}

            {/* Page Add Form */}
            {showAddForm && (
                <div className="px-8 py-5 border-b border-navy/10 bg-surface flex flex-col gap-4 animate-in slide-in-from-top-2 duration-300">
                    <div className="flex items-center gap-2">
                        <div className="w-1.5 h-6 bg-navy rounded-full"></div>
                        <h3 className="text-sm font-black text-navy uppercase tracking-tighter">New Page</h3>
                    </div>
                    <div className="grid grid-cols-2 gap-6">
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-text-muted px-1">Path</label>
                            <input type="text" placeholder="/about" value={newPath} onChange={(e) => setNewPath(e.target.value)} className="w-full px-4 py-2.5 bg-white border border-border rounded-xl text-sm font-bold focus:ring-2 focus:ring-navy/5 outline-none transition-all" />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-text-muted px-1">Label (Optional)</label>
                            <input type="text" placeholder="About Us" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} className="w-full px-4 py-2.5 bg-white border border-border rounded-xl text-sm font-bold focus:ring-2 focus:ring-navy/5 outline-none transition-all" />
                        </div>
                    </div>
                    <div className="flex items-center justify-end gap-3 pt-2">
                        <button onClick={() => setShowAddForm(false)} className="px-6 py-2.5 text-xs font-black uppercase tracking-widest text-text-muted hover:text-navy transition-all">Cancel</button>
                        <button onClick={handleAddPage} className="px-8 py-2.5 bg-navy text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-xl shadow-navy/20 hover:bg-navy-light hover:-translate-y-0.5 transition-all active:translate-y-0">Add Page</button>
                    </div>
                </div>
            )}

            {/* Error Message */}
            {error && (
                <div className="px-8 py-4 bg-red/10 border-b border-red/20 text-red text-sm font-bold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4" />
                    {error}
                </div>
            )}

            {/* Table Content */}
            <div className={`flex-1 overflow-auto p-8 bg-surface/10 ${isEmbedded ? 'min-h-[400px]' : ''}`}>
                <div className="rounded-2xl border border-border bg-white shadow-sm overflow-hidden">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-surface border-b border-border">
                                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-navy w-80">Page & Scope</th>
                                {viewports.map((vp, idx) => (
                                    <th key={vp.label} className={`px-4 py-4 text-[10px] font-black uppercase tracking-widest text-navy text-center border-l border-border/50 group/th transition-all ${editingVpIdx === idx ? 'bg-blue/5' : ''}`}>
                                        {editingVpIdx === idx ? (
                                            <div className="flex flex-col gap-2 items-center animate-in zoom-in-95 duration-200 py-1">
                                                <input type="text" className="w-28 px-2 py-1.5 bg-white border-2 border-blue text-[10px] text-center rounded-lg outline-none font-bold" value={editVpDraft?.label || ""} onChange={e => setEditVpDraft({ ...editVpDraft!, label: e.target.value })} />
                                                <div className="flex items-center gap-1">
                                                    <input type="number" className="w-16 px-2 py-1.5 bg-white border-2 border-blue text-[10px] text-center rounded-lg outline-none font-mono" value={editVpDraft?.width || ""} onChange={e => setEditVpDraft({ ...editVpDraft!, width: parseInt(e.target.value) || 0 })} />
                                                    <span className="text-blue font-bold">×</span>
                                                    <input type="number" className="w-16 px-2 py-1.5 bg-white border-2 border-blue text-[10px] text-center rounded-lg outline-none font-mono" value={editVpDraft?.height || ""} onChange={e => setEditVpDraft({ ...editVpDraft!, height: parseInt(e.target.value) || 0 })} />
                                                </div>
                                                <div className="flex items-center gap-2 mt-1">
                                                    <button onClick={saveViewportEdit} className="p-1.5 bg-green text-white hover:bg-green-light rounded-lg shadow-sm shadow-green/20"><Save className="w-3 h-3" /></button>
                                                    <button onClick={() => setEditingVpIdx(null)} className="p-1.5 bg-red text-white hover:bg-red-light rounded-lg shadow-sm shadow-red/20"><X className="w-3 h-3" /></button>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="flex flex-col items-center gap-1">
                                                <div className="flex items-center gap-2 mb-1">
                                                    {getViewportIcon(vp.width)}
                                                    <span className="text-navy">{vp.label}</span>
                                                    <div className="flex items-center opacity-0 group-hover/th:opacity-100 transition-opacity">
                                                        <button onClick={() => startEditViewport(idx)} className="p-1 hover:text-blue transition-colors"><Edit2 className="w-2.5 h-2.5" /></button>
                                                        <button onClick={() => deleteViewport(vp.label)} className="p-1 hover:text-red transition-colors"><Trash2 className="w-2.5 h-2.5" /></button>
                                                    </div>
                                                </div>
                                                <span className="font-mono opacity-50 text-[9px]">{vp.width}×{vp.height}px</span>
                                            </div>
                                        )}
                                    </th>
                                ))}
                                <th className="px-4 py-4 w-12 border-l border-border/50 bg-surface/50">
                                    <button onClick={() => { setIsAddingVp(true); setEditVpDraft({ label: "New", width: 1280, height: 800 }); }} className="w-full flex items-center justify-center p-2 text-text-muted hover:text-blue hover:bg-blue/10 rounded-xl transition-all"><Plus className="w-4 h-4" /></button>
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredPages.map(page => (
                                <tr key={page.path} className={`border-b border-border/60 hover:bg-surface/20 transition-colors ${!page.isActive ? 'opacity-50 grayscale bg-gray-50/50' : ''} group`}>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-4 text-navy">
                                            <button onClick={() => handleTogglePage(page.path, !page.isActive)} className={`p-1.5 rounded-lg transition-all ${page.isActive ? 'text-blue bg-blue/10' : 'text-text-muted bg-gray-200'}`}>{page.isActive ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}</button>
                                            <div className="flex-1 min-w-0">
                                                <div className="font-bold truncate text-sm">{page.label}</div>
                                                <div className="text-[10px] text-text-muted font-mono truncate">{page.path}</div>
                                            </div>
                                            {page.path !== "/" && (
                                                <button onClick={() => handleRemovePage(page.path)} className="p-1 text-red opacity-0 group-hover:opacity-100 transition-all"><Trash2 className="w-4 h-4" /></button>
                                            )}
                                        </div>
                                    </td>
                                    {viewports.map(vp => {
                                        const baseline = (statusMap[page.path] || []).find(b => b.viewport === vp.label);
                                        const isUp = uploading?.page === page.path && uploading?.viewport === vp.label;
                                        const exists = baseline?.exists;
                                        return (
                                            <td key={vp.label} className="px-4 py-4 text-center border-l border-border/30">
                                                {!page.isActive ? (
                                                    <div className="w-6 h-6 mx-auto rounded-full border border-dashed border-border flex items-center justify-center text-text-muted/30"><X className="w-3 h-3" /></div>
                                                ) : isUp ? (
                                                    <Loader2 className="w-4 h-4 mx-auto animate-spin text-blue" />
                                                ) : exists ? (
                                                    <div className="group/slot relative inline-block">
                                                        <div className="flex items-center justify-center w-8 h-8 rounded-full bg-green/10 text-green mx-auto"><CheckCircle2 className="w-5 h-5" /></div>
                                                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 opacity-0 group-hover/slot:opacity-100 transition-opacity bg-white p-1 rounded-lg border border-border shadow-xl z-20">
                                                            <button onClick={() => handleUploadClick(page.path, vp.label)} className="p-1 text-navy hover:text-blue"><RefreshCw className="w-3.5 h-3.5" /></button>
                                                            <button onClick={() => handleDelete(page.path, vp.label)} className="p-1 text-navy hover:text-red"><Trash2 className="w-3.5 h-3.5" /></button>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <button onClick={() => handleUploadClick(page.path, vp.label)} className="w-8 h-8 mx-auto rounded-full border border-dashed border-border flex items-center justify-center text-text-muted hover:border-blue hover:text-blue transition-all"><Upload className="w-4 h-4" /></button>
                                                )}
                                            </td>
                                        );
                                    })}
                                    <td className="w-12 border-l border-border/30 bg-surface/10"></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
            <input ref={fileInputRef} type="file" accept=".png,.jpg,.jpeg,.webp" className="hidden" onChange={onFileChange} />
        </div>
    );

    if (isEmbedded) return content;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-navy/60 backdrop-blur-sm p-4 animate-in fade-in duration-300">
            {content}
        </div>
    );
}
