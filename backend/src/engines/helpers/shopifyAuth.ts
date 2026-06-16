import type { Page } from "playwright";

/**
 * Handles Shopify password-protected storefronts.
 * Detects two common variants:
 *
 * 1. Direct password page (e.g. /password) — has a visible password input + submit
 * 2. "Enter password" link/button — click it first to reveal the password form
 *
 * Returns true if a password page was detected and handled.
 */
export async function handleShopifyPassword(
    page: Page,
    password: string
): Promise<boolean> {
    try {
        const currentUrl = page.url();

        // --- Quick check: is this a Shopify password page? ---
        console.log(`  🔎 Checking for Shopify password page at: ${currentUrl}`);
        const pageInfo = await page.evaluate(() => {
            const url = window.location.href;
            const bodyText = (document.body?.innerText || "").toLowerCase();
            const html = document.documentElement?.innerHTML || "";

            // Check for Shopify password indicators
            const isPasswordUrl = url.includes("/password");
            const hasPasswordText =
                bodyText.includes("password protected") ||
                bodyText.includes("enter store password") ||
                bodyText.includes("opening soon") ||
                bodyText.includes("enter password");
            const hasShopifyMeta =
                html.includes("shopify") || html.includes("Shopify");
            const passwordInputs = Array.from(document.querySelectorAll('input[type="password"]'));
            const hasVisiblePasswordInput = passwordInputs.some(el => {
                const style = window.getComputedStyle(el);
                return style.display !== 'none' && 
                       style.visibility !== 'hidden' && 
                       (el as HTMLElement).offsetWidth > 0 && 
                       (el as HTMLElement).offsetHeight > 0;
            });

            const hasPasswordForm = !!document.querySelector(
                'form[action*="password"]'
            );

            return {
                isLikelyPasswordPage:
                    isPasswordUrl ||
                    hasPasswordText ||
                    hasPasswordForm ||
                    (passwordInputs.length > 0 && hasShopifyMeta),
                hasVisiblePasswordInput,
                debug: {
                    isPasswordUrl,
                    hasPasswordText,
                    hasShopifyMeta,
                    hasPasswordInput: passwordInputs.length > 0,
                    hasVisiblePasswordInput,
                    hasPasswordForm
                }
            };
        });

        console.log("  🔎 Page detection result:", JSON.stringify(pageInfo.debug));

        if (!pageInfo.isLikelyPasswordPage) {
            console.log("  🛑 Not a password page, skipping auth.");
            return false; // Not a password page
        }

        console.log(
            `  🔐 Shopify password page detected at ${currentUrl}`
        );

        // --- Variant 2: Need to click "Enter password" link first ---
        if (!pageInfo.hasVisiblePasswordInput) {
            let revealed = false;

            // Try Playwright locators (these work outside evaluate)
            const enterPasswordLocators = [
                page.getByText("Enter password", { exact: false }),
                page.getByText("Enter using password", { exact: false }),
                page.getByRole("button", { name: /password/i }),
                page.getByRole("link", { name: /password/i }),
                page.locator('a[href*="password"]'),
                page.locator('[class*="password"]').filter({ hasText: /enter|password/i }),
                page.locator("details summary"),
            ];

            for (const locator of enterPasswordLocators) {
                try {
                    const count = await locator.count();
                    if (count > 0) {
                        await locator.first().click({ timeout: 3000 });
                        revealed = true;
                        console.log("  🔓 Clicked 'Enter password' link");
                        await page.waitForTimeout(1500);
                        break;
                    }
                } catch {
                    // Try next locator
                }
            }

            if (!revealed) {
                console.log(
                    "  ⚠️ Could not find 'Enter password' link — trying direct input"
                );
            }
        }

        // --- Fill password input ---
        let passwordInput = null;

        // Try multiple selectors for the password input
        const inputSelectors = [
            'input[type="password"]',
            'input[name="password"]',
            'input[placeholder*="password" i]',
            "#password",
            "#Password",
            'form[action*="password"] input',
        ];

        for (const selector of inputSelectors) {
            try {
                const el = await page.$(selector);
                if (el) {
                    // Check if it's visible
                    const isVisible = await el.isVisible();
                    if (isVisible) {
                        passwordInput = el;
                        break;
                    }
                }
            } catch {
                // Try next
            }
        }

        if (!passwordInput) {
            // Last resort: wait for password input to appear
            try {
                await page.waitForSelector('input[type="password"]', {
                    state: "visible",
                    timeout: 5000,
                });
                passwordInput = await page.$('input[type="password"]');
            } catch {
                console.error("  ❌ No password input found on page");
                return false;
            }
        }

        if (!passwordInput) {
            console.error("  ❌ Password input element is null");
            return false;
        }

        // Clear and fill
        await passwordInput.click();
        await passwordInput.fill(password);
        console.log("  ✏️ Password entered");

        // --- Submit the form ---
        let submitted = false;

        // Try clicking submit button
        const submitLocators = [
            page.locator('form[action*="password"] button[type="submit"]'),
            page.locator('form[action*="password"] input[type="submit"]'),
            page.locator('button[type="submit"]'),
            page.locator('input[type="submit"]'),
            page.getByRole("button", { name: /enter|submit|log in/i }),
        ];

        for (const locator of submitLocators) {
            try {
                const count = await locator.count();
                if (count > 0) {
                    const isVisible = await locator.first().isVisible();
                    if (isVisible) {
                        await Promise.all([
                            page.waitForNavigation({
                                waitUntil: "domcontentloaded",
                                timeout: 15000,
                            }).catch(() => { }),
                            locator.first().click(),
                        ]);
                        submitted = true;
                        console.log("  📤 Form submitted");
                        break;
                    }
                }
            } catch {
                // Try next
            }
        }

        if (!submitted) {
            // Fallback: press Enter
            console.log("  ⏎ Pressing Enter to submit");
            await Promise.all([
                page.waitForNavigation({
                    waitUntil: "domcontentloaded",
                    timeout: 15000,
                }).catch(() => { }),
                page.keyboard.press("Enter"),
            ]);
        }

        // Wait for page to fully load after password submit
        await page.waitForLoadState("domcontentloaded", { timeout: 15000 });
        await page.waitForTimeout(2000);

        // Verify we left the password page
        const newUrl = page.url();
        const stillOnPassword = newUrl.includes("/password");

        if (stillOnPassword) {
            console.error(
                "  ❌ Still on password page — password may be incorrect"
            );
            return false;
        }

        console.log(`  ✅ Password accepted! Now on: ${newUrl}`);
        return true;
    } catch (error) {
        console.error("  ❌ Failed to handle Shopify password:", error);
        return false;
    }
}
