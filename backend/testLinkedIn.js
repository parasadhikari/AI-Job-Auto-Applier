const {
    discoverLinkedInJobs
} = require("./services/jobSources/linkedin");

async function test() {
    try {
        console.log("Discovering LinkedIn jobs...");

        const jobs = await discoverLinkedInJobs();

        console.log("\nTotal unique jobs:", jobs.length);

        console.table(jobs);

        console.log("\nTest completed successfully!");

    } catch (error) {
        console.error("LinkedIn discovery failed:");
        console.error(error.message);
        process.exitCode = 1;
    }
}

test();