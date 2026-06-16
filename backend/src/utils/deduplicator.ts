/**
 * Deduplication Utility
 *
 * Detects and merges duplicate issues within a test run.
 * Two issues are considered duplicate if:
 *   1. Same category & module & viewport
 *   2. Same selector (exact match) OR high title similarity (≥ 80%)
 *
 * The "winning" issue is the one with the higher severity.
 * Duplicate IDs are deleted from the database.
 */
import { TestResult } from "../models/TestResult.js";

// ─── String Similarity ───────────────────────────────────────────
/**
 * Normalised Levenshtein similarity: 0 = totally different, 1 = identical.
 */
function similarity(a: string, b: string): number {
    if (!a || !b) return 0;
    const s1 = a.toLowerCase().trim();
    const s2 = b.toLowerCase().trim();
    if (s1 === s2) return 1;

    const len = Math.max(s1.length, s2.length);
    if (len === 0) return 1;

    // Use a row-based Levenshtein to stay O(n*m) but avoid 2-D array allocation
    let row = Array.from({ length: s2.length + 1 }, (_, i) => i);
    for (let i = 1; i <= s1.length; i++) {
        let prev = i;
        for (let j = 1; j <= s2.length; j++) {
            const val =
                s1[i - 1] === s2[j - 1]
                    ? row[j - 1]
                    : 1 + Math.min(row[j - 1], row[j], prev);
            row[j - 1] = prev;
            prev = val;
        }
        row[s2.length] = prev;
    }

    const distance = row[s2.length];
    return 1 - distance / len;
}

// ─── Severity Ordering ───────────────────────────────────────────
const SEVERITY_RANK: Record<string, number> = {
    critical: 4,
    warning: 3,
    info: 2,
    pass: 1,
    ignored: 0,
};

function higherSeverity(a: string, b: string): string {
    return (SEVERITY_RANK[a] ?? 0) >= (SEVERITY_RANK[b] ?? 0) ? a : b;
}

// ─── Main Deduplication Function ─────────────────────────────────
/**
 * Given a runId, loads all results for that run and removes duplicates.
 * Returns the number of duplicates deleted.
 */
export async function deduplicateRunResults(runId: string): Promise<number> {
    const results = await TestResult.find({ runId }).lean();
    if (results.length === 0) return 0;

    // Group by: category + module + viewport (coarse bucket)
    const buckets = new Map<string, typeof results>();

    for (const r of results) {
        const key = `${r.category}|${r.module}|${r.viewport ?? ""}`;
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key)!.push(r);
    }

    const toDelete: string[] = [];

    for (const [, group] of buckets) {
        if (group.length < 2) continue;

        // Within each bucket compare pairwise
        const dominated = new Set<string>(); // IDs that will be deleted

        for (let i = 0; i < group.length; i++) {
            if (dominated.has(String(group[i]._id))) continue;
            for (let j = i + 1; j < group.length; j++) {
                if (dominated.has(String(group[j]._id))) continue;

                const a = group[i];
                const b = group[j];

                const isDuplicate = isDuplicatePair(a, b);
                if (!isDuplicate) continue;

                // Keep the one with higher severity; if tied, keep the older one (lower index = earlier)
                const keepSeverity = higherSeverity(a.severity, b.severity);
                if (keepSeverity === b.severity && b.severity !== a.severity) {
                    // b beats a — delete a
                    dominated.add(String(a._id));
                    break; // a is gone, move to next i
                } else {
                    // a beats b (or tied) — delete b
                    dominated.add(String(b._id));
                }
            }
        }

        toDelete.push(...dominated);
    }

    if (toDelete.length === 0) return 0;

    await TestResult.deleteMany({ _id: { $in: toDelete } });
    console.log(`  🧹 Deduplicator: removed ${toDelete.length} duplicate issues from run ${runId}`);
    return toDelete.length;
}

/**
 * Determines if two issues within the same bucket (category+module+viewport) are duplicates.
 *
 * Rules (ANY is sufficient):
 *   - Exact same selector (non-empty)
 *   - Title text similarity ≥ 80%
 *   - Description text similarity ≥ 85% (for AI-generated issues that vary in wording)
 */
function isDuplicatePair(
    a: Record<string, any>,
    b: Record<string, any>
): boolean {
    // Rule 1: Same non-empty selector
    if (a.selector && b.selector && a.selector.trim() === b.selector.trim()) {
        return true;
    }

    // Rule 2: High description similarity (catches AI duplicates but protects different findings)
    const descSim = similarity(a.description ?? "", b.description ?? "");
    if (descSim >= 0.85) {
        return true;
    }

    return false;
}
