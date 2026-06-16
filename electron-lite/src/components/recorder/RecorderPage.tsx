import { useState, useEffect } from 'react';
import {
    Activity,
    Play,
    ChevronRight,
    ClipboardList,
    Plus,
    AlertCircle,
    Loader2,
    Globe,
    Monitor,
    BarChart,
    ChevronDown,
    CheckCircle2
} from 'lucide-react';
import { motion } from 'framer-motion';
import { tasksApi } from '../../services/api';
import type { Project, Task } from '../../types';

interface RecorderPageProps {
    projects: Project[];
    onStartTesting: (project: Project, options?: { taskId: string; browserType: string }) => void;
    searchQuery: string;
}

export const RecorderPage = ({ projects, onStartTesting, searchQuery }: RecorderPageProps) => {
    const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
    const [tasks, setTasks] = useState<Task[]>([]);
    const [sessions, setSessions] = useState<any[]>([]);
    const [taskTabs, setTaskTabs] = useState<Record<string, 'details' | 'report'>>({});
    const [loadingTasks, setLoadingTasks] = useState(false);
    const [view, setView] = useState<"projects" | "tasks">("projects");
    const [selectedBrowser, setSelectedBrowser] = useState<string>("chromium");
    const [expandedSession, setExpandedSession] = useState<string | null>(null);

    useEffect(() => {
        if (selectedProjectId) {
            loadTasks(selectedProjectId);
        }
    }, [selectedProjectId]);

    const loadTasks = async (pid: string) => {
        setLoadingTasks(true);
        try {
            const data = await tasksApi.listForProject(pid);
            setTasks(data || []);
            const sessData = await tasksApi.listSessionsForProject(pid);
            setSessions(sessData || []);
        } catch (err) {
            console.error("Failed to load tasks", err);
        } finally {
            setLoadingTasks(false);
        }
    };

    const handleProjectClick = (project: Project) => {
        setSelectedProjectId(project._id);
        setView("tasks");
    };

    const handleStartSession = (task: Task) => {
        const project = projects.find(p => p._id === task.projectId);
        if (project) {
            onStartTesting(project, { taskId: task._id, browserType: selectedBrowser });
        }
    };

    const filteredProjects = projects.filter((p) => 
        p.name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const getStatusColor = (status: string) => {
        switch(status) {
            case 'ready_for_qa': return 'bg-green-100 text-green-700 border-green-200';
            case 'in_qa': return 'bg-blue-100 text-blue-700 border-blue-200';
            case 'completed': return 'bg-gray-100 text-gray-700 border-gray-200';
            default: return 'bg-amber-100 text-amber-700 border-amber-200';
        }
    };

    if (view === "tasks" && selectedProjectId) {
        const activeProject = projects.find(p => p._id === selectedProjectId);
        return (
            <div className="space-y-6">
                <header className="flex items-center justify-between">
                    <button 
                        onClick={() => setView("projects")}
                        className="flex items-center gap-2 text-text-muted hover:text-navy transition-colors font-bold text-xs uppercase tracking-widest"
                    >
                        <ChevronRight size={14} className="rotate-180" />
                        Back to Fleet
                    </button>
                    <div className="text-right">
                        <h2 className="text-xl font-black text-navy uppercase tracking-tight">{activeProject?.name} Tasks</h2>
                        <p className="text-xs text-text-muted font-medium">Select a structured task to begin a tracked session.</p>
                    </div>
                </header>

                <div className="bg-white rounded-3xl border border-border p-6 shadow-soft flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-navy text-white rounded-2xl flex items-center justify-center">
                            <Monitor size={24} />
                        </div>
                        <div>
                            <p className="text-[10px] font-black text-text-muted uppercase tracking-widest">Target Engine</p>
                            <div className="flex gap-2 mt-1">
                                {['chromium', 'firefox', 'webkit'].map(browser => (
                                    <button
                                        key={browser}
                                        onClick={() => setSelectedBrowser(browser)}
                                        className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-tighter transition-all border ${
                                            selectedBrowser === browser 
                                                ? 'bg-navy text-white border-navy' 
                                                : 'bg-surface text-text-muted border-border hover:border-navy/20'
                                        }`}
                                    >
                                        {browser}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 text-blue bg-blue/5 px-4 py-3 rounded-2xl border border-blue/10">
                        <AlertCircle size={16} />
                        <p className="text-[10px] font-bold">Session will track 100% of URLs and console events automatically.</p>
                    </div>
                </div>

                {loadingTasks ? (
                    <div className="py-20 flex flex-col items-center">
                        <Loader2 className="animate-spin text-blue mb-4" />
                        <p className="text-xs font-black text-navy uppercase tracking-widest">Fetching Task Registry...</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-4">
                        {tasks.map((task, idx) => {
                            const currentTab = taskTabs[task._id] || 'details';
                            const taskSessions = sessions.filter((s: any) => s.taskId === task._id).sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

                            return (
                            <motion.div
                                key={task._id}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: idx * 0.05 }}
                                className="group bg-white rounded-2xl border border-border hover:border-blue hover:shadow-premium transition-all flex flex-col overflow-hidden"
                            >
                                <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-6">
                                    <div className="space-y-3 flex-1">
                                        <div className="flex items-center gap-3">
                                            <span className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-widest border ${getStatusColor(task.status)}`}>
                                                {task.status.replace(/_/g, ' ')}
                                            </span>
                                            <h3 className="font-bold text-navy group-hover:text-blue transition-colors">{task.name}</h3>
                                        </div>
                                        {currentTab === 'details' ? (
                                             <p className="text-xs text-text-muted font-medium line-clamp-2">{task.description}</p>
                                        ) : (
                                            <div className="flex items-center gap-2 mt-2">
                                                <button onClick={() => setTaskTabs({...taskTabs, [task._id]: 'details'})} className="text-[10px] font-bold text-text-muted hover:text-navy uppercase tracking-widest transition-colors flex items-center gap-1">Details</button>
                                                <span className="text-border">|</span>
                                                <span className="text-[10px] font-bold text-blue uppercase tracking-widest flex items-center gap-1">Coverage Report</span>
                                            </div>
                                        )}
                                        {currentTab === 'details' && (
                                            <div className="flex items-center gap-4 text-[10px] font-bold text-text-muted uppercase tracking-tighter">
                                                <div className="flex items-center gap-1">
                                                    <Globe size={12} />
                                                    {task.baseUrl}
                                                </div>
                                                <div className="flex items-center gap-1">
                                                    <ClipboardList size={12} />
                                                    {task.checklist.length} Steps
                                                </div>
                                                <button onClick={() => setTaskTabs({...taskTabs, [task._id]: 'report'})} className="flex items-center gap-1 ml-2 text-blue hover:underline">
                                                    <BarChart size={12} />
                                                    Coverage Report
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                    <button 
                                        onClick={() => handleStartSession(task)}
                                        className="px-6 py-3 bg-navy text-white rounded-xl font-black text-[10px] uppercase tracking-widest shadow-premium hover:bg-blue hover:-translate-y-0.5 transition-all flex items-center gap-2 whitespace-nowrap"
                                    >
                                        <Play size={12} fill="currentColor" />
                                        {task.status === 'completed' ? 'Re-Launch' : 'Launch Session'}
                                    </button>
                                </div>
                                {currentTab === 'report' && (
                                    <div className="border-t border-border bg-surface/50 p-5 space-y-4">
                                        <div className="flex items-center justify-between mb-2">
                                            <h4 className="text-xs font-black uppercase text-navy tracking-widest">Session Coverage Metrics</h4>
                                            <div className="text-[10px] font-bold uppercase tracking-widest px-2 py-1 bg-white rounded-lg border border-border">Total Sessions: {taskSessions.length}</div>
                                        </div>
                                        {taskSessions.length === 0 ? (
                                            <div className="text-xs text-text-muted font-medium bg-white p-4 rounded-xl border border-border text-center">No QA sessions recorded for this task yet. Launch one above!</div>
                                        ) : (
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                {taskSessions.map((sess: any) => {
                                                    const visitedUrls = sess.coverage?.visitedUrls || [];
                                                    const requiredPages = activeProject?.pages?.map((p: any) => p.path) || [];
                                                    
                                                    const visitedPaths = visitedUrls.map((u: string) => {
                                                        try { return new URL(u).pathname.replace(/\/$/, '') || '/'; } catch { return u; }
                                                    });
                                                    
                                                    const missedUrls = requiredPages.filter((url: string) => {
                                                        const parsedPath = url.replace(/\/$/, '') || '/';
                                                        return !visitedPaths.includes(parsedPath);
                                                    });
                                                    
                                                    const accuratePercentage = requiredPages.length > 0 ? Math.round(((requiredPages.length - missedUrls.length) / requiredPages.length) * 100) : 0;

                                                    return (
                                                    <div 
                                                        key={sess._id} 
                                                        onClick={() => setExpandedSession(expandedSession === sess._id ? null : sess._id)}
                                                        className="bg-white border border-border rounded-xl p-4 flex flex-col gap-3 relative overflow-hidden group/sess hover:border-blue transition-all cursor-pointer shadow-sm hover:shadow-premium"
                                                    >
                                                        <div className="flex justify-between items-start">
                                                            <div className="flex items-center gap-2">
                                                                <ChevronDown size={14} className={`text-text-muted transition-transform ${expandedSession === sess._id ? 'rotate-180 text-blue' : ''}`} />
                                                                <div>
                                                                    <span className="text-[9px] font-black uppercase text-text-muted tracking-widest block mb-1">Session on {sess.browserType}</span>
                                                                    <span className="text-xs font-bold text-navy">{new Date(sess.createdAt).toLocaleString()}</span>
                                                                </div>
                                                            </div>
                                                            <span className={`px-2 py-1 rounded text-[9px] font-black uppercase tracking-widest ${sess.status === 'approved' || sess.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-blue/10 text-blue'}`}>
                                                                {sess.status}
                                                            </span>
                                                        </div>
                                                        <div className="mt-2 space-y-1">
                                                            <div className="flex justify-between text-[10px] font-bold text-text-muted uppercase">
                                                                <span>URL Coverage</span>
                                                                <span className="text-navy">{accuratePercentage}% ({requiredPages.length - missedUrls.length}/{requiredPages.length || 1})</span>
                                                            </div>
                                                            <div className="w-full h-1.5 bg-surface rounded-full overflow-hidden">
                                                                <div className="h-full bg-blue rounded-full transition-all" style={{ width: `${accuratePercentage}%` }} />
                                                            </div>
                                                        </div>
                                                        <div className="mt-1 pt-3 border-t border-border">
                                                            <div className="flex justify-between text-[10px] font-bold text-text-muted uppercase">
                                                                <span>Events Tracked</span>
                                                                <span className="text-navy">{sess.metrics?.totalInteractions || 0} clicks/inputs</span>
                                                            </div>
                                                        </div>

                                                        {expandedSession === sess._id && (
                                                            <div className="mt-2 pt-4 border-t border-border/50 transition-all">
                                                                <h5 className="text-[10px] font-black text-navy uppercase tracking-widest mb-3">Detailed Coverage Report</h5>
                                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                                    <div className="space-y-2">
                                                                        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-green-600 mb-2">
                                                                            <CheckCircle2 size={12} /> Traversed URLs
                                                                        </div>
                                                                        <ul className="space-y-1 bg-surface/30 p-2 rounded-lg border border-border/50 max-h-32 overflow-y-auto">
                                                                            {visitedUrls.length === 0 && <li className="text-[10px] text-text-muted italic px-2">No pages visited.</li>}
                                                                            {visitedUrls.map((url: string, i: number) => (
                                                                                <li key={i} className="text-[10px] font-medium text-navy truncate px-2 py-1 bg-white rounded border border-border/30">
                                                                                    {url}
                                                                                </li>
                                                                            ))}
                                                                        </ul>
                                                                    </div>
                                                                    <div className="space-y-2">
                                                                        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-red mb-2">
                                                                            <AlertCircle size={12} /> Missed URLs
                                                                        </div>
                                                                        <ul className="space-y-1 bg-red/5 p-2 rounded-lg border border-red/10 max-h-32 overflow-y-auto">
                                                                            {missedUrls.length === 0 && <li className="text-[10px] text-text-muted italic px-2">100% Core Scope Covered!</li>}
                                                                            {missedUrls.map((url: string, i: number) => (
                                                                                <li key={i} className="text-[10px] font-medium text-red truncate px-2 py-1 bg-white rounded border border-red/10">
                                                                                    {url}
                                                                                </li>
                                                                            ))}
                                                                        </ul>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </motion.div>
                            );
                        })}
                    </div>
                )}
                {tasks.length === 0 && (
                    <div className="py-12 text-center border-2 border-dashed border-border rounded-3xl bg-white/30">
                        <Plus size={40} className="mx-auto text-text-muted mb-3 opacity-20" />
                        <h3 className="text-sm font-bold uppercase tracking-widest text-navy">No Structured Tasks</h3>
                        <p className="text-[10px] font-bold text-text-muted mb-6">Developers haven't posted any ready-for-qa tasks yet.</p>
                        
                        <button 
                            onClick={() => {
                                const project = projects.find(p => p._id === selectedProjectId);
                                if (project) onStartTesting(project, { taskId: '', browserType: selectedBrowser });
                            }}
                            className="mx-auto px-8 py-4 bg-navy text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-premium hover:bg-blue hover:-translate-y-1 transition-all flex items-center gap-3"
                        >
                            <Play size={16} fill="currentColor" />
                            Launch Free Session
                        </button>
                    </div>
                )}
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
                <div>
                    <h2 className="text-2xl font-black text-navy uppercase tracking-tight">Select Project to Test</h2>
                    <p className="text-text-muted text-sm font-medium">Navigate through your fleet to start a high-fidelity QA session.</p>
                </div>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProjects.map((project: any, idx: number) => (
                    <motion.div
                        key={project._id}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: idx * 0.05 }}
                        onClick={() => handleProjectClick(project)}
                        className="group bg-white p-6 rounded-3xl border border-border hover:border-blue hover:shadow-premium transition-all cursor-pointer relative overflow-hidden"
                    >
                        <div className="absolute top-0 right-0 w-24 h-24 bg-navy/[0.02] rounded-bl-full -mr-4 -mt-4 group-hover:bg-blue/5 transition-colors" />
                        
                        <div className="flex flex-col h-full space-y-4">
                            <div className="flex items-start justify-between">
                                <div className="w-12 h-12 rounded-2xl bg-surface flex items-center justify-center text-navy group-hover:bg-blue group-hover:text-white transition-colors shadow-sm">
                                    <Activity size={24} />
                                </div>
                                <div className={`px-2 py-1 rounded-lg text-[8px] font-black uppercase tracking-widest border ${
                                    project.lastRunStatus === 'pass' ? 'bg-green-50 text-green-600 border-green-100' : 'bg-red/5 text-red border-red/10'
                                }`}>
                                    {project.lastRunStatus || 'First Test'}
                                </div>
                            </div>
                            
                            <div>
                                <h3 className="font-bold text-navy text-lg group-hover:text-blue transition-colors line-clamp-1">{project.name}</h3>
                                <p className="text-xs text-text-muted font-medium mb-4 truncate italic">{project.url}</p>
                                
                                <div className="grid grid-cols-2 gap-2 pt-4 border-t border-border/50">
                                    <div className="bg-surface rounded-xl p-2 text-center">
                                        <p className="text-[9px] font-black text-text-muted uppercase tracking-tighter">Stats</p>
                                        <p className="text-xs font-bold text-navy">{project.stats?.total || 0} Issues</p>
                                    </div>
                                    <div className="bg-surface rounded-xl p-2 text-center">
                                        <p className="text-[9px] font-black text-text-muted uppercase tracking-tighter">Health</p>
                                        <p className={`text-xs font-bold ${project.stats?.percentageSolved === 100 ? 'text-green-600' : 'text-blue'}`}>
                                            {project.stats?.percentageSolved || 0}%
                                        </p>
                                    </div>
                                </div>
                            </div>
                            
                            <div className="mt-auto pt-4 flex items-center justify-between text-blue group-hover:translate-x-1 transition-transform">
                                <span className="text-[10px] font-black uppercase tracking-[0.2em]">Open Tasks</span>
                                <ChevronRight size={16} />
                            </div>
                        </div>
                    </motion.div>
                ))}
            </div>
        </div>
    );
};
