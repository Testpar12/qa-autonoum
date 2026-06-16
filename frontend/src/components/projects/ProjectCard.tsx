import type { Project } from "../../types";
import { StatusIndicator } from "../common/StatusIndicator";
import { 
    Layout, 
    Monitor, 
    Globe,
    Trash2, 
    Zap,
    AlertCircle,
    ShoppingBag,
    BarChart3
} from 'lucide-react';

interface ProjectCardProps {
    project: Project;
    onSelect: (project: Project) => void;
    onArchive: (id: string) => void;
}

export function ProjectCard({ project, onSelect, onArchive }: ProjectCardProps) {
    return (
        <div
            className="bg-white rounded-2xl border border-border p-6 hover:shadow-xl hover:border-blue/30 transition-all cursor-pointer group relative overflow-hidden hover:-translate-y-1"
            onClick={() => onSelect(project)}
        >
            {/* Background Accent */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-blue/5 rounded-full -mr-16 -mt-16 transition-transform group-hover:scale-110" />

            <div className="flex items-start justify-between relative z-10">
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-bold text-navy text-lg truncate group-hover:text-blue transition-colors">
                            {project.name}
                        </h3>
                        {project.platform === "shopify" && (
                            <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-blue/10 text-blue text-[9px] font-black uppercase tracking-widest border border-blue/20">
                                <ShoppingBag className="w-2.5 h-2.5" />
                                Store
                            </div>
                        )}
                    </div>
                    <p className="text-xs text-text-muted flex items-center gap-1.5 opacity-70 group-hover:opacity-100 transition-opacity">
                        <Globe className="w-3 h-3" />
                        {project.url}
                    </p>
                </div>
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        onArchive(project._id);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-2 rounded-xl hover:bg-red-50 text-text-muted hover:text-red transition-all"
                    title="Archive project"
                >
                    <Trash2 className="w-4 h-4" />
                </button>
            </div>

            {/* Progress Section */}
            {project.stats && (
                <div className="mt-6 space-y-4 relative z-10">
                    <div className="flex items-end justify-between">
                        <div>
                            <div className="text-[10px] text-text-muted uppercase font-black tracking-widest mb-1">Health Score</div>
                            <div className={`text-2xl font-black ${
                                (project.stats.percentageSolved || 0) === 100 
                                    ? "text-green" 
                                    : (project.stats.percentageSolved || 0) > 80 
                                        ? "text-blue" 
                                        : "text-amber"
                            }`}>
                                {project.stats.percentageSolved || 0}%
                            </div>
                        </div>
                        <div className="text-right">
                            <div className="text-[10px] text-text-muted uppercase font-black tracking-widest mb-1">Stability</div>
                            <div className="flex items-center gap-1.5 font-bold text-navy text-sm">
                                <BarChart3 className="w-3.5 h-3.5 text-blue" />
                                {project.stats.solved || 0}/{project.stats.total || 0} Issues
                            </div>
                        </div>
                    </div>

                    {/* Simple reliable progress bar */}
                    <div className="h-2 w-full bg-surface rounded-full overflow-hidden shadow-inner">
                        <div 
                            className={`h-full rounded-full transition-all duration-1000 ${
                                (project.stats.percentageSolved || 0) === 100 
                                    ? "bg-green" 
                                    : (project.stats.percentageSolved || 0) > 50 
                                        ? "bg-blue" 
                                        : "bg-amber"
                            }`}
                            style={{ width: `${project.stats.percentageSolved || 0}%` }}
                        />
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                        {project.stats.critical > 0 && (
                            <span className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-red/5 text-[9px] font-black text-red uppercase tracking-widest border border-red/10">
                                <AlertCircle className="w-2.5 h-2.5" />
                                {project.stats.critical} High Priority
                            </span>
                        )}
                        {project.stats.responsiveScore !== undefined && (
                            <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-lg border cursor-help ${
                                project.stats.responsiveScore >= 90 
                                    ? 'bg-green/5 text-green border-green/10' 
                                    : 'bg-amber/5 text-amber border-amber/10'
                            }`} title="Responsiveness Score (0-100)">
                                <Monitor className="w-2.5 h-2.5 inline mr-1" />
                                {project.stats.responsiveScore}% RESP
                            </span>
                        )}
                    </div>
                </div>
            )}

            {/* Footer */}
            <div className="flex items-center justify-between mt-6 pt-4 border-t border-border relative z-10">
                <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1 px-1.5 py-1 rounded-md bg-surface-dark/10 group-hover:bg-blue/5 transition-colors">
                        <Layout className="w-3 h-3 text-text-muted" />
                        <span className="text-[10px] font-bold text-navy">
                            {project.pages?.length || 0}
                        </span>
                    </div>
                    <div className="flex items-center gap-1 px-1.5 py-1 rounded-md bg-surface-dark/10 group-hover:bg-blue/5 transition-colors">
                        <Monitor className="w-3 h-3 text-text-muted" />
                        <span className="text-[10px] font-bold text-navy">
                            {project.viewports.length}
                        </span>
                    </div>
                </div>
                {project.lastRunStatus ? (
                    <StatusIndicator status={project.lastRunStatus} />
                ) : (
                    <div className="flex items-center gap-1 text-[10px] text-text-muted font-bold uppercase tracking-widest">
                        <Zap className="w-3 h-3" />
                        New Project
                    </div>
                )}
            </div>
        </div>
    );
}
