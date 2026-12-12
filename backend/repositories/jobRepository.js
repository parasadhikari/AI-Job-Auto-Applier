const db = require("../config/db");


// 1. Find an existing job using its unique key
async function findJobByKey(jobKey) {

    if (
        typeof jobKey !== "string" ||
        !/^[a-f0-9]{64}$/i.test(jobKey)
    ) {
        throw new Error("Invalid job key.");
    }

    const query = `
        SELECT *
        FROM jobs
        WHERE job_key = ?
        LIMIT 1
    `;

    const [rows] = await db.execute(
        query, [jobKey]
    );

    return rows.length > 0 ?
        rows[0] :
        null;
}


// 2. Find a job using its database ID
async function findJobById(jobId) {

    const id = Number(jobId);

    if (!Number.isInteger(id) || id <= 0) {

        throw new Error("Invalid job ID.");
    }

    const query = `
        SELECT *
        FROM jobs
        WHERE id = ?
        LIMIT 1
    `;

    const [rows] = await db.execute(
        query, [id]
    );

    return rows.length > 0 ?
        rows[0] :
        null;
}


// 3. Count all stored jobs
async function countJobs() {

    const query = `
        SELECT COUNT(*) AS total
        FROM jobs
    `;

    const [rows] = await db.execute(query);

    return Number(rows[0].total);
}


// 4. Retrieve recently discovered jobs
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

    const query = `
        SELECT *
        FROM jobs
        ORDER BY discovered_at DESC, id DESC
        LIMIT ?
    `;

    const [rows] = await db.execute(
        query, [safeLimit]
    );

    return rows;
}


// 5. Count jobs by discovery source
async function getJobSourceCounts() {

    const query = `
        SELECT
            source,
            COUNT(*) AS total
        FROM jobs
        GROUP BY source
        ORDER BY total DESC
    `;

    const [rows] = await db.execute(query);

    return rows.map(row => ({

        source: row.source,

        total: Number(row.total)

    }));
}


async function upsertJob(job, connection = db) {

    // Validate required fields
    if (!job ||
        !job.title ||
        !job.company ||
        !job.source ||
        !job.job_url ||
        !job.job_key
    ) {

        throw new Error("Required job fields are missing.");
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
        ) AS incoming

        ON DUPLICATE KEY UPDATE

            id = LAST_INSERT_ID(jobs.id),

            title = incoming.title,

            company = incoming.company,

            location = COALESCE(
                incoming.location, jobs.location
            ),

            description = COALESCE(
                incoming.description, jobs.description
            ),

            experience_required = COALESCE(
                incoming.experience_required,
                jobs.experience_required
            ),

            salary = COALESCE(
                incoming.salary, jobs.salary
            ),

            job_type = COALESCE(
                incoming.job_type, jobs.job_type
            ),

            posted_at = COALESCE(
                incoming.posted_at, jobs.posted_at
            ),

            workplace_type = COALESCE(
                incoming.workplace_type,
                jobs.workplace_type
            ),

            country = COALESCE(
                incoming.country, jobs.country
            ),

            detected_role = incoming.detected_role,

            seniority = incoming.seniority,

            min_experience = COALESCE(
                incoming.min_experience,
                jobs.min_experience
            ),

            max_experience = CASE
                WHEN incoming.min_experience IS NOT NULL
                THEN incoming.max_experience
                ELSE jobs.max_experience
            END,

            experience_evidence = COALESCE(
                incoming.experience_evidence,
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
        job.min_experience :
        null,

        job.max_experience != null ?
        job.max_experience :
        null,

        job.experience_evidence || null,

        null

    ];


    const [result] = await connection.execute(
        query,
        values
    );


    return {

        job_id: result.insertId,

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