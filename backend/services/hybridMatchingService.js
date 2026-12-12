const {
    runAiMatching
} = require("./aiMatchingPipeline");

const {
    runAndSaveLocalMatching
} = require("./localMatchingStorageService");

async function runHybridMatching(
    userId = 1,
    aiLimit = 5,
    localLimit = 100
) {
    let aiResult = null;
    let aiError = null;

    let localResult = null;
    let localError = null;

    try {
        aiResult = await runAiMatching(
            userId,
            aiLimit
        );
    } catch (error) {
        aiError = "AI matching failed";
    }

    try {
        localResult = await runAndSaveLocalMatching(
            userId,
            localLimit
        );
    } catch (error) {
        localError = "Local matching failed";
    }

    const aiProcessed = aiResult ?
        Number(aiResult.processed || 0) : 0;

    const aiFailed = aiResult ?
        Number(aiResult.failed || 0) : 0;

    const locallyScreened = localResult ?
        Number(localResult.jobs_screened || 0) : 0;

    const localMatchesSaved = localResult ?
        Number(localResult.jobs_saved || 0) : 0;

    return {
        success: aiError === null &&
            localError === null &&
            aiFailed === 0 &&
            Boolean(localResult) &&
            localResult.success !== false,

        ai_matching: aiResult,

        ai_error: aiError,

        local_matching: localResult || {
            success: false,
            jobs_screened: 0,
            jobs_saved: 0
        },

        local_error: localError,

        summary: {
            ai_analyzed: Math.max(
                0,
                aiProcessed - aiFailed
            ),

            ai_failed: aiFailed,

            locally_screened: locallyScreened,

            local_matches_saved: localMatchesSaved,

            local_api_cost: 0,

            quota_exhausted: aiResult ?
                Boolean(aiResult.quota_exhausted) : null
        }
    };
}

module.exports = {
    runHybridMatching
};