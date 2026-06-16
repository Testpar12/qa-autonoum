import { ImageIcon, Shield, Loader2, ChevronRight } from "lucide-react";
import { useState, useEffect } from "react";
import { projectsApi } from "../../services/api";
import type { Project } from "../../types";

export default function BaselinesPage() {
    const [projects, setProjects] = useState<Project[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

    useEffect(() => {
        loadProjects();
    }, []);

    const loadProjects = async () => {
        try {
            const data = await projectsApi.list();
            setProjects(data || []);
            if (data?.length > 0) setSelectedProjectId(data[0]._id);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const selectedProject = projects.find(p => p._id === selectedProjectId);

    if (loading) return (
        <div className="flex items-center justify-center p-20 animate-pulse">
            <Loader2 className="animate-spin text-blue mb-4" size={24} />
        </div>
    );

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
             <header>
                <div className="flex items-center gap-2.5 mb-1">
                    <ImageIcon size={20} className="text-blue" />
                    <h2 className="text-xl font-bold text-navy uppercase tracking-tight">Figma Baselines</h2>
                </div>
                <p className="text-text-muted text-xs font-medium">Manage your design baselines for regression tests across all projects.</p>
            </header>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Project List */}
                <div className="lg:col-span-1 space-y-4">
                    <h3 className="text-[10px] font-black text-navy/40 uppercase tracking-widest px-2">Your Fleet</h3>
                    <div className="bg-white rounded-2xl border border-border overflow-hidden divide-y divide-border/50 shadow-soft">
                        {projects.map((p) => (
                            <div 
                                key={p._id}
                                onClick={() => setSelectedProjectId(p._id)}
                                className={`p-4 flex items-center justify-between cursor-pointer transition-all ${
                                    selectedProjectId === p._id ? 'bg-blue/5' : 'hover:bg-surface'
                                }`}
                            >
                                <div className="min-w-0">
                                    <h4 className={`text-sm font-bold truncate ${selectedProjectId === p._id ? 'text-blue' : 'text-navy'}`}>{p.name}</h4>
                                    <p className="text-[10px] text-text-muted truncate uppercase tracking-tighter">
                                        {p.viewports?.length || 0} Viewports • {p.pages?.length || 0} Pages
                                    </p>
                                </div>
                                <ChevronRight size={14} className={selectedProjectId === p._id ? 'text-blue' : 'text-text-muted'} />
                            </div>
                        ))}
                    </div>
                </div>

                {/* Viewport View */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="bg-white rounded-2xl border border-border shadow-soft p-6">
                        <div className="flex items-center gap-3">
                            <Shield size={18} className="text-blue" />
                            <h3 className="font-bold text-navy truncate">
                                {selectedProject?.name} Baseline Repository
                            </h3>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {selectedProject?.viewports.map((vp, idx) => (
                            <div 
                                key={idx}
                                className="bg-white border border-border rounded-2xl p-4 shadow-soft hover:border-blue transition-all"
                            >
                                <div className="flex items-center justify-between mb-3">
                                    <div>
                                        <h4 className="text-xs font-black text-navy uppercase tracking-widest">{vp.label}</h4>
                                        <p className="text-[10px] font-bold text-text-muted uppercase tracking-tighter">{vp.width}x{vp.height}</p>
                                    </div>
                                    <span className="text-[9px] font-black text-blue uppercase tracking-tighter bg-blue/5 px-1.5 py-0.5 rounded border border-blue/10">Verified</span>
                                </div>
                                <div className="aspect-[4/3] bg-surface rounded-xl border border-border/50 flex items-center justify-center overflow-hidden">
                                     <ImageIcon size={24} className="text-text-muted opacity-20" />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
