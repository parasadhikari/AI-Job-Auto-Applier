require("dotenv").config();

const fs = require("fs");
const path = require("path");
const db = require("./config/db");

async function main() {

    const checks = [];

    function addCheck(name, passed) {

        checks.push({
            check: name,
            status: passed ? "PASS" : "FAIL"
        });
    }

    try {

        const requiredFiles = [

            "services/jobStorageService.js",
            "services/aiMatchingPipeline.js",
            "services/localMatchingService.js",
            "services/localMatchingStorageService.js",
            "services/hybridMatchingService.js",
            "services/jobAvailabilityService.js",
            "services/recruitmentApprovalService.js",
            "services/draftRecipientService.js",
            "services/applicationSafetyService.js",
            "services/applicationSubmissionService.js",
            "services/applicationRecoveryService.js",
            "services/automaticApplicationService.js",
            "services/automationPipelineService.js",
            "services/matchFreshnessService.js",
            "runAutomation.js"

        ];

        for (const file of requiredFiles) {

            addCheck(
                file,
                fs.existsSync(
                    path.join(__dirname, file)
                )
            );
        }

        const requiredTables = [

            "users",
            "job_preferences",
            "jobs",
            "applications",
            "automation_settings",
            "job_filter_results",
            "job_ai_matches",
            "job_local_matches",
            "ai_usage_daily",
            "email_usage_daily",
            "application_email_drafts",
            "automation_runs"

        ];

        const [tables] = await db.execute(
            `SELECT TABLE_NAME AS name
             FROM information_schema.TABLES
             WHERE TABLE_SCHEMA = DATABASE()`
        );

        const existingTables = new Set(
            tables.map(table => table.name)
        );

        for (const table of requiredTables) {

            addCheck(
                "Database: " + table,
                existingTables.has(table)
            );
        }

        addCheck(
            "Gemini API key configured",
            Boolean(process.env.GEMINI_API_KEY)
        );

        addCheck(
            "JWT secret configured",
            String(
                process.env.JWT_SECRET || ""
            ).length >= 64
        );

        addCheck(
            "Live email sending disabled",
            process.env.EMAIL_SEND_ENABLED === "false"
        );

        const [settings] = await db.execute(
            `SELECT *
             FROM automation_settings
             WHERE user_id = 1`
        );

        addCheck(
            "Automation settings available",
            settings.length === 1
        );

        if (settings.length === 1) {

            addCheck(
                "Dry run enabled",
                Number(settings[0].dry_run) === 1
            );

            addCheck(
                "Daily limit between 1 and 20",
                Number(settings[0].daily_application_limit) >= 1 &&
                Number(settings[0].daily_application_limit) <= 20
            );
        }

        console.table(checks);

        const passed = checks.filter(
            item => item.status === "PASS"
        ).length;

        console.log(
            "\nReadiness checks:",
            passed + "/" + checks.length
        );

        if (passed !== checks.length) {
            process.exitCode = 1;
        }

        const [stats] = await db.execute(
            `SELECT
                (SELECT COUNT(*) FROM jobs)
                    AS total_jobs,

                (SELECT COUNT(*) FROM job_ai_matches)
                    AS ai_matches,

                (SELECT COUNT(*) FROM job_local_matches)
                    AS local_matches,

                (SELECT COUNT(*) FROM application_email_drafts)
                    AS email_drafts,

                (SELECT COUNT(*) FROM applications)
                    AS applications,

                (SELECT COUNT(*) FROM jobs
                 WHERE email_application_allowed = 1)
                    AS authorized_email_jobs`
        );

        console.log("\nPROJECT STATISTICS");

        console.table(stats);

    } catch (error) {

        console.error(error.message);

        process.exitCode = 1;

    } finally {

        await db.end();
    }
}

main();