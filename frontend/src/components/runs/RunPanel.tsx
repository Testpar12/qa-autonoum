import { useState } from "react";

interface RunPanelProps {
    projectName: string;
    onTrigger: (modules: string[]) => Promise<void>;
}

const availableModules = [
    {
        id: "visual",
        label: "Visual Regression",
        description: "Screenshot capture & pixel comparison",
        icon: "🔍",
    },
    {
        id: "layout",
        label: "Layout Analysis",
        description: "Scroll, overlap & CSS detection",
        icon: "📐",
    },
    {
        id: "functional",
        label: "Functional Testing",
        description: "Links, forms, navigation & console errors",
        icon: "⚡",
    },
    {
        id: "responsive",
        label: "Responsive Testing",
        description: "9-breakpoint audit & scoring engine",
        icon: "📱",
    },
];

export function RunPanel({ projectName, onTrigger }: RunPanelProps) {
    const [selectedModules, setSelectedModules] = useState<string[]>([
        "visual",
        "layout",
        "functional",
        "responsive",
    ]);
    const [running, setRunning] = useState(false);

    const toggleModule = (id: string) => {
        setSelectedModules((prev) =>
            prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]
        );
    };

    const handleRun = async () => {
        if (selectedModules.length === 0) return;
        setRunning(true);
        try {
            await onTrigger(selectedModules);
        } finally {
            setRunning(false);
        }
    };

    return (
        <div className="bg-white rounded-xl border border-border p-5">
            <h3 className="font-semibold text-navy mb-1">Run Tests</h3>
            <p className="text-xs text-text-muted mb-4">
                Select modules to run for {projectName}
            </p>

            <div className="space-y-4">
                {/* Modules Selection */}
                <div className="space-y-2 mb-4">
                    {availableModules.map((mod) => (
                        <label
                            key={mod.id}
                            className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${selectedModules.includes(mod.id)
                                    ? "border-blue bg-blue/5"
                                    : "border-border hover:border-blue/20"
                                }`}
                        >
                            <input
                                type="checkbox"
                                checked={selectedModules.includes(mod.id)}
                                onChange={() => toggleModule(mod.id)}
                                className="sr-only"
                            />
                            <span
                                className={`w-5 h-5 rounded flex items-center justify-center border-2 transition-all ${selectedModules.includes(mod.id)
                                        ? "bg-blue border-blue text-white"
                                        : "border-border"
                                    }`}
                            >
                                {selectedModules.includes(mod.id) && (
                                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                    </svg>
                                )}
                            </span>
                            <span className="text-lg">{mod.icon}</span>
                            <div>
                                <p className="text-sm font-medium text-navy">{mod.label}</p>
                                <p className="text-xs text-text-muted">{mod.description}</p>
                            </div>
                        </label>
                    ))}
                </div>

                <button
                    onClick={handleRun}
                    disabled={running || selectedModules.length === 0}
                    className="w-full py-2.5 text-sm font-medium text-white bg-blue rounded-lg hover:bg-blue-dark disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 mt-2 shadow-sm shadow-blue/20"
                >
                    {running ? (
                        <>
                            <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                            Running...
                        </>
                    ) : (
                        <>
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                            </svg>
                            Trigger Run
                        </>
                    )}
                </button>
            </div>
        </div>
    );
}
