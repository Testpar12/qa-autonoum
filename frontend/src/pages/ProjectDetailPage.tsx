import { useParams, useNavigate } from "react-router-dom";
import { useState, useEffect, useCallback } from "react";
import { Header } from "../components/layout/Header";
import { RunPanel } from "../components/runs/RunPanel";
import { RunHistory } from "../components/runs/RunHistory";
import { RunProgressPanel } from "../components/runs/RunProgressPanel";
import { IssueList } from "../components/results/IssueList";
import { DiffViewer } from "../components/results/DiffViewer";
import { ManualIssueModal } from "../components/results/ManualIssueModal";
import { PendingIssuesBanner } from "../components/results/PendingIssuesBanner";
import { GlobalBaselineMatrix } from "../components/baselines/GlobalBaselineMatrix";
import { ProjectMembers } from "../components/projects/ProjectMembers";
import { useRuns } from "../hooks/useRuns";
import { useResults } from "../hooks/useResults";
import { projectsApi, resolveArtifactUrl } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { ProjectSettings } from "../components/projects/ProjectSettings";
import { Plus, X, LayoutGrid, Settings2, ChevronRight, Users } from 'lucide-react';
import type { Project, TestResult, ProjectStats } from "../types";

export function ProjectDetailPage() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { user: currentUser } = useAuth();
    const [project, setProject] = useState<Project | null>(null);
    const [projectLoading, setProjectLoading] = useState(true);
    const [activeRunId, setActiveRunId] = useState<string | null>(null);
    const [selectedResult, setSelectedResult] = useState<TestResult | null>(null);
    const [showSettings, setShowSettings] = useState(false);
    const [showManualModal, setShowManualModal] = useState(false);
    const [showMatrixModal, setShowMatrixModal] = useState(false);
    const [showTeamModal, setShowTeamModal] = useState(false);
    const [projectStats, setProjectStats] = useState<ProjectStats | null>(null);
    const [statsLoading, setStatsLoading] = useState(false);

    const { runs, activeRun, loading: runsLoading, triggerRun, selectRun, fetchRuns, updateRun } = useRuns(id || null);
    const { results, loading: resultsLoading, fetchResults } = useResults(activeRun?._id || null, id || null);

    const fetchProjectStats = useCallback(async () => {
        if (!id) return;
        setStatsLoading(true);
        try {
            const stats = await projectsApi.getStats(id);
            setProjectStats(stats);
        } catch (e) {
            console.error("Failed to load project stats", e);
        } finally {
            setStatsLoading(false);
        }
    }, [id]);

    useEffect(() => {
        if (!id) return;
        setProjectLoading(true);
        projectsApi
            .get(id)
            .then(setProject)
            .catch(() => navigate("/projects"))
            .finally(() => setProjectLoading(false));
        fetchProjectStats();
    }, [id, navigate, fetchProjectStats]);

    // Auto-select latest run when runs are loaded and none is active
    useEffect(() => {
        if (!activeRun && runs.length > 0 && !activeRunId) {
            selectRun(runs[0]._id);
        }
    }, [runs, activeRun, activeRunId, selectRun]);

    // Auto-select first visual diff issue when results are loaded
    // useEffect(() => {
    //     if (!selectedResult && results && results.length > 0) {
    //         const visualDiff = results.find(r => r.category === 'visual-diff' && r.diffImage);
    //         if (visualDiff) {
    //             setSelectedResult(visualDiff);
    //         }
    //     }
    // }, [results, selectedResult]);

    const handleTriggerRun = async (modules: string[]) => {
        const run = await triggerRun(modules);
        if (run?._id) {
            setActiveRunId(run._id);
        }
    };

    const handleRunComplete = async () => {
        setActiveRunId(null);
        if (id) {
            projectsApi.get(id).then(handleProjectUpdate);
        }
        const latestRuns = await fetchRuns();
        if (latestRuns && latestRuns.length > 0) {
            selectRun(latestRuns[0]._id);
        }
        await fetchProjectStats();
    };

    const handleUpdateViewports = async (updatedViewports: any[]) => {
        if (!project) return;
        try {
            const updatedProject = await projectsApi.update(project._id, { viewports: updatedViewports });
            handleProjectUpdate(updatedProject);
        } catch (error) {
            console.error("Failed to update viewports:", error);
        }
    };

    const handleProjectUpdate = (updated: Project) => {
        setProject((prev) => {
            if (!prev) return updated;

            const isOwnerPopulated = updated.owner && typeof updated.owner !== 'string' && updated.owner.name;
            const areMembersPopulated = updated.members &&
                updated.members.length > 0 &&
                typeof updated.members[0] !== 'string' &&
                updated.members[0].name;

            return {
                ...prev,
                ...updated,
                owner: isOwnerPopulated ? updated.owner : prev.owner,
                members: areMembersPopulated ? updated.members : prev.members
            };
        });
    };

    const toggleAiTesting = async () => {
        if (!project || !id) return;
        try {
            const newStatus = !project.aiTestingEnabled;
            setProject({ ...project, aiTestingEnabled: newStatus });
            const updated = await projectsApi.update(id, { aiTestingEnabled: newStatus });
            handleProjectUpdate(updated);
        } catch (e) {
            console.error("Failed to toggle AI Testing", e);
            projectsApi.get(id).then(setProject);
        }
    };

    const handleProjectDelete = () => {
        navigate("/projects");
    };

    const isOwner = project && currentUser && project.owner && (
        (typeof project.owner === 'string' ? project.owner : project.owner._id) === currentUser._id
    );
    const isMember = project && currentUser && project.members?.some(m => {
        const memberId = typeof m === 'string' ? m : m._id;
        return String(memberId) === String(currentUser._id);
    });
    const isAdmin = currentUser?.role === 'system_admin' || currentUser?.role === 'pm';
    const canManageProject = isOwner || isMember || isAdmin;

    if (projectLoading || !project) {
        return (
            <div>
                <Header title="Loading..." />
                <div className="p-8 animate-pulse">
                    <div className="h-8 bg-surface rounded w-64" />
                </div>
            </div>
        );
    }

    return (
        <div>
            <Header
                title={project.name}
                subtitle={project.url}
                actions={
                    <div className="flex items-center gap-6">
                        {canManageProject && (
                            <div className="flex items-center gap-3 pr-6 border-r border-border">
                                <div className="text-right">
                                    <p className="text-[10px] font-black uppercase text-navy/40 tracking-widest leading-none mb-1">Super AI Toggle</p>
                                    <p className="text-[9px] font-bold text-blue uppercase tracking-tighter">Gemini Auditing</p>
                                </div>
                                <button
                                    onClick={toggleAiTesting}
                                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${project.aiTestingEnabled ? 'bg-blue' : 'bg-gray-200'
                                        }`}
                                >
                                    <span
                                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${project.aiTestingEnabled ? 'translate-x-6' : 'translate-x-1'
                                            }`}
                                    />
                                </button>
                            </div>
                        )}

                        <div className="flex items-center gap-3">
                            {canManageProject && (
                                <button
                                    onClick={() => setShowSettings(true)}
                                    className="px-3 py-1.5 text-sm font-medium text-navy bg-white border border-border rounded hover:bg-surface-hover transition-colors flex items-center gap-2"
                                >
                                    <Settings2 className="w-4 h-4" />
                                    <span>Settings</span>
                                </button>
                            )}
                            <button
                                onClick={() => navigate("/projects")}
                                className="px-3 py-1.5 text-sm text-text-muted hover:text-navy transition-colors font-bold uppercase tracking-widest text-[10px]"
                            >
                                ← Back
                            </button>
                        </div>
                    </div>
                }
            />
            <div className="p-8">
                <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                    {/* Left: Configuration & Execution */}
                    <div className="space-y-6">
                        {/* ── Setup & Scope Entry ── */}
                        <button
                            onClick={() => setShowMatrixModal(true)}
                            className="w-full flex items-center justify-between p-4 bg-navy text-white rounded-2xl shadow-xl shadow-navy/20 hover:bg-navy-light hover:-translate-y-1 transition-all group"
                        >
                            <div className="flex items-center gap-4">
                                <div className="p-2.5 bg-white/10 rounded-xl group-hover:bg-white/20 transition-colors">
                                    <LayoutGrid className="w-6 h-6" />
                                </div>
                                <div className="text-left">
                                    <h3 className="text-xs font-black uppercase tracking-widest leading-tight">Master Setup</h3>
                                    <p className="text-[10px] font-bold text-white/50 uppercase tracking-tighter mt-0.5">Scope & Baselines</p>
                                </div>
                            </div>
                            <ChevronRight className="w-5 h-5 opacity-40 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
                        </button>

                        <button
                            onClick={() => setShowTeamModal(true)}
                            className="w-full flex items-center justify-between p-4 bg-white border border-border rounded-2xl shadow-sm hover:shadow-md hover:-translate-y-1 transition-all group"
                        >
                            <div className="flex items-center gap-4">
                                <div className="p-2.5 bg-blue/5 text-blue rounded-xl group-hover:bg-blue group-hover:text-white transition-all">
                                    <Users className="w-6 h-6" />
                                </div>
                                <div className="text-left">
                                    <h3 className="text-xs font-black uppercase tracking-widest text-navy leading-tight">Team Hub</h3>
                                    <p className="text-[10px] font-bold text-text-muted uppercase tracking-tighter mt-0.5">Invite Members</p>
                                </div>
                            </div>
                            <ChevronRight className="w-5 h-5 text-text-muted opacity-40 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
                        </button>

                        <RunPanel
                            projectName={project.name}
                            onTrigger={handleTriggerRun}
                        />

                        <div className="bg-white rounded-xl border border-border p-5 shadow-sm">
                            <h3 className="text-[10px] font-black uppercase tracking-widest text-navy/40 mb-4 px-1">Test Run History</h3>
                            <RunHistory
                                runs={runs}
                                loading={runsLoading}
                                onSelectRun={selectRun}
                                activeRunId={activeRun?._id}
                            />
                        </div>
                    </div>

                    {/* Right: Primary Results Flow */}
                    <div className="lg:col-span-3 space-y-6">
                        {/* Results Header Section */}
                        <div className="flex items-center justify-between">
                            <div>
                                <h2 className="text-2xl font-black text-navy uppercase tracking-tighter">Analysis Terminal</h2>
                                <p className="text-xs text-text-muted font-bold uppercase tracking-widest mt-1">Reviewing regression signals and UI artifacts</p>
                            </div>
                        </div>

                        <PendingIssuesBanner stats={projectStats} loading={statsLoading} />

                        <RunProgressPanel
                            runId={activeRunId}
                            onComplete={handleRunComplete}
                            onStatusUpdate={updateRun}
                        />

                        {activeRun ? (
                            <div className="space-y-6">
                                {/* Visual Diff Viewer */}
                                {selectedResult && selectedResult.diffImage ? (
                                    <div className="bg-white rounded-2xl border border-border p-6 shadow-sm animate-in slide-in-from-top-4 duration-300">
                                        <div className="flex items-center justify-between mb-4">
                                            <h3 className="font-bold text-navy flex items-center gap-2">
                                                <svg className="w-4 h-4 text-blue" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                                </svg>
                                                Visual Comparison
                                            </h3>
                                            <button onClick={() => setSelectedResult(null)} className="p-2 hover:bg-surface rounded-full text-text-muted hover:text-navy transition-colors"><X className="w-5 h-5" /></button>
                                        </div>
                                        <DiffViewer
                                            baselineUrl={resolveArtifactUrl(selectedResult.baselineScreenshot as string)}
                                            currentUrl={resolveArtifactUrl(selectedResult.currentScreenshot as string)}
                                            diffUrl={resolveArtifactUrl(selectedResult.diffImage)}
                                            viewport={selectedResult.viewport || "Unknown"}
                                            mismatchPercent={selectedResult.mismatchPercent ?? 0}
                                        />
                                    </div>
                                ) : (
                                    results.some(r => r.category === 'visual-diff' && r.diffImage) && (
                                        <div className="bg-white rounded-2xl border border-border p-6 shadow-sm animate-in slide-in-from-top-4 duration-300">
                                            <div className="flex items-center gap-3 mb-6">
                                                <div className="p-2 bg-blue/10 text-blue rounded-xl">
                                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                                    </svg>
                                                </div>
                                                <div>
                                                    <h3 className="font-black text-navy uppercase tracking-tighter text-lg">Detected Visual Regressions</h3>
                                                    <p className="text-[10px] text-text-muted font-bold uppercase tracking-widest mt-0.5">Select an issue to open the side-by-side comparison</p>
                                                </div>
                                            </div>

                                            <div className="flex gap-4 overflow-x-auto pb-4 custom-scrollbar">
                                                {results.filter(r => r.category === 'visual-diff' && r.diffImage).map(result => (
                                                    <div
                                                        key={result._id}
                                                        className="shrink-0 cursor-pointer group space-y-3 w-56"
                                                        onClick={() => setSelectedResult(result)}
                                                    >
                                                        <div className="h-36 rounded-xl border-2 border-border group-hover:border-blue bg-surface overflow-hidden transition-all shadow-sm relative">
                                                            <img
                                                                src={resolveArtifactUrl(result.diffImage as string)}
                                                                alt="Diff"
                                                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                                            />
                                                            <div className="absolute inset-0 bg-navy/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                                                <span className="px-3 py-1.5 bg-white text-navy text-[10px] font-black uppercase tracking-widest rounded-full shadow-lg">Compare</span>
                                                            </div>
                                                        </div>
                                                        <div className="text-center px-2">
                                                            <p className="text-xs font-bold text-navy truncate" title={result.pageUrl}>
                                                                {result.pageUrl?.split('//').pop()}
                                                            </p>
                                                            <p className="text-[10px] font-bold text-red uppercase tracking-widest mt-1">
                                                                {(result.mismatchPercent || 0).toFixed(1)}% Mismatch
                                                            </p>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )
                                )}

                                {/* Issues List */}
                                <div className="bg-white rounded-2xl border border-border p-6 shadow-sm">
                                    <div className="flex items-center justify-between mb-6">
                                        <h3 className="font-black text-navy uppercase tracking-tighter text-xl">Issue Discovery</h3>
                                        <div className="px-3 py-1 bg-surface rounded-lg text-[10px] font-black uppercase tracking-widest">
                                            {results.length} results
                                        </div>
                                    </div>
                                    <IssueList
                                        results={results}
                                        loading={resultsLoading}
                                        onResultUpdated={() => { fetchResults(); fetchProjectStats(); }}
                                        onResultSelect={setSelectedResult}
                                        pages={project.pages}
                                        viewports={project.viewports}
                                        projectId={project._id}
                                    />
                                </div>
                            </div>
                        ) : (
                            !activeRunId && (
                                <div className="bg-white rounded-2xl border-2 border-dashed border-border p-16 text-center">
                                    <div className="w-20 h-20 mx-auto mb-6 rounded-3xl bg-blue/5 flex items-center justify-center">
                                        <svg className="w-10 h-10 text-blue" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                        </svg>
                                    </div>
                                    <h3 className="text-lg font-bold text-navy">Ready to Analyze</h3>
                                    <p className="text-sm text-text-muted mt-2 max-w-sm mx-auto font-medium leading-relaxed">
                                        Your scope is defined. Trigger a test run from the sidebar to start identifying visual regressions.
                                    </p>
                                </div>
                            )
                        )}
                    </div>
                </div>
            </div>

            {/* Elite Master Matrix Modal */}
            {showMatrixModal && (
                <GlobalBaselineMatrix
                    projectId={project._id}
                    viewports={project.viewports}
                    activePages={project.pages || []}
                    onUpdateViewports={handleUpdateViewports}
                    onClose={() => setShowMatrixModal(false)}
                    isEmbedded={false}
                />
            )}

            {/* Team Hub Modal */}
            {showTeamModal && (
                <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-navy/60 backdrop-blur-sm animate-in fade-in duration-300">
                    <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl ring-1 ring-black/5 overflow-hidden">
                        <div className="px-8 py-6 border-b border-border bg-surface/30 flex items-center justify-between">
                            <div>
                                <h2 className="text-xl font-black text-navy uppercase tracking-tighter">Team Management</h2>
                                <p className="text-[10px] text-text-muted font-bold uppercase tracking-wide">Manage access and collaboration</p>
                            </div>
                            <button
                                onClick={() => setShowTeamModal(false)}
                                className="p-2 hover:bg-surface rounded-full text-text-muted transition-colors"
                            >
                                <X className="w-6 h-6" />
                            </button>
                        </div>
                        <div className="p-2 max-h-[85vh] overflow-y-auto">
                            <ProjectMembers
                                project={project}
                                onUpdate={handleProjectUpdate}
                            />
                        </div>
                    </div>
                </div>
            )}

            {/* Settings Modal */}
            {showSettings && canManageProject && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-navy/60 backdrop-blur-sm animate-in fade-in duration-300">
                    <div className="relative w-full max-w-6xl max-h-[90vh] overflow-y-auto bg-white rounded-3xl shadow-2xl ring-1 ring-black/5">
                        <button
                            onClick={() => setShowSettings(false)}
                            className="absolute top-6 right-6 text-gray-400 hover:text-gray-600 z-10 p-2 rounded-full hover:bg-gray-100 transition-colors"
                        >
                            <X className="w-8 h-8" />
                        </button>
                        <div className="p-2">
                            <ProjectSettings
                                project={project}
                                onUpdate={(p) => {
                                    handleProjectUpdate(p);
                                    setShowSettings(false);
                                }}
                                onDelete={handleProjectDelete}
                            />
                        </div>
                    </div>
                </div>
            )}

            {/* Manual Issue Modal */}
            {showManualModal && (
                <ManualIssueModal
                    projectId={project._id}
                    pages={project.pages}
                    viewports={project.viewports}
                    onClose={() => setShowManualModal(false)}
                    onSuccess={() => fetchResults()}
                />
            )}

            {/* Floating Action Button */}
            <button
                onClick={() => setShowManualModal(true)}
                className="fixed bottom-8 right-8 z-[150] flex items-center gap-3 px-6 py-4 bg-navy text-white rounded-2xl shadow-2xl hover:bg-navy/90 hover:-translate-y-1 transition-all transform duration-200 group"
            >
                <Plus className="w-6 h-6 group-hover:rotate-90 transition-transform duration-300" />
                <span className="font-black uppercase tracking-widest text-[10px]">Log Manual Bug</span>
            </button>
        </div>
    );
}
