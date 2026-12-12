const db = require("../config/db");

async function invalidateStaleMatches(userId = 1) {

    const [result] = await db.execute(
        `DELETE a
         FROM job_ai_matches a

         JOIN jobs j
            ON j.id = a.job_id

         LEFT JOIN applications ap
            ON ap.job_id = a.job_id
            AND ap.user_id = a.user_id

         WHERE a.user_id = ?
            AND ap.id IS NULL

            AND a.matched_at <
                NOW() - INTERVAL 24 HOUR

            AND a.recommendation != 'Not Recommended'`,

        [userId]
    );

    return {
        success: true,
        stale_matches_removed: result.affectedRows
    };
}

module.exports = {
    invalidateStaleMatches
};