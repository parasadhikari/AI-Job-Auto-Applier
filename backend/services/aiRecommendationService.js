const db = require("../config/db");


async function refreshAiRecommendations(userId = 1) {

    const [result] = await db.execute(
        `UPDATE job_ai_matches a

         JOIN jobs j
            ON j.id = a.job_id

         JOIN job_filter_results f
            ON f.job_id = j.id
            AND f.user_id = a.user_id

         SET a.recommendation = CASE

            WHEN j.is_active = 0
                OR f.filter_status = 'Rejected'
                OR a.match_score < 50

            THEN 'Not Recommended'

            WHEN a.match_score >= 75
                AND a.confidence = 'High'
                AND f.filter_status = 'Matched'
                AND j.is_active = 1
                AND j.availability_verified_at >=
                    UTC_TIMESTAMP() - INTERVAL 12 HOUR

            THEN 'Recommended'

            ELSE 'Review'

         END

         WHERE a.user_id = ?`,

        [userId]
    );


    const [rows] = await db.execute(
        `SELECT
            recommendation,
            COUNT(*) AS total

         FROM job_ai_matches

         WHERE user_id = ?

         GROUP BY recommendation`,

        [userId]
    );


    return {

        success: true,

        affected_rows: result.affectedRows,

        gemini_requests_used: 0,

        recommendations: rows

    };
}


module.exports = {
    refreshAiRecommendations
};