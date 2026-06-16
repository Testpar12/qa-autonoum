/**
 * Mirrors the backend breakpoints config.
 * Widths are sorted descending so ranges can be computed easily.
 */
export const BREAKPOINTS = [
    { name: "desktop",    width: 1280 },
    { name: "desktop-sm", width: 1199 },
    { name: "laptop",     width: 1024 },
    { name: "tablet",     width: 768  },
    { name: "tablet-sm",  width: 700  },
    { name: "mobile-lg",  width: 560  },
    { name: "mobile-xl",  width: 434  },
    { name: "mobile",     width: 375  },
    { name: "mobile-sm",  width: 320  },
] as const;

export type BreakpointName = typeof BREAKPOINTS[number]["name"];

/** Human-readable label, e.g.  "Desktop (1280px+)" or "Mobile (375–433px)" */
export function breakpointLabel(name: string): string {
    const idx = BREAKPOINTS.findIndex((b) => b.name === name);
    if (idx === -1) return name; // fallback for unknown names

    const bp = BREAKPOINTS[idx];
    const nextSmaller = BREAKPOINTS[idx + 1]; // next entry has smaller width

    if (!nextSmaller) {
        // Smallest breakpoint — no lower bound
        return `${bp.name} (≤${bp.width}px)`;
    }

    // Range: from this width down to (nextSmaller.width + 1)
    const rangeMax = bp.width;
    const rangeMin = nextSmaller.width + 1;

    // If this IS the largest entry, no upper cap
    const prev = BREAKPOINTS[idx - 1];
    if (!prev) {
        return `${bp.name} (${rangeMax}px+)`;
    }

    return `${bp.name} (${rangeMin}–${rangeMax}px)`;
}

/**
 * Given a raw viewport string (either a breakpoint name like "tablet"
 * or a pixel value like "768"), returns the best human-readable label.
 */
export function viewportLabel(viewport: string | undefined): string {
    if (!viewport) return "All Viewports";

    // Direct name match first
    const byName = BREAKPOINTS.find((b) => b.name === viewport);
    if (byName) return breakpointLabel(byName.name);

    // Try numeric match
    const width = parseInt(viewport, 10);
    if (!isNaN(width)) {
        const byWidth = BREAKPOINTS.find((b) => b.width === width);
        if (byWidth) return breakpointLabel(byWidth.name);
    }

    return viewport; // unrecognised — return as-is
}
