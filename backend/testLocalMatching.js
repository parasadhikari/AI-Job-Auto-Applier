require("dotenv").config();

const assert = require("node:assert/strict");

const db = require("./config/db");

const {
    calculateLocalMatch,
    runLocalMatching
} = require("./services/localMatchingService");


async function test() {

    try {

        const candidate = {

            skills: [
                "React",
                "JavaScript",
                "Node.js",
                "MySQL"
            ],

            experience_years: 0

        };


        const job = {

            title: "Full Stack Developer Intern",

            description: "React, JavaScript, Node.js and MySQL",

            min_experience: 0,

            filter_status: "Matched",

            is_active: 1

        };


        const sample = calculateLocalMatch(
            candidate,
            job
        );

        assert.equal(
            sample.match_score,
            85
        );

        assert.equal(
            sample.gemini_requests_used,
            0
        );

        assert.equal(
            sample.recommendation,
            "Review"
        );

        console.log(
            "Local matching unit test passed."
        );


        console.log(
            "\nScreening actual vacancies...\n"
        );

        const result =
            await runLocalMatching(1, 100);


        console.log(
            "Jobs screened:",
            result.jobs_screened
        );

        console.log(
            "Gemini requests used:",
            result.gemini_requests_used
        );


        console.table(
            result.results
            .slice(0, 10)
            .map(job => ({

                id: job.job_id,

                company: job.company,

                title: job.title,

                score: job.match_score,

                recommendation: job.recommendation

            }))
        );


        console.log(
            "\nAll local matching tests passed."
        );

    } catch (error) {

        console.error(error.message);

        process.exitCode = 1;

    } finally {

        await db.end();
    }
}

test();