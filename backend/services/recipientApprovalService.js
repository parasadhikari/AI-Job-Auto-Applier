const db = require("../config/db");

const {
    getBoardDetails,
    fetchBoard,
    findOfficialJob
} = require("./jobAvailabilityService");

const {
    getOfficialDescription
} = require("./officialEmailVerificationService");

const {
    findExplicitInvitation
} = require("./recruitmentApprovalService");

async function getPendingInvitations(userId = 1) {

    const [rows] = await db.execute(
        `SELECT
            j.id,
            j.company,
            j.title,
            j.job_url,
            j.email_verification_evidence
         FROM jobs j
         JOIN job_filter_results f
            ON f.job_id = j.id
         WHERE f.user_id = ?
            AND f.filter_status != 'Rejected'
            AND j.source = 'Company Website'
            AND j.is_active = 1
            AND j.email_application_allowed = 0
            AND j.email_verification_url = j.job_url
            AND j.email_verification_evidence IS NOT NULL
            AND j.availability_verified_at BETWEEN
                UTC_TIMESTAMP() - INTERVAL 12 HOUR
                AND UTC_TIMESTAMP()
         ORDER BY j.last_seen_at DESC`, [userId]
    );

    return rows;
}

async function approveRecruitmentRecipient(
    userId,
    jobId,
    expectedEmail
) {

    if (!Number.isInteger(jobId) || jobId < 1) {
        throw new Error("Invalid job ID");
    }

    const pending = await getPendingInvitations(userId);

    const job = pending.find(
        item => Number(item.id) === jobId
    );

    if (!job) {
        throw new Error(
            "No eligible pending recruitment invitation"
        );
    }

    const details = getBoardDetails(job.job_url);

    if (!details) {
        throw new Error("Unsupported official job source");
    }

    const officialJob = findOfficialJob(
        await fetchBoard(details),
        details
    );

    if (!officialJob) {
        throw new Error("Vacancy could not be verified");
    }

    const invitation = findExplicitInvitation(
        getOfficialDescription(officialJob)
    );

    if (!invitation) {
        throw new Error(
            "Official email invitation no longer available"
        );
    }

    if (invitation.email !== expectedEmail) {
        throw new Error("Recruitment recipient mismatch");
    }

    const evidence = JSON.stringify([invitation]);

    if (evidence !== job.email_verification_evidence) {
        throw new Error(
            "Recruitment evidence changed. Review again."
        );
    }

    const [result] = await db.execute(
        `UPDATE jobs j
         JOIN job_filter_results f
            ON f.job_id = j.id
         SET j.hr_email = ?,
             j.email_application_allowed = 1,
             j.email_verified_at = UTC_TIMESTAMP()
         WHERE j.id = ?
            AND f.user_id = ?
            AND f.filter_status != 'Rejected'
            AND j.source = 'Company Website'
            AND j.is_active = 1
            AND j.email_application_allowed = 0
            AND BINARY j.job_url = BINARY ?
            AND BINARY j.email_verification_url = BINARY ?
            AND BINARY j.email_verification_evidence = BINARY ?
            AND j.availability_verified_at BETWEEN
                UTC_TIMESTAMP() - INTERVAL 12 HOUR
                AND UTC_TIMESTAMP()`, [
            invitation.email,
            jobId,
            userId,
            job.job_url,
            job.job_url,
            evidence
        ]
    );

    if (result.affectedRows !== 1) {
        throw new Error(
            "Approval failed because job data changed"
        );
    }

    return {
        success: true,
        job_id: jobId,
        recipient: invitation.email,
        approved: true,
        emails_sent: 0
    };
}

module.exports = {
    getPendingInvitations,
    approveRecruitmentRecipient
};