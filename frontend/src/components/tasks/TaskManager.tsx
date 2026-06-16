import { useState, useEffect } from "react";
import { tasksApi } from "../../services/api";
import type { Task } from "../../types";

interface TaskManagerProps {
    projectId: string;
    canManage: boolean;
}

export function TaskManager({ projectId, canManage }: TaskManagerProps) {
    const [tasks, setTasks] = useState<Task[]>([]);
    const [loading, setLoading] = useState(false);
    const [newTaskName, setNewTaskName] = useState("");
    const [newTaskDesc, setNewTaskDesc] = useState("");
    const [isCreating, setIsCreating] = useState(false);

    useEffect(() => {
        loadTasks();
    }, [projectId]);

    const loadTasks = async () => {
        setLoading(true);
        try {
            const data = await tasksApi.listForProject(projectId);
            setTasks(data);
        } catch (e) {
            console.error("Failed to load tasks:", e);
        } finally {
            setLoading(false);
        }
    };

    const handleCreateTask = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newTaskName.trim()) return;

        try {
            await tasksApi.create({
                projectId,
                name: newTaskName,
                description: newTaskDesc,
                status: "draft",
            });
            setNewTaskName("");
            setNewTaskDesc("");
            setIsCreating(false);
            loadTasks();
        } catch (e) {
            console.error("Failed to create task:", e);
        }
    };

    const handleMarkReady = async (taskId: string) => {
        try {
            await tasksApi.markReady(taskId);
            loadTasks();
        } catch (e) {
            console.error("Failed to mark task ready:", e);
        }
    };

    return (
        <div className="bg-white rounded-xl border border-border overflow-hidden shadow-sm">
            <div className="p-4 border-b border-border bg-gray-50/50 flex items-center justify-between">
                <div>
                    <h3 className="font-bold text-navy text-sm uppercase tracking-tight">Manual QA Tasks</h3>
                    <p className="text-[10px] text-text-muted mt-0.5 font-medium uppercase tracking-widest">Requirement Backlog</p>
                </div>
                {canManage && !isCreating && (
                    <button 
                        onClick={() => setIsCreating(true)}
                        className="text-[10px] font-black text-blue hover:text-blue-dark uppercase tracking-widest p-1.5 hover:bg-blue/5 rounded-lg transition-all"
                    >
                        + NEW
                    </button>
                )}
            </div>

            <div className="p-4 space-y-4">
                {isCreating && (
                    <form onSubmit={handleCreateTask} className="space-y-3 bg-blue/5 p-3 rounded-xl border border-blue/10 animate-in fade-in slide-in-from-top-2 duration-300">
                        <input
                            type="text"
                            placeholder="Task Name (e.g. Test Checkout)"
                            value={newTaskName}
                            onChange={(e) => setNewTaskName(e.target.value)}
                            className="w-full bg-white border border-border rounded-lg px-3 py-2 text-xs focus:border-blue outline-none shadow-sm"
                            autoFocus
                        />
                        <textarea
                            placeholder="Instructions..."
                            value={newTaskDesc}
                            onChange={(e) => setNewTaskDesc(e.target.value)}
                            className="w-full bg-white border border-border rounded-lg px-3 py-2 text-xs focus:border-blue outline-none shadow-sm resize-none"
                            rows={2}
                        />
                        <div className="flex justify-end gap-2">
                            <button 
                                type="button"
                                onClick={() => setIsCreating(false)}
                                className="px-3 py-1.5 text-[10px] font-bold text-text-muted hover:text-navy uppercase tracking-widest"
                            >
                                Cancel
                            </button>
                            <button 
                                type="submit"
                                disabled={!newTaskName.trim()}
                                className="px-4 py-1.5 bg-blue text-white text-[10px] font-black rounded-lg hover:bg-blue-dark disabled:opacity-50 uppercase tracking-widest shadow-sm shadow-blue/20"
                            >
                                Create
                            </button>
                        </div>
                    </form>
                )}

                <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1 custom-scrollbar">
                    {loading && tasks.length === 0 ? (
                        <div className="py-8 text-center animate-pulse">
                            <div className="h-4 w-24 bg-gray-200 rounded mx-auto mb-2"></div>
                            <div className="h-3 w-32 bg-gray-100 rounded mx-auto"></div>
                        </div>
                    ) : tasks.length === 0 ? (
                        <div className="py-8 text-center">
                            <div className="text-xl mb-2 opacity-30">📋</div>
                            <p className="text-[11px] font-bold text-text-muted uppercase tracking-widest leading-loose">No requirements<br/>defined yet</p>
                        </div>
                    ) : (
                        tasks.map((task) => (
                            <div key={task._id} className="p-3 bg-white border border-border rounded-xl hover:border-blue/30 transition-all group shadow-sm">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className={`w-1.5 h-1.5 rounded-full ${
                                                task.status === 'ready_for_qa' ? 'bg-green-500 animate-pulse' :
                                                task.status === 'completed' ? 'bg-blue' : 'bg-gray-300'
                                            }`} />
                                            <h4 className="font-black text-navy text-[11px] uppercase tracking-wide truncate">{task.name}</h4>
                                        </div>
                                        <p className="text-[10px] text-text-muted line-clamp-2 leading-relaxed">{task.description}</p>
                                    </div>
                                </div>
                                
                                {task.status === 'draft' && canManage && (
                                    <button 
                                        onClick={() => handleMarkReady(task._id)}
                                        className="mt-3 w-full py-1.5 bg-gray-50 hover:bg-green-50 text-[9px] font-black text-gray-500 hover:text-green-700 uppercase tracking-widest rounded-lg border border-border hover:border-green-200 transition-all"
                                    >
                                        Publish to QA
                                    </button>
                                )}
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}
