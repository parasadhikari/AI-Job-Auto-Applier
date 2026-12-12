require("dotenv").config();

process.env.EMAIL_SEND_ENABLED = "false";
process.env.PORTAL_AUTOMATION_ENABLED = "false";
process.env.PORTAL_DRY_RUN = "true";

const db = require("./config/db");

const {
    runApplicationDryRun
} = require("./services/applicationDryRunService");

async function main() {

    try {

        console.log("==============================");
        console.log("APPLICATION DRY RUN TEST");
        console.log("==============================");

        const result = await runApplicationDryRun(1);

        console.log(
            JSON.stringify(result, null, 2)
        );

        if (!result.success || result.emails_sent !== 0) {
            process.exitCode = 1;
        }

    } catch (error) {

        console.error(
            "Dry run failed:",
            error.code || error.name
        );

        process.exitCode = 1;

    } finally {

        await db.end();
    }
}

main().catch(function() {
    console.error("Shutdown failed");
    process.exitCode = 1;
});