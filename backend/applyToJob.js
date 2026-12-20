require("dotenv").config();

const db = require("./config/db");
const { chromium } = require("playwright");
const readline = require("node:readline/promises");

const {
    preparePortalApplication
} = require("./services/portalAutomation/portalApplicationService");

const {
    getBoardDetails,
    fetchBoard,
    findOfficialJob
} = require("./services/jobAvailabilityService");

async function main() {
    const jobId = Number(process.argv[2]);

    if (!Number.isSafeInteger(jobId) || jobId < 1) {
        throw new Error(
            "Usage: node applyToJob.js JOB_ID"
        );
    }

    let browser;
    let terminal;

    try {
        const result =
            await preparePortalApplication(1, jobId);

        console.log("\n===== APPLICATION ASSISTANT =====");
        console.log("Company:", result.company);
        console.log("Role:", result.title);
        console.log("Location:", result.location);
        console.log("Portal:", result.portal);

        if (!result.can_prepare) {
            console.log("APPLICATION BLOCKED");
            console.log(result.blockers);
            return;
        }

        const url = new URL(result.application_url);

        if (
            url.protocol !== "https:" ||
            url.username ||
            url.password ||
            url.port
        ) {
            throw new Error("Unsafe application URL");
        }

        const details = getBoardDetails(url.href);

        if (!details) {
            console.log("Unsupported official job board");
            console.log("Apply manually:", url.href);
            return;
        }

        const official = findOfficialJob(
            await fetchBoard(details),
            details
        );

        if (!official) {
            throw new Error(
                "Vacancy could not be verified"
            );
        }

        console.log("PASS: Official vacancy verified");

        const [rows] = await db.execute(
            `SELECT j.description,
                    j.min_experience,
                    j.job_type,
                    f.filter_status,
                    m.match_score
             FROM jobs j
             JOIN job_filter_results f
                ON f.job_id = j.id
                AND f.user_id = 1
             LEFT JOIN job_ai_matches m
                ON m.job_id = j.id
                AND m.user_id = 1
             WHERE j.id = ?`, [jobId]
        );

        if (!rows.length) {
            throw new Error("Eligibility data missing");
        }

        const job = rows[0];

        console.log("Employment:", job.job_type);
        console.log("Experience:", job.min_experience);
        console.log("Filter:", job.filter_status);
        console.log("AI score:", job.match_score);

        console.log("\nWarnings:", result.warnings);
        console.log("\nJob description:");
        console.log(job.description);

        terminal = readline.createInterface({
            input: process.stdin,
            output: process.stdout
        });

        const answer = await terminal.question(
            "\nReviewed requirements and want to open application? (yes/no): "
        );

        if (answer.trim().toLowerCase() !== "yes") {
            console.log("Cancelled");
            return;
        }

        const [existing] = await db.execute(
            `SELECT id, status FROM applications
             WHERE user_id = 1 AND job_id = ?`, [jobId]
        );

        if (existing.length) {
            throw new Error("Application already exists");
        }

        url.search = "";
        url.hash = "";

        let applicationUrl = url.href;

        if (details.provider === "Ashby") {
            applicationUrl =
                url.href.replace(/\/$/, "") +
                "/application";
        }

        if (details.provider === "Lever") {
            applicationUrl =
                url.href.replace(/\/$/, "") +
                "/apply";
        }

        browser = await chromium.launch({
            headless: false
        });

        const page = await browser.newPage();

        await page.goto(applicationUrl, {
            waitUntil: "domcontentloaded",
            timeout: 60000
        });

        console.log("\nPASS: Application page opened");

        console.log(
            "Complete the application manually in the browser."
        );

        console.log(
            "Automatic form filling is disabled until permission is verified."
        );

        console.log(
            "Resume and personal information have not been transmitted by this script."
        );

        await terminal.question(
            "\nPress Enter when finished with the browser..."
        );

        console.log(
            "No automatic submission or database record created."
        );

    } finally {
        if (terminal) terminal.close();
        if (browser) await browser.close();
    }
}

main()
    .catch(error => {
        console.error("FAILED:", error.message);
        process.exitCode = 1;
    })
    .finally(() => db.end());