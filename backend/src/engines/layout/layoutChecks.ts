import { Page } from "playwright";
import { Breakpoint } from "../../config/breakpoints.js";

export interface AiIssueDetail {
    severity: string;
    category: string;
    element: string;
    description: string;
    absoluteYPx?: number;
    coordinates?: number[];
}

export interface ResponsiveIssue {
    type: "responsive";
    subtype: "overflow" | "layout" | "font" | "touch";
    severity: "critical" | "major" | "minor";
    viewport: number;
    breakpoint: string;
    message: string;
    element?: string;
    screenshot?: string;
    isAI?: boolean;
    rawAiIssues?: AiIssueDetail[];
}

export async function runLayoutChecks(page: Page, bp: Breakpoint): Promise<ResponsiveIssue[]> {
    const issues: ResponsiveIssue[] = [];
    console.log(`    [Layout] Checking ${bp.name}...`);

    // 1. Horizontal Scroll Detection
    const scrollData = await page.evaluate(() => {
        return {
            hasScroll: document.body.scrollWidth > window.innerWidth,
            scrollWidth: document.body.scrollWidth,
            innerWidth: window.innerWidth
        };
    });

    if (scrollData.hasScroll) {
        console.log(`    [Layout] 🚩 Scroll detected: ${scrollData.scrollWidth} > ${scrollData.innerWidth}`);
        issues.push({
            type: "responsive",
            subtype: "overflow",
            severity: "critical",
            viewport: bp.width,
            breakpoint: bp.name,
            message: `Horizontal scroll detected: Page width (${scrollData.scrollWidth}px) exceeds viewport (${bp.width}px).`,
        });
    }

    // 2. Element Overflow Detection
    const overflows = await page.evaluate(() => {
        const elements = document.querySelectorAll("*");
        const problems: Array<{ tag: string; id: string; cls: string; overflow: number }> = [];

        elements.forEach(el => {
            const style = window.getComputedStyle(el);
            if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return;

            const rect = el.getBoundingClientRect();
            const overflow = Math.round(rect.right - window.innerWidth);
            
            // If it overflows but is positioned extremely far away (> 5000px), 
            // it's almost certainly an off-screen utility/animation state, not a bug.
            if (overflow > 1 && overflow < 5000) {
                problems.push({
                    tag: el.tagName.toLowerCase(),
                    id: el.id,
                    cls: el.className.toString(),
                    overflow: overflow
                });
            }
        });

        // Return top 5 most significant overflows
        return problems.sort((a, b) => b.overflow - a.overflow).slice(0, 5);
    });

    if (overflows.length > 0) {
        console.log(`    [Layout] 🚩 ${overflows.length} overflowing elements found`);
    }

    for (const ov of overflows) {
        issues.push({
            type: "responsive",
            subtype: "overflow",
            severity: ov.overflow > 20 ? "critical" : "major",
            viewport: bp.width,
            breakpoint: bp.name,
            message: `Element <${ov.tag}> overflows viewport by ${ov.overflow}px.`,
            element: `${ov.tag}${ov.id ? '#' + ov.id : ''}${ov.cls ? '.' + ov.cls.split(' ').join('.') : ''}`
        });
    }

    // 3. Layout Collapse Detection (Stacked UI Check)
    if (bp.width <= 480) {
        const unstackedRows = await page.evaluate(() => {
            const rows = document.querySelectorAll(".row, .flex, .grid, section");
            const issues: string[] = [];
            
            rows.forEach(row => {
                const children = Array.from(row.children).filter(c => {
                    const style = window.getComputedStyle(c);
                    return style.display !== 'none' && style.visibility !== 'hidden';
                });
                
                if (children.length >= 2) {
                    const first = children[0].getBoundingClientRect();
                    const last = children[children.length - 1].getBoundingClientRect();
                    
                    // If first and last children are still on the same Y axis, they haven't stacked
                    if (Math.abs(first.top - last.top) < 10 && first.width > 50 && last.width > 50) {
                        issues.push(row.tagName.toLowerCase() + (row.className ? '.' + row.className.toString().split(' ').join('.') : ''));
                    }
                }
            });
            return issues.slice(0, 3);
        });

        if (unstackedRows.length > 0) {
            console.log(`    [Layout] 🚩 ${unstackedRows.length} unstacked rows found on mobile`);
        }

        for (const row of unstackedRows) {
            issues.push({
                type: "responsive",
                subtype: "layout",
                severity: "major",
                viewport: bp.width,
                breakpoint: bp.name,
                message: "Layout elements failed to stack on mobile viewport.",
                element: row
            });
        }
    }

    return issues;
}
