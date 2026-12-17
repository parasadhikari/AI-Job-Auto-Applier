const db = require("../config/db");

const {
    getErrorStatus,
    classifyGeminiError
} = require("../utils/geminiRetry");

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
        dailyLimit < 1 ||
        dailyLimit > 10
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

    const model =
        process.env.GEMINI_MODEL ||
        "gemini-3.5-flash-lite";

    const refreshResult =
        await refreshAiRecommendations(userId);

    const remainingQuota =
        await getRemainingQuota();

    if (remainingQuota === 0) {

        return {
            selected: 0,
            processed: 0,
            failed: 0,
            cached: 0,
            quota_exhausted: true,
            remaining_quota: 0,
            recommendation_refresh: refreshResult,
            results: [],
            message: "Daily AI quota exhausted."
        };
    }

    const safeLimit = Math.min(
        limit,
        remainingQuota
    );

    // Select both new and expired matches.

    const [jobs] = await db.execute(
        `SELECT
            j.id,
            j.title,
            j.company,
            f.filter_status,
            a.id AS existing_match_id

         FROM jobs j

         JOIN job_filter_results f
            ON j.id = f.job_id

         LEFT JOIN job_ai_matches a
            ON a.job_id = j.id
            AND a.user_id = f.user_id

         LEFT JOIN applications ap
            ON ap.job_id = j.id
            AND ap.user_id = f.user_id

         WHERE f.user_id = ?

            AND f.filter_status IN (
                'Matched', 'Review'
            )

            AND ap.id IS NULL

            AND CHAR_LENGTH(
                TRIM(COALESCE(j.description, ''))
            ) >= 200

            AND (
                a.id IS NULL
                OR a.matched_at IS NULL
                OR a.matched_at <
                    UTC_TIMESTAMP() - INTERVAL 24 HOUR
                OR a.matched_at > UTC_TIMESTAMP()
                OR a.model_name IS NULL
                OR a.model_name <> ?
            )

            AND j.is_active = 1

            AND j.availability_verified_at BETWEEN
                UTC_TIMESTAMP() - INTERVAL 12 HOUR
                AND UTC_TIMESTAMP()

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
                    AND j.availability_verified_at <=
                        UTC_TIMESTAMP()
                THEN 0
                ELSE 1
            END,

            CASE
                WHEN j.description IS NULL
                    OR j.description = ''
                THEN 1
                ELSE 0
            END,

            CASE
                WHEN a.match_score >= 75
                    AND a.confidence = 'High'
                    AND j.is_active = 1
                    AND j.availability_verified_at >=
                        UTC_TIMESTAMP() - INTERVAL 12 HOUR
                    AND j.availability_verified_at <=
                        UTC_TIMESTAMP()
                THEN 0
                WHEN a.id IS NULL THEN 1
                ELSE 2
            END,

            a.matched_at ASC,

            j.last_seen_at DESC,

            j.id DESC

         LIMIT ${safeLimit}`, [userId, model]
    );

    const results = [];

    let failed = 0;
    let cached = 0;
    let processed = 0;

    for (const job of jobs) {

        try {

            const quota =
                await getRemainingQuota();

            if (quota === 0) {
                break;
            }

            console.log(
                job.existing_match_id ?
                "Renewing AI match:" :
                "Analyzing new job:",
                job.title,
                "|",
                job.company
            );

            const result = await matchJob(
                userId,
                job.id
            );

            results.push(result);

            if (result.cached) {
                cached++;
            } else {
                processed++;
            }

        } catch (error) {

            const category =
                classifyGeminiError(error);

            const status =
                getErrorStatus(error);

            console.error(
                "Matching failed:",
                JSON.stringify({
                    job_id: job.id,
                    category: category,
                    status: status || "Unknown"
                })
            );

            if (category === "DAILY_LIMIT") {

                console.log(
                    "Daily AI budget exhausted."
                );

                break;
            }

            failed++;

            if (
                category === "JOB_NOT_ELIGIBLE" ||
                category === "INVALID_AI_RESPONSE"
            ) {

                console.log(
                    "Skipping individual job:",
                    job.id
                );

                continue;
            }

            console.warn(
                "Stopping AI matching safely:",
                category
            );

            break;
        }
    }

    const finalRefresh =
        await refreshAiRecommendations(userId);

    const finalQuota =
        await getRemainingQuota();

    return {
        selected: jobs.length,
        processed: processed,
        failed: failed,
        cached: cached,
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