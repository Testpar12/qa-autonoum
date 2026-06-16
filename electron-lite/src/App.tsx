declare global {
  interface Window {
    sentinelAPI: {
      startTesting: (url: string, browserType?: string) => Promise<{ success: boolean; error?: string }>;
      stopTesting: () => void;
      takeScreenshot: () => Promise<{ success: boolean; data?: string; error?: string }>;
      onTrackEvent: (callback: (data: any) => void) => void;
      onTrackingEnded: (callback: () => void) => void;
    }
  }
}

import { useState, useEffect } from "react";
import { 
    LayoutDashboard, 
    Search, 
    User as UserIcon,
    LogOut,
    Monitor,
    Shield,
    ImageIcon,
    Camera,
    MousePointer2,
    Activity,
    Settings,
    Loader2
} from "lucide-react";
import { motion } from "framer-motion";
import { projectsApi, resultsApi, tasksApi } from "./services/api";
import type { Project, Task } from "./types/index.ts";
import { useAuth } from "./context/AuthContext";
import { Login } from "./components/Login";
import { FleetPage } from "./components/FleetPage";
import { RecorderPage } from "./components/recorder/RecorderPage";
import { TeamPage } from "./components/team/TeamPage";
import { ResponsivePage } from "./components/responsive/ResponsivePage";
import BaselinesPage from "./components/baselines/BaselinesPage";
import SettingsPage from "./components/settings/SettingsPage";

// ── Components ────────────────────────────────────



// ── Main App ──────────────────────────────────────

export default function App() {
    const { user, logout, loading: authLoading } = useAuth();
    const [projects, setProjects] = useState<Project[]>([]);
    const [tasks, setTasks] = useState<Task[]>([]);
    const [loading, setLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [activeProject, setActiveProject] = useState<Project | null>(null);
    const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
    const [isTesting, setIsTesting] = useState(false);
    const [trackingEvents, setTrackingEvents] = useState<any[]>([]);
    const [capturedScreenshot, setCapturedScreenshot] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<"fleet" | "recorder" | "baselines" | "responsive" | "team" | "settings">("fleet");
    const [bugForm, setBugForm] = useState({ title: "", description: "", severity: "warning" });

    const [activeSession, setActiveSession] = useState<any | null>(null);

    useEffect(() => {
        if (user) {
            loadProjects();
        }
        if (window.sentinelAPI) {
            window.sentinelAPI.onTrackEvent((data) => {
                setTrackingEvents(prev => [data, ...prev].slice(0, 50));
            });
            window.sentinelAPI.onTrackingEnded(() => {
                setIsTesting(false);
                setActiveProject(null);
                setActiveTaskId(null);
            });
        }
    }, [user]);

    useEffect(() => {
        if (activeProject) {
            loadTasks(activeProject._id);
        }
    }, [activeProject]);


    // Live sync activity to backend session
    useEffect(() => {
        if (!activeSession || trackingEvents.length === 0) return;
        
        const lastEvent = trackingEvents[0];
        
        let incObj: any = {};
        if (lastEvent.type === 'click' || lastEvent.type === 'input') incObj["metrics.totalInteractions"] = 1;
        if (lastEvent.type === 'error') incObj["metrics.consoleErrors"] = 1;
        if (lastEvent.type === 'network-fail') incObj["metrics.networkFailures"] = 1;

        const update: any = {};
        if (Object.keys(incObj).length > 0) {
            update.$inc = incObj;
        }

        // If navigation, update visited URLs
        if (lastEvent.type === 'navigation') {
            update.$addToSet = { "coverage.visitedUrls": lastEvent.url };
        }

        if (Object.keys(update).length > 0) {
            tasksApi.updateSession(activeSession._id, update).catch(console.error);
        }
    }, [trackingEvents, activeSession]);

    const loadProjects = async () => {
        try {
            const data = await projectsApi.list();
            setProjects(data || []);
        } catch (err) {
            console.error("Failed to load projects", err);
        } finally {
            setLoading(false);
        }
    };

    const loadTasks = async (pid: string) => {
        try {
            const data = await tasksApi.listForProject(pid);
            setTasks(data || []);
        } catch (err) {
            console.error("Failed to load tasks", err);
        }
    };

    const handleStartTesting = async (project: Project, options?: { taskId: string; browserType: string }) => {
        if (!window.sentinelAPI) return alert("Electron API not found");
        setActiveProject(project);
        setActiveTaskId(options?.taskId || null);
        setIsTesting(true);
        setTrackingEvents([]);
        setCapturedScreenshot(null);

        // Start session on backend if taskId is provided
        if (options?.taskId) {
            try {
                const totalPages = project.pages?.length || 1;
                const session = await tasksApi.startSession(options.taskId, options.browserType || 'chromium');
                // Initialize session with total project pages for coverage calculation
                await tasksApi.updateSession(session._id, { "coverage.totalUrls": totalPages } as any);
                setActiveSession(session);
            } catch (err) {
                console.error("Backend session start failed - continuing in local mode", err);
            }
        }

        await window.sentinelAPI.startTesting(project.url, options?.browserType || 'chromium');
    };

    const handleTakeScreenshot = async () => {
        const result = await window.sentinelAPI.takeScreenshot();
        if (result.success && result.data) {
            setCapturedScreenshot(result.data);
        }
    };

    const handleStopTesting = async () => {
        if (window.sentinelAPI) window.sentinelAPI.stopTesting();
        
        if (activeSession) {
            try {
                await tasksApi.endSession(activeSession._id);
                if (activeProject) loadTasks(activeProject._id);
            } catch (err) {
                console.error("Failed to end session on backend", err);
            }
        }

        setIsTesting(false);
        setActiveProject(null);
        setActiveSession(null);
        setActiveTaskId(null);
    };

    const handleSubmitBug = async () => {
       if (!activeProject || !capturedScreenshot) return;
       setIsSubmitting(true);
       try {
           // Base64 to Blob conversion
           const resp = await fetch(capturedScreenshot);
           const blob = await resp.blob();
           
           const formData = new FormData();
           formData.append("projectId", activeProject._id);
           formData.append("title", bugForm.title);
           formData.append("description", `${bugForm.description}\n\n[Recorded Motions Included]`);
           formData.append("severity", bugForm.severity);
           formData.append("category", "manual-bug");
           formData.append("module", "manual");
           formData.append("file", blob, "bug-screenshot.png");
           
           await resultsApi.createManual(formData);
           
           alert("Issue reported successfully to the Manual QA module.");
           setCapturedScreenshot(null);
           setBugForm({ title: "", description: "", severity: "warning" });
       } catch (err: any) {
           console.error(err);
           alert("Failed to report issue: " + (err.response?.data?.error || err.message));
       } finally {
           setIsSubmitting(false);
       }
    };



    if (authLoading) return null;
    if (!user) return <Login />;

    if (isTesting && activeProject) {
        const activeTask = tasks.find(t => t._id === activeTaskId);
        
        return (
            <div className="flex h-screen bg-navy text-white font-sans overflow-hidden">
                {/* Tester Sidebar */}
                <div className="w-80 border-r border-white/10 flex flex-col p-6 space-y-6 overflow-hidden">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-blue rounded-lg flex items-center justify-center">
                            <Activity size={18} />
                        </div>
                        <div className="min-w-0">
                            <h2 className="text-xs font-black uppercase tracking-widest truncate">{activeProject.name}</h2>
                            <p className="text-[10px] text-blue font-bold truncate">
                                {activeTask ? `TASK: ${activeTask.name}` : `FREE RECORDING`}
                            </p>
                        </div>
                    </div>

                    {activeTask && (
                        <div className="bg-white/5 border border-white/10 rounded-xl p-3 space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="text-[9px] font-black uppercase text-white/40 tracking-widest">Task Status</span>
                                <span className="px-2 py-0.5 bg-blue/20 text-blue rounded text-[8px] font-black uppercase tracking-widest">In QA</span>
                            </div>
                            <p className="text-[10px] font-medium text-white/60 leading-relaxed italic border-l-2 border-blue pl-2">
                                {activeTask.description?.slice(0, 100)}...
                            </p>
                            <div className="flex items-center justify-between text-[9px] font-bold text-white/40 pt-1">
                                <span>Checklist: 0/{activeTask.checklist.length}</span>
                                <span>
                                    Coverage: {
                                        activeSession && activeSession.coverage?.totalUrls > 0 
                                            ? Math.min(100, Math.round(((activeSession.coverage.visitedUrls?.length || 0) / activeSession.coverage.totalUrls) * 100))
                                            : 1
                                    }% 
                                    ({activeSession?.coverage?.visitedUrls?.length || 0}/{activeSession?.coverage?.totalUrls || 1} pages)
                                </span>
                            </div>
                            {activeSession?.coverage?.visitedUrls && activeProject?.pages && (() => {
                                const visitedPaths = activeSession.coverage.visitedUrls.map((u: string) => {
                                    try { return new URL(u).pathname.replace(/\/$/, '') || '/'; } catch { return u; }
                                });
                                const missing = activeProject.pages.map(p => p.path).filter(path => {
                                    const parsedPath = path.replace(/\/$/, '') || '/';
                                    return !visitedPaths.includes(parsedPath);
                                });
                                if (missing.length === 0) return null;
                                return (
                                <div className="mt-2 text-[10px] text-red-400 font-medium">
                                    <span className="opacity-70">Missed: </span>
                                    {missing.slice(0, 3).join(', ')}
                                    {missing.length > 3 && '...'}
                                </div>
                                );
                            })()}
                        </div>
                    )}

                    <div className="space-y-3">
                        <button 
                            onClick={handleTakeScreenshot}
                            className="w-full py-4 bg-white/5 border border-white/10 rounded-xl flex flex-col items-center justify-center gap-2 hover:bg-white/10 transition-all border-dashed"
                        >
                            <Camera size={24} className="text-blue" />
                            <span className="text-[10px] font-bold uppercase tracking-wider">Capture Screen</span>
                        </button>

                        {capturedScreenshot && (
                            <motion.div 
                                initial={{ opacity: 0, scale: 0.9 }}
                                animate={{ opacity: 1, scale: 1 }}
                                className="space-y-3 p-4 bg-white/5 rounded-xl border border-white/10"
                            >
                                <img src={capturedScreenshot} className="w-full rounded-lg shadow-2xl" alt="Preview" />
                                <input 
                                    className="w-full bg-navy-light border border-white/10 rounded-lg p-2 text-xs outline-none focus:border-blue" 
                                    placeholder="Brief title of the bug..."
                                    value={bugForm.title}
                                    onChange={e => setBugForm({...bugForm, title: e.target.value})}
                                />
                                <textarea 
                                    className="w-full bg-navy-light border border-white/10 rounded-lg p-2 text-xs outline-none focus:border-blue h-20 resize-none" 
                                    placeholder="Explain what happened..."
                                    value={bugForm.description}
                                    onChange={e => setBugForm({...bugForm, description: e.target.value})}
                                />
                                <select 
                                    className="w-full bg-navy-light border border-white/10 rounded-lg p-2 text-xs outline-none focus:border-blue"
                                    value={bugForm.severity}
                                    onChange={e => setBugForm({...bugForm, severity: e.target.value})}
                                >
                                    <option value="critical">Critical</option>
                                    <option value="warning">Warning</option>
                                    <option value="info">Information</option>
                                </select>
                                <button 
                                    onClick={handleSubmitBug}
                                    disabled={isSubmitting}
                                    className="w-full py-2 bg-blue rounded-lg text-xs font-bold uppercase tracking-widest shadow-premium flex items-center justify-center gap-2"
                                >
                                    {isSubmitting ? (
                                        <>
                                            <Loader2 className="animate-spin w-3 h-3" />
                                            Uploading...
                                        </>
                                    ) : "Report Issue"}
                                </button>
                            </motion.div>
                        )}
                    </div>

                    <div className="flex-1 overflow-hidden flex flex-col">
                        <h3 className="text-[10px] font-black text-white/40 uppercase tracking-widest mb-4 flex items-center gap-2">
                            <MousePointer2 size={12} />
                            Activity Stream
                        </h3>
                        <div className="flex-1 overflow-y-auto space-y-2 pr-2 custom-scrollbar">
                            {trackingEvents.map((evt, i) => (
                                <div key={i} className="p-2 px-3 bg-white/5 rounded-lg border border-white/5 flex items-center justify-between">
                                    <div className="flex flex-col min-w-0">
                                        <span className={`text-[10px] font-black uppercase ${evt.type === 'error' ? 'text-red' : evt.type === 'navigation' ? 'text-green-400' : 'text-blue'}`}>
                                            {evt.type}
                                        </span>
                                        <span className="text-[9px] text-white/60 truncate w-40">{evt.text || evt.url || evt.tag}</span>
                                    </div>
                                    <span className="text-[8px] text-white/20 font-mono italic shrink-0">
                                        {new Date(evt.time).toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>

                    <button 
                        onClick={handleStopTesting}
                        className="w-full py-3 border border-white/10 text-white/60 text-[10px] font-bold uppercase tracking-[0.2em] rounded-xl hover:text-white hover:border-red transition-all"
                    >
                        End Session
                    </button>
                </div>

                <div className="flex-1 bg-navy-light flex items-center justify-center p-12">
                     <div className="text-center space-y-4 max-w-sm">
                        <div className="w-16 h-16 bg-blue/10 rounded-2xl flex items-center justify-center mx-auto text-blue animate-pulse">
                            <Monitor size={32} />
                        </div>
                        <h2 className="text-xl font-bold">QA Session Active</h2>
                        <p className="text-sm text-white/50">
                            {activeTask ? `Evaluating: ${activeTask.name}` : 'Free testing session active.'} 
                            Navigate the site in the external window. Your coverage is being measured.
                        </p>
                     </div>
                </div>
            </div>
        );
    }

    return (
        <div className="flex h-screen w-full bg-surface overflow-hidden font-sans select-none">
            {/* Sidebar */}
            <aside className="w-64 border-r border-border bg-white flex flex-col shrink-0">
                <div className="p-6">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-navy rounded-xl flex items-center justify-center text-white shadow-premium">
                            <Shield size={22} fill="currentColor" className="text-blue-200" />
                        </div>
                        <div>
                            <h1 className="text-lg font-black tracking-tighter text-navy uppercase leading-none">Sentinel</h1>
                            <p className="text-[10px] font-bold text-blue tracking-[0.2em] uppercase opacity-60">Desktop</p>
                        </div>
                    </div>
                </div>

                <nav className="flex-1 px-4 py-4 space-y-1.5">
                    {[
                        { icon: LayoutDashboard, label: "Your Fleet", id: "fleet" },
                        { icon: Activity, label: "Test Recorder", id: "recorder" },
                        { icon: ImageIcon, label: "Baselines", id: "baselines" },
                        { icon: Monitor, label: "Responsive", id: "responsive" },
                        { icon: UserIcon, label: "Team", id: "team" },
                        { icon: Settings, label: "App Config", id: "settings" }
                    ].map((item, idx) => (
                        <button
                            key={idx}
                            onClick={() => setActiveTab(item.id as any)}
                            className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all ${
                                activeTab === item.id ? "bg-navy text-white shadow-premium" : "text-text-muted hover:bg-surface hover:text-navy"
                            }`}
                        >
                            <item.icon size={20} />
                            <span className="text-sm font-bold">{item.label}</span>
                        </button>
                    ))}
                </nav>

                <div className="p-4 border-t border-border">
                    <button 
                        onClick={logout}
                        className="w-full flex items-center gap-3 p-3 rounded-xl text-red hover:bg-red/5 transition-colors"
                    >
                        <LogOut size={20} />
                        <span className="text-sm font-bold">Sign Out</span>
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 flex flex-col min-w-0">
                <header className="h-20 bg-white/80 backdrop-blur-md border-b border-border px-8 flex items-center justify-between">
                    <div className="flex items-center bg-surface px-4 py-2.5 rounded-xl border border-border w-96 group focus-within:border-blue transition-all">
                        <Search size={18} className="text-text-muted transition-colors" />
                        <input
                            type="text"
                            placeholder="Search projects..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="bg-transparent border-none outline-none ml-3 text-sm text-navy placeholder:text-text-muted/60 w-full font-medium"
                        />
                    </div>

                    <div className="flex items-center gap-4">
                        <div className="text-right mr-2">
                             <p className="text-xs font-black text-navy uppercase leading-none">{user.name}</p>
                             <p className="text-[9px] font-bold text-blue uppercase tracking-tighter">{user.role.replace('_', ' ')}</p>
                        </div>
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue to-navy flex items-center justify-center text-white font-black text-sm shadow-premium">
                            {user.name.charAt(0).toUpperCase()}
                        </div>
                    </div>
                </header>

                <div className="flex-1 overflow-y-auto p-8 bg-surface/30">
                    <div className="max-w-6xl mx-auto">
                        {loading ? (
                            <div className="flex flex-col items-center justify-center p-20 text-center">
                                <Loader2 className="animate-spin text-blue mb-4" size={32} />
                                <h3 className="text-xl font-bold uppercase tracking-widest text-navy">Syncing Fleet</h3>
                                <p className="text-sm font-medium text-text-muted">Fetching latest project data from central HQ...</p>
                            </div>
                        ) : (
                            <>
                                {activeTab === "fleet" && <FleetPage projects={projects} />}
                                {activeTab === "team" && <TeamPage />}
                                {activeTab === "responsive" && <ResponsivePage projects={projects} />}
                                {activeTab === "baselines" && <BaselinesPage />}
                                {activeTab === "settings" && <SettingsPage />}
                                {activeTab === "recorder" && (
                                    <RecorderPage 
                                        projects={projects} 
                                        onStartTesting={handleStartTesting} 
                                        searchQuery={searchQuery}
                                    />
                                )}
                                {activeTab !== "fleet" && activeTab !== "recorder" && activeTab !== "team" && activeTab !== "responsive" && activeTab !== "baselines" && activeTab !== "settings" && (
                                    <div className="flex flex-col items-center justify-center p-20 text-center opacity-40 grayscale">
                                        <Search size={48} className="text-text-muted mb-4" />
                                        <h3 className="text-xl font-bold uppercase tracking-widest text-navy">Module Locked</h3>
                                        <p className="text-sm font-medium text-text-muted">Integration for this module is currently in development.</p>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
}
