const db = require("../config/db");

async function invalidateStaleMatches(userId = 1) {

    const [result] = await db.execute(
        `UPDATE job_ai_matches

         SET recommendation = 'Review'

         WHERE user_id = ?

            AND recommendation = 'Recommended'

            AND (
                matched_at IS NULL
                OR matched_at <
                    UTC_TIMESTAMP() - INTERVAL 24 HOUR
                OR matched_at > UTC_TIMESTAMP()
            )`, [userId]
    );

    return {
        success: true,
        stale_matches_removed: 0,
        stale_matches_marked_for_review: result.affectedRows
    };
}

module.exports = {
    invalidateStaleMatches
};