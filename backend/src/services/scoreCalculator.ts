import { ResponsiveIssue } from "../engines/layout/layoutChecks.js";

/**
 * Calculates a responsiveness score from 0-100 based on detected issues.
 * Deductions:
 * - Critical: -25 points
 * - Major: -10 points
 * - Minor: -5 points
 * 
 * Score is floored at 0.
 */
export function calculateResponsiveScore(issues: ResponsiveIssue[]): number {
    let deductions = 0;

    // We deduplicate issues by subtype and message to avoid punishing multiple breakpoints for the same bug
    const uniqueIssues = new Set<string>();
    
    for (const issue of issues) {
        const key = `${issue.subtype}:${issue.message}`;
        if (uniqueIssues.has(key)) continue;
        uniqueIssues.add(key);

        if (issue.severity === "critical") deductions += 25;
        else if (issue.severity === "major") deductions += 10;
        else deductions += 5;
    }

    return Math.max(0, 100 - deductions);
}
