const assert = require("node:assert/strict");

const db = require("./config/db");

const {
    runJobPipeline
} = require("./services/jobPipelineService");


// Display sample jobs
function displayJobs(jobs, limit = 15) {

    console.table(

        jobs.slice(0, limit).map(job => ({

            title: job.title,

            company: job.company,

            location: job.location,

            source: job.source,

            seniority: job.seniority,

            job_type: job.job_type || "Unknown",

            min_exp: job.min_experience

        }))

    );
}


// Count reasons
function countReasons(jobs, reasonField) {

    const counts = {};

    for (const job of jobs) {

        const reasons = job[reasonField] || [];

        for (const reason of reasons) {

            counts[reason] =
                (counts[reason] || 0) + 1;
        }
    }


    return Object.entries(counts)

    .map(([reason, count]) => ({

        reason,

        count

    }))

    .sort((a, b) => b.count - a.count);
}


// Main test
async function test() {

    try {

        const result = await runJobPipeline();


        console.log(
            "\n--- DISCOVERY SOURCE SUMMARY ---\n"
        );

        console.table(
            result.discovery_summary.sources
        );


        console.log(
            "\n--- PIPELINE SUMMARY ---\n"
        );

        console.table([result.summary]);


        // Matched jobs
        console.log(
            "\n--- MATCHED JOBS ---\n"
        );

        displayJobs(result.matched);


        // Review jobs
        console.log(
            "\n--- JOBS REQUIRING REVIEW ---\n"
        );

        displayJobs(result.review);


        // Rejected jobs
        console.log(
            "\n--- REJECTED JOBS ---\n"
        );

        displayJobs(result.rejected, 10);


        // Review reasons
        console.log(
            "\n--- REVIEW REASON SUMMARY ---\n"
        );

        console.table(

            countReasons(
                result.review,
                "review_reasons"
            )

        );


        // Rejection reasons
        console.log(
            "\n--- REJECTION REASON SUMMARY ---\n"
        );

        console.table(

            countReasons(
                result.rejected,
                "rejection_reasons"
            )

        );


        // Validation tests
        const allJobs = [

            ...result.matched,

            ...result.review,

            ...result.rejected

        ];


        assert.ok(result.user_id > 0);


        assert.ok(
            result.summary.total_discovered > 0,
            "No jobs discovered."
        );


        assert.equal(

            result.summary.total_discovered,

            allJobs.length

        );


        assert.equal(

            result.summary.total_discovered,

            result.summary.matched_jobs +
            result.summary.review_jobs +
            result.summary.rejected_jobs

        );


        // Verify unique job keys
        const uniqueKeys = new Set(

            allJobs.map(job => job.job_key)

        );


        assert.equal(

            uniqueKeys.size,

            allJobs.length

        );


        // Verify correct classification
        assert.ok(

            result.matched.every(
                job => job.filter_status === "Matched"
            )

        );


        assert.ok(

            result.review.every(
                job => job.filter_status === "Review"
            )

        );


        assert.ok(

            result.rejected.every(
                job => job.filter_status === "Rejected"
            )

        );


        // Verify reasons exist
        assert.ok(

            result.review.every(
                job => job.review_reasons.length > 0
            )

        );


        assert.ok(

            result.rejected.every(
                job => job.rejection_reasons.length > 0
            )

        );


        // Verify email safety defaults
        assert.ok(

            allJobs.every(
                job =>
                job.email_application_allowed === false
            )

        );


        console.log(
            "\n--- VALIDATION TESTS ---"
        );

        console.log(
            "User preference integration: PASSED"
        );

        console.log(
            "Job discovery integration: PASSED"
        );

        console.log(
            "Job filtering integration: PASSED"
        );

        console.log(
            "Filtering counts: PASSED"
        );

        console.log(
            "Unique job keys: PASSED"
        );

        console.log(
            "Classification validation: PASSED"
        );

        console.log(
            "Review and rejection reasons: PASSED"
        );

        console.log(
            "Email safety defaults: PASSED"
        );


        console.log(
            "\nComplete job pipeline test completed!"
        );

    } catch (error) {

        console.error(
            "Pipeline test failed:",
            error.message
        );

        process.exitCode = 1;

    } finally {

        await db.end();
    }
}


test();