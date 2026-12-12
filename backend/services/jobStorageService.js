const db = require("../config/db");

const {
    runJobPipeline
} = require("./jobPipelineService");

const {
    upsertJob,
    countJobs
} = require("../repositories/jobRepository");

const {
    upsertFilterResult,
    getFilterSummary
} = require("../repositories/jobFilterRepository");


// 1. Save pipeline results permanently
async function savePipelineResults(pipelineResult) {

    if (!pipelineResult ||
        !Number.isInteger(pipelineResult.user_id) ||
        pipelineResult.user_id <= 0
    ) {

        throw new Error("Invalid pipeline result.");
    }


    const userId = pipelineResult.user_id;


    // Combine all three job categories
    const allJobs = [

        ...pipelineResult.matched,

        ...pipelineResult.review,

        ...pipelineResult.rejected

    ];


    // Verify unique job keys
    const uniqueKeys = new Set(
        allJobs.map(job => job.job_key)
    );


    if (uniqueKeys.size !== allJobs.length) {

        throw new Error(
            "Duplicate job keys found in pipeline results."
        );
    }


    const connection = await db.getConnection();


    try {

        await connection.beginTransaction();


        let savedJobs = 0;

        let savedFilterResults = 0;


        console.log(
            "\nSaving jobs and filtering results..."
        );


        for (const job of allJobs) {

            // Insert or update job details
            const jobResult = await upsertJob(

                job,

                connection

            );


            const jobId = jobResult.job_id;


            if (!jobId || jobId <= 0) {

                throw new Error(
                    "Failed to retrieve saved job ID."
                );
            }


            savedJobs++;


            // Insert or update filtering result
            await upsertFilterResult(

                userId,

                jobId,

                job,

                connection

            );


            savedFilterResults++;


            // Display saving progress
            if (
                savedJobs % 25 === 0 ||
                savedJobs === allJobs.length
            ) {

                console.log(

                    `Processed ${savedJobs}/${allJobs.length} jobs`

                );
            }
        }


        // Permanently commit both operations
        await connection.commit();


        return {

            user_id: userId,

            total_received: allJobs.length,

            jobs_processed: savedJobs,

            filter_results_processed: savedFilterResults,

            storage_status: "Completed",

            saved_at: new Date().toISOString()

        };


    } catch (error) {

        await connection.rollback();


        console.error(
            "Storage transaction rolled back."
        );


        throw error;


    } finally {

        connection.release();
    }
}


// 2. Run complete discovery and storage pipeline
async function runAndSaveJobPipeline(userId = null) {

    const startTime = Date.now();


    console.log("\n================================");

    console.log("Starting job discovery and storage");

    console.log("================================\n");


    // Step 1: Count previously stored jobs
    const previousJobCount = await countJobs();


    console.log(
        "Previously stored jobs:",
        previousJobCount
    );


    // Step 2: Discover and filter jobs
    const pipelineResult = await runJobPipeline(
        userId
    );


    // Step 3: Save jobs and filtering results
    const storageResult = await savePipelineResults(
        pipelineResult
    );


    // Step 4: Retrieve updated database statistics
    const currentJobCount = await countJobs();


    const filterSummary = await getFilterSummary(
        pipelineResult.user_id
    );


    const duration = Number(

        ((Date.now() - startTime) / 1000)
        .toFixed(2)

    );


    // Step 5: Return complete execution results
    return {

        user_id: pipelineResult.user_id,

        discovery_summary: pipelineResult.discovery_summary,

        pipeline_summary: pipelineResult.summary,

        storage_summary: storageResult,

        database_summary: {

            previous_job_count: previousJobCount,

            current_job_count: currentJobCount,

            net_new_jobs: currentJobCount - previousJobCount,

            matched_jobs: filterSummary.matched_jobs,

            review_jobs: filterSummary.review_jobs,

            rejected_jobs: filterSummary.rejected_jobs,

            total_filter_results: filterSummary.total_jobs

        },

        duration_seconds: duration,

        completed_at: new Date().toISOString()

    };
}


module.exports = {

    savePipelineResults,

    runAndSaveJobPipeline

};