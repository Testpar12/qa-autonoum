import { useState, useEffect } from 'react';
import { 
    Users, 
    Mail, 
    Clock, 
    Search,
    Loader2,
    AlertCircle,
    BadgeCheck
} from 'lucide-react';
import { motion } from 'framer-motion';
import { usersApi } from '../../services/api';
import type { User } from '../../types';

export const TeamPage = () => {
    const [team, setTeam] = useState<User[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);

    useEffect(() => {
        loadTeam();
    }, []);

    const loadTeam = async () => {
        try {
            const data = await usersApi.list();
            setTeam(data || []);
        } catch (err) {
            console.error("Failed to load team data", err);
        } finally {
            setLoading(false);
        }
    };

    const handleRoleUpdate = async (userId: string, newRole: string) => {
        setUpdatingUserId(userId);
        try {
            await usersApi.updateRole(userId, newRole);
            await loadTeam();
        } catch (err) {
            console.error("Failed to update role", err);
            alert("Failed to update user role. Permissions check failed.");
        } finally {
            setUpdatingUserId(null);
        }
    };

    const filteredTeam = team.filter(u => 
        u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.email.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const getRoleColor = (role: string) => {
        switch(role) {
            case 'system_admin': return 'bg-red-50 text-red-600 border-red-100';
            case 'pm': return 'bg-blue-50 text-blue-600 border-blue-100';
            case 'qa_tl':
            case 'developer_tl': return 'bg-amber-50 text-amber-600 border-amber-100';
            default: return 'bg-gray-50 text-gray-600 border-gray-100';
        }
    };

    const roles = ["system_admin", "pm", "developer_tl", "qa_tl", "developer", "qa"];

    return (
        <div className="space-y-8 pb-12">
            <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="space-y-1">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-navy text-white rounded-xl shadow-premium">
                            <Users size={20} />
                        </div>
                        <h2 className="text-2xl font-black text-navy uppercase tracking-tight">Team Management</h2>
                    </div>
                    <p className="text-text-muted text-sm font-medium">Manage permissions and roles for your QA and Development team.</p>
                </div>

                <div className="flex items-center gap-3">
                    <div className="relative group">
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted group-focus-within:text-blue transition-colors" />
                        <input 
                            type="text" 
                            placeholder="Find member..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="bg-white border border-border rounded-xl py-2.5 pl-10 pr-4 text-xs font-bold outline-none focus:border-blue shadow-sm w-64 transition-all"
                        />
                    </div>
                </div>
            </header>

            {loading ? (
                <div className="bg-white rounded-3xl border border-border p-32 flex flex-col items-center justify-center text-center space-y-4 shadow-soft">
                    <Loader2 size={40} className="animate-spin text-blue" />
                    <div className="space-y-1">
                        <h3 className="font-black text-navy uppercase tracking-widest text-xs">Syncing Directory</h3>
                        <p className="text-text-muted text-[10px] font-bold">Authenticating with Central Registry...</p>
                    </div>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-4">
                    {filteredTeam.map((member, idx) => (
                        <motion.div
                            key={member._id}
                            initial={{ opacity: 0, y: 15 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: idx * 0.05 }}
                            className="group bg-white rounded-2xl border border-border p-5 hover:border-blue hover:shadow-premium transition-all flex flex-col md:flex-row md:items-center justify-between gap-6"
                        >
                            <div className="flex items-center gap-5">
                                <div className="relative">
                                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-navy to-navy-light flex items-center justify-center text-white font-black text-xl shadow-lg group-hover:scale-105 transition-transform">
                                        {member.name.charAt(0).toUpperCase()}
                                    </div>
                                    <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-green-500 border-2 border-white rounded-full shadow-sm" />
                                </div>
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                        <h3 className="font-bold text-navy group-hover:text-blue transition-colors">{member.name}</h3>
                                        {member.role === 'system_admin' && <BadgeCheck size={14} className="text-blue" />}
                                    </div>
                                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                                        <div className="flex items-center gap-1.5 text-xs text-text-muted font-medium">
                                            <Mail size={12} className="opacity-50" />
                                            {member.email}
                                        </div>
                                        <span className="hidden sm:inline w-1 h-1 rounded-full bg-border" />
                                        <div className="flex items-center gap-1.5 text-xs text-text-muted font-medium">
                                            <Clock size={12} className="opacity-50" />
                                            Joined {new Date(member.createdAt!).toLocaleDateString()}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-4 bg-surface rounded-xl p-2 md:p-1">
                                <div className="flex flex-wrap gap-1 pr-4 border-r border-border/50 ml-2">
                                    <span className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest border ${getRoleColor(member.role)}`}>
                                        {member.role.replace('_', ' ')}
                                    </span>
                                </div>
                                
                                <div className="flex items-center gap-2 pr-2">
                                    <select 
                                        disabled={updatingUserId === member._id}
                                        onChange={(e) => handleRoleUpdate(member._id, e.target.value)}
                                        value={member.role}
                                        className="bg-transparent text-[10px] font-black uppercase tracking-widest text-navy outline-none cursor-pointer hover:text-blue transition-colors disabled:opacity-30"
                                    >
                                        {roles.map(r => (
                                            <option key={r} value={r}>{r.replace('_', ' ')}</option>
                                        ))}
                                    </select>
                                    {updatingUserId === member._id && <Loader2 size={12} className="animate-spin text-blue" />}
                                </div>
                            </div>
                        </motion.div>
                    ))}

                    {filteredTeam.length === 0 && (
                        <div className="p-20 text-center bg-white rounded-3xl border border-dashed border-border flex flex-col items-center">
                            <AlertCircle size={48} className="text-text-muted mb-4 opacity-20" />
                            <h3 className="font-black text-navy uppercase tracking-widest text-xs">No Members Found</h3>
                            <p className="text-text-muted text-[10px] font-bold mt-1">Try adjusting your search query filters.</p>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
