const db = require("../config/db");

const {
    evaluateJob
} = require("./jobFilterService");

const {
    getUserPreferences
} = require("./preferenceService");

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

    const preferences = await getUserPreferences(userId);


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

            const [previousRows] = await connection.execute(
                `SELECT *
                 FROM jobs
                 WHERE job_key = ?
                 LIMIT 1`,
                [job.job_key]
            );

            const previousJob = previousRows[0] || null;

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

            const [storedRows] = await connection.execute(
                `SELECT *
                 FROM jobs
                 WHERE id = ?
                 LIMIT 1`,
                [jobId]
            );

            if (!storedRows.length) {
                throw new Error("Stored job not found.");
            }

            const storedJob = storedRows[0];

            const correctedJob = evaluateJob(
                storedJob,
                preferences
            );

            // Preserve review warnings from incoming metadata.
            for (const reason of job.review_reasons || []) {

                if (!correctedJob.review_reasons.includes(reason)) {
                    correctedJob.review_reasons.push(reason);
                }
            }

            if (
                correctedJob.filter_status === "Matched" &&
                correctedJob.review_reasons.length > 0
            ) {
                correctedJob.filter_status = "Review";
            }

            await connection.execute(
                `UPDATE jobs SET
                    detected_role = ?,
                    seniority = ?,
                    min_experience = ?,
                    max_experience = ?,
                    experience_evidence = ?
                 WHERE id = ?`,
                [
                    correctedJob.detected_role,
                    correctedJob.seniority,
                    correctedJob.min_experience,
                    correctedJob.max_experience,
                    correctedJob.experience_evidence,
                    jobId
                ]
            );

            const importantFields = [
                "title",
                "company",
                "description",
                "location",
                "country",
                "workplace_type",
                "job_type",
                "experience_required",
                "min_experience",
                "max_experience",
                "detected_role",
                "seniority"
            ];

            const materialChange = previousJob &&
                importantFields.some(function(field) {

                    const before = previousJob[field] == null
                        ? null
                        : String(previousJob[field]);

                    const after = correctedJob[field] == null
                        ? null
                        : String(correctedJob[field]);

                    return before !== after;
                });

            if (materialChange) {

                await connection.execute(
                    `UPDATE job_ai_matches
                     SET matched_at = DATE_SUB(
                         UTC_TIMESTAMP(),
                         INTERVAL 2 DAY
                     )
                     WHERE job_id = ?`,
                    [jobId]
                );
            }


            // Insert or update filtering result
            await upsertFilterResult(

                userId,

                jobId,

                correctedJob,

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
