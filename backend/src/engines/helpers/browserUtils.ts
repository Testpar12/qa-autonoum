import { type Page } from "playwright";

/**
 * Scrolls the entire page to the bottom and back to the top.
 * This triggers lazy loading, animations, and ensures dynamic content is rendered.
 */
export async function scrollFullPage(page: Page): Promise<void> {
    await page.evaluate(async () => {
        await new Promise<void>((resolve) => {
            let totalHeight = 0;
            const distance = 100; // scroll by 100px at a time
            const timer = setInterval(() => {
                const scrollHeight = document.body.scrollHeight;
                window.scrollBy(0, distance);
                totalHeight += distance;

                if (totalHeight >= scrollHeight) {
                    clearInterval(timer);
                    // Scroll back to top
                    window.scrollTo(0, 0);
                    // Wait a moment for sticky headers or top-of-page animations to settle
                    setTimeout(resolve, 500);
                }
            }, 100); // 100ms interval for relatively fast but effective scroll
        });
    });
}

/**
 * Highlights an element on the page for visual evidence.
 */
export async function highlightElement(page: Page, selector: string): Promise<boolean> {
    try {
        const result = await page.evaluate((sel) => {
            const el = document.querySelector(sel);
            if (!el) return false;

            // Scroll to element
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });

            // Apply highlight styles
            (el as HTMLElement).style.outline = '5px dashed #ef4444';
            (el as HTMLElement).style.outlineOffset = '2px';
            (el as HTMLElement).style.boxShadow = '0 0 0 9999px rgba(0, 0, 0, 0.4)';
            (el as HTMLElement).style.zIndex = '9999999';
            (el as HTMLElement).style.position = 'relative';
            
            return true;
        }, selector);
        
        if (result) {
            // Wait for scroll to settle
            await page.waitForTimeout(500);
        }
        return result;
    } catch (err) {
        return false;
    }
}

/**
 * Removes highlight from an element.
 */
export async function removeHighlight(page: Page, selector: string): Promise<void> {
    try {
        await page.evaluate((sel) => {
            const el = document.querySelector(sel);
            if (!el) return;

            (el as HTMLElement).style.outline = '';
            (el as HTMLElement).style.outlineOffset = '';
            (el as HTMLElement).style.boxShadow = '';
            (el as HTMLElement).style.zIndex = '';
            (el as HTMLElement).style.position = '';
        }, selector);
    } catch (err) {
        // Ignore errors during cleanup
    }
}
/**
 * Draws a highlighted box on a specific area of the page.
 * area: [ymin, xmin, ymax, xmax] normalized to 0-1000
 */
export async function highlightArea(page: Page, area: [number, number, number, number]): Promise<void> {
    const [ymin, xmin, ymax, xmax] = area;

    await page.evaluate(({ ymin, xmin, ymax, xmax }) => {
        const height = document.body.scrollHeight;
        const width = document.body.scrollWidth;

        // Convert normalized to pixels
        const top = (ymin / 1000) * height;
        const left = (xmin / 1000) * width;
        const bottom = (ymax / 1000) * height;
        const right = (xmax / 1000) * width;

        const box = document.createElement('div');
        box.id = 'ai-highlight-box';
        Object.assign(box.style, {
            position: 'absolute',
            top: `${top}px`,
            left: `${left}px`,
            width: `${right - left}px`,
            height: `${bottom - top}px`,
            border: '4px solid #ef4444',
            backgroundColor: 'rgba(239, 68, 68, 0.1)',
            zIndex: '9999999',
            pointerEvents: 'none',
            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.4)'
        });

        document.body.appendChild(box);
        
        // Scroll to the area
        window.scrollTo({ top: top - 200, behavior: 'smooth' });
    }, { ymin, xmin, ymax, xmax });

    await page.waitForTimeout(500);
}

/**
 * Draws a highlighted box based on slice-relative coordinates.
 * area: [ymin, xmin, ymax, xmax] normalized 0-1000 within the slice
 * yStart, yEnd: Absolute Y boundaries of the slice
 */
export async function highlightSliceArea(
    page: Page, 
    area: [number, number, number, number],
    yStart: number,
    yEnd: number
): Promise<void> {
    const [ymin, xmin, ymax, xmax] = area;

    await page.evaluate(({ ymin, xmin, ymax, xmax, yStart, yEnd }) => {
        const sliceHeight = yEnd - yStart;
        const width = document.body.scrollWidth;

        // Convert slice-relative normalized coords to absolute page pixels
        const top = yStart + (ymin / 1000) * sliceHeight;
        const left = (xmin / 1000) * width;
        const bottom = yStart + (ymax / 1000) * sliceHeight;
        const right = (xmax / 1000) * width;

        const box = document.createElement('div');
        box.id = 'ai-highlight-box';
        Object.assign(box.style, {
            position: 'absolute',
            top: `${top}px`,
            left: `${left}px`,
            width: `${right - left}px`,
            height: `${bottom - top}px`,
            border: '4px solid #ef4444',
            backgroundColor: 'rgba(239, 68, 68, 0.1)',
            zIndex: '9999999',
            pointerEvents: 'none',
            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.4)'
        });

        document.body.appendChild(box);
    }, { ymin, xmin, ymax, xmax, yStart, yEnd });

    await page.waitForTimeout(500);
}

/**
 * Removes the area highlight box.
 */
export async function removeAreaHighlight(page: Page): Promise<void> {
    await page.evaluate(() => {
        const boxes = document.querySelectorAll('#ai-highlight-box');
        boxes.forEach(b => b.remove());
    });
}
