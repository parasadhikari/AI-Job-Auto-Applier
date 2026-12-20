require("dotenv").config();

const db = require("./config/db");

const {
    getApplicationRoutes
} = require("./services/applicationRoutingService");

const {
    getBoardDetails
} = require("./services/jobAvailabilityService");

async function main() {
    const result = await getApplicationRoutes(1, 500);

    const queue = [];

    for (const job of result.routes) {
        if (job.route !== "PORTAL_MANUAL") {
            continue;
        }

        const details = getBoardDetails(job.job_url);

        if (!details) continue;

        queue.push({
            id: job.job_id,
            company: job.company,
            title: job.title,
            portal: details.provider,
            score: Number(job.match_score)
        });
    }

    queue.sort((a, b) => b.score - a.score);

    console.log("\n===== APPLICATION QUEUE =====");

    console.table(result.summary);
    console.table(queue);

    console.log("Eligible portal applications:", queue.length);

    for (const job of queue.slice(0, 5)) {
        console.log(
            "node applyToJob.js " + job.id
        );
    }

    console.log("Applications submitted: 0");
    console.log("Gemini requests: 0");
    console.log("Database writes: 0");
}

main()
    .catch(error => {
        console.error(error.message);
        process.exitCode = 1;
    })
    .finally(() => db.end());