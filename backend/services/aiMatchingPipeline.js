const db = require("../config/db");

const {
    matchJob
} = require("./aiMatchingService");

const {
    refreshAiRecommendations
} = require("./aiRecommendationService");


async function getRemainingQuota() {

    const dailyLimit = Number(
        process.env.AI_DAILY_MATCH_LIMIT || 10
    );

    if (!Number.isInteger(dailyLimit) ||
        dailyLimit < 1
    ) {
        throw new Error("Invalid AI daily limit");
    }

    const [rows] = await db.execute(
        `SELECT requests_used
         FROM ai_usage_daily
         WHERE usage_date = UTC_DATE()`
    );

    const used = rows.length > 0 ?
        Number(rows[0].requests_used) :
        0;

    return Math.max(0, dailyLimit - used);
}


async function runAiMatching(
    userId = 1,
    limit = 5
) {

    if (!Number.isInteger(limit) ||
        limit < 1 ||
        limit > 10
    ) {
        throw new Error("Invalid matching limit");
    }


    // Step 1: Refresh existing recommendations.

    const refreshResult =
        await refreshAiRecommendations(userId);


    // Step 2: Check remaining Gemini quota.

    const remainingQuota =
        await getRemainingQuota();


    if (remainingQuota === 0) {

        return {

            selected: 0,

            processed: 0,

            failed: 0,

            quota_exhausted: true,

            remaining_quota: 0,

            recommendation_refresh: refreshResult,

            results: [],

            message: "Daily AI quota exhausted. Existing recommendations refreshed successfully."

        };
    }


    const safeLimit = Math.min(
        limit,
        remainingQuota
    );


    // Step 3: Select jobs without AI analysis.

    const [jobs] = await db.execute(
        `SELECT
            j.id,
            j.title,
            j.company,
            f.filter_status

         FROM jobs j

         JOIN job_filter_results f
            ON j.id = f.job_id

         LEFT JOIN job_ai_matches a
            ON a.job_id = j.id
            AND a.user_id = f.user_id

         WHERE f.user_id = ?

            AND f.filter_status IN (
                'Matched', 'Review'
            )

            AND a.id IS NULL

            AND (
                j.is_active IS NULL
                OR j.is_active = 1
            )

         ORDER BY

            FIELD(
                f.filter_status,
                'Matched',
                'Review'
            ),

            CASE
                WHEN j.is_active = 1
                    AND j.availability_verified_at >=
                        UTC_TIMESTAMP() - INTERVAL 12 HOUR
                THEN 0
                ELSE 1
            END,

            CASE
                WHEN j.description IS NULL
                    OR j.description = ''
                THEN 1
                ELSE 0
            END,

            j.last_seen_at DESC

         LIMIT ?`,

        [userId, safeLimit]
    );


    const results = [];

    let failed = 0;


    // Step 4: Analyze new jobs.

    for (const job of jobs) {

        try {

            const quota =
                await getRemainingQuota();

            if (quota === 0) {
                break;
            }

            console.log(
                "Analyzing:",
                job.title,
                "|",
                job.company
            );

            const result = await matchJob(
                userId,
                job.id
            );

            results.push(result);

        } catch (error) {

            failed++;

            console.error(
                "Matching failed:",
                error.message
            );

            break;
        }
    }


    // Step 5: Refresh recommendations again.

    const finalRefresh =
        await refreshAiRecommendations(userId);

    const finalQuota =
        await getRemainingQuota();


    return {

        selected: jobs.length,

        processed: results.length,

        failed: failed,

        quota_exhausted: finalQuota === 0,

        remaining_quota: finalQuota,

        recommendation_refresh: finalRefresh,

        results: results

    };
}


module.exports = {
    runAiMatching,
    getRemainingQuota
};