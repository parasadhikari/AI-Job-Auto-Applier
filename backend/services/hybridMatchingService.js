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

    try {

        aiResult = await runAiMatching(
            userId,
            aiLimit
        );

    } catch (error) {

        aiError = error.message;
    }


    const localResult =
        await runAndSaveLocalMatching(
            userId,
            localLimit
        );


    return {

        success: aiError === null &&
            Number(
                aiResult ? aiResult.failed : 0
            ) === 0,

        ai_matching: aiResult,

        ai_error: aiError,

        local_matching: localResult,

        summary: {

            ai_analyzed: aiResult ?
                aiResult.processed :
                0,

            locally_screened: localResult.jobs_screened,

            local_matches_saved: localResult.jobs_saved,

            local_api_cost: 0,

            quota_exhausted: aiResult ?
                aiResult.quota_exhausted :
                null

        }

    };
}


module.exports = {
    runHybridMatching
};