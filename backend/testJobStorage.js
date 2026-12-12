const assert = require("node:assert/strict");

const db = require("./config/db");

const {
    runAndSaveJobPipeline
} = require("./services/jobStorageService");

const {
    countJobs,
    getRecentJobs,
    getJobSourceCounts,
    findJobById,
    findJobByKey
} = require("./repositories/jobRepository");

const {
    getFilterResult,
    getFilterSummary
} = require("./repositories/jobFilterRepository");


async function test() {

    try {

        console.log(
            "Testing permanent job storage...\n"
        );


        // Step 1: Run discovery, filtering and storage
        const result = await runAndSaveJobPipeline();


        // Step 2: Display discovery summary
        console.log("\n--- DISCOVERY SUMMARY ---");

        console.table(
            result.discovery_summary.sources
        );


        // Step 3: Display pipeline summary
        console.log("\n--- PIPELINE SUMMARY ---");

        console.table([
            result.pipeline_summary
        ]);


        // Step 4: Display storage summary
        console.log("\n--- STORAGE SUMMARY ---");

        console.table([
            result.storage_summary
        ]);


        // Step 5: Display database summary
        console.log("\n--- DATABASE SUMMARY ---");

        console.table([
            result.database_summary
        ]);


        // Step 6: Retrieve recently stored jobs
        const recentJobs = await getRecentJobs(10);

        console.log("\n--- RECENTLY STORED JOBS ---");

        console.table(

            recentJobs.map(job => ({

                id: job.id,

                title: job.title,

                company: job.company,

                location: job.location,

                source: job.source

            }))

        );


        // Step 7: Retrieve source statistics
        const sourceCounts =
            await getJobSourceCounts();

        console.log("\n--- SOURCE STATISTICS ---");

        console.table(sourceCounts);


        // Step 8: Retrieve filtering statistics
        const filterSummary = await getFilterSummary(
            result.user_id
        );

        console.log("\n--- FILTER STATISTICS ---");

        console.table([filterSummary]);


        // Step 9: Validate storage
        const totalJobs = await countJobs();

        assert.ok(
            result.pipeline_summary.total_discovered > 0,
            "No jobs were discovered."
        );


        assert.equal(

            result.storage_summary.jobs_processed,

            result.pipeline_summary.total_discovered

        );


        assert.equal(

            result.storage_summary.filter_results_processed,

            result.storage_summary.jobs_processed

        );


        assert.equal(

            result.storage_summary.storage_status,

            "Completed"

        );


        assert.equal(

            totalJobs,

            result.database_summary.current_job_count

        );


        assert.ok(

            totalJobs >=
            result.storage_summary.jobs_processed

        );


        // Step 10: Validate source counts
        const sourceTotal = sourceCounts.reduce(

            (sum, row) => sum + row.total,

            0

        );


        assert.equal(sourceTotal, totalJobs);


        // Step 11: Validate filter statistics
        assert.equal(

            filterSummary.total_jobs,

            filterSummary.matched_jobs +
            filterSummary.review_jobs +
            filterSummary.rejected_jobs

        );


        // Step 12: Verify duplicate prevention
        const [duplicateJobs] = await db.execute(`

            SELECT job_key, COUNT(*) AS total

            FROM jobs

            GROUP BY job_key

            HAVING COUNT(*) > 1

        `);


        assert.equal(duplicateJobs.length, 0);


        // Step 13: Verify duplicate filtering results
        const [duplicateFilters] = await db.execute(`

            SELECT user_id, job_id, COUNT(*) AS total

            FROM job_filter_results

            GROUP BY user_id, job_id

            HAVING COUNT(*) > 1

        `);


        assert.equal(duplicateFilters.length, 0);


        // Step 14: Verify job lookups
        assert.ok(recentJobs.length > 0);

        const sampleJob = recentJobs[0];


        const jobById = await findJobById(
            sampleJob.id
        );


        const jobByKey = await findJobByKey(
            sampleJob.job_key
        );


        assert.equal(
            jobById.id,
            sampleJob.id
        );


        assert.equal(
            jobByKey.id,
            sampleJob.id
        );


        // Step 15: Verify stored filtering result
        const storedFilter = await getFilterResult(

            result.user_id,

            sampleJob.id

        );


        assert.ok(storedFilter);


        console.log("\n--- SAMPLE STORED FILTER ---");

        console.log(storedFilter);


        // Final validation output
        console.log("\n--- VALIDATION TESTS ---");

        console.log("Job discovery: PASSED");

        console.log("Job storage: PASSED");

        console.log("Filter result storage: PASSED");

        console.log("Database count validation: PASSED");

        console.log("Source statistics: PASSED");

        console.log("Filter statistics: PASSED");

        console.log("Unique job keys: PASSED");

        console.log("Unique filtering results: PASSED");

        console.log("Job lookup by ID: PASSED");

        console.log("Job lookup by key: PASSED");

        console.log("Stored filter retrieval: PASSED");


        console.log(
            "\nTotal execution time:",
            result.duration_seconds,
            "seconds"
        );


        console.log(
            "\nPermanent job storage test completed!"
        );


    } catch (error) {

        console.error(

            "Storage test failed:",

            error.message

        );

        process.exitCode = 1;


    } finally {

        await db.end();

    }
}


test();