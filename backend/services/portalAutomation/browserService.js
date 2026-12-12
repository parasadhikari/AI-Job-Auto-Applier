const { chromium } = require("playwright");

async function launchBrowser() {

    const browser = await chromium.launch({
        headless: process.env.PLAYWRIGHT_HEADLESS === "true"
    });

    const context = await browser.newContext({
        viewport: {
            width: 1366,
            height: 768
        }
    });

    const page = await context.newPage();

    const timeout = Number(
        process.env.PORTAL_TIMEOUT_MS || 30000
    );

    page.setDefaultTimeout(timeout);

    page.setDefaultNavigationTimeout(timeout);

    return {
        browser,
        context,
        page
    };
}

module.exports = {
    launchBrowser
};