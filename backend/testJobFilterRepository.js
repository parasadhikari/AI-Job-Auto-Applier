const assert = require("node:assert/strict");

const crypto = require("crypto");

const db = require("./config/db");

const {
    normalizeJob
} = require("./utils/jobUtils");

const {
    enrichJob
} = require("./utils/jobAttributes");

const {
    getDefaultUserPreferences
} = require("./services/preferenceService");

const {
    upsertJob
} = require("./repositories/jobRepository");

const {

    upsertFilterResult,

    getFilterResult,

    getFilterSummary

} = require("./repositories/jobFilterRepository");


// Handle JSON returned by MySQL
function parseJson(value) {

    if (typeof value === "string") {

        return JSON.parse(value);
    }

    return value;
}


async function test() {

    let connection;

    try {

        console.log(
            "Testing job filter repository...\n"
        );


        // Get existing user
        const preferences =
            await getDefaultUserPreferences();

        const userId = preferences.user_id;


        connection = await db.getConnection();

        await connection.beginTransaction();


        const originalSummary =
            await getFilterSummary(
                userId,
                connection
            );


        // Create temporary sample job
        const sampleJob = enrichJob(

            normalizeJob({

                title: "Junior Backend Developer",

                company: "Filter Test Company",

                location: "Noida, India",

                source: "Other",

                job_url: `https://example.com/jobs/${crypto.randomUUID()}`,

                job_type: "Full-time",

                description: "Requires 0-1 years of experience."

            })

        );


        const savedJob = await upsertJob(

            sampleJob,

            connection

        );


        const jobId = savedJob.job_id;


        // Test 1: Save matched result
        const matchedJob = {

            ...sampleJob,

            filter_status: "Matched",

            matched_reasons: [

                "Preferred developer role matched.",

                "Delhi NCR location matched."

            ],

            review_reasons: [],

            rejection_reasons: []

        };


        const firstResult =
            await upsertFilterResult(

                userId,

                jobId,

                matchedJob,

                connection

            );


        console.log("\n--- FIRST FILTER RESULT ---");

        console.log(firstResult);


        assert.ok(firstResult.filter_id > 0);


        // Test 2: Retrieve stored result
        const storedResult = await getFilterResult(

            userId,

            jobId,

            connection

        );


        assert.equal(
            storedResult.filter_status,
            "Matched"
        );


        assert.deepEqual(

            parseJson(storedResult.matched_reasons),

            matchedJob.matched_reasons

        );


        // Test 3: Update filtering decision
        const reviewJob = {

            ...matchedJob,

            filter_status: "Review",

            review_reasons: [

                "Experience requirement needs verification."

            ]

        };


        const secondResult =
            await upsertFilterResult(

                userId,

                jobId,

                reviewJob,

                connection

            );


        console.log("\n--- UPDATED FILTER RESULT ---");

        console.log(secondResult);


        assert.equal(

            firstResult.filter_id,

            secondResult.filter_id

        );


        // Test 4: Verify updated status
        const updatedResult = await getFilterResult(

            userId,

            jobId,

            connection

        );


        assert.equal(

            updatedResult.filter_status,

            "Review"

        );


        assert.deepEqual(

            parseJson(updatedResult.review_reasons),

            reviewJob.review_reasons

        );


        // Test 5: Verify duplicate prevention
        const [countRows] = await connection.execute(

            `SELECT COUNT(*) AS total
             FROM job_filter_results
             WHERE user_id = ?
             AND job_id = ?`,

            [userId, jobId]

        );


        assert.equal(

            Number(countRows[0].total),

            1

        );


        // Test 6: Verify summary
        const summary = await getFilterSummary(

            userId,

            connection

        );


        console.log("\n--- FILTER SUMMARY ---");

        console.table([summary]);


        assert.equal(

            summary.total_jobs,

            originalSummary.total_jobs + 1

        );


        assert.equal(

            summary.review_jobs,

            originalSummary.review_jobs + 1

        );


        // Test 7: Invalid status handling
        await assert.rejects(

            () => upsertFilterResult(

                userId,

                jobId,

                {

                    ...matchedJob,

                    filter_status: "Invalid"

                },

                connection

            ),

            /Invalid filtering status/

        );


        console.log("\n--- VALIDATION TESTS ---");

        console.log("Filter result insertion: PASSED");

        console.log("Filter result retrieval: PASSED");

        console.log("JSON reasons storage: PASSED");

        console.log("Filter status update: PASSED");

        console.log("Duplicate prevention: PASSED");

        console.log("Filter ID preservation: PASSED");

        console.log("Filter summary: PASSED");

        console.log("Invalid status handling: PASSED");


        // Roll back all temporary test data
        await connection.rollback();


        const cleanupResult = await getFilterResult(

            userId,

            jobId,

            connection

        );


        assert.equal(cleanupResult, null);


        const [cleanupRows] =
        await connection.execute(

            "SELECT id FROM jobs WHERE id = ?",

            [jobId]

        );


        assert.equal(cleanupRows.length, 0);


        console.log("Test data cleanup: PASSED");

        console.log(
            "\nJob filter repository test completed!"
        );


    } catch (error) {

        if (connection) {

            await connection.rollback();
        }


        console.error(

            "Filter repository test failed:",

            error.message

        );


        process.exitCode = 1;


    } finally {

        if (connection) {

            connection.release();
        }

        await db.end();
    }
}


test();