import { Settings as SettingsIcon, Shield, Server } from "lucide-react";
import { useAuth } from "../../context/AuthContext";

export default function SettingsPage() {
    const { user } = useAuth();

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
            <header>
                <div className="flex items-center gap-2.5 mb-1">
                    <SettingsIcon size={20} className="text-blue" />
                    <h2 className="text-xl font-bold text-navy uppercase tracking-tight">Settings</h2>
                </div>
                <p className="text-text-muted text-xs font-medium">Manage your local account and node configuration.</p>
            </header>

            <div className="max-w-2xl space-y-6">
                <div className="bg-white rounded-2xl border border-border overflow-hidden shadow-soft p-6">
                    <div className="flex items-center gap-3 mb-6">
                        <Shield size={18} className="text-blue" />
                        <h3 className="font-bold text-navy">Account Details</h3>
                    </div>
                    
                    <div className="space-y-5">
                        <div className="flex justify-between items-center group">
                            <span className="text-xs font-semibold text-text-muted uppercase tracking-widest">Name</span>
                            <span className="text-sm font-bold text-navy">{user?.name}</span>
                        </div>
                        <div className="flex justify-between items-center group">
                            <span className="text-xs font-semibold text-text-muted uppercase tracking-widest">Email</span>
                            <span className="text-sm font-bold text-navy">{user?.email}</span>
                        </div>
                        <div className="flex justify-between items-center group">
                            <span className="text-xs font-semibold text-text-muted uppercase tracking-widest">Role</span>
                            <span className="px-2 py-0.5 bg-blue/10 text-blue rounded text-[10px] font-black tracking-widest uppercase border border-blue/20">
                                {user?.role.replace('_', ' ')}
                            </span>
                        </div>
                    </div>
                </div>

                <div className="bg-white rounded-2xl border border-border overflow-hidden shadow-soft p-6">
                    <div className="flex items-center gap-3 mb-6">
                        <Server size={18} className="text-blue" />
                        <h3 className="font-bold text-navy">Connectivity</h3>
                    </div>
                    
                    <div className="space-y-5">
                        <div className="flex justify-between items-center group">
                            <span className="text-xs font-semibold text-text-muted uppercase tracking-widest">Central Node</span>
                            <span className="text-sm font-bold text-navy">api.sentinel-qa.com</span>
                        </div>
                        <div className="flex justify-between items-center group">
                            <span className="text-xs font-semibold text-text-muted uppercase tracking-widest">Status</span>
                            <div className="flex items-center gap-2 text-sm font-bold text-green-600">
                                <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
                                Connected
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
