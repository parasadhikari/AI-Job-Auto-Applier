const {
    discoverNaukriJobs
} = require("./services/jobSources/naukri");

async function testNaukri() {
    try {
        console.log("Starting Naukri job discovery...\n");

        const jobs = await discoverNaukriJobs();

        console.log("\n--- EXTRACTED NAUKRI JOBS ---\n");

        console.table(
            jobs.map((job, index) => ({
                no: index + 1,
                title: job.title,
                company: job.company,
                location: job.location || "Unknown",
                experience: job.experience_required || "Unknown",
                job_type: job.job_type || "Unknown",
                source: job.source
            }))
        );

        console.log("\n--- JOB URLS ---\n");

        jobs.forEach((job, index) => {
            console.log(`${index + 1}. ${job.job_url}`);
        });

        const uniqueUrls = new Set(
            jobs.map(job => job.job_url)
        );

        console.log("\n--- TEST SUMMARY ---\n");

        console.log("Total jobs:", jobs.length);
        console.log("Unique jobs:", uniqueUrls.size);
        console.log(
            "Duplicate jobs:",
            jobs.length - uniqueUrls.size
        );

        console.log("\nNaukri extraction test completed!");

    } catch (error) {
        console.error("Naukri test failed:", error.message);
    }
}

testNaukri();