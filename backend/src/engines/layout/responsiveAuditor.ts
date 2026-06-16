import { Page } from "playwright";
import { BREAKPOINTS, Breakpoint } from "../../config/breakpoints.js";
import { runLayoutChecks, ResponsiveIssue } from "./layoutChecks.js";
import { runUXChecks } from "./uxChecks.js";
import { compareScreenshots } from "../visual/comparator.js";
import { artifactManager } from "../../services/artifactManager.js";
import { 
    scrollFullPage, 
    highlightElement, 
    removeHighlight, 
    highlightArea, 
    removeAreaHighlight,
    highlightSliceArea
} from "../helpers/browserUtils.js";
import { captureAndAnalyzeSlices } from "../visual/viewportSliceCaptureService.js";
import sharp from "sharp";

const escapeXml = (unsafe: string) => {
    return unsafe.replace(/[<>&'"]/g, (c) => {
        switch (c) {
            case '<': return '&lt;';
            case '>': return '&gt;';
            case '&': return '&amp;';
            case '\'': return '&apos;';
            case '"': return '&quot;';
            default: return c;
        }
    });
};

export async function runResponsiveAudit(
    page: Page,
    url: string,
    projectId: string,
    runId: string,
    pagePath: string,
    aiEnabled: boolean = false
): Promise<ResponsiveIssue[]> {
    const allIssues: ResponsiveIssue[] = [];
    const screenshotResults: Record<string, string> = {};

    for (const bp of BREAKPOINTS) {
        // Check if aborted before starting each breakpoint
        const currentRun = await (await import("../../models/TestRun.js")).TestRun.findById(runId).select("status");
        if (currentRun?.status === "aborted") {
            console.log(`\n🛑 Responsive audit aborted for breakpoint ${bp.name}.`);
            throw new Error("RUN_ABORTED");
        }

        console.log(`  📱 Auditing Responsive: ${bp.name} (${bp.width}px)...`);
        
        await page.setViewportSize({ width: bp.width, height: bp.height });
        
        // Wait for potential dynamic layout changes on resize
        await page.waitForTimeout(1000);
        
        // Ensure page is stable/scrolled for lazy load
        await scrollFullPage(page);
        await page.waitForTimeout(1000);

        // 1. Layout Checks
        const layoutIssues = await runLayoutChecks(page, bp);

        // 2. UX Checks
        const uxIssues = await runUXChecks(page, bp);
        
        // --- Evidence Capture ---
        console.log(`    [Evidence] Capturing highlights for ${layoutIssues.length + uxIssues.length} issues...`);
        for (const issue of [...layoutIssues, ...uxIssues]) {
            if (issue.element) {
                const highlighted = await highlightElement(page, issue.element);
                if (highlighted) {
                    const safeElt = issue.element.replace(/[^a-zA-Z0-9]/g, "-").slice(0, 30);
                    const evidenceFilename = `ev-${bp.name}-${issue.subtype}-${safeElt}.png`;
                    const buffer = await page.screenshot({ fullPage: false });
                    const path = await artifactManager.saveScreenshot(
                        projectId,
                        runId,
                        evidenceFilename,
                        buffer,
                        pagePath
                    );
                    issue.screenshot = path;
                    await removeHighlight(page, issue.element);
                }
            }
        }

        allIssues.push(...layoutIssues, ...uxIssues);

        // 3. Visual Checks (Screenshot capture)
        const safeLabel = bp.name.replace(/\s+/g, "-").toLowerCase();
        const filename = `res-${safeLabel}-${bp.width}x${bp.height}.png`;
        
        const screenshotBuffer = await page.screenshot({ fullPage: true });
        const screenshotPath = await artifactManager.saveScreenshot(
            projectId,
            runId,
            filename,
            screenshotBuffer,
            pagePath
        );
        
        screenshotResults[bp.name] = screenshotPath;

        // --- AI Insight Audit (Slice-based) ---
        if (aiEnabled) {
            console.log(`    [AI] Requesting Gemini Slice audit for ${bp.name} (${bp.width}px)...`);
            try {
            const report = await captureAndAnalyzeSlices(
                page,
                url,
                bp
            );

            for (const slice of report.slices) {
                if (!slice.issues || slice.issues.length === 0) continue;

                console.log(`    [AI] 🚩 Gemini detected ${slice.issues.length} issues in slice ${slice.sliceIndex}`);

                // --- Build ONE consolidated annotated image for the entire slice ---
                let consolidatedScreenshotPath = "";

                if (slice.screenshotBuffer && slice.screenshotBuffer.length > 0) {
                    try {
                        const meta = await sharp(slice.screenshotBuffer).metadata();
                        const imgW = meta.width  ?? bp.width;
                        const imgH = meta.height ?? bp.height;

                        // Legend panel at the bottom
                        const legendLineH = 20;
                        const legendPad   = 8;
                        const legendH     = legendPad * 2 + slice.issues.length * legendLineH;

                        // Colour per severity
                        const severityColor = (sev: string) =>
                            sev === "high" ? "#ef4444" : sev === "medium" ? "#f59e0b" : "#22c55e";

                        // Build SVG overlays — one numbered box per issue
                        const boxShapes = slice.issues.map((issue, idx) => {
                            const num = idx + 1;
                            const [yn, xn, ym, xm] = issue.coordinates ?? [0, 0, 100, 1000];
                            const bLeft   = Math.round((xn / 1000) * imgW);
                            const bTop    = Math.round((yn / 1000) * imgH);
                            const bRight  = Math.round((xm / 1000) * imgW);
                            const bBottom = Math.round((ym / 1000) * imgH);
                            const bW = Math.max(bRight - bLeft, 6);
                            const bH = Math.max(bBottom - bTop, 6);
                            const color = severityColor(issue.severity);
                            const badgeR = Math.max(0, bTop - 2);
                            return `
  <rect x="${bLeft}" y="${bTop}" width="${bW}" height="${bH}" fill="none" stroke="${color}" stroke-width="3" rx="2"/>
  <rect x="${bLeft}" y="${badgeR - 18}" width="20" height="18" fill="${color}" rx="3"/>
  <text x="${bLeft + 4}" y="${badgeR - 5}" font-family="monospace" font-size="12" font-weight="bold" fill="white">${num}</text>`;
                        }).join('\n');

                        // Legend rows
                        const legendRows = slice.issues.map((issue, idx) => {
                            const num = idx + 1;
                            const y = legendPad + idx * legendLineH + 14;
                            const color = severityColor(issue.severity);
                            const label = `${num}. [${issue.severity.toUpperCase()}] ${issue.element}: ${issue.description}`
                                .slice(0, Math.floor((imgW - 20) / 6.5));
                            const safeLabel = escapeXml(label);
                            return `
  <rect x="8" y="${y - 12}" width="12" height="12" fill="${color}" rx="2"/>
  <text x="26" y="${y}" font-family="monospace" font-size="10" fill="#e5e7eb">${safeLabel}</text>`;
                        }).join('\n');

                        const totalH = imgH + legendH;
                        const svgOverlay = `<svg xmlns="http://www.w3.org/2000/svg" width="${imgW}" height="${totalH}">
  <!-- Box annotations -->
${boxShapes}
  <!-- Legend panel -->
  <rect x="0" y="${imgH}" width="${imgW}" height="${legendH}" fill="#1f2937"/>
  <text x="${imgW / 2}" y="${imgH + legendPad + 10}" font-family="monospace" font-size="11" fill="#9ca3af" text-anchor="middle">━━━ AI Issues Found in Slice ${slice.sliceIndex + 1} ━━━</text>
${legendRows}
</svg>`;

                        const extendedBuffer = await sharp(slice.screenshotBuffer)
                            .extend({ bottom: legendH, background: { r: 31, g: 41, b: 55, alpha: 1 } })
                            .toBuffer();

                        const annotatedBuffer = await sharp(extendedBuffer)
                            .composite([{ input: Buffer.from(svgOverlay), top: 0, left: 0 }])
                            .png()
                            .toBuffer();

                        const evFilename = `ai-ev-${bp.name}-slice${slice.sliceIndex}-${Math.random().toString(36).substring(7)}.png`;
                        consolidatedScreenshotPath = await artifactManager.saveScreenshot(
                            projectId, runId, evFilename, annotatedBuffer, pagePath
                        );
                    } catch (err) {
                        console.error(`[AI] Consolidated annotation failed for slice ${slice.sliceIndex}:`, err);
                    }
                }
                // Register ONE consolidated issue per slice (not one per AI finding)
                const severityRank = (s: string) => s === "high" ? 3 : s === "medium" ? 2 : 1;
                const worstRaw = slice.issues.reduce(
                    (best: string, i: any) => severityRank(i.severity) > severityRank(best) ? i.severity : best,
                    "low"
                );
                const mappedSeverity: "critical" | "major" | "minor" =
                    worstRaw === "high" ? "critical" : worstRaw === "medium" ? "major" : "minor";

                const bulletLines = slice.issues.map((issue: any, idx: number) =>
                    `${idx + 1}. [${issue.severity.toUpperCase()}] ${issue.element ?? "Element"}: ${issue.description}`
                );
                const combinedMessage =
                    `AI detected ${slice.issues.length} issue${slice.issues.length > 1 ? "s" : ""} in this viewport section:\n` +
                    bulletLines.join("\n");

                allIssues.push({
                    type: "responsive",
                    subtype: "layout",
                    severity: mappedSeverity,
                    viewport: bp.width,
                    breakpoint: bp.name,
                    message: combinedMessage,
                    screenshot: consolidatedScreenshotPath,
                    isAI: true,
                    rawAiIssues: slice.issues.map((i: any) => ({
                        severity: i.severity,
                        category: i.category ?? "layout",
                        element: i.element ?? "Unknown",
                        description: i.description,
                        absoluteYPx: i.absoluteYPx,
                        coordinates: i.coordinates,
                    }))
                } as ResponsiveIssue);
            }

        } catch (err) {
            console.error(`[AI] Capture and analyze slices failed for ${bp.name}:`, err);
        }
    }

        // Visual Comparison ONLY for key breakpoints if baseline exists
        const keyBreakpoints = [1280, 768, 375];
        if (keyBreakpoints.includes(bp.width)) {
            const hasBaseline = await artifactManager.hasBaseline(projectId, filename, pagePath);
            if (hasBaseline) {
                const baselineKey = artifactManager.getBaselineKey(projectId, filename, pagePath);
                try {
                    const cmp = await compareScreenshots({
                        projectId,
                        runId,
                        baselineKeyOrUrl: baselineKey,
                        currentKeyOrUrl: screenshotPath, // Use the full S3 URL returned by saveScreenshot
                        viewport: String(bp.width),
                        pagePath
                    });

                    if (cmp.mismatchPercent > 0.1) {
                        const responsiveSeverity = cmp.severity === "critical" ? "critical" : "major";
                        allIssues.push({
                            type: "responsive",
                            subtype: "layout",
                            severity: responsiveSeverity,
                            viewport: bp.width,
                            breakpoint: bp.name,
                            message: `Visual regression detected: ${cmp.mismatchPercent.toFixed(2)}% pixel mismatch.`,
                            screenshot: cmp.diffPath
                        });
                    }
                } catch (err) {
                    console.error(`  ⚠️ Visual comparison failed for ${bp.name}:`, err);
                }
            }
        }
    }

    // 4. Breakpoint Transition Analysis
    const transitionIssues = analyzeTransitions(allIssues);
    console.log(`  📱 Transition analysis found ${transitionIssues.length} issues`);
    allIssues.push(...transitionIssues);

    console.log(`  📱 Responsive Audit Complete: Found ${allIssues.length} unique issues across all checkpoints`);
    return allIssues;
}

function analyzeTransitions(issues: ResponsiveIssue[]): ResponsiveIssue[] {
    const transitions: ResponsiveIssue[] = [];
    const issuesByBP: Record<string, Set<string>> = {};

    for (const issue of issues) {
        if (!issuesByBP[issue.breakpoint]) issuesByBP[issue.breakpoint] = new Set();
        issuesByBP[issue.breakpoint].add(issue.subtype + issue.message);
    }

    for (let i = 0; i < BREAKPOINTS.length - 1; i++) {
        const current = BREAKPOINTS[i];
        const next = BREAKPOINTS[i + 1];

        const currentIssues = issuesByBP[current.name] || new Set();
        const nextIssues = issuesByBP[next.name] || new Set();

        for (const issueKey of nextIssues) {
            if (!currentIssues.has(issueKey)) {
                transitions.push({
                    type: "responsive",
                    subtype: "layout",
                    severity: "major",
                    viewport: next.width,
                    breakpoint: next.name,
                    message: `Layout breaks during transition from ${current.width}px → ${next.width}px.`
                });
                break;
            }
        }
    }

    return transitions;
}
