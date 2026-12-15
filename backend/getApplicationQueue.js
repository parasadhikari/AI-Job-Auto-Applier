require("dotenv").config();

const db = require("./config/db");

const {
    getApplicationRoutes
} = require("./services/applicationRoutingService");

async function main() {

    const result = await getApplicationRoutes(1, 500);

    const queue = result.routes.filter(function(job) {

        if (job.route !== "PORTAL_MANUAL") {
            return false;
        }

        try {

            const url = new URL(job.job_url);

            return url.origin ===
                "https://jobs.ashbyhq.com" &&
                !url.username &&
                !url.password &&
                !url.search &&
                !url.hash &&
                /^\/[a-z0-9_-]+\/[a-f0-9-]{36}\/?$/i
                .test(url.pathname);

        } catch (error) {
            return false;
        }
    });

    queue.sort(function(a, b) {
        return Number(b.match_score) -
            Number(a.match_score);
    });

    console.log("\n===== APPLICATION QUEUE =====\n");

    console.table(result.summary);

    console.table(
        queue.map(function(job) {

            return {
                id: job.job_id,
                company: job.company,
                title: job.title,
                score: job.match_score
            };
        })
    );

    console.log(
        "Eligible Ashby candidates:",
        queue.length
    );

    if (queue.length > 0) {

        console.log("\nRecommended next application:");

        console.log(
            "node prepareAshbyApplication.js " +
            queue[0].job_id
        );

    } else {

        console.log(
            "No eligible Ashby applications currently available."
        );
    }

    console.log("\nApplications submitted: 0");
    console.log("Gemini requests: 0");
    console.log("Database writes: 0");
}

main()
    .catch(function(error) {

        console.error(error.message);
        process.exitCode = 1;

    })
    .finally(async function() {

        await db.end();
    });