import { Page } from "playwright";
import { Breakpoint } from "../../config/breakpoints.js";
import { ResponsiveIssue } from "./layoutChecks.js";

export async function runUXChecks(page: Page, bp: Breakpoint): Promise<ResponsiveIssue[]> {
    const issues: ResponsiveIssue[] = [];
    console.log(`    [UX] Checking ${bp.name}...`);

    // 1. Touch Target Size Check
    if (bp.width <= 768) {
        const smallTouchTargets = await page.evaluate(() => {
            const targets = document.querySelectorAll("a, button, input[type='button'], input[type='submit'], select");
            const problems: Array<{ tag: string; label: string; width: number; height: number; selector: string }> = [];

            targets.forEach(el => {
                const rect = el.getBoundingClientRect();
                const style = window.getComputedStyle(el);
                
                if (style.display === 'none' || style.visibility === 'hidden') return;

                if (rect.width < 44 || rect.height < 44) {
                    // Try to generate a selector
                    const tag = el.tagName.toLowerCase();
                    const id = el.id ? '#' + el.id : '';
                    const cls = el.className.toString().split(' ')[0] ? '.' + el.className.toString().split(' ')[0] : '';
                    
                    problems.push({
                        tag,
                        label: el.textContent?.trim().substring(0, 20) || 'unlabeled',
                        width: Math.round(rect.width),
                        height: Math.round(rect.height),
                        selector: `${tag}${id}${cls}`
                    });
                }
            });

            return problems.slice(0, 5);
        });

        if (smallTouchTargets.length > 0) {
            console.log(`    [UX] 🚩 Found ${smallTouchTargets.length} small touch targets`);
        }

        for (const target of smallTouchTargets) {
            issues.push({
                type: "responsive",
                subtype: "touch",
                severity: "major",
                viewport: bp.width,
                breakpoint: bp.name,
                message: `Touch target too small: <${target.tag}> "${target.label}" is ${target.width}x${target.height}px (recommend min 44x44px).`,
                element: target.selector
            });
        }
    }

    // 2. Font Size Check
    const smallFonts = await page.evaluate(() => {
        const textElements = document.querySelectorAll("p, span, a, li, button, input, label");
        const problems: Array<{ tag: string; size: number; text: string; selector: string }> = [];

        textElements.forEach(el => {
            const style = window.getComputedStyle(el);
            const fontSize = parseFloat(style.fontSize);

            if (fontSize > 0 && fontSize < 12) {
                const text = el.textContent?.trim().substring(0, 30) || "";
                if (text.length < 5) return; // Skip tiny icons/symbols

                const tag = el.tagName.toLowerCase();
                const id = el.id ? '#' + el.id : '';
                const cls = el.className.toString().split(' ')[0] ? '.' + el.className.toString().split(' ')[0] : '';

                problems.push({
                    tag,
                    size: Math.round(fontSize),
                    text,
                    selector: `${tag}${id}${cls}`
                });
            }
        });

        return problems.slice(0, 5);
    });

    if (smallFonts.length > 0) {
        console.log(`    [UX] 🚩 Found ${smallFonts.length} small font elements`);
    }

    for (const font of smallFonts) {
        issues.push({
            type: "responsive",
            subtype: "font",
            severity: font.size < 10 ? "critical" : "major",
            viewport: bp.width,
            breakpoint: bp.name,
            message: `Font size too small: ${font.size}px (recommend min 12px) for text "${font.text}".`,
            element: font.selector
        });
    }

    return issues;
}
