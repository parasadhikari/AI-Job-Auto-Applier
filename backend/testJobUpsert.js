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
    upsertJob
} = require("./repositories/jobRepository");


async function test() {

    let connection;

    try {

        console.log("Testing job insert and update...\n");


        connection = await db.getConnection();

        await connection.beginTransaction();


        const testId = crypto.randomUUID();


        // Create a temporary sample job
        const sampleJob = enrichJob(

            normalizeJob({

                title: "Junior Full Stack Developer",

                company: "Test Company",

                location: "Noida, India",

                source: "Other",

                job_url: `https://example.com/jobs/${testId}`,

                description: "Requires 0-1 years of experience.",

                job_type: "Full-time",

                workplace_type: "On-site",

                country: "India"

            })

        );


        // Test 1: Insert new job
        const firstResult = await upsertJob(
            sampleJob,
            connection
        );

        console.log("\n--- FIRST INSERT ---");

        console.log(firstResult);

        assert.ok(firstResult.job_id > 0);


        // Test 2: Insert the same job again
        const secondResult = await upsertJob(
            sampleJob,
            connection
        );

        console.log("\n--- DUPLICATE INSERT ---");

        console.log(secondResult);


        assert.equal(
            firstResult.job_id,
            secondResult.job_id
        );


        // Test 3: Check duplicate count
        const [countRows] = await connection.execute(

            `SELECT COUNT(*) AS total
             FROM jobs
             WHERE job_key = ?`,

            [sampleJob.job_key]

        );


        assert.equal(
            Number(countRows[0].total),
            1
        );


        // Test 4: Update existing job
        const updatedJob = {

            ...sampleJob,

            title: "Junior MERN Stack Developer",

            location: "New Delhi, India"

        };


        const thirdResult = await upsertJob(
            updatedJob,
            connection
        );


        assert.equal(
            thirdResult.job_id,
            firstResult.job_id
        );


        // Retrieve updated record
        const [rows] = await connection.execute(

            `SELECT *
             FROM jobs
             WHERE job_key = ?`,

            [sampleJob.job_key]

        );


        const savedJob = rows[0];


        console.log("\n--- UPDATED JOB ---");

        console.table([{

            id: savedJob.id,

            title: savedJob.title,

            company: savedJob.company,

            location: savedJob.location,

            min_exp: savedJob.min_experience,

            max_exp: savedJob.max_experience

        }]);


        assert.equal(
            savedJob.title,
            updatedJob.title
        );

        assert.equal(
            savedJob.location,
            updatedJob.location
        );


        // Test 5: Zero experience preservation
        assert.equal(
            savedJob.min_experience,
            0
        );


        // Test 6: Safety defaults
        assert.equal(
            savedJob.email_application_allowed,
            0
        );

        assert.equal(
            savedJob.is_active,
            null
        );


        // Test 7: Missing data preservation
        await upsertJob({

            ...updatedJob,

            description: null

        }, connection);


        const [preservedRows] =
        await connection.execute(

            `SELECT description
                 FROM jobs
                 WHERE job_key = ?`,

            [sampleJob.job_key]

        );


        assert.equal(
            preservedRows[0].description,
            sampleJob.description
        );


        console.log("\n--- VALIDATION TESTS ---");

        console.log("New job insertion: PASSED");

        console.log("Duplicate prevention: PASSED");

        console.log("Existing job update: PASSED");

        console.log("Job ID preservation: PASSED");

        console.log("Zero experience handling: PASSED");

        console.log("Safety defaults: PASSED");

        console.log("Existing data preservation: PASSED");


        // Remove temporary test changes
        await connection.rollback();


        const [cleanupRows] = await connection.execute(

            `SELECT COUNT(*) AS total
             FROM jobs
             WHERE job_key = ?`,

            [sampleJob.job_key]

        );

        assert.equal(
            Number(cleanupRows[0].total),
            0
        );


        console.log("Test data cleanup: PASSED");

        console.log("\nJob upsert test completed!");


    } catch (error) {

        if (connection) {

            await connection.rollback();
        }

        console.error(
            "Upsert test failed:",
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