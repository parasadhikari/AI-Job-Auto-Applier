const db = require("../config/db");

async function upsertFilterResult(
    userId,
    jobId,
    job,
    connection = db
) {
    const user_id = Number(userId);
    const job_id = Number(jobId);

    if (!Number.isInteger(user_id) || user_id <= 0) {
        throw new Error("Invalid user ID.");
    }

    if (!Number.isInteger(job_id) || job_id <= 0) {
        throw new Error("Invalid job ID.");
    }

    const allowedStatuses = [
        "Matched",
        "Review",
        "Rejected"
    ];

    if (!job ||
        !allowedStatuses.includes(job.filter_status)
    ) {
        throw new Error("Invalid filtering status.");
    }

    const matchedReasons = job.matched_reasons;
    const reviewReasons = job.review_reasons;
    const rejectionReasons = job.rejection_reasons;

    const reasonGroups = [
        matchedReasons,
        reviewReasons,
        rejectionReasons
    ];

    for (const reasons of reasonGroups) {
        if (!Array.isArray(reasons) ||
            !reasons.every(
                reason => typeof reason === "string"
            )
        ) {
            throw new Error(
                "Invalid filtering reasons."
            );
        }
    }

    const query = `
        INSERT INTO job_filter_results (
            user_id,
            job_id,
            filter_status,
            matched_reasons,
            review_reasons,
            rejection_reasons
        )
        VALUES (?, ?, ?, ?, ?, ?)

        ON DUPLICATE KEY UPDATE

            filter_status = VALUES(filter_status),

            matched_reasons = VALUES(matched_reasons),

            review_reasons = VALUES(review_reasons),

            rejection_reasons = VALUES(rejection_reasons),

            filtered_at = CURRENT_TIMESTAMP
    `;

    const values = [
        user_id,
        job_id,
        job.filter_status,
        JSON.stringify(matchedReasons),
        JSON.stringify(reviewReasons),
        JSON.stringify(rejectionReasons)
    ];

    await connection.execute(
        query,
        values
    );

    const [rows] = await connection.execute(
        `SELECT id
         FROM job_filter_results
         WHERE user_id = ?
         AND job_id = ?
         LIMIT 1`, [user_id, job_id]
    );

    if (!rows.length) {
        throw new Error(
            "Failed to retrieve filter result ID."
        );
    }

    return {
        filter_id: rows[0].id,
        user_id: user_id,
        job_id: job_id,
        filter_status: job.filter_status
    };
}

async function getFilterResult(
    userId,
    jobId,
    connection = db
) {
    const [rows] = await connection.execute(
        `SELECT *
         FROM job_filter_results
         WHERE user_id = ?
         AND job_id = ?
         LIMIT 1`, [userId, jobId]
    );

    return rows.length > 0 ? rows[0] : null;
}

async function getFilterSummary(
    userId,
    connection = db
) {
    const [rows] = await connection.execute(
        `SELECT
            filter_status,
            COUNT(*) AS total
         FROM job_filter_results
         WHERE user_id = ?
         GROUP BY filter_status`, [userId]
    );

    const summary = {
        matched_jobs: 0,
        review_jobs: 0,
        rejected_jobs: 0,
        total_jobs: 0
    };

    for (const row of rows) {
        const count = Number(row.total);

        if (row.filter_status === "Matched") {
            summary.matched_jobs = count;
        }

        if (row.filter_status === "Review") {
            summary.review_jobs = count;
        }

        if (row.filter_status === "Rejected") {
            summary.rejected_jobs = count;
        }

        summary.total_jobs += count;
    }

    return summary;
}

module.exports = {
    upsertFilterResult,
    getFilterResult,
    getFilterSummary
};