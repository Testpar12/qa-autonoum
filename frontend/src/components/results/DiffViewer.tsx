import { useState } from "react";
import { Lightbox } from "../common/Lightbox";

interface DiffViewerProps {
    baselineUrl: string;
    currentUrl: string;
    diffUrl: string;
    viewport: string;
    mismatchPercent: number;
}

type ViewMode = "side-by-side" | "overlay" | "diff-only";

export function DiffViewer({
    baselineUrl,
    currentUrl,
    diffUrl,
    viewport,
    mismatchPercent,
}: DiffViewerProps) {
    const [viewMode, setViewMode] = useState<ViewMode>("side-by-side");
    const [overlayOpacity, setOverlayOpacity] = useState(0.5);
    const [lightboxImage, setLightboxImage] = useState<{ src: string; alt: string } | null>(null);

    return (
        <div className="bg-white rounded-xl border border-border overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-border bg-surface">
                <div className="flex items-center gap-3">
                    <h4 className="text-sm font-semibold text-navy">{viewport}</h4>
                    <span
                        className={`text-xs font-mono font-medium ${mismatchPercent < 0.5
                            ? "text-green"
                            : mismatchPercent < 3
                                ? "text-amber"
                                : "text-red"
                            }`}
                    >
                        {mismatchPercent.toFixed(2)}% diff
                    </span>
                </div>

                {/* View mode toggle */}
                <div className="flex items-center gap-1 bg-white rounded-lg border border-border p-0.5">
                    {(["side-by-side", "overlay", "diff-only"] as ViewMode[]).map(
                        (mode) => (
                            <button
                                key={mode}
                                onClick={() => setViewMode(mode)}
                                className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${viewMode === mode
                                    ? "bg-blue text-white"
                                    : "text-text-muted hover:text-navy"
                                    }`}
                            >
                                {mode === "side-by-side"
                                    ? "Side by Side"
                                    : mode === "overlay"
                                        ? "Overlay"
                                        : "Diff Only"}
                            </button>
                        )
                    )}
                </div>
            </div>

            {/* Content */}
            <div className="p-4">
                {viewMode === "side-by-side" && (
                    <div className="grid grid-cols-3 gap-3">
                        <div>
                            <p className="text-xs text-text-muted font-medium mb-2 text-center">
                                Baseline
                            </p>
                            <img
                                src={baselineUrl}
                                alt="Baseline"
                                className="w-full rounded-lg border border-border object-contain max-h-96 cursor-pointer hover:opacity-90"
                                onClick={() => setLightboxImage({ src: baselineUrl, alt: "Baseline" })}
                            />
                        </div>
                        <div>
                            <p className="text-xs text-text-muted font-medium mb-2 text-center">
                                Current
                            </p>
                            <img
                                src={currentUrl}
                                alt="Current"
                                className="w-full rounded-lg border border-border object-contain max-h-96 cursor-pointer hover:opacity-90"
                                onClick={() => setLightboxImage({ src: currentUrl, alt: "Current" })}
                            />
                        </div>
                        <div>
                            <p className="text-xs text-red font-medium mb-2 text-center">
                                Diff
                            </p>
                            <img
                                src={diffUrl}
                                alt="Diff"
                                className="w-full rounded-lg border border-red/30 object-contain max-h-96 cursor-pointer hover:opacity-90"
                                onClick={() => setLightboxImage({ src: diffUrl, alt: "Visual Diff" })}
                            />
                        </div>
                    </div>
                )}

                {viewMode === "overlay" && (
                    <div className="space-y-3">
                        <div className="flex items-center gap-3">
                            <label className="text-xs text-text-muted font-medium">
                                Opacity
                            </label>
                            <input
                                type="range"
                                min={0}
                                max={1}
                                step={0.01}
                                value={overlayOpacity}
                                onChange={(e) => setOverlayOpacity(parseFloat(e.target.value))}
                                className="flex-1 h-1 accent-blue"
                            />
                            <span className="text-xs font-mono text-text-muted w-10 text-right">
                                {Math.round(overlayOpacity * 100)}%
                            </span>
                        </div>
                        <div className="relative rounded-lg border border-border overflow-hidden bg-gray-50 max-h-[calc(100vh-300px)] overflow-y-auto">
                            <div className="grid grid-cols-1 grid-rows-1 relative">
                                <img
                                    src={baselineUrl}
                                    alt="Baseline"
                                    className="col-start-1 row-start-1 w-full h-auto object-top"
                                    style={{ display: 'block' }}
                                />
                                <img
                                    src={currentUrl}
                                    alt="Current"
                                    className="col-start-1 row-start-1 w-full h-auto object-top"
                                    style={{ opacity: overlayOpacity, display: 'block' }}
                                />
                            </div>
                        </div>
                        <div className="flex justify-between text-xs text-text-muted">
                            <span>← Baseline</span>
                            <span>Current →</span>
                        </div>
                    </div>
                )}

                {viewMode === "diff-only" && (
                    <div className="flex justify-center">
                        <img
                            src={diffUrl}
                            alt="Diff"
                            className="max-w-full rounded-lg border border-red/30 object-contain max-h-[500px] cursor-pointer hover:opacity-90"
                            onClick={() => setLightboxImage({ src: diffUrl, alt: "Visual Diff" })}
                        />
                    </div>
                )}
            </div>

            {lightboxImage && (
                <Lightbox
                    src={lightboxImage.src}
                    alt={lightboxImage.alt}
                    onClose={() => setLightboxImage(null)}
                />
            )}
        </div>
    );
}
