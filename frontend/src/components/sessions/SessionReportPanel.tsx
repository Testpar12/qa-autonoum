import type { TestSession, Task } from "../../types";
import { 
    Clock, 
    CheckCircle2, 
    Monitor, 
    Activity
} from "lucide-react";
import { motion } from "framer-motion";

interface SessionReportPanelProps {
    sessions: TestSession[];
    tasks: Task[];
}

export function SessionReportPanel({ sessions, tasks }: SessionReportPanelProps) {
    const hasSessions = sessions && sessions.length > 0;

    return (
        <div className="bg-white rounded-xl border border-border overflow-hidden">
            <div className="p-5 border-b border-border bg-gray-50/50 flex items-center justify-between">
                <div>
                    <h3 className="font-bold text-navy flex items-center gap-2">
                        <Activity size={18} className="text-blue" />
                        QA Session History
                    </h3>
                    <p className="text-[11px] text-text-muted font-medium">Detailed logs of manual testing sessions and page coverage.</p>
                </div>
            </div>

            <div className={hasSessions ? "divide-y divide-border" : "p-10 text-center"}>
                {hasSessions ? (
                    sessions.map((session, idx) => {
                        const task = tasks.find(t => t._id === session.taskId);
                        
                        return (
                            <motion.div 
                                key={session._id}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: idx * 0.1 }}
                            >
                                <div className="p-4 hover:bg-gray-50 transition-colors group">
                                    <div className="flex items-start justify-between gap-4">
                                        <div className="space-y-1 min-w-0 flex-1">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest ${
                                                    session.status === 'approved' ? 'bg-green-100 text-green-700' : 'bg-blue/10 text-blue'
                                                }`}>
                                                    {session.status}
                                                </span>
                                                <h4 className="font-bold text-navy text-sm truncate">
                                                    {task ? task.name : 'Ad-hoc Testing'}
                                                </h4>
                                            </div>
                                            
                                            <div className="flex items-center gap-3 text-[10px] text-text-muted font-bold uppercase tracking-tight">
                                                <div className="flex items-center gap-1">
                                                    <Monitor size={12} />
                                                    {session.browserType}
                                                </div>
                                                <div className="flex items-center gap-1">
                                                    <Clock size={12} />
                                                    {new Date(session.startTime).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="text-right shrink-0">
                                            <div className="text-xl font-black text-navy leading-none">
                                                {session.coverage.percentage}%
                                            </div>
                                            <div className="text-[9px] font-black text-text-muted uppercase tracking-widest mt-1">
                                                Coverage
                                            </div>
                                        </div>
                                    </div>

                                    {session.coverage.visitedUrls.length > 0 ? (
                                        <div className="mt-4 pt-4 border-t border-dashed border-border/60">
                                            <h5 className="text-[10px] font-black uppercase text-blue tracking-widest mb-2">Verified URLs</h5>
                                            <div className="space-y-1">
                                                {session.coverage.visitedUrls.slice(0, 3).map((url: string, i: number) => (
                                                    <div key={i} className="flex items-center justify-between text-[11px] font-medium text-text-muted">
                                                        <span className="truncate max-w-[200px]">{url}</span>
                                                        <CheckCircle2 size={12} className="text-green-500" />
                                                    </div>
                                                ))}
                                                {session.coverage.visitedUrls.length > 3 && (
                                                    <div className="text-[10px] text-text-muted font-bold mt-1 text-center">
                                                        + {session.coverage.visitedUrls.length - 3} more pages
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    ) : null}
                                </div>
                            </motion.div>
                        );
                    })
                ) : (
                    <div className="space-y-2">
                        <Activity size={24} className="mx-auto text-gray-200 mb-2" />
                        <p className="text-[11px] font-bold text-text-muted uppercase tracking-widest leading-tight">No Sessions Recorded</p>
                        <p className="text-[10px] text-gray-400 font-medium">Use the Desktop app to start your first manual QA session.</p>
                    </div>
                )}
            </div>
        </div>
    );
}
