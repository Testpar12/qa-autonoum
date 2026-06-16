import { useState } from "react";

interface NewProjectFormProps {
    onSubmit: (data: {
        name: string;
        url: string;
        description?: string;
        isPasswordProtected?: boolean;
        sitePassword?: string;
        platform?: "generic" | "shopify";
        shopifyPreviewThemeId?: string;
    }) => Promise<void>;
    onCancel: () => void;
}

export function NewProjectForm({ onSubmit, onCancel }: NewProjectFormProps) {
    const [name, setName] = useState("");
    const [url, setUrl] = useState("");
    const [description, setDescription] = useState("");
    const [isPasswordProtected, setIsPasswordProtected] = useState(false);
    const [sitePassword, setSitePassword] = useState("");
    const [platform, setPlatform] = useState<"generic" | "shopify">("generic");
    const [shopifyPreviewThemeId, setShopifyPreviewThemeId] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim() || !url.trim()) return;

        setLoading(true);
        setError("");
        try {
            await onSubmit({
                name: name.trim(),
                url: url.trim(),
                description: description.trim() || undefined,
                isPasswordProtected,
                sitePassword: isPasswordProtected ? sitePassword.trim() : undefined,
                platform,
                shopifyPreviewThemeId: platform === "shopify" ? shopifyPreviewThemeId.trim() : undefined,
            });
        } catch (err: any) {
            setError(err.response?.data?.error || err.message || "Failed to create project");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="bg-white rounded-xl border border-blue/20 p-6 shadow-lg">
            <h3 className="font-semibold text-navy mb-4">New Project</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label className="block text-sm font-medium text-text-muted mb-1">
                        Project Name
                    </label>
                    <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g., Company Website"
                        className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue/20 focus:border-blue transition-all"
                        required
                        autoFocus
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium text-text-muted mb-1">
                        URL
                    </label>
                    <input
                        type="url"
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                        placeholder="https://example.com"
                        className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue/20 focus:border-blue transition-all"
                        required
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium text-text-muted mb-1">
                        Description <span className="text-text-muted">(optional)</span>
                    </label>
                    <textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Brief description of the project..."
                        rows={2}
                    />
                </div>
                
                {/* Platform Selection */}
                <div>
                    <label className="block text-sm font-medium text-text-muted mb-2">
                        Website Type
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                        <button
                            type="button"
                            onClick={() => {
                                setPlatform("generic");
                                setIsPasswordProtected(false);
                                setSitePassword("");
                            }}
                            className={`flex flex-col items-center justify-center p-3 rounded-xl border-2 transition-all ${
                                platform === "generic" 
                                    ? "border-blue bg-blue/5 text-blue" 
                                    : "border-border/50 bg-white text-text-muted hover:border-blue/30"
                            }`}
                        >
                            <span className="text-sm font-semibold">Normal Website</span>
                            <span className="text-[10px] opacity-70">Generic web apps/sites</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setPlatform("shopify")}
                            className={`flex flex-col items-center justify-center p-3 rounded-xl border-2 transition-all ${
                                platform === "shopify" 
                                    ? "border-blue bg-blue/5 text-blue" 
                                    : "border-border/50 bg-white text-text-muted hover:border-blue/30"
                            }`}
                        >
                            <span className="text-sm font-semibold">Shopify Store</span>
                            <span className="text-[10px] opacity-70">Auto-masks & Shopify auth</span>
                        </button>
                    </div>
                </div>

                {/* Shopify Theme Preview ID (Only for Shopify) */}
                {platform === "shopify" && (
                    <div>
                        <label className="block text-sm font-medium text-text-muted mb-1">
                            Shopify Theme ID <span className="text-[10px] opacity-70">(optional)</span>
                        </label>
                        <input
                            type="text"
                            value={shopifyPreviewThemeId}
                            onChange={(e) => setShopifyPreviewThemeId(e.target.value)}
                            placeholder="e.g., 153930137828"
                            className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue/20 focus:border-blue transition-all"
                        />
                        <p className="text-[10px] text-text-muted mt-1">
                            Appends ?preview_theme_id=[ID] to all URLs during testing.
                        </p>
                    </div>
                )}

                {/* Password Protection Toggle (Only for Shopify) */}
                {platform === "shopify" && (
                    <div className="border border-border/70 rounded-lg p-4 space-y-3">
                        <label className="flex items-center gap-3 cursor-pointer group">
                            <div className="relative">
                                <input
                                    type="checkbox"
                                    checked={isPasswordProtected}
                                    onChange={(e) => {
                                        setIsPasswordProtected(e.target.checked);
                                        if (!e.target.checked) setSitePassword("");
                                    }}
                                    className="sr-only peer"
                                />
                                <div className="w-9 h-5 bg-gray-200 rounded-full peer-checked:bg-blue transition-colors" />
                                <div className="absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow peer-checked:translate-x-4 transition-transform" />
                            </div>
                            <div>
                                <span className="text-sm font-medium text-navy">
                                    Password Protected Site
                                </span>
                                <p className="text-xs text-text-muted mt-0.5">
                                    Enable for Shopify stores with storefront password
                                </p>
                            </div>
                            <svg
                                className="w-4 h-4 text-text-muted ml-auto shrink-0"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={1.5}
                                    d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                                />
                            </svg>
                        </label>

                        {isPasswordProtected && (
                            <div className="pl-12 animate-in slide-in-from-top-1 duration-200">
                                <label className="block text-sm font-medium text-text-muted mb-1">
                                    Store Password
                                </label>
                                <input
                                    type="password"
                                    value={sitePassword}
                                    onChange={(e) => setSitePassword(e.target.value)}
                                    placeholder="Enter storefront password"
                                    className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue/20 focus:border-blue transition-all"
                                    required={isPasswordProtected}
                                />
                                <p className="text-xs text-text-muted mt-1.5">
                                    This password will be used to bypass the Shopify password page before running tests
                                </p>
                            </div>
                        )}
                    </div>
                )}

                {error && (
                    <div className="p-3 bg-red/5 border border-red/20 rounded-lg text-xs text-red font-medium animate-in fade-in duration-300">
                        {error}
                    </div>
                )}

                <div className="flex justify-end gap-3 pt-2">
                    <button
                        type="button"
                        onClick={onCancel}
                        className="px-4 py-2 text-sm font-medium text-text-muted hover:text-navy transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={loading || !name.trim() || !url.trim() || (isPasswordProtected && !sitePassword.trim())}
                        className="px-4 py-2 text-sm font-medium text-white bg-blue rounded-lg hover:bg-blue-dark disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                    >
                        {loading ? "Creating..." : "Create Project"}
                    </button>
                </div>
            </form>
        </div>
    );
}
