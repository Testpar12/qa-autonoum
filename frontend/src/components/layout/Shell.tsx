import { Outlet } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { useState, useEffect } from "react";

export function Shell() {
    const [collapsed, setCollapsed] = useState<boolean>(() => {
        try { return localStorage.getItem("sidebar_collapsed") === "true"; } catch { return false; }
    });

    useEffect(() => {
        const handler = (e: Event) => setCollapsed((e as CustomEvent<boolean>).detail);
        window.addEventListener("sidebar-toggle", handler);
        return () => window.removeEventListener("sidebar-toggle", handler);
    }, []);

    return (
        <div className="min-h-screen bg-surface">
            <Sidebar />
            <div
                className="relative transition-all duration-300 ease-in-out"
                style={{ marginLeft: collapsed ? "68px" : "256px" }}
            >
                <main>
                    <Outlet />
                </main>
            </div>
        </div>
    );
}
