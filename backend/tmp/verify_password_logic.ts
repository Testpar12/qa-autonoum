import { chromium } from "playwright";
import { handleShopifyPassword } from "../src/engines/helpers/shopifyAuth.js";

async function testPasswordLogic() {
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    
    // Using the user's URL
    const url = "https://www.pureswissgold.com/?preview_theme_id=153930137828";
    
    console.log(`🚀 Navigating to ${url}...`);
    await page.goto(url, { waitUntil: "networkidle" });
    
    console.log("🕵️ Starting password handling logic...");
    // We'll use a dummy password since we just want to see if it reveals the input
    const result = await handleShopifyPassword(page, "DUMMY_PASSWORD");
    
    console.log(`\n📊 Result: ${result ? "SUCCESS (found/submitted)" : "FAILED (could not handle)"}`);
    
    await browser.close();
}

testPasswordLogic().catch(console.error);
