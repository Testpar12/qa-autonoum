import { getProjectPageUrl } from "../src/engines/helpers/urlHelpers.js";

const project1 = {
    url: "https://www.pureswissgold.com",
    platform: "shopify",
    shopifyPreviewThemeId: "153930137828"
};

console.log("TEST 1: Shopify Home (Expecting //?)");
console.log(getProjectPageUrl(project1, "/"));

console.log("\nTEST 2: Shopify Product Page (Expecting //?)");
console.log(getProjectPageUrl(project1, "/products/premium-wooden-framed-poster-2"));

console.log("\nTEST 3: Shopify with existing params (Expecting & as fallback)");
console.log(getProjectPageUrl(project1, "/search?q=test"));
