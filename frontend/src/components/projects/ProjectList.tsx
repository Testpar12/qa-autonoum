import { useState } from "react";
import type { Project } from "../../types";
import { ProjectCard } from "./ProjectCard";
import { NewProjectForm } from "./NewProjectForm";

interface ProjectListProps {
    projects: Project[];
    loading: boolean;
    onSelect: (project: Project) => void;
    onCreateProject: (data: Partial<Project>) => Promise<Project>;
    onArchiveProject: (id: string) => Promise<void>;
}

export function ProjectList({
    projects,
    loading,
    onSelect,
    onCreateProject,
    onArchiveProject,
}: ProjectListProps) {
    const [showForm, setShowForm] = useState(false);
    const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

    if (loading) {
        return (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3].map((i) => (
                    <div
                        key={i}
                        className="bg-white rounded-xl border border-border p-5 animate-pulse"
                    >
                        <div className="h-5 bg-surface rounded w-3/4" />
                        <div className="h-4 bg-surface rounded w-full mt-2" />
                        <div className="h-8 bg-surface rounded w-1/2 mt-4" />
                    </div>
                ))}
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <p className="text-sm text-text-muted">
                    {projects.length} active project{projects.length !== 1 ? "s" : ""}
                </p>
                
                <div className="flex items-center gap-4">
                    {/* View Toggle */}
                    {!showForm && projects.length > 0 && (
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
                    )}

                    {!showForm && (
                        <button
                            onClick={() => setShowForm(true)}
                            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue rounded-lg hover:bg-blue-dark transition-all"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                            </svg>
                            New Project
                        </button>
                    )}
                </div>
            </div>

            {showForm && (
                <NewProjectForm
                    onSubmit={async (data) => {
                        await onCreateProject(data);
                        setShowForm(false);
                    }}
                    onCancel={() => setShowForm(false)}
                />
            )}

            {projects.length === 0 && !showForm ? (
                <div className="text-center py-16">
                    <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-blue/5 flex items-center justify-center">
                        <svg className="w-8 h-8 text-blue" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                        </svg>
                    </div>
                    <h3 className="font-semibold text-navy">No projects yet</h3>
                    <p className="text-sm text-text-muted mt-1">
                        Create your first project to start automated QA testing.
                    </p>
                    <button
                        onClick={() => setShowForm(true)}
                        className="mt-4 px-4 py-2 text-sm font-medium text-white bg-blue rounded-lg hover:bg-blue-dark transition-all"
                    >
                        Create First Project
                    </button>
                </div>
            ) : viewMode === "grid" ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {projects.map((project) => (
                        <ProjectCard
                            key={project._id}
                            project={project}
                            onSelect={onSelect}
                            onArchive={onArchiveProject}
                        />
                    ))}
                </div>
            ) : (
                <div className="bg-white rounded-xl border border-border overflow-hidden">
                    <table className="w-full text-left">
                        <thead className="bg-surface-dark border-b border-border">
                            <tr>
                                <th className="px-5 py-3 text-xs font-semibold text-gray-300 uppercase">Project</th>
                                <th className="px-5 py-3 text-xs font-semibold text-gray-300 uppercase">Stats</th>
                                <th className="px-5 py-3 text-xs font-semibold text-gray-300 uppercase w-1/4">Progress</th>
                                <th className="px-5 py-3 text-xs font-semibold text-gray-300 uppercase">Details</th>
                                <th className="px-5 py-3 text-xs font-semibold text-gray-300 uppercase text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {projects.map((project) => (
                                <tr 
                                    key={project._id} 
                                    className="hover:bg-surface-hover/50 transition-colors cursor-pointer group"
                                    onClick={() => onSelect(project)}
                                >
                                    <td className="px-5 py-4">
                                        <h3 className="font-bold text-navy text-sm group-hover:text-blue transition-colors">{project.name}</h3>
                                        <p className="text-xs text-text-muted mt-0.5 truncate max-w-[250px]">{project.url}</p>
                                    </td>
                                    
                                    <td className="px-5 py-4">
                                        <div className="flex flex-wrap gap-2 items-center">
                                            {(project.stats?.critical ?? 0) > 0 && (
                                                <span className="flex items-center gap-1 text-[10px] font-bold text-red uppercase tracking-wider bg-red/5 px-2 py-0.5 rounded border border-red/10">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-red animate-pulse" />
                                                    {project.stats?.critical} Critical
                                                </span>
                                            )}
                                            {(project.stats?.manual ?? 0) > 0 && (
                                                <span className="text-[10px] font-bold text-blue uppercase tracking-wider bg-blue/5 px-2 py-0.5 rounded border border-blue/10">
                                                    🧑‍💻 {project.stats?.manual} Manual
                                                </span>
                                            )}
                                            {project.stats?.responsiveScore !== undefined && (
                                                <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
                                                    project.stats.responsiveScore >= 90 ? 'bg-green/10 text-green border-green/20' : 'bg-amber/10 text-amber border-amber/20'
                                                }`} title="Responsiveness Score (0-100)">
                                                    📱 {project.stats?.responsiveScore}% RESP
                                                </span>
                                            )}
                                            {(!project.stats || ((project.stats?.critical ?? 0) === 0 && (project.stats?.manual ?? 0) === 0 && project.stats?.responsiveScore === undefined)) && (
                                                <span className="text-xs text-text-muted italic">—</span>
                                            )}
                                        </div>
                                    </td>

                                    <td className="px-5 py-4">
                                        {project.stats ? (
                                            <div className="w-full">
                                                <div className="flex items-center justify-between text-[10px] mb-1">
                                                    <span className="font-bold text-navy">{Math.round(project.stats.percentageSolved)}%</span>
                                                    <span className="text-text-muted font-medium">{project.stats.solved}/{project.stats.total} Issues</span>
                                                </div>
                                                <div className="h-1.5 w-full bg-surface rounded-full overflow-hidden">
                                                    <div
                                                        className={`h-full transition-all duration-500 rounded-full ${project.stats.percentageSolved === 100 ? "bg-green" : project.stats.percentageSolved > 50 ? "bg-blue" : "bg-amber"}`}
                                                        style={{ width: `${project.stats.percentageSolved}%` }}
                                                    />
                                                </div>
                                            </div>
                                        ) : (
                                            <span className="text-xs text-text-muted italic">No stats</span>
                                        )}
                                    </td>

                                    <td className="px-5 py-4">
                                        <div className="flex items-center gap-3">
                                            <span className="text-[10px] text-text-muted uppercase font-medium">{project.pages?.length || 0} Pages</span>
                                            <span className="text-[10px] text-text-muted uppercase font-medium">{project.viewports?.length || 0} Views</span>
                                        </div>
                                    </td>

                                    <td className="px-5 py-4 text-right">
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onArchiveProject(project._id);
                                            }}
                                            className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-red/5 text-text-muted hover:text-red transition-all inline-flex"
                                            title="Archive project"
                                        >
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                            </svg>
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
