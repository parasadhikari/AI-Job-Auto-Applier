const db = require("../../config/db");

const {
    detectPortal,
    getPortalPolicy
} = require("./portalDetector");


async function preparePortalApplication(
    userId,
    jobId
) {

    const [jobs] = await db.execute(
        `SELECT
            j.id,
            j.title,
            j.company,
            j.location,
            j.job_url,
            j.source,
            j.is_active,
            f.filter_status,
            a.match_score,
            a.recommendation
         FROM jobs j
         LEFT JOIN job_filter_results f
            ON f.job_id = j.id
            AND f.user_id = ?
         LEFT JOIN job_ai_matches a
            ON a.job_id = j.id
            AND a.user_id = ?
         WHERE j.id = ?`, [userId, userId, jobId]
    );

    if (jobs.length === 0) {
        throw new Error("Job not found");
    }

    const job = jobs[0];

    const portal = detectPortal(job.job_url);

    const policy = getPortalPolicy(portal);

    const [users] = await db.execute(
        `SELECT
            name,
            email,
            phone,
            qualification,
            graduation_year,
            experience_years,
            skills,
            resume_path,
            linkedin_url,
            github_url,
            portfolio_url
         FROM users
         WHERE id = ?`, [userId]
    );

    if (users.length === 0) {
        throw new Error("Candidate profile not found");
    }

    const user = users[0];

    const [applications] = await db.execute(
        `SELECT id, status
         FROM applications
         WHERE user_id = ?
            AND job_id = ?`, [userId, jobId]
    );

    const blockers = [];
    const warnings = [];

    if (job.is_active === 0) {
        blockers.push("Job is no longer active");
    }

    if (job.filter_status === "Rejected") {
        blockers.push("Job does not match your preferences");
    }

    if (job.recommendation === "Not Recommended") {
        blockers.push("AI has not recommended this job");
    }

    if (applications.length > 0) {
        blockers.push("Existing application record found");
    }

    if (job.is_active === null) {
        warnings.push("Vacancy availability is not verified");
    }

    if (!user.resume_path) {
        warnings.push("Resume has not been uploaded");
    }

    if (job.filter_status !== "Matched") {
        warnings.push("Review job eligibility before applying");
    }

    if (job.recommendation !== "Recommended") {
        warnings.push("Review AI matching result");
    }

    return {
        job_id: job.id,
        title: job.title,
        company: job.company,
        location: job.location,
        portal: portal,
        application_url: job.job_url,

        automation_allowed: policy.automation_allowed,
        application_mode: policy.application_mode,
        reason: policy.reason,

        can_prepare: blockers.length === 0,
        blockers: blockers,
        warnings: warnings,

        candidate: {
            name: user.name,
            email: user.email,
            phone: user.phone,
            qualification: user.qualification,
            graduation_year: user.graduation_year,
            experience_years: user.experience_years,
            skills: user.skills,
            linkedin_url: user.linkedin_url,
            github_url: user.github_url,
            portfolio_url: user.portfolio_url,
            resume_available: Boolean(user.resume_path)
        },

        submitted: false
    };
}


module.exports = {
    preparePortalApplication
};