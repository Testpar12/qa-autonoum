import type { Severity, RunStatus } from "../../types";

interface BadgeProps {
    variant: Severity | RunStatus;
    children: React.ReactNode;
    size?: "sm" | "md";
}

const variantStyles: Record<string, string> = {
    critical: "bg-red/10 text-red border-red/20",
    fail: "bg-red/10 text-red border-red/20",
    error: "bg-red/10 text-red border-red/20",
    warning: "bg-amber/10 text-amber border-amber/20",
    info: "bg-blue/10 text-blue border-blue/20",
    running: "bg-blue/10 text-blue border-blue/20",
    queued: "bg-navy-lighter/10 text-text-muted border-border",
    pass: "bg-green/10 text-green border-green/20",
    ignored: "bg-navy-lighter/10 text-text-muted border-border line-through",
};

export function Badge({ variant, children, size = "sm" }: BadgeProps) {
    const style = variantStyles[variant] || variantStyles.info;
    const sizeStyle =
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-sm";

    return (
        <span
            className={`inline-flex items-center gap-1 font-medium rounded-full border ${style} ${sizeStyle}`}
        >
            <span
                className={`w-1.5 h-1.5 rounded-full ${variant === "critical" || variant === "fail" || variant === "error"
                    ? "bg-red"
                    : variant === "warning"
                        ? "bg-amber"
                        : variant === "pass"
                            ? "bg-green"
                            : variant === "running"
                                ? "bg-blue animate-pulse"
                                : "bg-text-muted"
                    }`}
            />
            {children}
        </span>
    );
}
