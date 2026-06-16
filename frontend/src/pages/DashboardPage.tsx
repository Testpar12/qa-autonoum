import { Header } from "../components/layout/Header";
import { MetricCard } from "../components/common/MetricCard";
import { useProjects } from "../hooks/useProjects";
import { useState } from "react";

export function DashboardPage() {
    const { projects, loading } = useProjects();
    const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
    const [searchQuery, setSearchQuery] = useState("");

    const activeProjects = projects.filter((p) => p.status === "active");
    const filteredProjects = activeProjects.filter((p) =>
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.url.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const recentPassed = projects.filter((p) => p.lastRunStatus === "pass").length;
    const recentFailed = projects.filter(
        (p) => p.lastRunStatus === "fail" || p.lastRunStatus === "error"
    ).length;
    const recentWarning = projects.filter(
        (p) => p.lastRunStatus === "warning"
    ).length;

    return (
        <div>
            <Header
                title="Dashboard"
                subtitle="Sentinel QA — Automated Quality Gatekeeper"
            />
            <div className="p-8">
                {/* Metric Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                    <MetricCard
                        label="Active Projects"
                        value={loading ? "—" : activeProjects.length}
                        icon={
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                            </svg>
                        }
                    />
                    <MetricCard
                        label="Passed"
                        value={loading ? "—" : recentPassed}
                        variant="success"
                        icon={
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                        }
                    />
                    <MetricCard
                        label="Warnings"
                        value={loading ? "—" : recentWarning}
                        variant="warning"
                        icon={
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                        }
                    />
                    <MetricCard
                        label="Failed"
                        value={loading ? "—" : recentFailed}
                        variant="danger"
                        icon={
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        }
                    />
                </div>

                {/* Quick Info */}
                <div className="bg-white rounded-xl border border-border p-6">
                    <h2 className="text-lg font-semibold text-navy mb-4">Getting Started</h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="flex gap-3">
                            <div className="w-8 h-8 rounded-lg bg-blue/10 flex items-center justify-center text-blue font-bold text-sm shrink-0">
                                1
                            </div>
                            <div>
                                <h3 className="text-sm font-medium text-navy">Create a Project</h3>
                                <p className="text-xs text-text-muted mt-0.5">
                                    Add a URL to start testing. Configure viewports and masks.
                                </p>
                            </div>
                        </div>
                        <div className="flex gap-3">
                            <div className="w-8 h-8 rounded-lg bg-blue/10 flex items-center justify-center text-blue font-bold text-sm shrink-0">
                                2
                            </div>
                            <div>
                                <h3 className="text-sm font-medium text-navy">Run Tests</h3>
                                <p className="text-xs text-text-muted mt-0.5">
                                    Select modules: visual, layout, or functional testing.
                                </p>
                            </div>
                        </div>
                        <div className="flex gap-3">
                            <div className="w-8 h-8 rounded-lg bg-blue/10 flex items-center justify-center text-blue font-bold text-sm shrink-0">
                                3
                            </div>
                            <div>
                                <h3 className="text-sm font-medium text-navy">Review Results</h3>
                                <p className="text-xs text-text-muted mt-0.5">
                                    Inspect diffs, fix issues, re-run before QA handoff.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Recent activity — project-wise overview */}
                {!loading && activeProjects.length > 0 && (
                    <div className="mt-8">
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-semibold text-navy">Project Overview</h2>
                            
                            <div className="flex items-center gap-4">
                                <div className="relative">
                                    <input
                                        type="text"
                                        placeholder="Search projects..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="w-full pl-10 pr-4 py-2 bg-white border border-border rounded-lg text-sm text-navy focus:outline-none focus:border-blue focus:ring-1 focus:ring-blue transition-all"
                                    />
                                    <svg className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                    </svg>
                                </div>
                                {/* View Toggle */}
                            <div className="flex bg-surface-card border border-border rounded-lg p-1 shadow-sm">
                                <button
                                    onClick={() => setViewMode("grid")}
                                    className={`p-1.5 rounded-md transition-all ${viewMode === "grid" ? "bg-white shadow text-blue" : "text-text-muted hover:text-navy"}`}
                                    title="Grid View"
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                                    </svg>
                                </button>
                                <button
                                    onClick={() => setViewMode("list")}
                                    className={`p-1.5 rounded-md transition-all ${viewMode === "list" ? "bg-white shadow text-blue" : "text-text-muted hover:text-navy"}`}
                                    title="List View"
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                                    </svg>
                                </button>
                            </div>
                        </div>
                    </div>

                        {viewMode === "grid" ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {filteredProjects.map((project) => (
                                    <div
                                        key={project._id}
                                        className="bg-white rounded-xl border border-border p-5 hover:shadow-md transition-all group flex flex-col"
                                    >
                                    <div className="flex items-start justify-between mb-3">
                                        <div>
                                            <h3 className="font-bold text-navy text-base group-hover:text-blue transition-colors">
                                                {project.name}
                                            </h3>
                                            <p className="text-xs text-text-muted mt-0.5 truncate max-w-[200px]">
                                                {project.url}
                                            </p>
                                        </div>
                                        {project.lastRunStatus && (
                                            <span
                                                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${project.lastRunStatus === "pass"
                                                        ? "bg-green/10 text-green"
                                                        : project.lastRunStatus === "fail" || project.lastRunStatus === "error"
                                                            ? "bg-red/10 text-red"
                                                            : "bg-amber/10 text-amber"
                                                    }`}
                                            >
                                                {project.lastRunStatus}
                                            </span>
                                        )}
                                    </div>

                                    {/* Progress Bar */}
                                    <div className="mt-4">
                                        <div className="flex items-center justify-between mb-1.5">
                                            <span className="text-xs font-medium text-text-muted">Progress</span>
                                            <span className="text-xs font-bold text-navy">
                                                {(project.stats?.percentageSolved ?? 0).toFixed(2)}%
                                            </span>
                                        </div>
                                        <div className="h-2 w-full bg-surface rounded-full overflow-hidden">
                                            <div
                                                className={`h-full transition-all duration-500 rounded-full ${
                                                    (project.stats?.percentageSolved || 0) >= 100 
                                                        ? "bg-green" 
                                                        : (project.stats?.percentageSolved || 0) > 50 
                                                            ? "bg-blue" 
                                                            : "bg-amber"
                                                }`}
                                                style={{ width: `${project.stats?.percentageSolved || 0}%` }}
                                            />
                                        </div>
                                    </div>

                                    {/* Stats Grid */}
                                    <div className="grid grid-cols-3 gap-2 mt-5 pt-4 border-t border-border/50">
                                        <div className="text-center border-r border-border/50">
                                            <p className="text-xs font-bold text-red">{project.stats?.critical || 0}</p>
                                            <p className="text-[10px] text-text-muted uppercase font-medium mt-0.5">Critical</p>
                                        </div>
                                        <div className="text-center border-r border-border/50">
                                            <p className="text-xs font-bold text-amber">{project.stats?.warning || 0}</p>
                                            <p className="text-[10px] text-text-muted uppercase font-medium mt-0.5">Warnings</p>
                                        </div>
                                        <div className="text-center">
                                            <p className="text-xs font-bold text-blue">{project.stats?.manual || 0}</p>
                                            <p className="text-[10px] text-text-muted uppercase font-medium mt-0.5">Manual</p>
                                        </div>
                                    </div>

                                    <div className="mt-auto pt-5 flex items-center justify-between">
                                        <span className="text-[10px] text-text-muted italic">
                                            {project.viewports.length} viewports
                                        </span>
                                        <a
                                            href={`/projects/${project._id}`}
                                            className="text-xs font-bold text-blue hover:underline flex items-center gap-1"
                                        >
                                            View Details
                                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                            </svg>
                                        </a>
                                    </div>
                                </div>
                            ))}
                        </div>
                        ) : (
                            <div className="bg-white rounded-xl border border-border overflow-hidden">
                                <table className="w-full text-left">
                                    <thead className="bg-surface-dark border-b border-border">
                                        <tr>
                                            <th className="px-5 py-3 text-xs font-semibold text-gray-300 uppercase">Project</th>
                                            <th className="px-5 py-3 text-xs font-semibold text-gray-300 uppercase">Status</th>
                                            <th className="px-5 py-3 text-xs font-semibold text-gray-300 uppercase w-1/3">Progress</th>
                                            <th className="px-5 py-3 text-xs font-semibold text-gray-300 uppercase text-center">Issues</th>
                                            <th className="px-5 py-3 text-xs font-semibold text-gray-300 uppercase text-right">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border">
                                        {filteredProjects.map((project) => (
                                            <tr key={project._id} className="hover:bg-surface-hover/50 transition-colors">
                                                <td className="px-5 py-4">
                                                    <h3 className="font-bold text-navy text-sm">{project.name}</h3>
                                                    <p className="text-xs text-text-muted mt-0.5 truncate max-w-[200px]">{project.url}</p>
                                                </td>
                                                <td className="px-5 py-4">
                                                    {project.lastRunStatus && (
                                                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${project.lastRunStatus === "pass" ? "bg-green/10 text-green" : project.lastRunStatus === "fail" || project.lastRunStatus === "error" ? "bg-red/10 text-red" : "bg-amber/10 text-amber"}`}>
                                                            {project.lastRunStatus}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-5 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="flex-1 h-2 bg-surface rounded-full overflow-hidden">
                                                            <div
                                                                className={`h-full transition-all duration-500 rounded-full ${(project.stats?.percentageSolved || 0) >= 100 ? "bg-green" : (project.stats?.percentageSolved || 0) > 50 ? "bg-blue" : "bg-amber"}`}
                                                                style={{ width: `${project.stats?.percentageSolved || 0}%` }}
                                                            />
                                                        </div>
                                                        <span className="text-xs font-bold text-navy w-12 text-right">
                                                            {(project.stats?.percentageSolved ?? 0).toFixed(0)}%
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-5 py-4">
                                                    <div className="flex items-center justify-center gap-4 text-xs font-medium">
                                                        <div className="flex items-center gap-1.5" title="Critical">
                                                            <div className="w-2 h-2 rounded-full bg-red"></div>
                                                            <span className="text-navy">{project.stats?.critical || 0}</span>
                                                            <span className="text-text-muted text-[10px] uppercase tracking-wider ml-0.5">Critical</span>
                                                        </div>
                                                        <div className="flex items-center gap-1.5" title="Warnings">
                                                            <div className="w-2 h-2 rounded-full bg-amber"></div>
                                                            <span className="text-navy">{project.stats?.warning || 0}</span>
                                                            <span className="text-text-muted text-[10px] uppercase tracking-wider ml-0.5">Warnings</span>
                                                        </div>
                                                        <div className="flex items-center gap-1.5" title="Manual">
                                                            <div className="w-2 h-2 rounded-full bg-blue"></div>
                                                            <span className="text-navy">{project.stats?.manual || 0}</span>
                                                            <span className="text-text-muted text-[10px] uppercase tracking-wider ml-0.5">Manual</span>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-5 py-4 text-right">
                                                    <a
                                                        href={`/projects/${project._id}`}
                                                        className="inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-bold text-blue hover:text-white bg-blue/10 hover:bg-blue border border-transparent hover:border-blue rounded-md transition-colors"
                                                    >
                                                        Review
                                                    </a>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
