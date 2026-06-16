import { useState, useEffect } from 'react';
import { 
    LayoutDashboard, 
    Shield, 
    CheckCircle2, 
    Activity, 
    AlertCircle, 
    ChevronRight,
    Loader2,
    Calendar,
    Bug
} from 'lucide-react';
import { motion } from 'framer-motion';
import { resultsApi } from '../services/api';
import type { Project, TestResult } from '../types';

const StatCard = ({ title, value, icon: Icon, colorClass, delay = 0 }: any) => (
    <motion.div 
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay, duration: 0.5 }}
        className="bg-white p-6 rounded-2xl border border-border shadow-soft group cursor-default"
    >
        <div className="flex items-center justify-between mb-3">
            <div className={`p-2.5 rounded-xl ${colorClass} bg-opacity-10`}>
                <Icon size={20} className={colorClass.replace('bg-', 'text-')} />
            </div>
            <span className="text-[10px] font-bold text-text-muted uppercase tracking-wider">Live Stat</span>
        </div>
        <div className="text-3xl font-black text-navy mb-1 leading-none">{value}</div>
        <div className="text-xs text-text-muted font-bold tracking-tight">{title}</div>
    </motion.div>
);

export const FleetPage = ({ projects }: { projects: Project[] }) => {
    const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
    const [issues, setIssues] = useState<TestResult[]>([]);
    const [loadingIssues, setLoadingIssues] = useState(false);

    useEffect(() => {
        if (selectedProjectId) {
            loadIssues(selectedProjectId);
        } else if (projects.length > 0) {
            setSelectedProjectId(projects[0]._id);
        }
    }, [selectedProjectId, projects]);

    const loadIssues = async (pid: string) => {
        setLoadingIssues(true);
        try {
            const data = await resultsApi.listAllForProject(pid);
            setIssues(data || []);
        } catch (err) {
            console.error("Failed to load issues", err);
        } finally {
            setLoadingIssues(false);
        }
    };

    const selectedProject = projects.find(p => p._id === selectedProjectId);

    return (
        <div className="space-y-10">
            <header>
                <div className="flex items-center gap-3 mb-1">
                    <Shield size={24} className="text-blue" />
                    <h2 className="text-2xl font-black text-navy uppercase tracking-tight">Your Testing Fleet</h2>
                </div>
                <p className="text-text-muted text-sm font-medium">Real-time overview of all connected projects and active testing modules.</p>
            </header>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard title="Active Projects" value={projects.length} icon={LayoutDashboard} colorClass="bg-blue" delay={0.1} />
                <StatCard title="Security Score" value="A+" icon={Shield} colorClass="bg-green-500" delay={0.2} />
                <StatCard title="Total Issues" value={projects.reduce((acc, p) => acc + (p.stats?.total || 0), 0)} icon={AlertCircle} colorClass="bg-red" delay={0.3} />
                <StatCard title="System Health" value="Stable" icon={CheckCircle2} colorClass="bg-blue" delay={0.4} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Project List */}
                <div className="space-y-4">
                    <h3 className="text-xs font-black text-navy uppercase tracking-widest flex items-center gap-2 px-2">
                        <div className="w-1 h-3 bg-blue rounded-full" />
                        Connected Projects
                    </h3>
                    <div className="bg-white rounded-2xl border border-border shadow-soft overflow-hidden divide-y divide-border/50">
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
                                        {p.lastRunStatus || 'No Runs'} • {p.stats?.total || 0} Issues
                                    </p>
                                </div>
                                <ChevronRight size={14} className={selectedProjectId === p._id ? 'text-blue' : 'text-text-muted'} />
                            </div>
                        ))}
                    </div>
                </div>

                {/* Issue List */}
                <div className="lg:col-span-2 space-y-4">
                    <div className="flex items-center justify-between px-2">
                        <h3 className="text-xs font-black text-navy uppercase tracking-widest flex items-center gap-2">
                            <div className="w-1 h-3 bg-amber-500 rounded-full" />
                            Activity Log {selectedProject && `— ${selectedProject.name}`}
                        </h3>
                        {loadingIssues && <Loader2 className="animate-spin text-blue w-3 h-3" />}
                    </div>

                    <div className="bg-white rounded-3xl border border-border mt-4 overflow-hidden min-h-[400px]">
                        {!selectedProjectId ? (
                            <div className="h-full flex flex-col items-center justify-center p-20 opacity-20 grayscale">
                                <Activity size={64} />
                                <p className="mt-4 font-bold uppercase tracking-widest text-xs">Select a project to view issues</p>
                            </div>
                        ) : loadingIssues ? (
                             <div className="h-full flex flex-col items-center justify-center p-20 opacity-40">
                                <Loader2 size={32} className="animate-spin text-blue mb-4" />
                                <p className="font-bold uppercase tracking-widest text-[10px]">Retrieving Project Data...</p>
                            </div>
                        ) : issues.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center p-20 text-center space-y-3">
                                <div className="w-16 h-16 bg-green-50 rounded-full flex items-center justify-center text-green-600">
                                    <CheckCircle2 size={32} />
                                </div>
                                <div>
                                    <h4 className="font-bold text-navy">All Clear!</h4>
                                    <p className="text-xs text-text-muted">No issues found for this project. Ready for production.</p>
                                </div>
                            </div>
                        ) : (
                            <div className="divide-y divide-border/50">
                                {issues.slice(0, 50).map((issue) => (
                                    <div key={issue._id} className="p-5 hover:bg-surface/50 transition-colors group">
                                        <div className="flex gap-4">
                                            {issue.currentScreenshot ? (
                                                <div className="w-20 h-20 rounded-xl overflow-hidden border border-border shrink-0 bg-surface">
                                                    <img src={issue.currentScreenshot} className="w-full h-full object-cover group-hover:scale-110 transition-transform" />
                                                </div>
                                            ) : (
                                                <div className="w-20 h-20 rounded-xl bg-surface border border-border shrink-0 flex items-center justify-center text-text-muted">
                                                    <Bug size={24} opacity={0.3} />
                                                </div>
                                            )}
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2 mb-1">
                                                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest ${
                                                        issue.severity === 'critical' ? 'bg-red text-white' : 
                                                        issue.severity === 'warning' ? 'bg-amber-100 text-amber-700' : 
                                                        'bg-blue/10 text-blue'
                                                    }`}>
                                                        {issue.severity}
                                                    </span>
                                                    <span className="text-[10px] text-text-muted font-bold uppercase tracking-tight truncate">• {issue.category}</span>
                                                </div>
                                                <h4 className="text-sm font-bold text-navy truncate group-hover:text-blue transition-colors">{issue.title}</h4>
                                                <p className="text-[11px] text-text-muted line-clamp-2 mt-0.5 font-medium leading-relaxed">{issue.description}</p>
                                                <div className="flex items-center gap-3 mt-3">
                                                    <div className="flex items-center gap-1 text-[10px] text-text-muted font-bold uppercase tracking-tighter">
                                                        <Calendar size={10} />
                                                        {new Date(issue.createdAt).toLocaleDateString()}
                                                    </div>
                                                    <div className="flex items-center gap-1 text-[10px] text-text-muted font-bold uppercase tracking-tighter">
                                                        <Activity size={10} />
                                                        {issue.module}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
