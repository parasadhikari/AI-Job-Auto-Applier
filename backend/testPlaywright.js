require("dotenv").config();

const {
    launchBrowser
} = require("./services/portalAutomation/browserService");

async function testPlaywright() {

    let browser;

    try {

        const session = await launchBrowser();

        browser = session.browser;

        const page = session.page;

        await page.goto("https://example.com", {
            waitUntil: "domcontentloaded"
        });

        console.log("Browser launched successfully");

        console.log("Page title:", await page.title());

        console.log("Page URL:", page.url());

        await page.screenshot({
            path: "uploads/screenshots/browser-test.png"
        });

        console.log("Screenshot saved");

        console.log("Playwright test passed");

    } catch (error) {

        console.error("Test failed:", error.message);

        process.exitCode = 1;

    } finally {

        if (browser) {
            await browser.close();
        }
    }
}

testPlaywright();