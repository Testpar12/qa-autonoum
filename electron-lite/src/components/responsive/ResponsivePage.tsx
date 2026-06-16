import { useState, useEffect } from 'react';
import { 
    Monitor, 
    Smartphone, 
    Tablet, 
    Laptop, 
    Layout, 
    AlertCircle, 
    ChevronRight,
    Loader2,
    ShieldCheck
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { resultsApi } from '../../services/api';
import type { Project, TestResult } from '../../types';

export const ResponsivePage = ({ projects }: { projects: Project[] }) => {
    const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
    const [issues, setIssues] = useState<TestResult[]>([]);
    const [loading, setLoading] = useState(false);
    const [filter, setFilter] = useState<string>("all");

    useEffect(() => {
        if (selectedProjectId) {
            loadResponsiveIssues(selectedProjectId);
        } else if (projects.length > 0) {
            setSelectedProjectId(projects[0]._id);
        }
    }, [selectedProjectId, projects]);

    const loadResponsiveIssues = async (pid: string) => {
        setLoading(true);
        try {
            const all = await resultsApi.listAllForProject(pid);
            // Filter only responsive/layout issues
            const responsive = all.filter(r => r.module === 'layout' || r.category?.toLowerCase().includes('responsive'));
            setIssues(responsive);
        } catch (err) {
            console.error("Failed to load responsive issues", err);
        } finally {
            setLoading(false);
        }
    };

    const filteredIssues = issues.filter(issue => {
        if (filter === "all") return true;
        return issue.severity === filter;
    });

    const getDeviceIcon = (viewport?: string) => {
        const width = parseInt(viewport || "1280");
        if (width < 640) return <Smartphone size={16} />;
        if (width < 1024) return <Tablet size={16} />;
        if (width < 1440) return <Laptop size={16} />;
        return <Monitor size={16} />;
    };

    return (
        <div className="space-y-8 pb-12">
            <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="space-y-1">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-navy text-white rounded-xl shadow-premium">
                            <Monitor size={20} />
                        </div>
                        <h2 className="text-2xl font-black text-navy uppercase tracking-tight">Responsive Audit</h2>
                    </div>
                    <p className="text-text-muted text-sm font-medium">Multi-device layout verification and breakpoint transition analysis.</p>
                </div>

                <div className="flex items-center gap-2 bg-white p-1 rounded-xl border border-border shadow-sm">
                    {['all', 'critical', 'warning'].map((f) => (
                        <button
                            key={f}
                            onClick={() => setFilter(f)}
                            className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                                filter === f ? 'bg-navy text-white shadow-md' : 'text-text-muted hover:bg-surface'
                            }`}
                        >
                            {f}
                        </button>
                    ))}
                </div>
            </header>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                {/* Project Selector Sidebar */}
                <div className="space-y-4">
                    <h3 className="text-[10px] font-black text-navy uppercase tracking-[0.2em] px-2 opacity-50">Select Project</h3>
                    <div className="bg-white rounded-2xl border border-border shadow-soft overflow-hidden divide-y divide-border/50">
                        {projects.map((p) => (
                            <div 
                                key={p._id}
                                onClick={() => setSelectedProjectId(p._id)}
                                className={`p-4 cursor-pointer transition-all flex items-center justify-between ${
                                    selectedProjectId === p._id ? 'bg-blue/5 border-l-4 border-l-blue' : 'hover:bg-surface'
                                }`}
                            >
                                <div className="min-w-0">
                                    <h4 className={`text-sm font-bold truncate ${selectedProjectId === p._id ? 'text-blue' : 'text-navy'}`}>{p.name}</h4>
                                    <div className="flex items-center gap-2 mt-0.5">
                                        <div className={`w-2 h-2 rounded-full ${p.lastRunStatus === 'pass' ? 'bg-green-500' : 'bg-red'}`} />
                                        <span className="text-[10px] text-text-muted font-bold uppercase tracking-tighter">
                                            {p.stats?.responsiveScore ? `Score: ${p.stats.responsiveScore}` : 'Not Scored'}
                                        </span>
                                    </div>
                                </div>
                                <ChevronRight size={14} className={selectedProjectId === p._id ? 'text-blue' : 'text-text-muted'} />
                            </div>
                        ))}
                    </div>
                </div>

                {/* Main Content Area */}
                <div className="lg:col-span-3 space-y-6">
                    {loading ? (
                        <div className="h-96 bg-white rounded-3xl border border-border flex flex-col items-center justify-center p-20 animate-pulse">
                            <Loader2 size={40} className="animate-spin text-blue mb-4" />
                            <p className="font-black text-navy uppercase tracking-widest text-[10px]">Analyzing Breakpoints...</p>
                        </div>
                    ) : !selectedProjectId ? (
                        <div className="h-96 bg-white rounded-3xl border border-dashed border-border flex flex-col items-center justify-center p-20 opacity-20 text-center">
                            <Monitor size={64} />
                            <p className="mt-4 font-black text-navy uppercase tracking-widest text-xs">Pick a project to see responsive data</p>
                        </div>
                    ) : filteredIssues.length === 0 ? (
                        <div className="h-96 bg-white rounded-3xl border border-border flex flex-col items-center justify-center p-20 text-center space-y-4 shadow-soft">
                            <div className="w-20 h-20 bg-green-50 text-green-600 rounded-3xl flex items-center justify-center shadow-inner">
                                <ShieldCheck size={40} />
                            </div>
                            <div className="space-y-1">
                                <h3 className="text-xl font-bold text-navy">Perfectly Responsive</h3>
                                <p className="text-sm text-text-muted max-w-xs">No layout breaks or UX issues detected across the tested breakpoints for this project.</p>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-4">
                             <AnimatePresence mode="popLayout">
                                {filteredIssues.map((issue, idx) => (
                                    <motion.div
                                        key={issue._id}
                                        initial={{ opacity: 0, x: 20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        exit={{ opacity: 0, scale: 0.95 }}
                                        transition={{ delay: idx * 0.05 }}
                                        className="group bg-white rounded-2xl border border-border p-5 hover:border-blue hover:shadow-premium transition-all"
                                    >
                                        <div className="flex gap-6">
                                            {issue.currentScreenshot && (
                                                <div className="w-32 h-32 rounded-xl border border-border overflow-hidden bg-surface shrink-0 relative">
                                                    <img src={issue.currentScreenshot} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                                                    <div className="absolute inset-0 bg-navy/20 group-hover:opacity-0 transition-opacity" />
                                                </div>
                                            )}
                                            <div className="flex-1 min-w-0 space-y-3">
                                                <div className="flex items-center justify-between">
                                                    <div className="flex items-center gap-2">
                                                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest ${
                                                            issue.severity === 'critical' ? 'bg-red text-white' : 
                                                            issue.severity === 'warning' ? 'bg-amber-100 text-amber-700' : 
                                                            'bg-blue/10 text-blue'
                                                        }`}>
                                                            {issue.severity}
                                                        </span>
                                                        <span className="text-[10px] text-text-muted font-bold uppercase tracking-tight truncate">• {issue.category}</span>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 px-3 py-1 bg-surface rounded-lg text-[10px] font-black text-navy uppercase tracking-tighter">
                                                        {getDeviceIcon(issue.viewport)}
                                                        {issue.viewport}px
                                                    </div>
                                                </div>

                                                <div>
                                                    <h4 className="text-sm font-bold text-navy group-hover:text-blue transition-colors">{issue.title || "Layout Discrepancy"}</h4>
                                                    <p className="text-[11px] text-text-muted font-medium leading-relaxed mt-1 line-clamp-3">
                                                        {issue.description}
                                                    </p>
                                                </div>

                                                <div className="flex items-center gap-4 pt-2 border-t border-border/40">
                                                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-text-muted uppercase tracking-tighter">
                                                        <Layout size={10} />
                                                        {issue.module} audit
                                                    </div>
                                                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-text-muted uppercase tracking-tighter">
                                                        <AlertCircle size={10} />
                                                        Issue ID: {issue._id.slice(-6)}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </motion.div>
                                ))}
                             </AnimatePresence>
                        </div>
                    ) }
                </div>
            </div>
        </div>
    );
};
