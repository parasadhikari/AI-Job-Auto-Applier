const db = require("../config/db");

const {
    recommendationCase
} = require("../services/aiRecommendationService");

const MODEL =
    process.env.GEMINI_MODEL ||
    "gemini-3.5-flash-lite";

const {
    runAiMatching
} = require("../services/aiMatchingPipeline");

let matchingInProgress = false;


// Start batch AI matching

async function analyzeJobs(req, res) {

    if (matchingInProgress) {
        return res.status(409).json({
            success: false,
            message: "AI matching is already running"
        });
    }

    const limit = Number(req.body.limit || 5);

    if (!Number.isInteger(limit) ||
        limit < 1 ||
        limit > 10
    ) {
        return res.status(400).json({
            success: false,
            message: "Limit must be between 1 and 10"
        });
    }

    matchingInProgress = true;

    try {

        const result = await runAiMatching(1, limit);

        return res.json({
            success: result.failed === 0,
            message: result.failed > 0 ?
                "AI matching stopped before completion" :
                "AI matching completed successfully",
            result: result
        });

    } catch (error) {

        console.error(
            "AI matching API failed:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "AI matching failed"
        });

    } finally {

        matchingInProgress = false;
    }
}


// Get saved AI matches

async function getAiMatches(req, res) {

    try {

        const [rows] = await db.execute(
            `SELECT
                a.*, ${recommendationCase} AS current_recommendation,
                j.title,
                j.company,
                j.location,
                j.source,
                j.job_url,
                j.job_type,
                f.filter_status
             FROM job_ai_matches a
             JOIN jobs j
                ON j.id = a.job_id
             JOIN job_filter_results f
                ON f.job_id = a.job_id
                AND f.user_id = a.user_id
             WHERE a.user_id = ?
             ORDER BY a.match_score DESC`, [MODEL, 1]
        );

        return res.json({
            success: true,
            matches: rows.map(({ current_recommendation, ...row }) => ({
                ...row,
                recommendation: current_recommendation
            }))
        });

    } catch (error) {

        console.error(error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve AI matches"
        });
    }
}


// Get AI statistics and remaining quota

async function getAiStats(req, res) {

    try {

        const [rows] = await db.execute(
            `SELECT
                COUNT(*) AS analyzed,
                COALESCE(SUM(
                    recommendation = 'Recommended'
                ), 0) AS recommended,
                COALESCE(SUM(
                    recommendation = 'Review'
                ), 0) AS review,
                COALESCE(SUM(
                    recommendation = 'Not Recommended'
                ), 0) AS not_recommended,
                COALESCE(AVG(match_score), 0)
                    AS average_score
             FROM (
                 SELECT
                     a.match_score,
                     ${recommendationCase} AS recommendation
                 FROM job_ai_matches a
                 JOIN jobs j
                     ON j.id = a.job_id
                 JOIN job_filter_results f
                     ON f.job_id = a.job_id
                     AND f.user_id = a.user_id
                 WHERE a.user_id = ?
             ) current_matches`, [MODEL, 1]
        );

        const today = new Date()
            .toISOString()
            .slice(0, 10);

        const [usage] = await db.execute(
            `SELECT requests_used
             FROM ai_usage_daily
             WHERE usage_date = ?`, [today]
        );

        const used = usage.length > 0 ?
            Number(usage[0].requests_used) :
            0;

        const dailyLimit = Number(
            process.env.AI_DAILY_MATCH_LIMIT || 10
        );

        return res.json({
            success: true,
            statistics: rows[0],
            quota: {
                daily_limit: dailyLimit,
                used: used,
                remaining: Math.max(
                    0,
                    dailyLimit - used
                )
            }
        });

    } catch (error) {

        console.error(error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve AI statistics"
        });
    }
}

module.exports = {
    analyzeJobs,
    getAiMatches,
    getAiStats
};