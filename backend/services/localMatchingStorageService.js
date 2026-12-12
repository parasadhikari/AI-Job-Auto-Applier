const db = require("../config/db");

const {
    runLocalMatching
} = require("./localMatchingService");


async function runAndSaveLocalMatching(
    userId = 1,
    limit = 100
) {

    const result = await runLocalMatching(
        userId,
        limit
    );

    const connection =
        await db.getConnection();

    try {

        await connection.beginTransaction();

        for (const job of result.results) {

            await connection.execute(
                `INSERT INTO job_local_matches (
                    user_id,
                    job_id,
                    match_score,
                    match_reason,
                    matching_skills,
                    missing_skills,
                    recommendation,
                    model_name
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)

                ON DUPLICATE KEY UPDATE

                    match_score = VALUES(match_score),

                    match_reason = VALUES(match_reason),

                    matching_skills = VALUES(matching_skills),

                    missing_skills = VALUES(missing_skills),

                    recommendation = VALUES(recommendation),

                    model_name = VALUES(model_name),

                    matched_at = CURRENT_TIMESTAMP`,

                [
                    userId,
                    job.job_id,
                    job.match_score,
                    job.match_reason,
                    JSON.stringify(job.matching_skills),
                    JSON.stringify(job.missing_skills),
                    job.recommendation,
                    job.model_name
                ]
            );
        }

        await connection.commit();

        return {

            success: true,

            jobs_screened: result.jobs_screened,

            jobs_saved: result.results.length,

            gemini_requests_used: 0,

            results: result.results

        };

    } catch (error) {

        await connection.rollback();

        throw error;

    } finally {

        connection.release();
    }
}


module.exports = {
    runAndSaveLocalMatching
};