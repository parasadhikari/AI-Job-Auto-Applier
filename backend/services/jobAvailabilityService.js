const db = require("../config/db");
const axios = require("axios");


function getBoardDetails(jobUrl) {

    try {

        const url = new URL(jobUrl);

        if (url.protocol !== "https:") {
            return null;
        }

        const host = url.hostname.toLowerCase();

        const parts = url.pathname
            .split("/")
            .filter(Boolean);

        const validBoard = value =>
            typeof value === "string" &&
            /^[a-zA-Z0-9_-]+$/.test(value);

        // Greenhouse

        if (
            [
                "boards.greenhouse.io",
                "job-boards.greenhouse.io"
            ].includes(host) &&
            parts.length === 3 &&
            validBoard(parts[0]) &&
            parts[1] === "jobs" &&
            /^\d+$/.test(parts[2])
        ) {

            return {
                provider: "Greenhouse",
                board: parts[0],
                jobId: parts[2]
            };
        }

        // Lever

        if (
            host === "jobs.lever.co" &&
            parts.length === 2 &&
            validBoard(parts[0]) &&
            validBoard(parts[1])
        ) {

            return {
                provider: "Lever",
                board: parts[0],
                jobId: parts[1]
            };
        }

        // Ashby

        if (
            host === "jobs.ashbyhq.com" &&
            parts.length === 2 &&
            validBoard(parts[0]) &&
            validBoard(parts[1])
        ) {

            return {
                provider: "Ashby",
                board: parts[0],
                jobId: parts[1]
            };
        }

        return null;

    } catch {

        return null;
    }
}


async function fetchBoard(details) {

    let apiUrl;

    if (details.provider === "Greenhouse") {

        apiUrl =
            `https://boards-api.greenhouse.io/v1/boards/${details.board}/jobs?content=true`;

    } else if (details.provider === "Lever") {

        apiUrl =
            `https://api.lever.co/v0/postings/${details.board}?mode=json`;

    } else if (details.provider === "Ashby") {

        apiUrl =
            `https://api.ashbyhq.com/posting-api/job-board/${details.board}`;

    } else {

        throw new Error("Unsupported provider");
    }

    const response = await axios.get(apiUrl, {
        timeout: 15000,
        maxRedirects: 0,
        maxContentLength: 15000000,
        headers: {
            Accept: "application/json"
        }
    });

    const jobs = details.provider === "Lever" ?
        response.data :
        response.data.jobs;

    if (!Array.isArray(jobs)) {
        throw new Error("Invalid job board response");
    }

    return jobs;
}


function findOfficialJob(jobs, details) {

    return jobs.find(job => {

        if (
            details.provider === "Greenhouse" ||
            details.provider === "Lever"
        ) {

            return String(job.id) === details.jobId;
        }

        if (details.provider === "Ashby") {

            if (job.isListed === false) {
                return false;
            }

            const officialDetails =
                getBoardDetails(job.jobUrl);

            return officialDetails &&
                officialDetails.provider === details.provider &&
                officialDetails.board === details.board &&
                officialDetails.jobId === details.jobId;
        }

        return false;

    }) || null;
}


async function verifyJobAvailability(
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
         LEFT JOIN applications ap
             ON ap.job_id = j.id
             AND ap.user_id = f.user_id
          WHERE f.user_id = ?
             AND ap.id IS NULL
             AND f.filter_status != 'Rejected'
            AND j.source = 'Company Website'
            AND (
                j.availability_verified_at IS NULL
                OR j.availability_verified_at <
                    UTC_TIMESTAMP() - INTERVAL 12 HOUR
                OR j.availability_verified_at > UTC_TIMESTAMP()
            )
         ORDER BY
             FIELD(f.filter_status, 'Matched', 'Review'),
             j.availability_verified_at ASC,
            j.last_seen_at DESC
         LIMIT ?`, [userId, limit]
    );

    const boardCache = new Map();

    const summary = {
        checked: 0,
        active: 0,
        inactive: 0,
        unsupported: 0,
        failed: 0,
        results: []
    };

    for (const job of jobs) {

        const details =
            getBoardDetails(job.job_url);

        if (!details) {

            summary.unsupported++;

            continue;
        }

        try {

            const cacheKey =
                `${details.provider}:${details.board}`;

            if (!boardCache.has(cacheKey)) {

                boardCache.set(
                    cacheKey,
                    fetchBoard(details)
                );
            }

            const boardJobs =
                await boardCache.get(cacheKey);

            const officialJob =
                findOfficialJob(
                    boardJobs,
                    details
                );

            // A matching official listing confirms availability.
            // Absence alone does not prove a vacancy is closed.

            const active = officialJob ? 1 : null;

            await db.execute(
                `UPDATE jobs
                 SET
                    is_active = ?,
                    availability_verified_at =
                        CASE
                            WHEN ? = 1 THEN UTC_TIMESTAMP()
                            ELSE NULL
                        END,
                    email_application_allowed = CASE WHEN ? = 1 THEN email_application_allowed ELSE FALSE END,
                    email_verified_at = CASE WHEN ? = 1 THEN email_verified_at ELSE NULL END
                 WHERE id = ? AND job_url = ?`, [active, active, active, active, job.id, job.job_url]
            );

            summary.checked++;

            if (active === 1) {

                summary.active++;

            }

            summary.results.push({
                job_id: job.id,
                title: job.title,
                company: job.company,
                provider: details.provider,
                status: active === 1 ?
                    "Active" :
                    "Unconfirmed"
            });

        } catch (error) {

            summary.failed++;

            summary.results.push({
                job_id: job.id,
                title: job.title,
                status: "Verification Failed"
            });
        }
    }

    return summary;
}


module.exports = {
    getBoardDetails,
    fetchBoard,
    findOfficialJob,
    verifyJobAvailability
};
