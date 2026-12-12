const assert = require("node:assert/strict");

const db = require("./config/db");

const {

    findJobByKey,

    findJobById,

    countJobs,

    getRecentJobs,

    getJobSourceCounts

} = require("./repositories/jobRepository");


async function test() {

    try {

        console.log(
            "Testing job repository...\n"
        );


        // Test 1: Count stored jobs
        const total = await countJobs();

        console.log("Total stored jobs:", total);

        assert.ok(
            Number.isInteger(total) && total >= 0
        );


        // Test 2: Retrieve recent jobs
        const recentJobs = await getRecentJobs(10);

        console.log("\n--- RECENT JOBS ---");

        console.table(

            recentJobs.map(job => ({

                id: job.id,

                title: job.title,

                company: job.company,

                source: job.source

            }))

        );

        assert.ok(Array.isArray(recentJobs));

        assert.ok(recentJobs.length <= 10);


        // Test 3: Source statistics
        const sourceCounts =
            await getJobSourceCounts();

        console.log("\n--- SOURCE STATISTICS ---");

        console.table(sourceCounts);

        assert.ok(Array.isArray(sourceCounts));

        const sourceTotal = sourceCounts.reduce(

            (sum, row) => sum + row.total,

            0

        );

        assert.equal(sourceTotal, total);


        // Test 4: Job lookup
        if (recentJobs.length > 0) {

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

            console.log(
                "\nExisting job lookup: PASSED"
            );

        } else {

            console.log(
                "\nExisting job lookup: SKIPPED (empty table)"
            );
        }


        // Test 5: Non-existing job
        const missingJob = await findJobByKey(
            "0".repeat(64)
        );

        assert.equal(missingJob, null);


        // Test 6: Invalid input handling
        await assert.rejects(

            () => findJobByKey("invalid-key"),

            /Invalid job key/

        );

        await assert.rejects(

            () => findJobById(-1),

            /Invalid job ID/

        );

        await assert.rejects(

            () => getRecentJobs(0),

            /Limit must be between/

        );

        await assert.rejects(

            () => getRecentJobs(101),

            /Limit must be between/

        );


        console.log("\n--- VALIDATION TESTS ---");

        console.log("Database connection: PASSED");

        console.log("Job counting: PASSED");

        console.log("Recent job retrieval: PASSED");

        console.log("Source statistics: PASSED");

        console.log("Non-existing job handling: PASSED");

        console.log("Input validation: PASSED");

        console.log(
            "\nJob repository test completed!"
        );

    } catch (error) {

        console.error(
            "Repository test failed:",
            error.message
        );

        process.exitCode = 1;

    } finally {

        await db.end();
    }
}


test();