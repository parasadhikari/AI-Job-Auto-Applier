const {
    discoverCompanyJobs
} = require("./services/jobSources/companyCareers");

async function test() {

    try {

        const jobs = await discoverCompanyJobs();

        console.log("\n--- COMPANY-WISE SUMMARY ---");

        const companyCounts = {};

        for (const job of jobs) {

            companyCounts[job.company] =
                (companyCounts[job.company] || 0) + 1;
        }

        const summary = Object.entries(companyCounts)
            .map(([company, count]) => ({
                company: company,
                developer_jobs: count
            }));

        console.table(summary);

        console.log("\n--- SAMPLE JOBS ---");

        const results = jobs.slice(0, 15).map(job => ({

            title: job.title,

            company: job.company,

            location: job.location,

            job_type: job.job_type || "Unknown",

            workplace_type: job.workplace_type || "Unknown"

        }));

        console.table(results);

        console.log(
            "\nTotal unique developer-related jobs:",
            jobs.length
        );

        if (jobs.length === 0) {

            console.log(
                "No jobs retrieved. Check source logs."
            );

            return;
        }

        console.log(
            "\nCombined company discovery test completed!"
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