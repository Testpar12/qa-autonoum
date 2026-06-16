import { getProjectPageUrl } from "../src/engines/helpers/urlHelpers.js";

const project1 = {
    url: "https://www.pureswissgold.com",
    platform: "shopify",
    shopifyPreviewThemeId: "153930137828"
};

const project2 = {
    url: "https://google.com/",
    platform: "generic"
};

console.log("TEST 1: Shopify Home");
console.log(getProjectPageUrl(project1, "/"));

console.log("\nTEST 2: Shopify About");
console.log(getProjectPageUrl(project1, "/about"));

console.log("\nTEST 3: Shopify with existing params");
console.log(getProjectPageUrl(project1, "/search?q=test"));

console.log("\nTEST 4: Generic Home");
console.log(getProjectPageUrl(project2, "/"));

console.log("\nTEST 5: Generic Subpage");
console.log(getProjectPageUrl(project2, "contact"));
