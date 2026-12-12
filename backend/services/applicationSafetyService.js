const db = require("../config/db");

const {
    isValidEmail
} = require("./gmailSendService");

async function checkApplicationSafety(
    userId,
    draftId,
    executor = db
) {
    const [rows] = await executor.execute(
        `SELECT
            d.*,
            j.title,
            j.company,
            j.hr_email,
            j.email_application_allowed,
            j.is_active,
            j.email_verification_url,
            j.email_verification_evidence,

            (
                j.availability_verified_at >=
                    UTC_TIMESTAMP() - INTERVAL 12 HOUR
                AND j.availability_verified_at <=
                    UTC_TIMESTAMP()
            ) AS availability_fresh,

            (
                j.email_verified_at >=
                    UTC_TIMESTAMP() - INTERVAL 12 HOUR
                AND j.email_verified_at <=
                    UTC_TIMESTAMP()
            ) AS email_verification_fresh,

            (
                a.matched_at >=
                    UTC_TIMESTAMP() - INTERVAL 24 HOUR
                AND a.matched_at <=
                    UTC_TIMESTAMP()
            ) AS ai_match_fresh,

            u.resume_path,
            f.filter_status,
            a.match_score,
            a.recommendation,
            a.confidence,

            s.dry_run,
            s.automation_enabled,
            s.auto_email_apply,
            s.daily_application_limit,
            s.minimum_match_score

         FROM application_email_drafts d

         JOIN jobs j
            ON j.id = d.job_id

         JOIN users u
            ON u.id = d.user_id

         JOIN automation_settings s
            ON s.user_id = d.user_id

         LEFT JOIN job_filter_results f
            ON f.job_id = d.job_id
            AND f.user_id = d.user_id

         LEFT JOIN job_ai_matches a
            ON a.job_id = d.job_id
            AND a.user_id = d.user_id

         WHERE d.id = ?
            AND d.user_id = ?`,

        [draftId, userId]
    );

    if (rows.length === 0) {
        throw new Error("Application draft not found");
    }

    const draft = rows[0];
    const blockers = [];

    if (draft.status !== "Approved") {
        blockers.push("Email draft is not approved");
    }

    if (Number(draft.email_application_allowed) !== 1) {
        blockers.push("Email applications are not permitted");
    }

    if (!isValidEmail(draft.recipient_email)) {
        blockers.push("Verified recipient is unavailable");
    }

    if (draft.recipient_email !== draft.hr_email) {
        blockers.push("Recipient does not match job record");
    }

    if (!draft.email_verification_url ||
        !draft.email_verification_evidence
    ) {
        blockers.push("Official recruitment evidence is missing");
    }

    if (Number(draft.email_verification_fresh) !== 1) {
        blockers.push(
            "Recruitment email verification is missing or expired"
        );
    }

    if (
        Number(draft.is_active) !== 1 ||
        Number(draft.availability_fresh) !== 1
    ) {
        blockers.push(
            "Vacancy verification is missing or expired"
        );
    }

    if (!draft.resume_path) {
        blockers.push("Resume is missing");
    }

    if (draft.filter_status !== "Matched") {
        blockers.push("Job eligibility requires review");
    }

    if (draft.recommendation !== "Recommended") {
        blockers.push(
            "Job is not recommended for automatic application"
        );
    }

    if (draft.confidence !== "High") {
        blockers.push("Matching confidence is insufficient");
    }

    if (Number(draft.ai_match_fresh) !== 1) {
        blockers.push("AI match is missing or expired");
    }

    const minimumScore = Number(draft.minimum_match_score);
    const matchScore = Number(draft.match_score);

    if (
        draft.match_score === null ||
        !Number.isFinite(matchScore) ||
        !Number.isInteger(minimumScore) ||
        minimumScore < 75 ||
        minimumScore > 100 ||
        matchScore < minimumScore ||
        matchScore > 100
    ) {
        blockers.push("Minimum matching score not satisfied");
    }

    const [applications] = await executor.execute(
        `SELECT id, status
         FROM applications
         WHERE user_id = ?
            AND job_id = ?`,

        [userId, draft.job_id]
    );

    if (applications.length > 0) {
        blockers.push(
            "Existing application record requires review"
        );
    }

    const [usage] = await executor.execute(
        `SELECT requests_used AS total
         FROM email_usage_daily
         WHERE user_id = ?
            AND usage_date = DATE(
                UTC_TIMESTAMP() + INTERVAL 330 MINUTE
            )`,

        [userId]
    );

    const environmentLimit = Number(
        process.env.EMAIL_DAILY_SEND_LIMIT || 5
    );

    const settingsLimit = Number(
        draft.daily_application_limit
    );

    const dailyLimit = Math.min(
        20,
        environmentLimit,
        settingsLimit
    );

    const used = usage.length > 0 ?
        Number(usage[0].total) :
        0;

    if (!Number.isInteger(environmentLimit) ||
        environmentLimit < 1 ||
        !Number.isInteger(settingsLimit) ||
        settingsLimit < 1 ||
        settingsLimit > 20
    ) {
        blockers.push("Invalid daily application limit");

    } else if (!Number.isInteger(used) ||
        used < 0
    ) {
        blockers.push("Invalid daily application usage");

    } else if (used >= dailyLimit) {
        blockers.push("Daily application limit reached");
    }

    return {
        eligible: blockers.length === 0,
        blockers: blockers,
        draft_id: draft.id,
        job_id: draft.job_id,
        title: draft.title,
        company: draft.company,
        match_score: draft.match_score,
        ai_match_fresh: Number(draft.ai_match_fresh) === 1,
        dry_run: Boolean(draft.dry_run),
        live_sending_enabled: process.env.EMAIL_SEND_ENABLED === "true",
        daily_limit: dailyLimit,
        daily_used: used
    };
}

module.exports = {
    checkApplicationSafety
};