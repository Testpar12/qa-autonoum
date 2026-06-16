import React, { useState } from "react";
import { Shield, Eye, EyeOff, Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { motion } from "framer-motion";

export function Login() {
    const { login } = useAuth();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError("");
        try {
            await login({ email, password });
        } catch (err: any) {
            setError(err.response?.data?.error || err.message || "Credential verification failed");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen w-full flex items-center justify-center bg-navy p-6 font-sans">
            <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="w-full max-w-md"
            >
                <div className="bg-white rounded-3xl p-8 shadow-premium border border-white/10 overflow-hidden relative">
                    <div className="absolute top-0 right-0 p-4 opacity-5">
                       <Shield size={120} />
                    </div>
                    
                    <div className="flex flex-col items-center mb-8">
                        <div className="w-16 h-16 bg-navy rounded-2xl flex items-center justify-center text-white shadow-xl mb-4">
                            <Shield size={32} />
                        </div>
                        <h1 className="text-2xl font-black text-navy uppercase tracking-tighter">Sentinel</h1>
                        <p className="text-xs font-bold text-blue tracking-[0.2em] uppercase opacity-60">Desktop Portal</p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Identity (Email)</label>
                            <input 
                                type="email"
                                required
                                value={email}
                                onChange={e => setEmail(e.target.value)}
                                className="w-full px-5 py-4 bg-surface rounded-2xl border border-border focus:border-blue outline-none text-navy font-medium transition-all"
                                placeholder="name@company.com"
                            />
                        </div>

                        <div className="space-y-1.5 relative">
                            <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Access Key (Password)</label>
                            <div className="relative">
                                <input 
                                    type={showPassword ? "text" : "password"}
                                    required
                                    value={password}
                                    onChange={e => setPassword(e.target.value)}
                                    className="w-full px-5 py-4 bg-surface rounded-2xl border border-border focus:border-blue outline-none text-navy font-medium transition-all pr-12"
                                    placeholder="••••••••"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-4 top-1/2 -translate-y-1/2 text-text-muted hover:text-navy transition-colors"
                                >
                                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                                </button>
                            </div>
                        </div>

                        {error && (
                            <motion.div 
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                className="p-4 bg-red/10 border border-red/20 rounded-2xl text-[11px] font-bold text-red uppercase tracking-wider text-center"
                            >
                                Security Alert: {error}
                            </motion.div>
                        )}

                        <button 
                            type="submit"
                            disabled={loading}
                            className="w-full py-5 bg-navy text-white rounded-2xl font-black text-sm uppercase tracking-[0.2em] shadow-premium hover:-translate-y-1 active:translate-y-0 transition-all disabled:opacity-50 flex items-center justify-center gap-3"
                        >
                            {loading ? <Loader2 className="animate-spin" /> : "Authorize Entry"}
                        </button>
                    </form>

                    <p className="text-center text-[10px] font-bold text-text-muted uppercase tracking-widest mt-8">
                        Authorized Personnel Only • IP: 127.0.0.1
                    </p>
                </div>
            </motion.div>
        </div>
    );
}
