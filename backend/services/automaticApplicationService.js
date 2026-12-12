const db = require("../config/db");

const {
    checkApplicationSafety
} = require("./applicationSafetyService");

const {
    submitApplication
} = require("./applicationSubmissionService");

const {
    synchronizeDraftRecipients
} = require("./draftRecipientService");

const {
    getAutomationSettings
} = require("./automationSettingsService");


async function runAutomaticApplications(userId = 1, assertLock = null) {

    const settings = await getAutomationSettings(userId);

    const summary = {
        success: true,
        checked: 0,
        eligible: 0,
        sent: 0,
        dry_runs: 0,
        blocked: 0,
        uncertain: 0,
        failed: 0,
        results: []
    };

    if (!settings) {
        throw new Error("Automation settings missing");
    }

    if (!settings.automation_enabled ||
        !settings.auto_email_apply
    ) {

        return {
            ...summary,
            skipped: true,
            message: "Automatic applications disabled"
        };
    }

    const limit = Math.min(
        20,
        Number(settings.daily_application_limit)
    );

    if (!Number.isInteger(limit) || limit < 1) {
        throw new Error("Invalid application limit");
    }

    await synchronizeDraftRecipients(userId);

    const [drafts] = await db.execute(
        `SELECT
            d.id,
            d.job_id,
            j.company,
            j.title,
            a.match_score

         FROM application_email_drafts d

         JOIN jobs j
            ON j.id = d.job_id

         JOIN job_ai_matches a
            ON a.job_id = d.job_id
            AND a.user_id = d.user_id

         LEFT JOIN applications ap
            ON ap.job_id = d.job_id
            AND ap.user_id = d.user_id

         WHERE d.user_id = ?
            AND d.status = 'Approved'
            AND j.email_application_allowed = 1
            AND j.is_active = 1
            AND a.recommendation = 'Recommended'
            AND ap.id IS NULL

         ORDER BY a.match_score DESC

         LIMIT ?`,

        [userId, limit]
    );

    for (const draft of drafts) {

        summary.checked++;

        try {

            const safety = await checkApplicationSafety(
                userId,
                draft.id
            );

            if (!safety.eligible) {

                summary.blocked++;

                summary.results.push({
                    draft_id: draft.id,
                    company: draft.company,
                    status: "Blocked",
                    blockers: safety.blockers
                });

                continue;
            }

            summary.eligible++;

            if (typeof assertLock !== "function") {
    throw new Error("Automation lock validation required");
}

await assertLock();

const result = await submitApplication(
                userId,
                draft.id,
                true
            );

            let status;

            if (result.sent === true) {

                summary.sent++;
                status = "Applied";

            } else if (result.dry_run === true) {

                summary.dry_runs++;
                status = "Dry Run";

            } else if (result.sent === null) {

                summary.uncertain++;
                status = "Reconciliation Required";

            } else {

                summary.blocked++;
                status = "Blocked";
            }

            summary.results.push({
                draft_id: draft.id,
                company: draft.company,
                status: status,
                result: result
            });

            // Stop on uncertain submission.

            if (result.sent === null) {
                break;
            }

        } catch (error) {

            summary.failed++;

            summary.results.push({
                draft_id: draft.id,
                company: draft.company,
                status: "Failed"
            });

            break;
        }
    }

    summary.success =
        summary.failed === 0 &&
        summary.uncertain === 0;

    return summary;
}


module.exports = {
    runAutomaticApplications
};
