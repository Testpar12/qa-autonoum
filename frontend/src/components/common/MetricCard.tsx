interface MetricCardProps {
    label: string;
    value: string | number;
    icon?: React.ReactNode;
    trend?: "up" | "down" | "neutral";
    trendValue?: string;
    variant?: "default" | "success" | "danger" | "warning";
}

const variantBorder: Record<string, string> = {
    default: "border-border",
    success: "border-green/30",
    danger: "border-red/30",
    warning: "border-amber/30",
};

const variantText: Record<string, string> = {
    default: "text-navy",
    success: "text-green",
    danger: "text-red",
    warning: "text-amber",
};

export function MetricCard({
    label,
    value,
    icon,
    trend,
    trendValue,
    variant = "default",
}: MetricCardProps) {
    return (
        <div
            className={`bg-white rounded-xl border ${variantBorder[variant]} p-5 transition-all hover:shadow-md`}
        >
            <div className="flex items-start justify-between">
                <div>
                    <p className="text-sm text-text-muted font-medium">{label}</p>
                    <p
                        className={`text-2xl font-bold mt-1 ${variantText[variant]}`}
                    >
                        {value}
                    </p>
                    {trend && trendValue && (
                        <div className="flex items-center gap-1 mt-2">
                            <span
                                className={`text-xs font-medium ${trend === "up"
                                        ? "text-green"
                                        : trend === "down"
                                            ? "text-red"
                                            : "text-text-muted"
                                    }`}
                            >
                                {trend === "up" ? "↑" : trend === "down" ? "↓" : "→"}{" "}
                                {trendValue}
                            </span>
                        </div>
                    )}
                </div>
                {icon && (
                    <div className="p-2 bg-blue/5 rounded-lg text-blue">{icon}</div>
                )}
            </div>
        </div>
    );
}
