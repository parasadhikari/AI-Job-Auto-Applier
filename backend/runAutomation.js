require("dotenv").config();

const db = require("./config/db");

const {
    runAutomation
} = require("./services/automationPipelineService");


async function main() {

    // Force live sending off during testing.

    process.env.EMAIL_SEND_ENABLED = "false";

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

        console.log("Trigger:", triggerType);

        console.log("Live sending: DISABLED");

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

    } catch (error) {

        console.error(
            "Automation runner failed:",
            error.message
        );

        process.exitCode = 1;

    } finally {

        await db.end();
    }
}


main();