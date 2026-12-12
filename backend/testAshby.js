const {
    discoverAshbyJobs
} = require("./services/jobSources/companyCareers");

async function test() {

    try {

        console.log("Discovering Ashby jobs...");

        const jobs = await discoverAshbyJobs();

        console.log(
            "\nTotal unique developer-related jobs:",
            jobs.length
        );

        const results = jobs.slice(0, 10).map(job => {

            return {

                title: job.title,

                company: job.company,

                location: job.location,

                job_type: job.job_type,

                workplace_type: job.workplace_type,

                country: job.country,

                description_length: job.description.length
            };
        });

        console.table(results);

        if (jobs.length === 0) {

            console.log(
                "No developer jobs retrieved. Check source logs."
            );

            return;
        }

        console.log("\n--- SAMPLE JOB ---\n");

        console.log({

            ...jobs[0],

            description: jobs[0].description.slice(0, 1000)
        });

        console.log(
            "\nAshby discovery test completed!"
        );

    } catch (error) {

        console.error("Test failed:", error.message);

        process.exitCode = 1;
    }
}

test();