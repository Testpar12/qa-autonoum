import { useState } from 'react';
import { PageManager } from '../pages/PageManager';
import { BaselineUploader } from '../baselines/BaselineUploader';
import { Globe, Image, LayoutGrid } from 'lucide-react';
import type { Project, ViewportConfig, PageConfig } from '../../types';

interface SidebarSetupProps {
    project: Project;
    selectedPage: string;
    onSelectPage: (path: string) => void;
    onPagesUpdated: (pages: PageConfig[]) => void;
    onUpdateViewports: (viewports: ViewportConfig[]) => Promise<void>;
    onOpenMatrix: () => void;
    canManage: boolean;
}

export function SidebarSetup({ 
    project, 
    selectedPage, 
    onSelectPage, 
    onPagesUpdated, 
    onUpdateViewports,
    onOpenMatrix,
    canManage 
}: SidebarSetupProps) {
    const [activeTab, setActiveTab] = useState<'pages' | 'baselines'>('pages');

    return (
        <div className="bg-white rounded-xl border border-border overflow-hidden shadow-sm flex flex-col">
            {/* Tab Header */}
            <div className="flex border-b border-border bg-surface-dark/20 h-10">
                <button 
                    onClick={() => setActiveTab('pages')}
                    className={`flex-1 flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest transition-all ${
                        activeTab === 'pages' 
                        ? 'bg-white text-blue border-b-2 border-blue' 
                        : 'text-text-muted hover:text-navy hover:bg-white/50'
                    }`}
                >
                    <Globe className="w-3 h-3" />
                    Pages
                </button>
                <button 
                    onClick={() => setActiveTab('baselines')}
                    className={`flex-1 flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest transition-all ${
                        activeTab === 'baselines' 
                        ? 'bg-white text-blue border-b-2 border-blue' 
                        : 'text-text-muted hover:text-navy hover:bg-white/50'
                    }`}
                >
                    <Image className="w-3 h-3" />
                    Baselines
                </button>
                <button 
                    onClick={onOpenMatrix}
                    className="px-3 flex items-center justify-center text-text-muted hover:text-blue hover:bg-white/50 transition-all border-l border-border"
                    title="Open Global Matrix"
                >
                    <LayoutGrid className="w-3.5 h-3.5" />
                </button>
            </div>

            {/* Tab Content */}
            <div className="flex-1">
                {activeTab === 'pages' ? (
                    <PageManager 
                        projectId={project._id}
                        pages={project.pages || []}
                        selectedPage={selectedPage}
                        onSelectPage={onSelectPage}
                        onPagesUpdated={onPagesUpdated}
                        onOpenMatrix={onOpenMatrix}
                        isCompact={true}
                    />
                ) : (
                    <div className="animate-in fade-in duration-200">
                        <BaselineUploader 
                            projectId={project._id}
                            viewports={project.viewports}
                            onUpdateViewports={onUpdateViewports}
                            pagePath={selectedPage}
                            canEdit={canManage}
                        />
                    </div>
                )}
            </div>
        </div>
    );
}
