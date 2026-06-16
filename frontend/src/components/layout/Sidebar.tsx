import { NavLink, useNavigate } from "react-router-dom";
import { useState } from "react";
import { useAuth } from "../../context/AuthContext";

const navItems = [
    {
        to: "/",
        label: "Dashboard",
        icon: (
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
        ),
    },
    {
        to: "/projects",
        label: "Projects",
        icon: (
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
        ),
    },
    {
        to: "/team",
        label: "Team",
        icon: (
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
        ),
    },
];

// Shared collapsed state via localStorage so it persists across navigations
const STORAGE_KEY = "sidebar_collapsed";

export function Sidebar() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [collapsed, setCollapsed] = useState<boolean>(() => {
        try { return localStorage.getItem(STORAGE_KEY) === "true"; } catch { return false; }
    });

    const toggle = () => {
        setCollapsed(prev => {
            const next = !prev;
            try { localStorage.setItem(STORAGE_KEY, String(next)); } catch {}
            // Dispatch custom event so Shell can listen and adjust margin
            window.dispatchEvent(new CustomEvent("sidebar-toggle", { detail: next }));
            return next;
        });
    };

    const W = collapsed ? "w-[68px]" : "w-64";

    return (
        <aside
            className={`${W} bg-navy h-screen fixed left-0 top-0 flex flex-col z-30 border-r border-navy-lighter/30 transition-all duration-300 ease-in-out overflow-visible`}
        >
            {/* Floating toggle button — sits on right edge, always visible */}
            <button
                onClick={toggle}
                title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                className="absolute top-6 -right-3 z-40 w-6 h-6 flex items-center justify-center rounded-full bg-navy border border-navy-lighter/40 text-text-dark-muted hover:text-white hover:bg-blue hover:border-blue shadow-md transition-all duration-200"
            >
                <svg
                    className={`w-3 h-3 transition-transform duration-300 ${collapsed ? "rotate-180" : ""}`}
                    fill="none" stroke="currentColor" viewBox="0 0 24 24"
                >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                </svg>
            </button>

            {/* Logo */}
            <div className="p-4 border-b border-navy-lighter/30 flex items-center min-h-[72px] overflow-hidden">
                <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 bg-blue rounded-lg flex items-center justify-center shrink-0">
                        <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                        </svg>
                    </div>
                    {/* Text label — hidden when collapsed */}
                    <div className={`overflow-hidden transition-all duration-300 ${collapsed ? "w-0 opacity-0" : "w-auto opacity-100"}`}>
                        <h1 className="text-white font-bold text-lg leading-tight whitespace-nowrap">Sentinel</h1>
                        <p className="text-blue-light text-xs font-medium tracking-wider whitespace-nowrap">QA PLATFORM</p>
                    </div>
                </div>
            </div>

            {/* Navigation */}
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto overflow-x-hidden">
                {navItems.map((item) => (
                    <NavLink
                        key={item.to}
                        to={item.to}
                        title={collapsed ? item.label : undefined}
                        className={({ isActive }) =>
                            `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all group relative ${isActive
                                ? "bg-blue/10 text-blue-light"
                                : "text-text-dark-muted hover:text-white hover:bg-navy-lighter/50"
                            } ${collapsed ? "justify-center" : ""}`
                        }
                    >
                        {item.icon}

                        {/* Label — fades out when collapsed */}
                        <span className={`whitespace-nowrap overflow-hidden transition-all duration-300 ${collapsed ? "w-0 opacity-0" : "w-auto opacity-100"}`}>
                            {item.label}
                        </span>

                        {/* Tooltip on hover when collapsed */}
                        {collapsed && (
                            <span className="absolute left-full ml-3 px-2.5 py-1.5 bg-navy-lighter text-white text-xs font-medium rounded-md shadow-xl whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-150 z-50 border border-white/10">
                                {item.label}
                            </span>
                        )}
                    </NavLink>
                ))}
            </nav>

            {/* User Profile */}
            <div className="p-3 border-t border-navy-lighter/30 bg-navy-lighter/10">
                {/* Avatar row */}
                <div className={`flex items-center gap-3 mb-3 ${collapsed ? "justify-center" : ""}`}>
                    <div
                        className="w-9 h-9 rounded-full bg-blue-600 flex items-center justify-center text-white font-bold shrink-0 cursor-pointer"
                        title={collapsed ? (user?.name || "User") : undefined}
                    >
                        {user?.name?.charAt(0) || "U"}
                    </div>
                    <div className={`flex-1 min-w-0 overflow-hidden transition-all duration-300 ${collapsed ? "w-0 opacity-0" : "w-auto opacity-100"}`}>
                        <p className="text-sm font-medium text-white truncate">{user?.name}</p>
                        <p className="text-xs text-text-muted truncate capitalize">{user?.role?.replace("_", " ")}</p>
                    </div>
                </div>

                {/* Action buttons */}
                {collapsed ? (
                    <div className="flex flex-col items-center gap-2">
                        <button
                            onClick={() => navigate('/profile')}
                            title="Profile"
                            className="w-9 h-9 flex items-center justify-center rounded-md text-text-dark-muted hover:text-white hover:bg-navy-lighter/50 transition-colors"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                            </svg>
                        </button>
                        <button
                            onClick={() => logout()}
                            title="Sign Out"
                            className="w-9 h-9 flex items-center justify-center rounded-md text-red-400 hover:text-red-300 hover:bg-red-500/20 transition-colors"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                            </svg>
                        </button>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 gap-2">
                        <button
                            onClick={() => navigate('/profile')}
                            className="px-3 py-1.5 text-xs font-medium text-text-muted hover:text-white bg-navy-lighter/30 hover:bg-navy-lighter/50 rounded transition-colors text-center"
                        >
                            Profile
                        </button>
                        <button
                            onClick={() => logout()}
                            className="px-3 py-1.5 text-xs font-medium text-red-400 hover:text-red-300 bg-red-500/10 hover:bg-red-500/20 rounded transition-colors text-center"
                        >
                            Sign Out
                        </button>
                    </div>
                )}
            </div>
        </aside>

    );
}
