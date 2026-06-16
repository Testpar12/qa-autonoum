export interface ViewportPreset {
    width: number;
    height: number;
    label: string;
}

export const VIEWPORT_PRESETS: Record<string, ViewportPreset> = {
    iphoneSE: { width: 375, height: 667, label: "iPhone SE" },
    iphone14: { width: 390, height: 844, label: "iPhone 14" },
    ipad: { width: 768, height: 1024, label: "iPad" },
    desktop: { width: 1440, height: 900, label: "Desktop" },
};

export function getViewportList(keys?: string[]): ViewportPreset[] {
    if (!keys || keys.length === 0) {
        return Object.values(VIEWPORT_PRESETS);
    }
    return keys
        .filter((k) => k in VIEWPORT_PRESETS)
        .map((k) => VIEWPORT_PRESETS[k]);
}
