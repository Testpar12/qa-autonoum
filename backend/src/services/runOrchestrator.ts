import { TestRun, type RunStatus } from "../models/TestRun.js";
import { TestResult } from "../models/TestResult.js";
import { Project, type IProject, type IPageConfig } from "../models/Project.js";
import { chromium } from "playwright";
import { handleShopifyPassword } from "../engines/helpers/shopifyAuth.js";
import { captureScreenshots } from "../engines/visual/screenshotter.js";
import { compareScreenshots } from "../engines/visual/comparator.js";
import { getMasksFromPresets, mergeMasks } from "../engines/visual/masking.js";
import { detectScrollIssues } from "../engines/layout/scrollDetector.js";
import { detectOverlaps } from "../engines/layout/overlapDetector.js";
import { auditCSS } from "../engines/layout/cssAuditor.js";
import { checkBrokenLinks, captureConsoleErrors, inspectForms } from "../engines/functional/functionalEngine.js";
import { artifactManager } from "./artifactManager.js";
import { generateVisualInsight } from "../engines/visual/insightEngine.js";
import { runResponsiveAudit } from "../engines/layout/responsiveAuditor.js";
import { highlightArea, removeAreaHighlight } from "../engines/helpers/browserUtils.js";
import { getProjectPageUrl } from "../engines/helpers/urlHelpers.js";
import { calculateResponsiveScore } from "./scoreCalculator.js";
import { deduplicateRunResults } from "../utils/deduplicator.js";
import { config } from "../config/index.js";
import fs from "fs/promises";
import path from "path";

export interface OrchestratorProgress {
    phase: string;
    message: string;
    percent: number;
}


/**
 * Get active pages from the project. Falls back to ["/"] (homepage) if empty.
 */
function getActivePages(project: IProject): IPageConfig[] {
    const pages = (project.pages || []).filter((p) => p.isActive);
    if (pages.length === 0) {
        return [{ path: "/", label: "Home", isActive: true }];
    }
    return pages;
}

/**
 * Saves a TestResult while carrying over 'pass' or 'ignored' status 
 * from the most recent previous run of the same issue.
 */
async function saveResultWithPersistence(data: any): Promise<InstanceType<typeof TestResult> | null> {
    const { projectId, runId, category, pageUrl, viewport, selector, severity: currentSeverity, title, description, module: mod } = data;

    // Detect if this is a global component (header, footer, nav)
    const isGlobal = selector && (
        selector === 'header' || 
        selector === 'footer' || 
        selector === 'nav' || 
        selector.includes('.header') || 
        selector.includes('.footer') ||
        selector.includes('.navbar') ||
        selector.includes('.nav') ||
        selector.includes('.cart') ||
        selector.includes('cart') ||
        selector.includes('.mini-cart') ||
        selector.includes('.cart-drawer') ||
        selector.includes('[id*="CartDrawer"]') ||
        selector.includes('[id*="cart-drawer"]') ||
        selector.includes('[role="banner"]') ||
        selector.includes('[role="contentinfo"]') ||
        selector.includes('aria-label="cart"') ||
        selector.includes('aria-label="Cart"')
    );

    // 1. Current Run Duplicate Check (for global components — exact match)
    // If it's a global component and already reported in this run on another page, skip it.
    if (isGlobal && runId) {
        const existingInRun = await TestResult.findOne({
            runId,
            category,
            viewport,
            selector
        });
        if (existingInRun) {
            console.log(`  ⏭️ Skipping duplicate global issue: ${category} in ${selector} on ${viewport || 'N/A'}`);
            return existingInRun as any;
        }
    }

    // 2. Real-time Fuzzy Duplicate Check (all issues — catches AI/responsive duplicates)
    // Load existing results for this run in the same bucket and do a quick text-similarity check.
    if (runId && description) {
        const bucketResults = await TestResult.find({
            runId,
            category,
            module: mod,
            viewport: viewport ?? { $exists: false }
        }).lean();

        for (const existing of bucketResults) {
            // Same exact selector → duplicate
            if (selector && existing.selector && selector.trim() === existing.selector.trim()) {
                console.log(`  ⏭️ Skipping intra-run duplicate (same selector): ${category} "${title}"`);
                return existing as any;
            }
            // High description similarity → duplicate
            if (existing.description && titleSimilarity(description, existing.description) >= 0.80) {
                console.log(`  ⏭️ Skipping intra-run duplicate (similar description): "${title}"`);
                return existing as any;
            }
        }
    }

    // 3. Persistence Check (Status Carry-Over)
    // Find the LAST result for this specific issue in this project
    const persistenceQuery: any = {
        projectId,
        category,
        viewport,
        selector,
        severity: { $in: ["pass", "ignored"] }
    };

    // For non-global issues, we require the pageUrl to match for safe persistence.
    // For global issues, we carry over status from ANY page (since it's the same component).
    if (!isGlobal) {
        persistenceQuery.pageUrl = pageUrl;
    }

    const previousResult = await TestResult.findOne(persistenceQuery).sort({ createdAt: -1 });

    if (previousResult) {
        console.log(`  🔄 Carrying over status: ${previousResult.severity} for ${category} on ${viewport || 'N/A'}${isGlobal ? ' (Global)' : ''}`);
        return await TestResult.create({
            ...data,
            severity: previousResult.severity
        });
    }

    return await TestResult.create(data);
}

/**
 * Fast normalized Levenshtein similarity between two strings.
 * Returns 0 (totally different) to 1 (identical).
 */
function titleSimilarity(a: string, b: string): number {
    const s1 = a.toLowerCase().trim();
    const s2 = b.toLowerCase().trim();
    if (s1 === s2) return 1;
    const len = Math.max(s1.length, s2.length);
    if (len === 0) return 1;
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
    return 1 - row[s2.length] / len;
}

/**
 * Checks if a run has been marked as aborted in the database.
 * Throws a specific Error if aborted to stop execution.
 */
async function checkAbortStatus(runId: string) {
    const run = await TestRun.findById(runId).select("status");
    if (!run) throw new Error(`Run ${runId} not found`);
    if (run.status === "aborted") {
        throw new Error("RUN_ABORTED");
    }
}


/**
 * Orchestrates a full test run: visual → layout → functional.
 * Now loops through all active pages for each module.
 * Updates the TestRun document in real-time as each phase completes.
 */
export async function executeRun(runId: string): Promise<void> {
    const run = await TestRun.findById(runId);
    if (!run) throw new Error(`Run ${runId} not found`);

    const project = await Project.findById(run.projectId);
    if (!project) throw new Error(`Project ${run.projectId} not found`);

    console.log(`  ℹ️ Project loaded: ${project.name}`);
    if (project.sitePassword) {
        console.log(`  🔐 Project has sitePassword set: ${'*'.repeat(project.sitePassword.length)}`);
    } else {
        console.log(`  ⚠️ Project has NO sitePassword set`);
    }

    const activePages = getActivePages(project);
    console.log(`  📄 Testing ${activePages.length} page(s): ${activePages.map(p => p.path).join(", ")}`);

    const startTime = Date.now();

    try {
        run.status = "running";
        run.startedAt = new Date();
        await run.save();

        await Project.findByIdAndUpdate(project._id, { lastRunAt: new Date() });

        // Execute enabled modules for each page
        for (const page of activePages) {
            await checkAbortStatus(runId);
            const pageUrl = getProjectPageUrl(project, page.path);
            console.log(`\n━━━ Page: ${page.label} (${pageUrl}) ━━━`);

            if (run.modules.includes("visual")) {
                await checkAbortStatus(runId);
                await runVisualModule(run, project, page, pageUrl);
            }
            if (run.modules.includes("layout")) {
                await checkAbortStatus(runId);
                await runLayoutModule(run, project, page, pageUrl);
            }
            if (run.modules.includes("functional")) {
                await checkAbortStatus(runId);
                await runFunctionalModule(run, project, page, pageUrl);
            }
            if (run.modules.includes("responsive")) {
                await checkAbortStatus(runId);
                await runResponsiveModule(run, project, page, pageUrl);
            }
        }

        // ── Deduplication pass ──────────────────────────────────────
        console.log("\n🧹 Running duplicate detection pass...");
        await deduplicateRunResults(run._id.toString());

        // Calculate final results
        const results = await TestResult.find({ runId: run._id });
        const criticalCount = results.filter((r) => r.severity === "critical").length;
        const warningCount = results.filter((r) => r.severity === "warning").length;

        run.totalIssues = results.length;
        run.criticalIssues = criticalCount;
        run.warningIssues = warningCount;
        run.duration = Date.now() - startTime;
        run.completedAt = new Date();

        if (criticalCount > 0) {
            run.status = "fail";
            run.isBlocking = true;
        } else if (warningCount > 0) {
            run.status = "warning";
            run.isBlocking = false;
        } else {
            run.status = "pass";
            run.isBlocking = false;
        }

        await run.save();
        await Project.findByIdAndUpdate(project._id, {
            lastRunStatus: run.status,
            lastRunAt: run.completedAt,
        });

        console.log(
            `\n✅ Run complete: ${run.status.toUpperCase()} — ${run.totalIssues} issues (${criticalCount} critical, ${warningCount} warnings) in ${(run.duration / 1000).toFixed(1)}s\n`
        );
    } catch (error: any) {
        if (error.message === "RUN_ABORTED") {
            console.log(`\n🛑 Run ${runId} has been manually aborted. Cleaning up...`);
            // Run status is already set to 'aborted' by the route
            return;
        }

        run.status = "error";
        run.duration = Date.now() - startTime;
        run.completedAt = new Date();
        await run.save();
        await Project.findByIdAndUpdate(project._id, { lastRunAt: new Date() });
        console.error(`\n❌ Run failed:`, error);
        throw error;
    }
}

// ── Visual Regression Module ───────────────────────────────────

async function runVisualModule(
    run: InstanceType<typeof TestRun>,
    project: IProject,
    page: IPageConfig,
    pageUrl: string
): Promise<void> {
    // Safety check: skip if deactivated since run started
    if (!page.isActive) return;
    console.log(`\n🔍 Running Visual Regression for ${page.label}...`);
    const projectId = project._id.toString();
    const runId = run._id.toString();

    // Check if ANY viewport has a baseline for this page
    let baselineCount = 0;
    for (const vp of project.viewports) {
        const fn = `${vp.label.replace(/\s+/g, "-").toLowerCase()}-${vp.width}x${vp.height}.png`;
        if (await artifactManager.hasBaseline(projectId, fn, page.path)) baselineCount++;
    }

    // Auto-apply Shopify ignores only for Shopify projects
    const shopifyMasks = project.platform === "shopify" ? getMasksFromPresets(["shopify"]) : [];
    const effectiveMasks = mergeMasks(project.masks || [], shopifyMasks);

    if (baselineCount === 0) {
        console.log(`  📷 No baselines found for ${page.label}. Capturing baselines...`);
        await captureScreenshots({
            url: pageUrl, projectId, runId,
            viewports: project.viewports, masks: effectiveMasks, isBaseline: true,
            sitePassword: project.sitePassword,
            pagePath: page.path,
            waitUntil: project.waitUntil,
            blockThirdPartyResources: project.blockThirdPartyResources,
            platform: project.platform,
        });
        await captureScreenshots({
            url: pageUrl, projectId, runId,
            viewports: project.viewports, masks: effectiveMasks, isBaseline: false,
            sitePassword: project.sitePassword,
            pagePath: page.path,
            waitUntil: project.waitUntil,
            blockThirdPartyResources: project.blockThirdPartyResources,
            platform: project.platform,
        });
        await saveResultWithPersistence({
            runId: run._id, projectId: project._id,
            category: "visual-diff", severity: "info", module: "visual",
            title: `Baseline established: ${page.label}`,
            description: `Baseline captured for ${project.viewports.length} viewports on ${page.path}.`,
            pageUrl,
        });
        run.moduleResults = {
            ...run.moduleResults, visual: {
                totalScreenshots: project.viewports.length, totalDiffs: 0,
                maxMismatchPercent: 0, status: "pass" as RunStatus,
            }
        };
        await run.save();
        return;
    }

    console.log(`  📷 Baselines found for ${baselineCount}/${project.viewports.length} viewports. Capturing current screenshots...`);
    const screenshots = await captureScreenshots({
        url: pageUrl, projectId, runId,
        viewports: project.viewports, masks: effectiveMasks, isBaseline: false,
        sitePassword: project.sitePassword,
        pagePath: page.path,
        waitUntil: project.waitUntil,
        blockThirdPartyResources: project.blockThirdPartyResources,
        platform: project.platform,
    });

    console.log("  🔍 Comparing against baselines...");
    let maxMismatch = 0, totalDiffs = 0;
    let worstSeverity: RunStatus = "pass";
    for (const ss of screenshots) {
        const baselineUrl = artifactManager.getBaselineUrl(projectId, ss.filename, page.path);
        const hasThisBaseline = await artifactManager.hasBaseline(projectId, ss.filename, page.path);
        
        if (!hasThisBaseline) {
            console.log(`  ⏭️ Skipping ${ss.viewport} — no baseline uploaded`);
            await saveResultWithPersistence({
                runId: run._id, projectId: project._id,
                category: "visual-diff", severity: "info", module: "visual",
                viewport: ss.viewport,
                title: `No baseline: ${ss.viewport} (${page.label})`,
                description: `No baseline image uploaded for ${ss.viewport} on ${page.path}. Upload a Figma export to enable comparison.`,
                currentScreenshot: ss.relativePath,
                pageUrl,
            });
            continue;
        }

        try {
            const cmp = await compareScreenshots({
                projectId, runId,
                baselineKeyOrUrl: baselineUrl, 
                currentKeyOrUrl: ss.relativePath,
                viewport: ss.viewport,
                pagePath: page.path,
            });
            if (cmp.mismatchPercent > maxMismatch) maxMismatch = cmp.mismatchPercent;
            if (cmp.severity !== "pass") totalDiffs++;
            if (cmp.severity === "critical") worstSeverity = "fail";
            else if (cmp.severity === "warning" && worstSeverity !== "fail") worstSeverity = "warning";

            let combinedAiInsight = "";
            try {
                if (cmp.severity !== "pass" && project.aiTestingEnabled) {
                    console.log(`    [AI] 🧠 Visual diff detected (${cmp.severity}), requesting AI analysis...`);
                    const [diffBuffer, baselineBuffer, currentBuffer] = await Promise.all([
                        artifactManager.readFile(cmp.diffPath),
                        artifactManager.readFile(cmp.baselinePath),
                        artifactManager.readFile(cmp.currentPath)
                    ]);

                    const aiResult = await generateVisualInsight(
                        diffBuffer.toString("base64"),
                        baselineBuffer.toString("base64"),
                        currentBuffer.toString("base64"),
                        cmp.mismatchPercent
                    );

                    if (aiResult.issues && aiResult.issues.length > 0) {
                        console.log(`    [AI] 🚩 Gemini detected ${aiResult.issues.length} visual changes.`);
                        combinedAiInsight = (aiResult.summary || "Visual regressions detected:") + "\n\n" + 
                            aiResult.issues.map(i => `• [${(i.severity || 'high').toUpperCase()}] ${i.element || 'Element'}: ${i.description}`).join('\n');
                        
                        // If any issue has coordinates, we try to capture a specific highlighted screenshot
                        // We'll launch a quick browser for this to avoid disrupting the main flow
                        for (const aiIssue of aiResult.issues) {
                            if (aiIssue.coordinates) {
                                let browser;
                                try {
                                    browser = await chromium.launch({ headless: true });
                                    const context = await browser.newContext({
                                        viewport: { width: ss.width || 1280, height: ss.height || 800 }
                                    });
                                    const bp = await context.newPage();
                                    if (project.platform === "shopify" && project.sitePassword) {
                                        await handleShopifyPassword(bp, project.sitePassword);
                                    }
                                    await bp.goto(pageUrl, { waitUntil: "networkidle", timeout: 60000 });
                                    
                                    await highlightArea(bp, aiIssue.coordinates);
                                    const buffer = await bp.screenshot({ fullPage: false });
                                    const evidenceFilename = `ai-vis-ev-${ss.viewport.replace(/\s+/g, '-')}-${Math.random().toString(36).substring(7)}.png`;
                                    const aiScreenshotPath = await artifactManager.saveScreenshot(
                                        projectId,
                                        runId,
                                        evidenceFilename,
                                        buffer,
                                        page.path
                                    );
                                    
                                    await saveResultWithPersistence({
                                        runId: run._id, projectId: project._id,
                                        category: "responsive-visual", // Use this category for AI-detected visual shifts
                                        severity: aiIssue.severity === "high" ? "critical" : "warning",
                                        module: "visual", viewport: ss.viewport,
                                        title: `🤖 AI ANALYSIS: ${aiIssue.element || 'Visual Shift'} on ${ss.viewport}`,
                                        description: aiIssue.description,
                                        currentScreenshot: aiScreenshotPath,
                                        pageUrl,
                                        metadata: { isAI: true, viewport: ss.viewport, severity: aiIssue.severity, element: aiIssue.element }
                                    });
                                } catch (err) {
                                    console.error("  ⚠️ AI Visual Highlighting failed:", err);
                                } finally {
                                    if (browser) await browser.close();
                                }
                            }
                        }
                    }
                }
            } catch (err) {
                console.error("  ⚠️ AI Insight failed:", err);
            }

            await saveResultWithPersistence({
                runId: run._id, projectId: project._id,
                category: "visual-diff", severity: cmp.severity,
                module: "visual", viewport: ss.viewport,
                title: `Visual diff: ${ss.viewport} (${page.label})`,
                description: `${cmp.mismatchPercent.toFixed(2)}% pixel mismatch on ${page.path}`,
                baselineScreenshot: cmp.baselinePath,
                currentScreenshot: cmp.currentPath,
                diffImage: cmp.diffPath,
                mismatchPercent: cmp.mismatchPercent,
                pageUrl,
                aiInsight: combinedAiInsight
            });
        } catch (error) {
            console.error(`  ❌ Comparison failed for ${ss.viewport}:`, error);
        }
    }

    run.moduleResults = {
        ...run.moduleResults, visual: {
            totalScreenshots: screenshots.length, totalDiffs,
            maxMismatchPercent: maxMismatch, status: worstSeverity,
        }
    };
    await run.save();
}

// ── Layout Analysis Module ─────────────────────────────────────

async function runLayoutModule(
    run: InstanceType<typeof TestRun>,
    project: IProject,
    page: IPageConfig,
    pageUrl: string
): Promise<void> {
    console.log(`\n📐 Running Layout Analysis for ${page.label}...`);
    let totalLayoutIssues = 0;
    let criticalLayoutIssues = 0;

    // 1. Scroll detection
    try {
        const scrollIssues = await detectScrollIssues(
            pageUrl, 
            project.viewports, 
            project._id.toString(), 
            run._id.toString(), 
            project.sitePassword,
            project.waitUntil || "domcontentloaded",
            project.blockThirdPartyResources
        );
        for (const issue of scrollIssues) {
            totalLayoutIssues++;
            criticalLayoutIssues++;
            await saveResultWithPersistence({
                runId: run._id, projectId: project._id,
                category: "horizontal-scroll", severity: "critical",
                module: "layout", viewport: issue.viewport,
                title: `Horizontal scroll: ${issue.viewport} (${page.label})`,
                description: `Page is ${issue.scrollWidth}px wide (viewport ${issue.pageWidth}px). ${issue.overflowingElements.length} overflowing elements.`,
                selector: issue.overflowingElements.map((e) => e.selector).join(", "),
                currentScreenshot: issue.screenshotPath,
                pageUrl,
            });
        }
    } catch (error) {
        console.error("  ❌ Scroll detection failed:", error);
    }

    // 2. Overlap detection
    try {
        const overlaps = await detectOverlaps(
            pageUrl, 
            project.viewports, 
            project._id.toString(), 
            run._id.toString(), 
            project.sitePassword,
            project.waitUntil || "load", // Layout checks usually prefer 'load'
            project.blockThirdPartyResources
        );
        for (const overlap of overlaps) {
            totalLayoutIssues++;
            const severity = overlap.overlapArea > 500 ? "critical" : "warning";
            if (severity === "critical") criticalLayoutIssues++;
            await saveResultWithPersistence({
                runId: run._id, projectId: project._id,
                category: "element-overlap", severity, module: "layout",
                viewport: overlap.viewport,
                title: `Element overlap: ${overlap.viewport} (${page.label})`,
                description: `${overlap.elementA.selector} overlaps ${overlap.elementB.selector} by ${overlap.overlapArea}px²`,
                selector: `${overlap.elementA.selector}, ${overlap.elementB.selector}`,
                currentScreenshot: overlap.screenshotPath,
                pageUrl,
            });
        }
    } catch (error) {
        console.error("  ❌ Overlap detection failed:", error);
    }

    // 3. CSS audit
    try {
        const cssIssues = await auditCSS(
            pageUrl,
            project.designTokens?.allowedColors,
            project.designTokens?.allowedFonts,
            project.sitePassword,
            project.waitUntil || "domcontentloaded",
            project.blockThirdPartyResources
        );
        for (const issue of cssIssues) {
            totalLayoutIssues++;
            const severity = issue.type === "inline-style" ? "warning" : "info";
            // Map CSS auditor types to valid TestResult categories
            const categoryMap: Record<string, string> = {
                "inline-style": "inline-css",
                "non-token-color": "non-token-usage",
                "non-token-font": "non-token-usage",
                "important-usage": "inline-css",
            };
            const category = categoryMap[issue.type] || "inline-css";
            await saveResultWithPersistence({
                runId: run._id, projectId: project._id,
                category, severity, module: "layout",
                title: `CSS: ${issue.type.replace(/-/g, " ")} (${page.label})`,
                description: `${issue.selector}: ${issue.property} = ${issue.value}`,
                selector: issue.selector,
                pageUrl,
            });
        }
    } catch (error) {
        console.error("  ❌ CSS audit failed:", error);
    }

    const status: RunStatus = criticalLayoutIssues > 0 ? "fail" : totalLayoutIssues > 0 ? "warning" : "pass";
    run.moduleResults = {
        ...run.moduleResults, layout: {
            totalIssues: totalLayoutIssues, criticalIssues: criticalLayoutIssues, status,
        }
    };
    await run.save();
    console.log(`  📐 Layout: ${totalLayoutIssues} issues (${criticalLayoutIssues} critical)`);
}

// ── Functional Testing Module ──────────────────────────────────

async function runFunctionalModule(
    run: InstanceType<typeof TestRun>,
    project: IProject,
    page: IPageConfig,
    pageUrl: string
): Promise<void> {
    console.log(`\n⚡ Running Functional Tests for ${page.label}...`);
    let brokenLinkCount = 0, consoleErrorCount = 0, formIssueCount = 0;

    // 1. Broken links
    try {
        const brokenLinks = await checkBrokenLinks(
            pageUrl, 
            10000, 
            project.sitePassword,
            project.waitUntil || "domcontentloaded",
            project.blockThirdPartyResources
        );
        brokenLinkCount = brokenLinks.length;
        for (const link of brokenLinks) {
            await saveResultWithPersistence({
                runId: run._id, projectId: project._id,
                category: "broken-link", severity: "critical", module: "functional",
                title: `Broken link: ${link.status || "unreachable"} (${page.label})`,
                description: `${link.text || "Link"} → ${link.url}${link.error ? ` (${link.error})` : ""}`,
                selector: `a[href="${link.url}"]`,
                pageUrl,
            });
        }
    } catch (error) {
        console.error("  ❌ Link check failed:", error);
    }

    // 2. Console errors
    try {
        const consoleErrors = await captureConsoleErrors(
            pageUrl, 
            project.sitePassword,
            project.waitUntil || "domcontentloaded",
            project.blockThirdPartyResources
        );
        consoleErrorCount = consoleErrors.length;
        for (const err of consoleErrors) {
            await saveResultWithPersistence({
                runId: run._id, projectId: project._id,
                category: "console-error",
                severity: err.type === "page-error" ? "critical" : "warning",
                module: "functional",
                title: `${err.type}: ${err.text.substring(0, 60)} (${page.label})`,
                description: err.text,
                consoleMessage: err.text,
                consoleType: err.type,
                pageUrl,
            });
        }
    } catch (error) {
        console.error("  ❌ Console capture failed:", error);
    }

    // 3. Form inspection
    try {
        const forms = await inspectForms(
            pageUrl, 
            project.sitePassword,
            project.waitUntil || "domcontentloaded",
            project.blockThirdPartyResources
        );
        for (const form of forms) {
            if (!form.hasSubmit) {
                formIssueCount++;
                await saveResultWithPersistence({
                    runId: run._id, projectId: project._id,
                    category: "form-failure", severity: "warning", module: "functional",
                    title: `Form missing submit button (${page.label})`,
                    description: `${form.formSelector} (method="${form.method}" action="${form.action}") has ${form.fields.length} fields but no submit button`,
                    selector: form.formSelector,
                    pageUrl,
                });
            }
        }
    } catch (error) {
        console.error("  ❌ Form inspection failed:", error);
    }

    const totalFn = brokenLinkCount + consoleErrorCount + formIssueCount;
    const status: RunStatus = brokenLinkCount > 0 ? "fail" : totalFn > 0 ? "warning" : "pass";
    run.moduleResults = {
        ...run.moduleResults, functional: {
            brokenLinks: brokenLinkCount, consoleErrors: consoleErrorCount,
            formFailures: formIssueCount, navFailures: 0, status,
        }
    };
    await run.save();
    console.log(`  ⚡ Functional: ${totalFn} issues (${brokenLinkCount} broken links, ${consoleErrorCount} console errors, ${formIssueCount} form issues)`);
}

// ── Responsive Testing Module ──────────────────────────────────

async function runResponsiveModule(
    run: InstanceType<typeof TestRun>,
    project: IProject,
    page: IPageConfig,
    pageUrl: string
): Promise<void> {
    console.log(`\n📱 Running Responsive Audit for ${page.label}...`);
    const browser = await chromium.launch({ headless: true });
    try {
        const browserContext = await browser.newContext();
        const browserPage = await browserContext.newPage();
        
        if (project.platform === "shopify" && project.sitePassword) {
            await handleShopifyPassword(browserPage, project.sitePassword);
        }

        console.log(`    🔗 Navigating to ${pageUrl}...`);
        await browserPage.goto(pageUrl, { 
            waitUntil: project.waitUntil || "networkidle", 
            timeout: 60000 
        });
        await browserPage.waitForTimeout(2000);

        const projectDataForAudit = {
            _id: project._id,
            aiTestingEnabled: project.aiTestingEnabled
        };

        const issues = await runResponsiveAudit(
            browserPage,
            pageUrl,
            project._id.toString(),
            run._id.toString(),
            page.path,
            project.aiTestingEnabled // Pass the toggle to the audit function
        );

        for (const issue of issues) {
            // Map responsive severity to TestResult severity
            const severityMap: Record<string, any> = {
                critical: "critical",
                major: "warning",
                minor: "info"
            };
            
            // Map responsive subtype to TestResult category
            const categoryMap: Record<string, any> = {
                overflow: "responsive-layout",
                layout: "responsive-layout",
                font: "responsive-ux",
                touch: "responsive-ux"
            };

            // Build a human-readable title.
            // For AI consolidated slice issues, mention how many sub-findings are bundled.
            let issueTitle: string;
            if (issue.isAI && issue.rawAiIssues && issue.rawAiIssues.length > 1) {
                issueTitle = `🤖 AI Audit: ${issue.rawAiIssues.length} issues found · ${issue.breakpoint} (${page.label})`;
            } else if (issue.isAI) {
                issueTitle = `🤖 AI Audit: ${issue.subtype.toUpperCase()} · ${issue.breakpoint} (${page.label})`;
            } else {
                issueTitle = `${issue.subtype.toUpperCase()}: ${issue.breakpoint} (${page.label})`;
            }

            await saveResultWithPersistence({
                runId: run._id,
                projectId: project._id,
                category: categoryMap[issue.subtype] || "responsive-layout",
                severity: severityMap[issue.severity] || "warning",
                module: "layout",
                viewport: issue.breakpoint,
                title: issueTitle,
                description: issue.message,
                selector: issue.element,
                currentScreenshot: issue.screenshot,
                pageUrl,
                metadata: {
                    viewportWidth: issue.viewport,
                    responsiveSubtype: issue.subtype,
                    isAI: issue.isAI,
                    aiIssues: issue.rawAiIssues  // full structured breakdown for frontend
                }
            });
        }


        const score = calculateResponsiveScore(issues);
        const status: RunStatus = score === 100 ? "pass" : score > 70 ? "warning" : "fail";

        run.moduleResults = {
            ...run.moduleResults,
            responsive: {
                score,
                totalIssues: issues.length,
                status
            }
        };
        await run.save();
        console.log(`  📱 Responsive: Score ${score} (${issues.length} issues)`);

    } catch (error) {
        console.error("  ❌ Responsive audit failed:", error);
    } finally {
        await browser.close();
    }
}
