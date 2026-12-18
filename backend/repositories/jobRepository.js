const db = require("../config/db");

async function findJobByKey(jobKey) {
    if (
        typeof jobKey !== "string" ||
        !/^[a-f0-9]{64}$/i.test(jobKey)
    ) {
        throw new Error("Invalid job key.");
    }

    const [rows] = await db.execute(
        `SELECT *
         FROM jobs
         WHERE job_key = ?
         LIMIT 1`, [jobKey]
    );

    return rows.length > 0 ? rows[0] : null;
}

async function findJobById(jobId) {
    const id = Number(jobId);

    if (!Number.isInteger(id) || id <= 0) {
        throw new Error("Invalid job ID.");
    }

    const [rows] = await db.execute(
        `SELECT *
         FROM jobs
         WHERE id = ?
         LIMIT 1`, [id]
    );

    return rows.length > 0 ? rows[0] : null;
}

async function countJobs() {
    const [rows] = await db.execute(
        `SELECT COUNT(*) AS total
         FROM jobs`
    );

    return Number(rows[0].total);
}

async function getRecentJobs(limit = 20) {
    const safeLimit = Number(limit);

    if (!Number.isInteger(safeLimit) ||
        safeLimit < 1 ||
        safeLimit > 100
    ) {
        throw new Error(
            "Limit must be between 1 and 100."
        );
    }

    const [rows] = await db.execute(
        `SELECT *
         FROM jobs
         ORDER BY discovered_at DESC, id DESC
         LIMIT ${safeLimit}`
    );

    return rows;
}

async function getJobSourceCounts() {
    const [rows] = await db.execute(
        `SELECT
            source,
            COUNT(*) AS total
         FROM jobs
         GROUP BY source
         ORDER BY total DESC`
    );

    return rows.map(row => ({
        source: row.source,
        total: Number(row.total)
    }));
}

async function upsertJob(job, connection = db) {
    if (!job ||
        !job.title ||
        !job.company ||
        !job.source ||
        !job.job_url ||
        !job.job_key
    ) {
        throw new Error(
            "Required job fields are missing."
        );
    }

    if (!/^[a-f0-9]{64}$/i.test(job.job_key)) {
        throw new Error("Invalid job key.");
    }

    const query = `
        INSERT INTO jobs (
            title,
            company,
            location,
            source,
            job_url,
            job_key,
            description,
            experience_required,
            salary,
            job_type,
            posted_at,
            workplace_type,
            country,
            detected_role,
            seniority,
            min_experience,
            max_experience,
            experience_evidence,
            is_active
        )
        VALUES (
            ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?, ?,
            ?
        )
        ON DUPLICATE KEY UPDATE

            title = VALUES(title),

            company = VALUES(company),

            location = COALESCE(
                VALUES(location),
                jobs.location
            ),

            description = CASE
                WHEN VALUES(description) IS NULL
                    OR CHAR_LENGTH(TRIM(VALUES(description))) = 0
                THEN jobs.description

                WHEN jobs.description IS NULL
                    OR CHAR_LENGTH(TRIM(jobs.description)) = 0
                THEN VALUES(description)

                WHEN CAST(VALUES(source) AS BINARY) = CAST('Company Website' AS BINARY)
                    AND CHAR_LENGTH(TRIM(VALUES(description))) >= 200
                THEN VALUES(description)

                WHEN CAST(jobs.source AS BINARY) != CAST('Company Website' AS BINARY)
                    AND CHAR_LENGTH(TRIM(VALUES(description))) >
                        CHAR_LENGTH(TRIM(jobs.description))
                THEN VALUES(description)

                ELSE jobs.description
            END,

            experience_required = COALESCE(
                VALUES(experience_required),
                jobs.experience_required
            ),

            salary = COALESCE(
                VALUES(salary),
                jobs.salary
            ),

            job_type = COALESCE(
                VALUES(job_type),
                jobs.job_type
            ),

            posted_at = COALESCE(
                VALUES(posted_at),
                jobs.posted_at
            ),

            workplace_type = COALESCE(
                VALUES(workplace_type),
                jobs.workplace_type
            ),

            country = COALESCE(
                VALUES(country),
                jobs.country
            ),

            detected_role = VALUES(detected_role),

            seniority = VALUES(seniority),

            min_experience = COALESCE(
                VALUES(min_experience),
                jobs.min_experience
            ),

            max_experience = CASE
                WHEN VALUES(min_experience) IS NOT NULL
                THEN VALUES(max_experience)
                ELSE jobs.max_experience
            END,

            experience_evidence = COALESCE(
                VALUES(experience_evidence),
                jobs.experience_evidence
            ),

            last_seen_at = CURRENT_TIMESTAMP
    `;

    const values = [
        job.title,
        job.company,
        job.location || null,
        job.source,
        job.job_url,
        job.job_key,
        job.description || null,
        job.experience_required || null,
        job.salary || null,
        job.job_type || null,
        job.posted_at || null,
        job.workplace_type || null,
        job.country || null,
        job.detected_role || null,
        job.seniority || null,

        job.min_experience != null ?
        job.min_experience : null,

        job.max_experience != null ?
        job.max_experience : null,

        job.experience_evidence || null,

        null
    ];

    const [result] = await connection.execute(
        query,
        values
    );

    // Retrieve the actual ID for both new
    // and previously stored jobs.

    const [rows] = await connection.execute(
        `SELECT id
         FROM jobs
         WHERE job_key = ?
         LIMIT 1`, [job.job_key]
    );

    if (!rows.length) {
        throw new Error(
            "Failed to retrieve saved job ID."
        );
    }

    return {
        job_id: rows[0].id,
        job_key: job.job_key,
        affected_rows: result.affectedRows
    };
}

async function saveJobs(jobs) {
    if (!Array.isArray(jobs)) {
        throw new Error("Jobs must be an array.");
    }

    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        const savedJobs = [];

        for (const job of jobs) {
            const result = await upsertJob(
                job,
                connection
            );

            savedJobs.push(result);
        }

        await connection.commit();

        return {
            total_received: jobs.length,
            total_saved: savedJobs.length,
            jobs: savedJobs
        };

    } catch (error) {
        await connection.rollback();
        throw error;

    } finally {
        connection.release();
    }
}

module.exports = {
    findJobByKey,
    findJobById,
    countJobs,
    getRecentJobs,
    getJobSourceCounts,
    upsertJob,
    saveJobs
};