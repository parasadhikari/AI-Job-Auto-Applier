const db = require("../config/db");


// 1. Insert or update a filtering result
async function upsertFilterResult(
    userId,
    jobId,
    job,
    connection = db
) {

    const user_id = Number(userId);

    const job_id = Number(jobId);


    // Validate IDs
    if (!Number.isInteger(user_id) || user_id <= 0) {

        throw new Error("Invalid user ID.");
    }

    if (!Number.isInteger(job_id) || job_id <= 0) {

        throw new Error("Invalid job ID.");
    }


    // Validate filtering status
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


    // Validate filtering reasons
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

            throw new Error("Invalid filtering reasons.");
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

        VALUES (?, ?, ?, ?, ?, ?) AS incoming

        ON DUPLICATE KEY UPDATE

            id = LAST_INSERT_ID(job_filter_results.id),

            filter_status = incoming.filter_status,

            matched_reasons = incoming.matched_reasons,

            review_reasons = incoming.review_reasons,

            rejection_reasons = incoming.rejection_reasons,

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


    const [result] = await connection.execute(
        query,
        values
    );


    return {

        filter_id: result.insertId,

        user_id: user_id,

        job_id: job_id,

        filter_status: job.filter_status

    };
}


// 2. Retrieve a specific filtering result
async function getFilterResult(
    userId,
    jobId,
    connection = db
) {

    const query = `
        SELECT *
        FROM job_filter_results
        WHERE user_id = ?
        AND job_id = ?
        LIMIT 1
    `;


    const [rows] = await connection.execute(

        query,

        [userId, jobId]

    );


    return rows.length > 0

        ?
        rows[0]

    : null;
}


// 3. Get filtering statistics for a user
async function getFilterSummary(
    userId,
    connection = db
) {

    const query = `
        SELECT

            filter_status,

            COUNT(*) AS total

        FROM job_filter_results

        WHERE user_id = ?

        GROUP BY filter_status
    `;


    const [rows] = await connection.execute(

        query,

        [userId]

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