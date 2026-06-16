interface HeaderProps {
    title: string;
    subtitle?: string;
    actions?: React.ReactNode;
}

export function Header({ title, subtitle, actions }: HeaderProps) {
    return (
        <header className="border-b border-border bg-white px-8 py-5">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-xl font-bold text-navy">{title}</h1>
                    {subtitle && (
                        <p className="text-sm text-text-muted mt-0.5">{subtitle}</p>
                    )}
                </div>
                {actions && <div className="flex items-center gap-3">{actions}</div>}
            </div>
        </header>
    );
}
