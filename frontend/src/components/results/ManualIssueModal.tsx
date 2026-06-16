import { useState } from "react";
import ReactCrop, { type Crop, type PixelCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import type { PageConfig, ViewportConfig, TestResult, Severity } from "../../types";
import { resultsApi } from "../../services/api";
import { getHighlightedImg } from "../../utils/imageEditorUtils";
import { BREAKPOINTS, breakpointLabel } from "../../config/breakpoints";

interface ManualIssueModalProps {
    projectId: string;
    pages: PageConfig[];
    viewports: ViewportConfig[];
    onClose: () => void;
    onSuccess: (result: TestResult) => void;
    /** When provided the modal operates in EDIT mode */
    editingIssue?: TestResult;
}

export function ManualIssueModal({ projectId, pages, viewports, onClose, onSuccess, editingIssue }: ManualIssueModalProps) {
    const isEdit = !!editingIssue;
    const [title, setTitle] = useState(editingIssue?.title || "");
    const [description, setDescription] = useState(editingIssue?.description || "");
    const [severity, setSeverity] = useState<Severity>((editingIssue?.severity || "warning") as Severity);
    const [pageUrl, setPageUrl] = useState(editingIssue?.pageUrl || pages[0]?.path || "/");
    const [viewport, setViewport] = useState(editingIssue?.viewport || viewports[0]?.label || BREAKPOINTS[0].name);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Image-related state
    const [imageType, setImageType] = useState<"upload" | "link">("upload");
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imageUrl, setImageUrl] = useState("");
    const [imagePreview, setImagePreview] = useState<string | null>(null);

    // Crop-related State
    const [crop, setCrop] = useState<Crop>();
    const [isEditing, setIsEditing] = useState(false);
    const [processedFile, setProcessedFile] = useState<File | null>(null);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setImageFile(file);
            setProcessedFile(null); // Reset highlighted version
            setCrop(undefined);
            setIsEditing(true);     // Turn on editing mode by default when new file is added
            const reader = new FileReader();
            reader.onloadend = () => {
                setImagePreview(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleApplyHighlight = async () => {
        if (!imagePreview || !crop || !crop.width || !crop.height) {
            // Uncheck edit mode if no valid crop box was drawn
            setIsEditing(false);
            return;
        }

        try {
            const extMatch = imageFile?.name.match(/\.([^.]+)$/);
            const ext = extMatch ? extMatch[1] : 'png';
            const baseName = imageFile?.name.replace(/\.[^.]+$/, '') || 'manual-issue';
            const newName = `${baseName}-highlighted.${ext}`;
            
            const highlightedFile = await getHighlightedImg(imagePreview, crop as PixelCrop, newName);
            setProcessedFile(highlightedFile);
            setIsEditing(false); // Close edit view
        } catch (e) {
            console.error(e);
            setError("Failed to apply highlight box. Try uploading again.");
            setIsEditing(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        try {
            const formData = new FormData();
            formData.append("projectId", projectId);
            formData.append("title", title);
            formData.append("description", description);
            formData.append("severity", severity);
            formData.append("viewport", viewport);
            formData.append("pageUrl", pageUrl);

            if (imageType === "upload") {
                if (processedFile) {
                    formData.append("file", processedFile);
                } else if (imageFile) {
                    formData.append("file", imageFile);
                }
            } else if (imageType === "link" && imageUrl) {
                formData.append("imageUrl", imageUrl);
            }

            let result: TestResult;
            if (isEdit && editingIssue) {
                result = await resultsApi.updateManual(editingIssue._id, formData);
            } else {
                result = await resultsApi.createManual(formData);
            }
            onSuccess(result);
            onClose();
        } catch (err: any) {
            setError(err.response?.data?.error || err.message || `Failed to ${isEdit ? "update" : "create"} manual issue`);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden border border-border flex flex-col max-h-[90vh]">
                <div className="p-6 border-b border-border flex items-center justify-between bg-surface/30 flex-shrink-0">
                    <h2 className="text-xl font-bold text-navy">{isEdit ? "Edit Manual Issue" : "Add Manual Issue"}</h2>
                    <button onClick={onClose} className="text-text-muted hover:text-navy transition-colors">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
                    {error && (
                        <div className="p-3 bg-red/5 border border-red/20 text-red text-sm rounded-lg">
                            {error}
                        </div>
                    )}

                    <div className="flex gap-4">
                        <div className="flex-1">
                            <label className="block text-sm font-medium text-navy mb-1">Title</label>
                            <input
                                type="text"
                                required
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder="e.g., Header logo is misaligned"
                                className="w-full px-3 py-2 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue/20 focus:border-blue transition-all"
                            />
                        </div>
                        <div className="w-32">
                            <label className="block text-sm font-medium text-navy mb-1">Severity</label>
                            <select
                                value={severity}
                                onChange={(e) => setSeverity(e.target.value as Severity)}
                                className="w-full px-3 py-2 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue/20 focus:border-blue"
                            >
                                <option value="critical">Critical</option>
                                <option value="warning">Warning</option>
                                <option value="info">Info</option>
                            </select>
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-navy mb-1">Description</label>
                        <textarea
                            required
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Provide details about the issue..."
                            rows={2}
                            className="w-full px-3 py-2 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue/20 focus:border-blue transition-all resize-none"
                        />
                    </div>

                    {/* Image Section */}
                    <div className="space-y-3">
                        <label className="block text-sm font-medium text-navy">Evidence / Screenshot</label>
                        <div className="flex p-1 bg-surface rounded-lg w-fit">
                            <button
                                type="button"
                                onClick={() => setImageType("upload")}
                                className={`px-4 py-1 text-xs font-bold rounded-md transition-all ${imageType === "upload" ? "bg-white text-blue shadow-sm" : "text-text-muted hover:text-navy"}`}
                            >
                                Upload
                            </button>
                            <button
                                type="button"
                                onClick={() => setImageType("link")}
                                className={`px-4 py-1 text-xs font-bold rounded-md transition-all ${imageType === "link" ? "bg-white text-blue shadow-sm" : "text-text-muted hover:text-navy"}`}
                            >
                                Link
                            </button>
                        </div>

                        {imageType === "upload" ? (
                            <div className={`relative border-2 border-border rounded-xl p-4 transition-colors ${
                                !imagePreview ? 'border-dashed hover:border-blue/50 bg-surface/20' : 'bg-surface/10'
                            }`}>
                                {!imagePreview && (
                                    <input
                                        type="file"
                                        accept="image/*"
                                        onChange={handleFileChange}
                                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                                    />
                                )}
                                
                                <div className="text-center">
                                    {imagePreview ? (
                                        <div className="space-y-3">
                                            {isEditing ? (
                                                <div className="mx-auto rounded-lg overflow-hidden border border-border shadow-sm bg-black/5">
                                                    <p className="text-xs text-text-muted bg-white p-2 border-b border-border text-left">
                                                        👉 Click and drag to draw a highlight box over the issue.
                                                    </p>
                                                    <ReactCrop 
                                                        crop={crop} 
                                                        onChange={setCrop}
                                                    >
                                                        <img 
                                                            src={imagePreview} 
                                                            alt="Upload preview" 
                                                            className="max-h-64 mx-auto w-auto"
                                                        />
                                                    </ReactCrop>
                                                    <div className="flex bg-white border-t border-border p-2 gap-2 justify-end">
                                                        <button
                                                            type="button"
                                                            onClick={handleApplyHighlight}
                                                            disabled={!crop?.width}
                                                            className="px-3 py-1.5 bg-blue text-white text-xs font-bold rounded-lg hover:bg-blue-dark disabled:opacity-50"
                                                        >
                                                            Apply Highlight
                                                        </button>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="relative group mx-auto w-full max-w-sm rounded-lg overflow-hidden border border-border shadow-sm">
                                                    <img 
                                                        src={processedFile ? URL.createObjectURL(processedFile) : imagePreview} 
                                                        alt="Processed evidence" 
                                                        className="w-full h-auto object-contain max-h-48" 
                                                    />
                                                    
                                                    {/* Hover Overlay Controls */}
                                                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-4 transition-opacity">
                                                        <button 
                                                            type="button"
                                                            onClick={() => setIsEditing(true)}
                                                            className="flex flex-col items-center gap-1 text-white hover:text-blue-light transition-colors"
                                                        >
                                                            <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center">
                                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                                                            </div>
                                                            <span className="text-[10px] font-bold tracking-wide">Edit</span>
                                                        </button>
                                                        
                                                        <div className="relative flex flex-col items-center gap-1 text-white hover:text-red-light transition-colors">
                                                            <input
                                                                type="file"
                                                                accept="image/*"
                                                                onChange={handleFileChange}
                                                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                                            />
                                                            <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center">
                                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                                            </div>
                                                            <span className="text-[10px] font-bold tracking-wide">Replace</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="py-2">
                                            <svg className="w-8 h-8 mx-auto text-text-muted mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                            </svg>
                                            <p className="text-xs text-text-muted font-medium">Click or drag to upload</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                <input
                                    type="url"
                                    value={imageUrl}
                                    onChange={(e) => {
                                        setImageUrl(e.target.value);
                                        setImagePreview(e.target.value);
                                    }}
                                    placeholder="Paste image URL here..."
                                    className="w-full px-3 py-2 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue/20 focus:border-blue transition-all text-sm"
                                />
                                {imageUrl && (
                                    <div className="mx-auto w-32 h-20 rounded-lg overflow-hidden border border-border shadow-sm">
                                        <img 
                                            src={(() => {
                                                const driveMatch = imageUrl.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([a-zA-Z0-9_-]+)/);
                                                if (driveMatch) return `https://drive.google.com/uc?export=view&id=${driveMatch[1]}`;
                                                return imageUrl;
                                            })()} 
                                            alt="Preview" 
                                            className="w-full h-full object-cover"
                                            onError={(e) => {
                                                (e.target as HTMLImageElement).style.display = 'none';
                                            }}
                                        />
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-navy mb-1">Viewport</label>
                            <select
                                value={viewport}
                                onChange={(e) => setViewport(e.target.value)}
                                className="w-full px-3 py-2 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue/20 focus:border-blue sm:text-sm"
                            >
                                {BREAKPOINTS.map((bp) => (
                                    <option key={bp.name} value={bp.name}>
                                        {breakpointLabel(bp.name)}
                                    </option>
                                ))}
                                <option value="all">All Viewports</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-navy mb-1">Related Page</label>
                            <select
                                value={pageUrl}
                                onChange={(e) => setPageUrl(e.target.value)}
                                className="w-full px-3 py-2 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue/20 focus:border-blue sm:text-sm"
                            >
                                {pages.map((p) => (
                                    <option key={p.path} value={p.path}>{p.label}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                </form>

                <div className="p-6 border-t border-border flex gap-3 flex-shrink-0 bg-surface/30">
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex-1 px-4 py-2 border border-border text-navy font-bold rounded-lg hover:bg-surface transition-colors text-sm"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={loading}
                        className="flex-1 px-4 py-2 bg-blue text-white font-bold rounded-lg hover:bg-blue-dark transition-colors disabled:opacity-50 text-sm shadow-lg shadow-blue/20"
                    >
                        {loading ? (isEdit ? "Saving..." : "Adding...") : (isEdit ? "Save Changes" : "Create Issue")}
                    </button>
                </div>
            </div>
        </div>
    );
}
