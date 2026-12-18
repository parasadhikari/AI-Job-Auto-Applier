const db = require("../config/db");

const {
    acquireAutomationLock,
    releaseAutomationLock
} = require("../utils/automationLock");

const {
    getAutomationSettings
} = require("./automationSettingsService");

const {
    runAndSaveJobPipeline
} = require("./jobStorageService");

const {
    verifyJobAvailability
} = require("./jobAvailabilityService");

const {
    reviewRecruitmentRecipients
} = require("./recruitmentApprovalService");

const {
    runHybridMatching
} = require("./hybridMatchingService");

const {
    generateApplicationEmail
} = require("./emailGenerationService");

const {
    synchronizeDraftRecipients
} = require("./draftRecipientService");

const {
    reconcileApplications
} = require("./applicationRecoveryService");

const { runApplicationDryRun } = require("./applicationDryRunService");

let running = false;

async function runAutomation(
    userId = 1,
    triggerType = "Manual"
) {
    if (running) {
        return {
            success: false,
            message: "Automation already running"
        };
    }

    running = true;

    let lock = null;
    let runId = null;

    const errors = [];

    if (
        process.env.GMAIL_PREFLIGHT_STATUS &&
        process.env.GMAIL_PREFLIGHT_STATUS !== "success"
    ) {

        errors.push("Gmail preflight failed");

        console.warn(
            "Gmail preflight failed. " +
            "Automatic submission will remain blocked."
        );
    }

    if (
        process.env.GEMINI_PREFLIGHT_STATUS &&
        process.env.GEMINI_PREFLIGHT_STATUS !== "success"
    ) {

        errors.push("Gemini preflight failed");

        console.warn(
            "Gemini preflight failed. " +
            "Automatic submission will remain blocked."
        );
    }

    const summary = {
        jobs_discovered: 0,
        jobs_analyzed: 0,
        jobs_locally_screened: 0,
        vacancies_verified: 0,
        recruitment_invitations: 0,
        emails_generated: 0,
        emails_sent: 0,
        applications_recovered: 0,
        applications_unresolved: 0,
        quota_exhausted: false,
        live_sending_enabled:
            process.env.EMAIL_SEND_ENABLED === "true" &&
            process.env.AUTOMATIC_APPLICATION_ENABLED === "true"
    };

    async function runStage(name, callback) {
        console.log("START:", name);

        try {
            await callback();

            console.log("FINISHED:", name);

        } catch (error) {
            errors.push(name + " failed");

            console.error(
                "FAILED:",
                name,
                error.code || error.name || "Unknown error"
            );
        }
    }

    try {
        lock = await acquireAutomationLock(userId);

        if (!lock) {
            return {
                success: false,
                message: "Another automation is running"
            };
        }

        const settings =
            await getAutomationSettings(userId);

        if (!settings) {
            throw new Error(
                "Automation settings missing"
            );
        }

        if (
            triggerType === "Scheduled" &&
            !settings.automation_enabled
        ) {
            return {
                success: true,
                skipped: true,
                message: "Scheduled automation disabled"
            };
        }

        // Prevent repeated scheduled executions on the same IST day.

        if (triggerType === "Scheduled") {

            const [existingRuns] = await db.execute(
                `SELECT id, status
                 FROM automation_runs
                 WHERE user_id = ?
                   AND trigger_type = 'Scheduled'
                   AND DATE(
                       DATE_ADD(started_at, INTERVAL 330 MINUTE)
                   ) = DATE(
                       DATE_ADD(UTC_TIMESTAMP(), INTERVAL 330 MINUTE)
                   )
                 ORDER BY id DESC
                 LIMIT 1`,
                [userId]
            );

            if (existingRuns.length > 0) {

                console.log(
                    "Scheduled automation already attempted today:",
                    existingRuns[0].id
                );

                return {
                    success: true,
                    skipped: true,
                    existing_run_id: existingRuns[0].id,
                    existing_status: existingRuns[0].status,
                    emails_sent: 0,
                    message: "Daily scheduled automation already attempted"
                };
            }
        }

        const [run] = await db.execute(
            `INSERT INTO automation_runs (
                user_id,
                trigger_type,
                status
            )
            VALUES (?, ?, 'Running')`, [userId, triggerType]
        );

        runId = run.insertId;

        console.log("Automation started:", runId);

        // 1. Recover uncertain applications.

        await runStage(
            "Application recovery",
            async function() {
                const recovery =
                    await reconcileApplications(
                        userId,
                        20
                    );

                summary.applications_recovered =
                    Number(recovery.recovered || 0);

                summary.applications_unresolved =
                    Number(recovery.unresolved || 0);

                if (Number(recovery.failed || 0) > 0) {
                    errors.push(
                        "Application recovery incomplete"
                    );
                }

                if (summary.applications_unresolved > 0) {
                    errors.push(
                        "Unresolved applications require review"
                    );
                }
            }
        );

        // 2. Discover and filter jobs.

        await runStage(
            "Job discovery",
            async function() {
                const result =
                    await runAndSaveJobPipeline(userId);

                if (result && result.success === false) {
                    errors.push(
                        "Job discovery incomplete"
                    );
                }

                const [rows] = await db.execute(
                    `SELECT COUNT(*) AS total
                     FROM jobs j

                     JOIN job_filter_results f
                        ON f.job_id = j.id

                     JOIN automation_runs r
                        ON r.id = ?

                     WHERE f.user_id = ?
                        AND j.last_seen_at >= r.started_at`, [runId, userId]
                );

                summary.jobs_discovered =
                    Number(rows[0].total || 0);
            }
        );

        // 3. Verify vacancies.

        await runStage(
            "Vacancy verification",
            async function() {
                const result =
                    await verifyJobAvailability(
                        userId,
                        100
                    );

                summary.vacancies_verified =
                    Number(result.active || 0);

                if (
                    result.success === false ||
                    Number(result.failed || 0) > 0
                ) {
                    errors.push(
                        "Vacancy verification incomplete"
                    );
                }
            }
        );

        // 4. Verify recruitment invitations.

        await runStage(
            "Recruitment verification",
            async function() {
                const result =
                    await reviewRecruitmentRecipients(
                        userId,
                        100
                    );

                summary.recruitment_invitations =
                    Number(
                        result.explicit_invitations || 0
                    );

                if (
                    result.success === false ||
                    Number(result.failed || 0) > 0
                ) {
                    errors.push(
                        "Recruitment verification incomplete"
                    );
                }
            }
        );

        // 5. Run AI and local matching.

        await runStage(
            "Hybrid matching",
            async function() {
                const result =
                    await runHybridMatching(
                        userId,
                        10,
                        500
                    );

                summary.jobs_analyzed =
                    Number(
                        result.summary.ai_analyzed || 0
                    );

                summary.jobs_locally_screened =
                    Number(
                        result.summary.locally_screened || 0
                    );

                summary.quota_exhausted =
                    Boolean(
                        result.summary.quota_exhausted
                    );

                if (!result.success) {
                    errors.push(
                        "Hybrid matching incomplete"
                    );
                }

                console.log(
                    "AI analyzed:",
                    summary.jobs_analyzed
                );

                console.log(
                    "Locally screened:",
                    summary.jobs_locally_screened
                );
            }
        );

                // Classify available application methods.

        await runStage(
            "Application routing",
            async function() {

                const {
                    getApplicationRoutes
                } = require("./applicationRoutingService");

                const result = await getApplicationRoutes(
                    userId,
                    500
                );

                summary.application_routing = result.summary;

                console.log(
                    "Application routing:",
                    JSON.stringify(result.summary)
                );

                console.table(
                    result.routes
                        .filter(function(job) {
                            return job.route !== "BLOCKED" &&
                                job.route !== "REVIEW_REQUIRED";
                        })
                        .map(function(job) {
                            return {
                                id: job.job_id,
                                company: job.company,
                                title: job.title,
                                route: job.route,
                                score: job.match_score
                            };
                        })
                );
            }
        );

        // 6. Generate application drafts.

        await runStage(
            "Draft generation",
            async function() {
                const limit = Math.min(
                    20,
                    Number(
                        settings.daily_application_limit
                    )
                );

                const minimumScore = Number(
                    settings.minimum_match_score
                );

                if (!Number.isInteger(limit) ||
                    limit < 1
                ) {
                    throw new Error(
                        "Invalid draft limit"
                    );
                }

                if (!Number.isFinite(minimumScore) ||
                    minimumScore < 75 ||
                    minimumScore > 100
                ) {
                    throw new Error(
                        "Invalid minimum match score"
                    );
                }

                const [jobs] = await db.execute(
                    `SELECT
                        j.id,
                        a.match_score

                     FROM jobs j

                     JOIN job_ai_matches a
                        ON a.job_id = j.id

                     JOIN job_filter_results f
                        ON f.job_id = j.id
                        AND f.user_id = a.user_id

                     LEFT JOIN application_email_drafts d
                        ON d.job_id = j.id
                        AND d.user_id = a.user_id

                     LEFT JOIN applications ap
                        ON ap.job_id = j.id
                        AND ap.user_id = a.user_id

                     WHERE a.user_id = ?
                        AND a.match_score >= ?
                        AND a.recommendation = 'Recommended'
                        AND a.confidence = 'High'
                        AND f.filter_status = 'Matched'
                        AND j.is_active = 1

                        AND a.matched_at >=
                            UTC_TIMESTAMP() - INTERVAL 24 HOUR

                        AND a.matched_at <=
                            UTC_TIMESTAMP()

                        AND j.availability_verified_at >=
                            UTC_TIMESTAMP() - INTERVAL 12 HOUR

                        AND j.availability_verified_at <=
                            UTC_TIMESTAMP()

                        AND j.email_application_allowed = 1
                        AND j.hr_email IS NOT NULL
                        AND j.email_verification_url = j.job_url
                        AND j.email_verification_evidence IS NOT NULL
                        AND j.email_verified_at BETWEEN
                            UTC_TIMESTAMP() - INTERVAL 12 HOUR
                            AND UTC_TIMESTAMP()
                        AND d.id IS NULL
                        AND ap.id IS NULL

                     ORDER BY a.match_score DESC

                     LIMIT ${limit}`, [
                        userId,
                        minimumScore
                    ]
                );

                for (const job of jobs) {
                    try {
                        const result =
                            await generateApplicationEmail(
                                userId,
                                job.id,
                                "Template"
                            );

                        if (
                            result &&
                            result.success !== false &&
                            !result.cached
                        ) {
                            summary.emails_generated++;
                        } else if (!result ||
                            result.success === false
                        ) {
                            errors.push(
                                "Draft generation failed for job " +
                                job.id
                            );
                        }

                    } catch (error) {
                        errors.push(
                            "Draft generation failed for job " +
                            job.id
                        );
                    }
                }
            }
        );

        // 7. Synchronize draft recipients.

        await runStage(
            "Recipient synchronization",
            async function() {
                await synchronizeDraftRecipients(
                    userId
                );
            }
        );

        // 8. Read-only application validation.
        await runStage("Application dry run", async function() {
            const result = await runApplicationDryRun(userId);
            summary.application_dry_run = {
                checked: result.checked,
                prepared: result.prepared,
                blocked: result.blocked,
                failed: result.failed
            };
            if (!result.success || result.emails_sent !== 0) {
                errors.push("Application dry run failed");
            }
        });

        // Live application submission disabled.

        console.log(
            "Checking automatic submission settings"
        );

        const { executeAutomaticSubmission } =
    require("./automaticSubmissionGateway");

await runStage("Automatic submission", async function() {

    const routing = summary.application_routing;

    let result;

    if (
        routing &&
        routing.email_ready === 0
    ) {
        console.log(
            "Automatic submission skipped: No eligible emails"
        );

        result = {
            success: true,
            skipped: true,
            sent: 0,
            reason: "No eligible email applications"
        };
    } else {
        result = await executeAutomaticSubmission(
            userId,
            lock,
            errors
        );
    }

    summary.automatic_submission = result;
    summary.emails_sent = Number(result.sent || 0);

    if (!result.success) {
        errors.push("Automatic submission failed");
    }
});

        // 9. Save execution history.

        const status = errors.length > 0 ?
            "Partial" :
            "Completed";

        await db.execute(
            `UPDATE automation_runs

             SET status = ?,
                 jobs_discovered = ?,
                 jobs_analyzed = ?,
                 emails_generated = ?,
                 emails_sent = ?,
                 error_message = ?,
                 completed_at = NOW()

             WHERE id = ?`, [
                status,
                summary.jobs_discovered,
                summary.jobs_analyzed,
                summary.emails_generated,
                summary.emails_sent,
                errors.length > 0 ?
                errors.join("; ") :
                null,
                runId
            ]
        );

        await db.execute(
            `UPDATE automation_settings
             SET last_run_at = NOW()
             WHERE user_id = ?`, [userId]
        );

        console.log(
            "Automation finished:",
            status
        );

        return {
            success: errors.length === 0,
            run_id: runId,
            status: status,
            ...summary,
            errors: errors
        };

    } catch (error) {
        if (runId) {
            try {
                await db.execute(
                    `UPDATE automation_runs
                     SET status = 'Failed',
                         error_message = ?,
                         completed_at = NOW()
                     WHERE id = ?`, [
                        "Automation execution failed",
                        runId
                    ]
                );
            } catch (historyError) {
                console.error(
                    "Could not update automation history"
                );
            }
        }

        console.error(
            "Automation failed:",
            error.code || error.name || "Unknown error"
        );

        return {
            success: false,
            run_id: runId,
            message: "Automation execution failed"
        };

    } finally {
        try {
            if (lock) {
                await releaseAutomationLock(lock);
            }
        } finally {
            running = false;
        }
    }
}

async function getAutomationHistory(userId = 1) {
    const [rows] = await db.execute(
        `SELECT *
         FROM automation_runs
         WHERE user_id = ?
         ORDER BY started_at DESC, id DESC
         LIMIT 30`, [userId]
    );

    return rows;
}

module.exports = {
    runAutomation,
    getAutomationHistory
};

