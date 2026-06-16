export const BREAKPOINTS = [
  { name: "desktop", width: 1280, height: 800, priority: "medium" },
  { name: "desktop-sm", width: 1199, height: 800, priority: "low" },
  { name: "laptop", width: 1024, height: 768, priority: "medium" },
  { name: "tablet", width: 768, height: 1024, priority: "high" },
  { name: "tablet-sm", width: 700, height: 900, priority: "low" },
  { name: "mobile-lg", width: 560, height: 800, priority: "low" },
  { name: "mobile-xl", width: 434, height: 900, priority: "low" },
  { name: "mobile", width: 375, height: 812, priority: "high" },
  { name: "mobile-sm", width: 320, height: 568, priority: "high" }
];

export type Breakpoint = typeof BREAKPOINTS[number];
