const {
    discoverRecruitmentEmails
} = require("./jobSources/recruitmentEmails");

const {
    discoverLinkedInJobs
} = require("./jobSources/linkedin");

const {
    discoverNaukriJobs
} = require("./jobSources/naukri");

const {
    discoverIndeedJobs
} = require("./jobSources/indeed");

const {
    discoverCompanyJobs
} = require("./jobSources/companyCareers");

const {
    normalizeJob
} = require("../utils/jobUtils");


// Main job discovery function
async function discoverAllJobs() {

    console.log("\n================================");

    console.log("Starting complete job discovery");

    console.log("================================\n");


    const sources = [
        {
            name: "Recruitment Email",
            discover: discoverRecruitmentEmails
        },


        {
            name: "LinkedIn",
            discover: discoverLinkedInJobs
        },

        {
            name: "Naukri",
            discover: discoverNaukriJobs
        },

        {
            name: "Indeed",
            discover: discoverIndeedJobs
        },

        {
            name: "Company Website",
            discover: discoverCompanyJobs
        }

    ];

    const allJobs = new Map();

    const sourceResults = [];

    let totalDiscovered = 0;

    let invalidJobs = 0;

    let duplicateJobs = 0;


    // Execute each discovery source
    for (const source of sources) {

        console.log(
            `\n--- Discovering ${source.name} jobs ---`
        );

        try {

            const jobs = await source.discover();

            if (!Array.isArray(jobs)) {

                throw new Error(
                    "Invalid discovery response"
                );
            }

            totalDiscovered += jobs.length;

            let accepted = 0;

            let invalid = 0;

            let duplicates = 0;


            for (const job of jobs) {

                const normalizedJob = normalizeJob(job);


                // Skip invalid records
                if (!normalizedJob) {

                    invalid++;

                    invalidJobs++;

                    continue;
                }


                // Skip duplicate job keys
                if (allJobs.has(normalizedJob.job_key)) {

                    const existing = allJobs.get(
                        normalizedJob.job_key
                    );

                    const merged = { ...existing };

                    const fields = [
                        "location",
                        "salary",
                        "experience_required",
                        "job_type",
                        "workplace_type",
                        "country",
                        "posted_at"
                    ];

                    for (const field of fields) {
                        if (!merged[field] && normalizedJob[field]) {
                            merged[field] = normalizedJob[field];
                        }
                    }

                    const oldDescription = String(
                        existing.description || ""
                    ).trim();

                    const newDescription = String(
                        normalizedJob.description || ""
                    ).trim();

                    if (
                        newDescription.length >
                        oldDescription.length
                    ) {
                        merged.description = newDescription;
                    }

                    allJobs.set(
                        normalizedJob.job_key,
                        merged
                    );

                    duplicates++;
                    duplicateJobs++;

                    continue;
                }


                // Store standardized job
                allJobs.set(
                    normalizedJob.job_key,
                    normalizedJob
                );

                accepted++;
            }


            sourceResults.push({

                source: source.name,

                discovered: jobs.length,

                accepted: accepted,

                invalid: invalid,

                duplicates: duplicates,

                status: source.name === "Company Website" ?
                    "Completed - check company logs" : "Completed"

            });


        } catch (error) {

            console.error(
                `${source.name} discovery failed:`,
                error.message
            );

            sourceResults.push({

                source: source.name,

                discovered: 0,

                accepted: 0,

                invalid: 0,

                duplicates: 0,

                status: "Failed",

                error: error.message

            });
        }
    }



    const jobs = Array.from(allJobs.values());


    return {

        jobs: jobs,

        summary: {

            total_discovered: totalDiscovered,

            total_unique_jobs: jobs.length,

            invalid_jobs: invalidJobs,

            duplicate_jobs: duplicateJobs,

            sources: sourceResults,

            completed_at: new Date().toISOString()

        }

    };
}


module.exports = {

    discoverAllJobs

};