require("dotenv").config();

process.env.EMAIL_SEND_ENABLED = "false";
process.env.PORTAL_AUTOMATION_ENABLED = "false";
process.env.PORTAL_DRY_RUN = "true";

const db = require("./config/db");

const {
    runAutomation
} = require("./services/automationPipelineService");

async function main() {
    const triggerType =
        process.argv.includes("--scheduled") ?
        "Scheduled" :
        "Manual";

    try {
        console.log("==============================");
        console.log("AI JOB AUTO APPLIER");

        console.log(
            "Started:",
            new Date().toLocaleString("en-IN", {
                timeZone: "Asia/Kolkata"
            })
        );

        console.log(
            "Database mode:",
            process.env.DB_MODE || "local"
        );

        console.log("Trigger:", triggerType);

        console.log("Live sending: DISABLED");
        console.log("Portal submission: DISABLED");

        console.log("==============================");

        const result = await runAutomation(
            1,
            triggerType
        );

        console.log(
            JSON.stringify(result, null, 2)
        );

        if (!result.success) {
            process.exitCode = 1;
        }

        if (Number(result.emails_sent || 0) > 0) {
            console.error(
                "Unexpected email submission detected"
            );

            process.exitCode = 1;
        }

    } catch (error) {
        console.error(
            "Automation runner failed:",
            error.code || error.name || "Unknown error"
        );

        process.exitCode = 1;

    } finally {
        await db.end();
    }
}

main().catch(function() {
    console.error("Automation shutdown failed");
    process.exitCode = 1;
});