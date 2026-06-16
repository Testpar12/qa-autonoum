import { useState, useEffect, useRef } from "react";
import { baselinesApi, resolveArtifactUrl, type BaselineInfo } from "../../services/api";
import type { ViewportConfig } from "../../types";

interface BaselineUploaderProps {
    projectId: string;
    viewports: ViewportConfig[];
    onUpdateViewports: (viewports: ViewportConfig[]) => Promise<void>;
    pagePath?: string;
    canEdit?: boolean;
    isCompact?: boolean;
}

/**
 * Baseline image uploader — upload Figma designs to compare against.
 * Shows upload slots for each viewport, with preview and delete.
 */
export function BaselineUploader({ projectId, viewports, onUpdateViewports, pagePath = "/", canEdit = false, isCompact = false }: BaselineUploaderProps) {
    const [baselines, setBaselines] = useState<BaselineInfo[]>([]);
    const [uploading, setUploading] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [isAdding, setIsAdding] = useState(false);
    const [newViewport, setNewViewport] = useState<ViewportConfig>({ label: "", width: 0, height: 0 });

    const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

    const fetchBaselines = async () => {
        try {
            const data = await baselinesApi.list(projectId, pagePath);
            setBaselines(data);
        } catch {
            console.error("Failed to fetch baselines");
        }
    };

    useEffect(() => {
        fetchBaselines();
    }, [projectId, pagePath]);

    const handleUpload = async (viewport: string, file: File) => {
        setUploading(viewport);
        setError(null);
        try {
            const response = await baselinesApi.upload(projectId, viewport, file, pagePath);

            // Check if backend updated the viewport config (dynamic resizing)
            if (response.data && response.data.updatedViewport) {
                const updatedVp = response.data.updatedViewport;
                const newViewports = viewports.map(v =>
                    v.label === updatedVp.label ? updatedVp : v
                );
                await onUpdateViewports(newViewports);
            }

            await fetchBaselines();
        } catch (err: any) {
            const msg = err.response?.data?.error || `Failed to upload baseline for ${viewport}`;
            setError(msg);
            console.error(err);
        } finally {
            setUploading(null);
        }
    };



    const handleAddViewport = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newViewport.label || !newViewport.width || !newViewport.height) return;

        // Check for duplicate label
        if (viewports.some(v => v.label === newViewport.label)) {
            setError("Viewport label must be unique");
            return;
        }

        try {
            await onUpdateViewports([...viewports, newViewport]);
            setIsAdding(false);
            setNewViewport({ label: "", width: 0, height: 0 });
            setError(null);
        } catch (err) {
            setError("Failed to add viewport");
            console.error(err);
        }
    };

    const handleRemoveViewport = async (viewportLabel: string) => {
        if (!confirm(`Remove ${viewportLabel} viewport? This will stop tests for this screen size.`)) return;
        try {
            // If there's a baseline, try to delete it first (cleanup)
            const hasBaseline = baselines.find(b => b.viewport === viewportLabel)?.exists;
            if (hasBaseline) {
                await baselinesApi.delete(projectId, viewportLabel, pagePath).catch(() => { }); // Ignore error if baseline delete fails
            }

            const updated = viewports.filter(v => v.label !== viewportLabel);
            await onUpdateViewports(updated);
            await fetchBaselines(); // Refresh baselines list
        } catch (err) {
            setError("Failed to remove viewport");
            console.error(err);
        }
    };

    const getBaseline = (viewport: string) =>
        baselines.find((b) => b.viewport === viewport);

    return (
        <div className={isCompact ? "p-4" : "bg-white rounded-xl border border-border p-5"}>
            <div className="flex items-center justify-between mb-4">
                <div>
                    <h3 className="font-semibold text-navy">Figma Baselines</h3>
                    <p className="text-xs text-text-muted mt-0.5">
                        Define viewports and upload design mockups
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-text-muted">
                        {baselines.filter((b) => b.exists).length}/{viewports.length} uploaded
                    </span>
                    {canEdit && (
                        <button
                            onClick={() => setIsAdding(!isAdding)}
                            className="ml-2 px-2 py-1 text-xs font-medium text-blue hover:bg-blue/10 rounded transition-colors"
                        >
                            {isAdding ? "Cancel" : "+ Add Viewport"}
                        </button>
                    )}
                </div>
            </div>

            {error && (
                <div className="mb-3 p-2.5 rounded-lg bg-red/5 border border-red/20 text-xs text-red">
                    {error}
                </div>
            )}

            {isAdding && (
                <form onSubmit={handleAddViewport} className="mb-4 p-3 bg-surface rounded-lg border border-border">
                    <h4 className="text-xs font-semibold text-navy mb-2">New Viewport</h4>
                    <div className="grid grid-cols-3 gap-2 mb-2">
                        <input
                            type="text"
                            placeholder="Label (e.g. Mobile)"
                            className="px-2 py-1.5 text-sm border border-border rounded"
                            value={newViewport.label}
                            onChange={e => setNewViewport({ ...newViewport, label: e.target.value })}
                            required
                        />
                        <input
                            type="number"
                            placeholder="Width"
                            className="px-2 py-1.5 text-sm border border-border rounded"
                            value={newViewport.width || ""}
                            onChange={e => setNewViewport({ ...newViewport, width: parseInt(e.target.value) || 0 })}
                            required
                        />
                        <input
                            type="number"
                            placeholder="Height"
                            className="px-2 py-1.5 text-sm border border-border rounded"
                            value={newViewport.height || ""}
                            onChange={e => setNewViewport({ ...newViewport, height: parseInt(e.target.value) || 0 })}
                            required
                        />
                    </div>
                    <div className="flex justify-end">
                        <button
                            type="submit"
                            className="px-3 py-1.5 bg-blue text-white text-xs font-medium rounded hover:bg-blue/90"
                        >
                            Save Viewport
                        </button>
                    </div>
                </form>
            )}

            <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1 custom-scrollbar">
                {viewports.map((vp) => {
                    const baseline = getBaseline(vp.label);
                    const isUploading = uploading === vp.label;

                    return (
                        <div
                            key={vp.label}
                            className="flex items-center gap-3 p-3 rounded-lg border border-border hover:border-blue/30 transition-colors group"
                        >
                            {/* Preview thumbnail */}
                            <div
                                className="w-16 h-12 rounded bg-surface flex items-center justify-center overflow-hidden flex-shrink-0"
                                style={{ border: "1px dashed var(--border)" }}
                            >
                                {baseline?.exists ? (
                                    <img
                                        src={`${resolveArtifactUrl(baseline.relativePath)}?t=${Date.now()}`}
                                        alt={`Baseline: ${vp.label}`}
                                        className="w-full h-full object-cover object-top"
                                    />
                                ) : (
                                    <svg className="w-5 h-5 text-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                    </svg>
                                )}
                            </div>

                            {/* Info */}
                            <div className="flex-1 min-w-0">
                                <div className="text-sm font-medium text-navy">{vp.label}</div>
                                <div className="text-xs text-text-muted">
                                    {vp.width}×{vp.height}px
                                    {baseline?.exists && (
                                        <span className="text-green ml-2">● uploaded</span>
                                    )}
                                </div>
                            </div>

                            {/* Actions */}
                            <div className="flex items-center gap-2 flex-shrink-0">
                                {canEdit && (
                                    <>
                                        <input
                                            ref={(el) => { fileInputRefs.current[vp.label] = el; }}
                                            type="file"
                                            accept=".png,.jpg,.jpeg,.webp"
                                            className="hidden"
                                            onChange={(e) => {
                                                const file = e.target.files?.[0];
                                                if (file) handleUpload(vp.label, file);
                                                e.target.value = "";
                                            }}
                                        />

                                        <button
                                            onClick={() => fileInputRefs.current[vp.label]?.click()}
                                            disabled={isUploading}
                                            className="px-3 py-1.5 text-xs font-medium rounded-lg bg-blue text-white hover:bg-blue/90 disabled:opacity-50 transition-colors"
                                        >
                                            {isUploading ? (
                                                <span className="flex items-center gap-1">
                                                    <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24">
                                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                                    </svg>
                                                    Uploading
                                                </span>
                                            ) : baseline?.exists ? (
                                                "Replace"
                                            ) : (
                                                "Upload"
                                            )}
                                        </button>

                                        <button
                                            onClick={() => handleRemoveViewport(vp.label)}
                                            className="p-1.5 text-text-muted hover:text-red hover:bg-red/5 rounded-lg transition-colors"
                                            title="Remove viewport"
                                        >
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                            </svg>
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
