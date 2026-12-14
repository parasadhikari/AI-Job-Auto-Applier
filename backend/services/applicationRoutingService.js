const db = require("../config/db");

const {
    detectPortal,
    getPortalPolicy
} = require("./portalAutomation/portalDetector");

function classifyApplicationRoute(job, minimumScore = 75) {

    const result = {
        job_id: job.id,
        title: job.title,
        company: job.company,
        location: job.location,
        job_url: job.job_url,
        match_score: job.match_score,
        route: "REVIEW_REQUIRED",
        reasons: [],
        portal: null,
        automatic_submission_allowed: false
    };

    function finish(route, reason) {
        result.route = route;
        result.reasons.push(reason);
        return result;
    }

    if (job.application_id !== null &&
        job.application_id !== undefined) {

        return finish(
            "BLOCKED",
            "Application record already exists"
        );
    }

    if (job.is_active !== null &&
        job.is_active !== undefined &&
        Number(job.is_active) === 0) {

        return finish(
            "BLOCKED",
            "Vacancy is inactive"
        );
    }

    if (job.filter_status === "Rejected") {
        return finish(
            "BLOCKED",
            "Job eligibility rejected"
        );
    }

    try {
        const url = new URL(job.job_url);

        if (url.username || url.password ||
            url.protocol !== "https:") {

            throw new Error("Unsafe URL");
        }

        result.portal = detectPortal(job.job_url);

    } catch (error) {

        return finish(
            "BLOCKED",
            "Invalid application URL"
        );
    }

    if (job.filter_status !== "Matched") {

        return finish(
            "REVIEW_REQUIRED",
            "Job eligibility requires review"
        );
    }

    if (Number(job.is_active) !== 1 ||
        Number(job.availability_fresh) !== 1) {

        return finish(
            "REVIEW_REQUIRED",
            "Vacancy verification missing or expired"
        );
    }

    if (Number(job.ai_match_fresh) !== 1) {

        return finish(
            "REVIEW_REQUIRED",
            "AI matching missing or expired"
        );
    }

    if (job.recommendation === "Not Recommended") {

        return finish(
            "BLOCKED",
            "AI matching rejected this opportunity"
        );
    }

    const score = Number(job.match_score);

    if (job.match_score === null ||
        job.match_score === undefined ||
        !Number.isFinite(score) ||
        score < minimumScore ||
        score > 100 ||
        job.confidence !== "High" ||
        job.recommendation !== "Recommended") {

        return finish(
            "REVIEW_REQUIRED",
            "Matching requirements not satisfied"
        );
    }

    if (!job.resume_path) {

        return finish(
            "REVIEW_REQUIRED",
            "Candidate resume is missing"
        );
    }

    let invitation = null;

    try {

        const evidence =
            typeof job.email_verification_evidence === "string" ?
            JSON.parse(job.email_verification_evidence) :
            job.email_verification_evidence;

        if (Array.isArray(evidence) &&
            evidence.length === 1 &&
            evidence[0] &&
            typeof evidence[0].email === "string" &&
            typeof evidence[0].evidence === "string" &&
            evidence[0].evidence.trim()) {

            invitation = evidence[0];
        }

    } catch (error) {
        invitation = null;
    }

    const officialInvitation = Boolean(
        job.source === "Company Website" &&
        invitation &&
        job.email_verification_url === job.job_url
    );

    if (officialInvitation) {

        if (Number(job.email_application_allowed) === 1 &&
            Number(job.email_verification_fresh) === 1 &&
            job.hr_email === invitation.email &&
            job.recipient_email === invitation.email &&
            job.draft_status === "Approved") {

            return finish(
                "EMAIL_READY",
                "Ready for final email safety validation"
            );
        }

        return finish(
            "EMAIL_APPROVAL_REQUIRED",
            "Recruitment recipient or draft requires approval"
        );
    }

    const policy = getPortalPolicy(result.portal);

    result.portal_policy = policy;

    return finish(
        "PORTAL_MANUAL",
        "Apply through the official career portal"
    );
}

async function getApplicationRoutes(
    userId = 1,
    limit = 100
) {

    if (!Number.isInteger(userId) || userId < 1) {
        throw new Error("Invalid user ID");
    }

    if (!Number.isInteger(limit) ||
        limit < 1 ||
        limit > 500) {

        throw new Error("Invalid routing limit");
    }

    const [settings] = await db.execute(
        `SELECT minimum_match_score
         FROM automation_settings
         WHERE user_id = ?`, [userId]
    );

    if (!settings.length) {
        throw new Error("Automation settings missing");
    }

    const minimumScore = Number(
        settings[0].minimum_match_score
    );

    if (!Number.isInteger(minimumScore) ||
        minimumScore < 75 ||
        minimumScore > 100) {

        throw new Error("Invalid minimum match score");
    }

    const model = process.env.GEMINI_MODEL ||
        "gemini-3.5-flash-lite";

    const [jobs] = await db.execute(
        `SELECT
            j.id,
            j.title,
            j.company,
            j.location,
            j.job_url,
            j.source,
            j.is_active,
            j.hr_email,
            j.email_application_allowed,
            j.email_verification_url,
            j.email_verification_evidence,

            (
                j.availability_verified_at BETWEEN
                UTC_TIMESTAMP() - INTERVAL 12 HOUR
                AND UTC_TIMESTAMP()
            ) AS availability_fresh,

            (
                j.email_verified_at BETWEEN
                UTC_TIMESTAMP() - INTERVAL 12 HOUR
                AND UTC_TIMESTAMP()
            ) AS email_verification_fresh,

            (
                a.matched_at BETWEEN
                UTC_TIMESTAMP() - INTERVAL 24 HOUR
                AND UTC_TIMESTAMP()
                AND a.model_name = ?
                AND CHAR_LENGTH(
                    TRIM(COALESCE(j.description, ''))
                ) >= 200
            ) AS ai_match_fresh,

            f.filter_status,
            a.match_score,
            a.recommendation,
            a.confidence,
            u.resume_path,
            d.status AS draft_status,
            d.recipient_email,
            ap.id AS application_id

         FROM job_filter_results f

         JOIN jobs j
            ON j.id = f.job_id

         JOIN users u
            ON u.id = f.user_id

         LEFT JOIN job_ai_matches a
            ON a.job_id = j.id
            AND a.user_id = f.user_id

         LEFT JOIN application_email_drafts d
            ON d.job_id = j.id
            AND d.user_id = f.user_id

         LEFT JOIN applications ap
            ON ap.job_id = j.id
            AND ap.user_id = f.user_id

         WHERE f.user_id = ?
            AND f.filter_status IN ('Matched', 'Review')
            AND ap.id IS NULL

         ORDER BY
            FIELD(f.filter_status, 'Matched', 'Review'),
            a.match_score DESC,
            j.last_seen_at DESC

         LIMIT ${limit}`, [model, userId]
    );

    const routes = jobs.map(function(job) {

        return classifyApplicationRoute(
            job,
            minimumScore
        );
    });

    const summary = {
        total: routes.length,
        email_ready: 0,
        email_approval_required: 0,
        portal_manual: 0,
        review_required: 0,
        blocked: 0
    };

    for (const item of routes) {
        summary[item.route.toLowerCase()]++;
    }

    return {
        success: true,
        summary: summary,
        routes: routes,
        emails_sent: 0,
        portal_submissions: 0
    };
}

module.exports = {
    classifyApplicationRoute,
    getApplicationRoutes
};