require("dotenv").config();

const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");
const readline = require("node:readline/promises");

const db = require("./config/db");

async function main() {

    const jobId = Number(process.argv[2]);

    if (!Number.isSafeInteger(jobId) || jobId < 1) {

        await db.end();

        throw new Error(
            "Usage: node prepareAshbyApplication.js JOB_ID"
        );
    }

    let browser;
    let terminal;

    try {

        console.log("\n===== ASHBY APPLICATION PREPARATION =====");

        const [users] = await db.execute(
            `SELECT name, email, phone,
                    resume_path, linkedin_url
             FROM users
             WHERE id = ?`, [1]
        );

        if (!users.length) {
            throw new Error("User profile not found");
        }

        const user = users[0];

        if (!user.name || !user.email ||
            !user.phone || !user.resume_path) {

            throw new Error(
                "Required profile details are missing"
            );
        }

        const resumeRoot = path.resolve(
            __dirname,
            "uploads/resumes"
        );

        const resumePath = path.resolve(
            __dirname,
            user.resume_path.replace(/\\/g, "/")
        );

        if (!fs.existsSync(resumePath)) {
            throw new Error("Resume file not found");
        }

        const realResume = fs.realpathSync(resumePath);

        const relative = path.relative(
            fs.realpathSync(resumeRoot),
            realResume
        );

        if (relative.startsWith("..") ||
            path.isAbsolute(relative) ||
            path.extname(realResume).toLowerCase() !== ".pdf") {

            throw new Error("Invalid resume path");
        }

        const [jobs] = await db.execute(
            `SELECT id, title, company, job_url
             FROM jobs
             WHERE id = ?
             AND is_active = 1`, [jobId]
        );

        if (!jobs.length) {
            throw new Error("Active job not found");
        }

        const job = jobs[0];

        const [existing] = await db.execute(
            `SELECT id, status
             FROM applications
             WHERE user_id = ?
             AND job_id = ?`,
            [1, jobId]
        );

        if (existing.length > 0) {

            console.log(
                "SKIPPED: Application already exists"
            );

            console.log(
                "Existing status:",
                existing[0].status
            );

            return;
        }

        const url = new URL(job.job_url);

        if (
            url.origin !== "https://jobs.ashbyhq.com" ||
            !/^\/[a-z0-9_-]+\/[a-f0-9-]{36}\/?$/i.test(url.pathname) ||
            url.username ||
            url.password ||
            url.search ||
            url.hash
        ) {
            throw new Error("Unexpected application URL");
        }

        console.log("Profile loaded");
        console.log("Resume found");
        console.log("Company:", job.company);
        console.log("Position:", job.title);

        browser = await chromium.launch({
            headless: false,
            slowMo: 200
        });

        const page = await browser.newPage();

        await page.goto(
            url.href.replace(/\/$/, "") + "/application", {
                waitUntil: "domcontentloaded",
                timeout: 60000
            }
        );

        const nameField = page.getByRole(
            "textbox", { name: /^Name\s*\*?$/i }
        );

        await nameField.waitFor({
            timeout: 30000
        });

        if (new URL(page.url()).origin !== url.origin) {
            throw new Error("Unexpected page redirect");
        }

        await nameField.fill(user.name);

        console.log("PASS: Name filled");

        await page.getByRole("textbox", {
            name: /^Email\s*\*?$/i
        }).fill(user.email);

        console.log("PASS: Email filled");

        await page.getByRole("textbox", {
            name: /Mobile Number/i
        }).fill(user.phone);

        console.log("PASS: Mobile number filled");

        const noConsent = page.getByRole("radio", {
            name: /No.*do not consent/i
        });

        if (await noConsent.count() === 1) {

            await noConsent.check();

            console.log("PASS: WhatsApp consent declined");

        } else {

            console.log(
                "REVIEW: Check WhatsApp consent manually"
            );
        }

        if (user.linkedin_url) {

            await page.getByRole("textbox", {
                name: /LinkedIn Profile Link/i
            }).fill(user.linkedin_url);

            console.log("PASS: LinkedIn URL filled");
        }

        const uploadButton = page.locator(
            "button.ashby-application-form-input-file-dropzone-upload"
        );

        if (await uploadButton.count() !== 1) {
            throw new Error("Resume upload button is not unique");
        }

        await uploadButton.waitFor({
            state: "visible",
            timeout: 15000
        });

        const [fileChooser] = await Promise.all([
            page.waitForEvent("filechooser", {
                timeout: 15000
            }),
            uploadButton.click()
        ]);

        await fileChooser.setFiles(realResume);

        console.log("PASS: Resume file selected");

        console.log(
            "Please verify upload completion in browser."
        );

        console.log("\n===== APPLICATION PREPARED =====");

        console.log("Review all fields in the browser.");
        console.log("Check that resume upload completed.");
        console.log("Do not click Submit Application yet.");
        console.log("Automatic submissions: 0");
        console.log("Database writes: 0");
        console.log("Gemini requests: 0");

        terminal = readline.createInterface({
            input: process.stdin,
            output: process.stdout
        });

        await terminal.question(
            "\nPress Enter after reviewing the form..."
        );

    } finally {

        if (terminal) {
            terminal.close();
        }

        if (browser) {
            await browser.close();
        }

        await db.end();
    }
}

main().catch(function(error) {

    console.error("FAILED:", error.message);

    process.exitCode = 1;
});