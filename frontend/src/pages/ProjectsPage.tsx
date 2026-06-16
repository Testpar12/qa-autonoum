import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Header } from "../components/layout/Header";
import { ProjectList } from "../components/projects/ProjectList";
import { useProjects } from "../hooks/useProjects";

export function ProjectsPage() {
    const { projects, loading, createProject, archiveProject } = useProjects();
    const navigate = useNavigate();
    const [searchQuery, setSearchQuery] = useState("");

    const filteredProjects = projects.filter((p) =>
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.url.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div>
            <Header
                title="Projects"
                subtitle="Manage your QA testing projects"
            />
            <div className="p-8">
                <div className="mb-6 max-w-md">
                    <div className="relative">
                        <input
                            type="text"
                            placeholder="Search projects..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 bg-white border border-border rounded-lg text-sm text-navy focus:outline-none focus:border-blue focus:ring-1 focus:ring-blue transition-all shadow-sm"
                        />
                        <svg className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                    </div>
                </div>
                <ProjectList
                    projects={filteredProjects}
                    loading={loading}
                    onSelect={(project) => navigate(`/projects/${project._id}`)}
                    onCreateProject={createProject}
                    onArchiveProject={archiveProject}
                />
            </div>
        </div>
    );
}
