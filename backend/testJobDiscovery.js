const assert = require("node:assert/strict");

const {
    discoverAllJobs
} = require("./services/jobDiscoveryService");


async function test() {

    try {

        const result = await discoverAllJobs();


        console.log(
            "\n--- SOURCE-WISE DISCOVERY SUMMARY ---\n"
        );

        console.table(result.summary.sources);


        console.log(
            "\n--- OVERALL DISCOVERY SUMMARY ---\n"
        );

        console.log(
            "Total discovered:",
            result.summary.total_discovered
        );

        console.log(
            "Unique jobs:",
            result.summary.total_unique_jobs
        );

        console.log(
            "Invalid jobs:",
            result.summary.invalid_jobs
        );

        console.log(
            "Duplicate jobs:",
            result.summary.duplicate_jobs
        );


        console.log("\n--- SAMPLE JOBS ---\n");


        console.table(

            result.jobs.slice(0, 15).map(job => ({

                title: job.title,

                company: job.company,

                location: job.location,

                source: job.source,

                job_type: job.job_type || "Unknown"

            }))

        );


        // Verify required fields
        for (const job of result.jobs) {

            assert.ok(job.title);

            assert.ok(job.company);

            assert.ok(job.job_url);

            assert.ok(job.source);

            assert.equal(job.job_key.length, 64);

            assert.equal(
                job.email_application_allowed,
                false
            );
        }


        // Verify unique job keys
        const uniqueKeys = new Set(

            result.jobs.map(job => job.job_key)

        );


        assert.equal(
            uniqueKeys.size,
            result.jobs.length
        );


        // Verify discovery counts
        assert.equal(

            result.summary.total_discovered,

            result.summary.total_unique_jobs +
            result.summary.invalid_jobs +
            result.summary.duplicate_jobs

        );


        assert.ok(
            result.jobs.length > 0,
            "No jobs discovered"
        );


        console.log("\n--- VALIDATION TESTS ---");

        console.log("Required fields: PASSED");

        console.log("Unique job keys: PASSED");

        console.log("Discovery counts: PASSED");

        console.log("Email safety defaults: PASSED");


        console.log(
            "\nCombined job discovery test completed!"
        );

    } catch (error) {

        console.error(
            "Test failed:",
            error.message
        );

        process.exitCode = 1;
    }
}

test();