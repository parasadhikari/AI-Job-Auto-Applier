const {
    discoverIndeedJobs
} = require("./services/jobSources/indeed");

async function test() {

    try {

        console.log("Discovering Indeed jobs...");

        const jobs = await discoverIndeedJobs();

        console.log(
            "\nTotal unique jobs:",
            jobs.length
        );

        console.table(jobs);

        console.log(
            "\nTest completed successfully!"
        );

    } catch (error) {

        console.error("Indeed discovery failed:");

        console.error("Message:", error.message);

        console.error("Error code:", error.code);

        process.exitCode = 1;
    }
}

test();