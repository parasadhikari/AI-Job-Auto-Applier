require("dotenv").config();

const assert = require("node:assert/strict");

const db = require("./config/db");

const {
    getBoardDetails,
    verifyJobAvailability
} = require("./services/jobAvailabilityService");


async function test() {

    try {

        console.log("Testing provider detection...\n");

        const samples = [{
                url: "https://boards.greenhouse.io/example/jobs/12345",
                expected: "Greenhouse"
            },
            {
                url: "https://jobs.lever.co/example/abc-123",
                expected: "Lever"
            },
            {
                url: "https://jobs.ashbyhq.com/example/abc-123",
                expected: "Ashby"
            },
            {
                url: "https://linkedin.com/jobs/view/12345",
                expected: null
            },
            {
                url: "https://jobs.lever.co.fake.com/example/123",
                expected: null
            },
            {
                url: "http://localhost:5000",
                expected: null
            }
        ];

        for (const sample of samples) {

            const result =
                getBoardDetails(sample.url);

            const provider = result ?
                result.provider :
                null;

            assert.equal(
                provider,
                sample.expected
            );

            console.log("PASS:", sample.url);
        }

        console.log(
            "\nVerifying actual vacancies...\n"
        );

        const result =
            await verifyJobAvailability(1, 50);

        console.log(
            JSON.stringify(result, null, 2)
        );

        console.log(
            "\nProvider detection tests passed."
        );

    } catch (error) {

        console.error(error.message);

        process.exitCode = 1;

    } finally {

        await db.end();
    }
}

test();