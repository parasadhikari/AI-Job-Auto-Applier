require("dotenv").config();

const fs = require("fs");
const db = require("./config/db");

const {
    getApplicationRoutes
} = require("./services/applicationRoutingService");

function safe(value) {

    return String(value == null ? "-" : value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\|/g, "&#124;")
        .replace(/[\r\n]+/g, " ");
}

async function main() {

    const userId = 1;

    const [runs] = await db.execute(
        `SELECT *
         FROM automation_runs
         WHERE user_id = ?
         ORDER BY id DESC
         LIMIT 1`, [userId]
    );

    const [applications] = await db.execute(
        `SELECT
            a.id,
            j.title,
            j.company,
            a.application_method,
            a.status,
            a.applied_at
         FROM applications a
         JOIN jobs j ON j.id = a.job_id
         WHERE a.user_id = ?
         AND DATE(
            DATE_ADD(a.applied_at, INTERVAL 330 MINUTE)
         ) = DATE(
            DATE_ADD(UTC_TIMESTAMP(), INTERVAL 330 MINUTE)
         )
         ORDER BY a.applied_at DESC`, [userId]
    );

    const result = await getApplicationRoutes(
        userId,
        500
    );

    const routes = result.summary;

    const date = new Date().toLocaleDateString(
        "en-IN", {
            timeZone: "Asia/Kolkata"
        }
    );

    const lines = [
        "# AI Job Auto Applier - Daily Report",
        "",
        "**Date:** " + date,
        "",
        "## Latest automation run",
        ""
    ];

    if (runs.length > 0) {

        const run = runs[0];

        const started = new Date(run.started_at);

        const runDate = started.toLocaleDateString(
            "en-IN",
            { timeZone: "Asia/Kolkata" }
        );

        if (runDate !== date) {

            lines.push(
                "**Warning:** Latest database run is not from today.",
                ""
            );
        }

        if (run.status !== "Completed") {

            lines.push(
                "**Warning:** Automation is incomplete. " +
                "Some vacancies may not have been analyzed.",
                ""
            );
        }

        lines.push(
            "**Run started (IST):** " +
            safe(started.toLocaleString(
                "en-IN",
                { timeZone: "Asia/Kolkata" }
            )),
            ""
        );

        if (run.error_message) {

            lines.push(
                "**Execution errors recorded:** Yes",
                ""
            );
        }

        lines.push(
            "| Metric | Result |",
            "|---|---|",
            "| Run ID | " + safe(run.id) + " |",
            "| Status | " + safe(run.status) + " |"
        );

        Object.keys(run).forEach(function(key) {

            if (
                /discovered|analyzed|generated|sent|matched/i
                .test(key)
            ) {

                lines.push(
                    "| " +
                    safe(key.replace(/_/g, " ")) +
                    " | " +
                    safe(run[key]) +
                    " |"
                );
            }
        });

    } else {

        lines.push("No automation run found.");
    }

    lines.push(
        "",
        "## Current application queue",
        "",
        "| Metric | Count |",
        "|---|---:|",
        "| Candidates checked (maximum 500) | " + routes.total + " |",
        "| Email ready | " + routes.email_ready + " |",
        "| Email approval required | " +
        routes.email_approval_required + " |",
        "| Portal applications | " +
        routes.portal_manual + " |",
        "| Review required | " +
        routes.review_required + " |",
        "| Blocked | " + routes.blocked + " |",
        "",
        "## Applications recorded today",
        ""
    );

    if (applications.length === 0) {

        lines.push(
            "No applications recorded today."
        );

    } else {

        lines.push(
            "| Company | Role | Method | Status |",
            "|---|---|---|---|"
        );

        for (const app of applications) {

            lines.push(
                "| " + safe(app.company) +
                " | " + safe(app.title) +
                " | " + safe(app.application_method) +
                " | " + safe(app.status) +
                " |"
            );
        }
    }

    lines.push(
        "",
        "## Actionable vacancies",
        ""
    );

    const actionable = result.routes.filter(
        function(job) {

            return [
                "EMAIL_READY",
                "EMAIL_APPROVAL_REQUIRED",
                "PORTAL_MANUAL"
            ].includes(job.route);
        }
    );

    if (actionable.length === 0) {

        lines.push(
            "No actionable vacancies identified in the current queue. Pending reviews may contain suitable jobs."
        );

    } else {

        lines.push(
            "| Job ID | Company | Role | Score | Route |",
            "|---|---|---|---:|---|"
        );

        for (const job of actionable) {

            lines.push(
                "| " + safe(job.job_id) +
                " | " + safe(job.company) +
                " | " + safe(job.title) +
                " | " + safe(job.match_score) +
                " | " + safe(job.route) +
                " |"
            );
        }
    }

    lines.push(
        "",
        "---",
        "Report generated without sending applications."
    );

    const report = lines.join("\n");

    console.log(report);

    if (process.env.GITHUB_STEP_SUMMARY) {

        fs.appendFileSync(
            process.env.GITHUB_STEP_SUMMARY,
            report + "\n",
            "utf8"
        );

        console.log(
            "\nGitHub Actions summary updated."
        );
    }
}

main()
    .catch(function(error) {

        console.error(error.message);
        process.exitCode = 1;

    })
    .finally(async function() {

        await db.end();
    });