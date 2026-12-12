const assert = require("node:assert/strict");

const db = require("./config/db");

const {
    getDefaultUserPreferences
} = require("./services/preferenceService");

const {
    filterJobs
} = require("./services/jobFilterService");


async function test() {

    try {

        console.log(
            "Testing job preference filtering...\n"
        );


        const preferences =
            await getDefaultUserPreferences();


        const sampleJobs = [

            {
                title: "Junior Backend Developer",
                company: "Company A",
                location: "Noida",
                job_type: "Full-time",
                description: "0-1 years of experience."
            },

            {
                title: "Full Stack Developer Intern",
                company: "Company B",
                location: "India (Remote)"
            },

            {
                title: "Senior Software Engineer",
                company: "Company C",
                location: "Delhi",
                job_type: "Full-time"
            },

            {
                title: "Software Developer",
                company: "Company D",
                location: "Gurugram",
                job_type: "Full-time",
                description: "Requires 3-5 years of experience."
            },

            {
                title: "Frontend Developer",
                company: "Company E",
                location: "Bengaluru (On-site)",
                job_type: "Full-time"
            },

            {
                title: "Backend Developer",
                company: "Company F",
                location: "United States",
                country: "United States",
                workplace_type: "Remote",
                job_type: "Full-time",
                description: "0-1 years of experience."
            },

            {
                title: "Software Developer",
                company: "Company G",
                location: "Delhi",
                job_type: "Full-time",
                description: "Requires 1 year of experience."
            },

            {
                title: "Frontend Engineer - Internship",
                company: "Company H",
                location: "Noida",
                job_type: "Full-time"
            }

        ];


        const result = filterJobs(
            sampleJobs,
            preferences
        );


        const allJobs = [

            ...result.matched,

            ...result.review,

            ...result.rejected

        ];


        console.log("\n--- FILTERING RESULTS ---\n");


        console.table(

            allJobs.map(job => ({

                company: job.company,

                title: job.title,

                location: job.location,

                status: job.filter_status

            }))

        );


        console.log("\n--- FILTERING SUMMARY ---\n");

        console.table([result.summary]);


        console.log("\n--- REVIEW REASONS ---\n");


        for (const job of result.review) {

            console.log(job.title);

            console.log(job.review_reasons);

            console.log("");
        }


        console.log("\n--- REJECTION REASONS ---\n");


        for (const job of result.rejected) {

            console.log(job.title);

            console.log(job.rejection_reasons);

            console.log("");
        }


        // Find result by company
        function findJob(company) {

            return allJobs.find(
                job => job.company === company
            );
        }


        // Validation tests
        assert.equal(
            findJob("Company A").filter_status,
            "Matched"
        );

        assert.equal(
            findJob("Company B").filter_status,
            "Review"
        );

        assert.equal(
            findJob("Company C").filter_status,
            "Rejected"
        );

        assert.equal(
            findJob("Company D").filter_status,
            "Rejected"
        );

        assert.equal(
            findJob("Company E").filter_status,
            "Rejected"
        );

        assert.equal(
            findJob("Company F").filter_status,
            "Review"
        );

        assert.equal(
            findJob("Company G").filter_status,
            "Review"
        );

        assert.equal(
            findJob("Company H").filter_status,
            "Review"
        );


        assert.equal(

            result.summary.total_jobs,

            result.summary.matched_jobs +
            result.summary.review_jobs +
            result.summary.rejected_jobs

        );


        console.log("\n--- VALIDATION TESTS ---");

        console.log("Role compatibility: PASSED");

        console.log("Location filtering: PASSED");

        console.log("Seniority filtering: PASSED");

        console.log("Experience filtering: PASSED");

        console.log("Remote eligibility handling: PASSED");

        console.log("Unknown information handling: PASSED");

        console.log("Employment conflict handling: PASSED");

        console.log("Filtering counts: PASSED");


        console.log(
            "\nJob preference filtering test completed!"
        );

    } catch (error) {

        console.error(
            "Test failed:",
            error.message
        );

        process.exitCode = 1;

    } finally {

        await db.end();
    }
}


test();