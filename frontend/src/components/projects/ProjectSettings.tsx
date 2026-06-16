import { useState } from 'react';
import { projectsApi } from '../../services/api';
import type { Project } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { Modal } from '../common/Modal';
import { ProjectMembers } from './ProjectMembers';
import { 
    Settings, 
    Globe, 
    Monitor, 
    ShieldCheck, 
    Users, 
    AlertTriangle,
    Save,
    CheckCircle2,
    XCircle
} from 'lucide-react';

interface ProjectSettingsProps {
    project: Project;
    onUpdate: (updatedProject: Project) => void;
    onDelete: () => void;
}

export function ProjectSettings({ project, onUpdate, onDelete }: ProjectSettingsProps) {
    const { user: currentUser } = useAuth();
    const [name, setName] = useState(project.name);
    const [url, setUrl] = useState(project.url || '');
    const [description, setDescription] = useState(project.description || '');
    const [isPasswordProtected, setIsPasswordProtected] = useState(project.isPasswordProtected || false);
    const [sitePassword, setSitePassword] = useState(project.sitePassword || '');
    const [platform, setPlatform] = useState<"generic" | "shopify">(project.platform || 'generic');
    const [shopifyPreviewThemeId, setShopifyPreviewThemeId] = useState(project.shopifyPreviewThemeId || '');
    const [waitUntil, setWaitUntil] = useState(project.waitUntil || 'networkidle');
    const [blockThirdPartyResources, setBlockThirdPartyResources] = useState(project.blockThirdPartyResources !== undefined ? project.blockThirdPartyResources : true);
    const [viewports, setViewports] = useState(project.viewports || []);
    const [editingViewportIndex, setEditingViewportIndex] = useState<number | null>(null);
    const [activeTab, setActiveTab] = useState<'general' | 'environment' | 'viewports' | 'stability' | 'team' | 'danger'>('general');

    const hasChanges =
        name !== project.name ||
        url !== (project.url || '') ||
        description !== (project.description || '') ||
        isPasswordProtected !== (project.isPasswordProtected || false) ||
        sitePassword !== (project.sitePassword || '') ||
        platform !== (project.platform || 'generic') ||
        shopifyPreviewThemeId !== (project.shopifyPreviewThemeId || '') ||
        waitUntil !== (project.waitUntil || 'networkidle') ||
        blockThirdPartyResources !== (project.blockThirdPartyResources !== undefined ? project.blockThirdPartyResources : true) ||
        JSON.stringify(viewports) !== JSON.stringify(project.viewports);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

    const handleUpdate = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        setSuccess('');

        try {
            const updated = await projectsApi.update(project._id, {
                name,
                url,
                description,
                isPasswordProtected,
                sitePassword: isPasswordProtected ? sitePassword : "",
                platform,
                shopifyPreviewThemeId,
                waitUntil,
                blockThirdPartyResources,
                viewports
            });
            onUpdate(updated);
            setSuccess('Project updated successfully');
        } catch (err: any) {
            setError(err.response?.data?.error || err.message || 'Failed to update project');
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async () => {
        setLoading(true);
        try {
            await projectsApi.archive(project._id);
            onDelete();
        } catch (err: any) {
            setError(err.response?.data?.error || err.message || 'Failed to delete project');
        } finally {
            setLoading(false);
            setShowDeleteConfirm(false);
        }
    };

    interface TabItem {
        id: 'general' | 'environment' | 'viewports' | 'stability' | 'team' | 'danger';
        label: string;
        icon: any;
        variant?: 'danger' | 'default';
    }

    const tabs: TabItem[] = [
        { id: 'general', label: 'General', icon: Settings },
        { id: 'environment', label: 'Platform', icon: Globe },
        { id: 'viewports', label: 'Viewports', icon: Monitor },
        { id: 'stability', label: 'Automation', icon: ShieldCheck },
        { id: 'team', label: 'Team', icon: Users },
        { id: 'danger', label: 'Advanced', icon: AlertTriangle, variant: 'danger' },
    ];

    return (
        <div className="flex flex-col lg:flex-row min-h-[600px] bg-white rounded-xl overflow-hidden">
            {/* Sidebar Navigation */}
            <div className="w-full lg:w-64 bg-surface-dark/30 border-r border-border p-4 space-y-1">
                <div className="px-3 mb-6">
                    <h2 className="text-lg font-bold text-navy">Project Settings</h2>
                    <p className="text-[10px] text-text-muted uppercase tracking-widest font-bold mt-1">Configuration</p>
                </div>
                
                {tabs.map((tab) => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                            activeTab === tab.id
                                ? 'bg-blue text-white shadow-md'
                                : tab.variant === 'danger'
                                    ? 'text-red-500 hover:bg-red-50'
                                    : 'text-text-muted hover:bg-surface-hover hover:text-navy'
                        }`}
                    >
                        <tab.icon className="w-4 h-4" />
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Main Content Area */}
            <div className="flex-1 p-8 overflow-y-auto">
                {activeTab !== 'team' && activeTab !== 'danger' && (
                    <form onSubmit={handleUpdate} className="max-w-2xl space-y-8">
                        {activeTab === 'general' && (
                            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                                <div>
                                    <label className="block text-sm font-semibold text-navy mb-2">Project Name</label>
                                    <input
                                        type="text"
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        placeholder="e.g. My Awesome Store"
                                        className="w-full px-4 py-3 bg-white border border-border rounded-xl text-navy text-sm focus:border-blue focus:ring-1 focus:ring-blue outline-none transition-shadow shadow-sm"
                                    />
                                    <p className="text-xs text-text-muted mt-2">Display name for your project dashboard.</p>
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold text-navy mb-2">Internal URL</label>
                                    <input
                                        type="url"
                                        value={url}
                                        onChange={(e) => setUrl(e.target.value)}
                                        placeholder="https://myshopify.com"
                                        className="w-full px-4 py-3 bg-white border border-border rounded-xl text-navy text-sm focus:border-blue focus:ring-1 focus:ring-blue outline-none transition-shadow shadow-sm"
                                    />
                                    <p className="text-xs text-text-muted mt-2">The primary domain that will be crawled and tested.</p>
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold text-navy mb-2">Description <span className="text-text-muted font-normal text-[10px] uppercase ml-1">(Optional)</span></label>
                                    <textarea
                                        value={description}
                                        onChange={(e) => setDescription(e.target.value)}
                                        rows={4}
                                        placeholder="Briefly describe the purpose of this project..."
                                        className="w-full px-4 py-3 bg-white border border-border rounded-xl text-navy text-sm focus:border-blue focus:ring-1 focus:ring-blue outline-none transition-shadow resize-none shadow-sm"
                                    />
                                </div>
                            </div>
                        )}

                        {activeTab === 'environment' && (
                            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
                                <section>
                                    <label className="block text-sm font-semibold text-navy mb-4">Website Platform</label>
                                    <div className="grid grid-cols-2 gap-4">
                                        <button
                                            type="button"
                                            onClick={() => setPlatform('generic')}
                                            className={`flex flex-col items-start gap-2 p-4 rounded-xl border-2 transition-all group ${
                                                platform === 'generic'
                                                    ? 'border-blue bg-blue/5'
                                                    : 'border-border/50 bg-white hover:border-blue/30'
                                            }`}
                                        >
                                            <div className={`p-2 rounded-lg ${platform === 'generic' ? 'bg-blue text-white' : 'bg-gray-100 text-gray-400 group-hover:bg-blue/10 group-hover:text-blue'}`}>
                                                <Globe className="w-5 h-5" />
                                            </div>
                                            <div className="text-left">
                                                <div className={`text-sm font-bold ${platform === 'generic' ? 'text-blue' : 'text-navy'}`}>Generic Website</div>
                                                <div className="text-[10px] text-text-muted mt-0.5">Static sites, SPAs, generic apps</div>
                                            </div>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setPlatform('shopify')}
                                            className={`flex flex-col items-start gap-2 p-4 rounded-xl border-2 transition-all group ${
                                                platform === 'shopify'
                                                    ? 'border-blue bg-blue/5'
                                                    : 'border-border/50 bg-white hover:border-blue/30'
                                            }`}
                                        >
                                            <div className={`p-2 rounded-lg ${platform === 'shopify' ? 'bg-blue text-white' : 'bg-gray-100 text-gray-400 group-hover:bg-blue/10 group-hover:text-blue'}`}>
                                                <Globe className="w-5 h-5" />
                                            </div>
                                            <div className="text-left">
                                                <div className={`text-sm font-bold ${platform === 'shopify' ? 'text-blue' : 'text-navy'}`}>Shopify Store</div>
                                                <div className="text-[10px] text-text-muted mt-0.5">E-commerce optimized crawling</div>
                                            </div>
                                        </button>
                                    </div>
                                </section>

                                {platform === 'shopify' && (
                                    <div className="space-y-6 pt-6 border-t border-border animate-in slide-in-from-top-4 duration-300">
                                        <div>
                                            <label className="block text-sm font-semibold text-navy mb-2">Shopify Theme ID <span className="text-[10px] text-blue font-bold tracking-widest ml-2 uppercase">Preview Mode</span></label>
                                            <input
                                                type="text"
                                                value={shopifyPreviewThemeId}
                                                onChange={(e) => setShopifyPreviewThemeId(e.target.value)}
                                                placeholder="e.g. 135940127828"
                                                className="w-full px-4 py-3 bg-white border border-border rounded-xl text-navy text-sm focus:border-blue focus:ring-1 focus:ring-blue outline-none transition-shadow"
                                            />
                                            <p className="text-xs text-text-muted mt-2">Appends theme preview parameters to all test navigation.</p>
                                        </div>

                                        <div className="p-4 bg-surface-dark/10 rounded-xl border border-border/50">
                                            <div className="flex items-center justify-between mb-4">
                                                <div>
                                                    <div className="text-sm font-bold text-navy">Password Protection</div>
                                                    <div className="text-[10px] text-text-muted uppercase tracking-tighter mt-0.5">Storefront Access</div>
                                                </div>
                                                <label className="relative inline-flex items-center cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={isPasswordProtected}
                                                        onChange={(e) => setIsPasswordProtected(e.target.checked)}
                                                        className="sr-only peer"
                                                    />
                                                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-blue/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue"></div>
                                                </label>
                                            </div>
                                            
                                            {isPasswordProtected && (
                                                <div className="animate-in slide-in-from-top-2 duration-200">
                                                    <input
                                                        type="password"
                                                        value={sitePassword}
                                                        onChange={(e) => setSitePassword(e.target.value)}
                                                        placeholder="Enter storefront password"
                                                        className="w-full px-4 py-2.5 bg-white border border-border rounded-lg text-navy text-sm focus:border-blue focus:ring-1 focus:ring-blue outline-none"
                                                    />
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {activeTab === 'viewports' && (
                            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                                <div>
                                    <h3 className="text-sm font-bold text-navy mb-4">Baseline Viewports</h3>
                                    <div className="grid grid-cols-1 gap-3">
                                        {viewports.map((vp, index) => (
                                            <div key={index} className="flex items-center justify-between p-4 bg-surface-dark/10 rounded-xl border border-border/50 hover:border-blue/30 transition-all group">
                                                <div className="flex items-center gap-4">
                                                    <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center text-blue shadow-sm">
                                                        <Monitor className="w-5 h-5" />
                                                    </div>
                                                    <div>
                                                        <span className="block text-sm font-bold text-navy leading-none">{vp.label}</span>
                                                        <span className="text-[10px] text-text-muted font-mono mt-1 block">WIDTH: {vp.width}px</span>
                                                    </div>
                                                </div>
                                                
                                                <div className="flex items-center gap-4">
                                                    <div className="flex flex-col items-end">
                                                        <label className="text-[9px] text-text-muted uppercase font-black tracking-widest mb-1">Height</label>
                                                        {editingViewportIndex === index ? (
                                                            <div className="flex items-center gap-2">
                                                                <input
                                                                    type="number"
                                                                    value={vp.height}
                                                                    onChange={(e) => {
                                                                        const newViewports = [...viewports];
                                                                        newViewports[index] = { ...vp, height: parseInt(e.target.value) || 0 };
                                                                        setViewports(newViewports);
                                                                    }}
                                                                    className="w-20 px-2 py-1 text-sm border-2 border-blue rounded-lg focus:outline-none"
                                                                    autoFocus
                                                                />
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setEditingViewportIndex(null)}
                                                                    className="p-1 text-blue hover:bg-blue/10 rounded-md"
                                                                >
                                                                    <CheckCircle2 className="w-4 h-4" />
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <div className="flex items-center gap-3">
                                                                <span className="text-sm font-mono font-bold text-navy">{vp.height}px</span>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setEditingViewportIndex(index)}
                                                                    className="p-1.5 opacity-0 group-hover:opacity-100 text-text-muted hover:text-blue hover:bg-white rounded-md transition-all"
                                                                >
                                                                    <Settings className="w-4 h-4" />
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="mt-6 flex items-start gap-3 p-4 bg-amber-50 text-amber-700 rounded-xl border border-amber-200">
                                        <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                                        <p className="text-xs font-medium leading-relaxed">
                                            Important: Changing viewport dimensions will cause visual regression failures on your next run, as the current site will no longer match the existing baseline designs.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {activeTab === 'stability' && (
                            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
                                <section>
                                    <label className="block text-sm font-semibold text-navy mb-2">Browser Wait Strategy</label>
                                    <select
                                        value={waitUntil}
                                        onChange={(e) => setWaitUntil(e.target.value as any)}
                                        className="w-full px-4 py-3 bg-white border border-border rounded-xl text-navy text-sm focus:border-blue focus:ring-1 focus:ring-blue outline-none transition-shadow shadow-sm"
                                    >
                                        <option value="networkidle">Network Idle (Recommended for modern stores)</option>
                                        <option value="load">Document Loaded (Faster, standard sites)</option>
                                        <option value="domcontentloaded">DOM Ready (Fastest, potentially unstable)</option>
                                    </select>
                                    <p className="text-xs text-text-muted mt-2">Determines when the AI takes a screenshot. "Network Idle" ensures all fonts, images, and lazy-loaded items are present.</p>
                                </section>

                                <div className="p-4 bg-surface-dark/10 rounded-xl border border-border/50 flex items-center justify-between">
                                    <div>
                                        <div className="text-sm font-bold text-navy">Intercept Marketing Scripts</div>
                                        <div className="text-[10px] text-text-muted uppercase tracking-tighter mt-1 leading-none">Block Chatbots & Trackers</div>
                                    </div>
                                    <label className="relative inline-flex items-center cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={blockThirdPartyResources}
                                            onChange={(e) => setBlockThirdPartyResources(e.target.checked)}
                                            className="sr-only peer"
                                        />
                                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-blue/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue"></div>
                                    </label>
                                </div>
                            </div>
                        )}

                        <div className="pt-8 border-t border-border flex items-center gap-4">
                            <button
                                type="submit"
                                disabled={loading || !hasChanges}
                                className="px-6 py-2.5 bg-blue text-white text-sm font-bold rounded-xl hover:bg-blue-dark disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md active:scale-95 flex items-center gap-2"
                            >
                                <Save className="w-4 h-4" />
                                {loading ? 'Saving Changes...' : 'Save Configuration'}
                            </button>
                            
                            {success && (
                                <div className="flex items-center gap-2 text-green-600 animate-in fade-in slide-in-from-left-4 duration-300">
                                    <CheckCircle2 className="w-4 h-4" />
                                    <span className="text-xs font-bold">Successfully Updated</span>
                                </div>
                            )}

                            {error && (
                                <div className="flex items-center gap-2 text-red-600">
                                    <XCircle className="w-4 h-4" />
                                    <span className="text-xs font-bold">{error}</span>
                                </div>
                            )}
                        </div>
                    </form>
                )}

                {activeTab === 'team' && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 max-w-4xl">
                        <ProjectMembers project={project} onUpdate={(p) => {
                            onUpdate(p);
                        }} />
                    </div>
                )}

                {activeTab === 'danger' && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 max-w-2xl bg-red-50 border border-red-100 rounded-2xl p-8">
                        <div className="flex items-center gap-3 text-red-600 mb-4">
                            <AlertTriangle className="w-8 h-8" />
                            <h3 className="text-xl font-black uppercase tracking-tighter">Danger Zone</h3>
                        </div>
                        <p className="text-sm text-red-700 leading-relaxed mb-6">
                            This action is permanent and cannot be undone. All project history, test runs, baselines, and issues will be wiped from the database.
                        </p>
                        
                        {(currentUser?.role === 'system_admin' || currentUser?.role === 'pm') ? (
                            <button
                                type="button"
                                onClick={() => setShowDeleteConfirm(true)}
                                className="w-full py-4 bg-red-600 text-white font-black uppercase tracking-widest rounded-xl hover:bg-red-700 transition-all shadow-lg active:scale-95 flex items-center justify-center gap-3"
                            >
                                <AlertTriangle className="w-5 h-5" />
                                Delete Project Permanently
                            </button>
                        ) : (
                            <div className="p-4 bg-white/50 border border-red-200 rounded-lg text-xs text-red-600 font-bold text-center">
                                * Only system administrators or project managers can delete projects.
                            </div>
                        )}
                    </div>
                )}
            </div>

            {showDeleteConfirm && (
                <Modal
                    isOpen={showDeleteConfirm}
                    onClose={() => setShowDeleteConfirm(false)}
                    onConfirm={handleDelete}
                    title="Destroy Project Data"
                    message={`Are you absolutely sure you want to destroy "${project.name}"? This is an IRREVERSIBLE action that will delete all stored test results and history.`}
                    confirmLabel="Yes, Delete Permanently"
                    variant="danger"
                />
            )}
        </div>
    );
}
