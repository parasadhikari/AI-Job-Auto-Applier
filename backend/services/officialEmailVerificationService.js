const db = require("../config/db");

const {
    getBoardDetails,
    fetchBoard,
    findOfficialJob
} = require("./jobAvailabilityService");

const {
    extractRecruitmentEmails
} = require("./emailVerificationService");


function getOfficialDescription(job) {

    return [
            job.content,
            job.descriptionHtml,
            job.descriptionPlain,
            job.description,
            job.additional,
            job.additionalPlain
        ]
        .filter(value => typeof value === "string")
        .join("\n");
}


async function verifyRecruitmentEmails(
    userId = 1,
    limit = 50
) {

    if (!Number.isInteger(limit) ||
        limit < 1 ||
        limit > 100
    ) {
        throw new Error("Invalid verification limit");
    }

    const [jobs] = await db.execute(
        `SELECT
            j.id,
            j.title,
            j.company,
            j.job_url
         FROM jobs j
         JOIN job_filter_results f
            ON f.job_id = j.id
         WHERE f.user_id = ?
            AND f.filter_status != 'Rejected'
            AND j.is_active = 1
            AND j.availability_verified_at >=
                UTC_TIMESTAMP() - INTERVAL 12 HOUR
         LIMIT ?`, [userId, limit]
    );

    const boardCache = new Map();

    const summary = {
        checked: 0,
        candidates_found: 0,
        review_required: 0,
        portal_only_or_no_email: 0,
        failed: 0,
        results: []
    };

    for (const job of jobs) {

        try {

            const details =
                getBoardDetails(job.job_url);

            if (!details) {
                continue;
            }

            const cacheKey =
                `${details.provider}:${details.board}`;

            if (!boardCache.has(cacheKey)) {

                boardCache.set(
                    cacheKey,
                    fetchBoard(details)
                );
            }

            const officialJobs =
                await boardCache.get(cacheKey);

            const officialJob =
                findOfficialJob(
                    officialJobs,
                    details
                );

            if (!officialJob) {

                await db.execute(
                    `UPDATE jobs
                     SET
                        is_active = NULL,
                        availability_verified_at = NULL,
                        email_application_allowed = FALSE,
                        email_verified_at = NULL
                     WHERE id = ?`, [job.id]
                );

                continue;
            }

            const description =
                getOfficialDescription(officialJob);

            const candidates =
                extractRecruitmentEmails(description);

            summary.checked++;

            // Official source evidence is collected.
            // Ambiguous instructions require review.

            if (candidates.length > 0) {

                summary.candidates_found +=
                    candidates.length;

                summary.review_required++;

                await db.execute(
                    `UPDATE jobs
                     SET
                        email_verification_url = ?,
                        email_verification_evidence = ?,
                        email_application_allowed = FALSE,
                        email_verified_at = NULL
                     WHERE id = ?`, [
                        job.job_url,
                        JSON.stringify(candidates),
                        job.id
                    ]
                );

                summary.results.push({
                    job_id: job.id,
                    title: job.title,
                    company: job.company,
                    status: "Review Required",
                    candidates: candidates
                });

            } else {

                summary.portal_only_or_no_email++;

                await db.execute(
                    `UPDATE jobs
                     SET
                        hr_email = NULL,
                        email_application_allowed = FALSE,
                        email_verification_url = NULL,
                        email_verification_evidence = NULL,
                        email_verified_at = NULL
                     WHERE id = ?`, [job.id]
                );

                summary.results.push({
                    job_id: job.id,
                    title: job.title,
                    company: job.company,
                    status: "No Explicit Email Invitation"
                });
            }

        } catch (error) {

            summary.failed++;

            summary.results.push({
                job_id: job.id,
                company: job.company,
                status: "Verification Failed"
            });
        }
    }

    return summary;
}


module.exports = {
    getOfficialDescription,
    verifyRecruitmentEmails
};