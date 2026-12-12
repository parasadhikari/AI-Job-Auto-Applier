const {
    discoverAllJobs
} = require("./jobDiscoveryService");

const {
    getDefaultUserPreferences,
    getUserPreferences
} = require("./preferenceService");

const {
    filterJobs
} = require("./jobFilterService");


// Main job discovery and filtering pipeline
async function runJobPipeline(userId = null) {

    const startTime = Date.now();

    console.log("\n================================");

    console.log("Starting complete job pipeline");

    console.log("================================\n");


    // Step 1: Retrieve user preferences
    console.log("Step 1: Loading user preferences...");

    let preferences;

    if (userId === null) {

        preferences =
            await getDefaultUserPreferences();

    } else {

        preferences =
            await getUserPreferences(userId);
    }


    console.log("User preferences loaded.");

    console.log(
        "Preferred roles:",
        preferences.preferred_roles
    );

    console.log(
        "Preferred locations:",
        preferences.preferred_locations
    );

    console.log(
        "Maximum experience:",
        preferences.max_experience
    );


    // Step 2: Discover jobs
    console.log("\nStep 2: Discovering jobs...");

    const discoveryResult =
        await discoverAllJobs();


    const discoveredJobs =
        discoveryResult.jobs;


    console.log(
        "\nUnique jobs discovered:",
        discoveredJobs.length
    );


    // Step 3: Filter discovered jobs
    console.log(
        "\nStep 3: Filtering discovered jobs..."
    );


    const filterResult = filterJobs(
        discoveredJobs,
        preferences
    );


    // Step 4: Calculate pipeline statistics
    const duration = Number(
        ((Date.now() - startTime) / 1000).toFixed(2)
    );


    const totalJobs = discoveredJobs.length;

    const candidateJobs =
        filterResult.matched.length +
        filterResult.review.length;


    const candidatePercentage = totalJobs > 0

        ?
        Number(
            ((candidateJobs / totalJobs) * 100)
            .toFixed(2)
        )

    : 0;


    // Step 5: Return complete results
    return {

        user_id: preferences.user_id,

        preferences: {

            preferred_roles: preferences.preferred_roles,

            preferred_locations: preferences.preferred_locations,

            job_types: preferences.job_types,

            max_experience: preferences.max_experience,

            remote_allowed: preferences.remote_allowed

        },

        matched: filterResult.matched,

        review: filterResult.review,

        rejected: filterResult.rejected,

        discovery_summary: discoveryResult.summary,

        summary: {

            total_discovered: totalJobs,

            matched_jobs: filterResult.matched.length,

            review_jobs: filterResult.review.length,

            rejected_jobs: filterResult.rejected.length,

            candidate_jobs: candidateJobs,

            candidate_percentage: candidatePercentage,

            duration_seconds: duration,

            completed_at: new Date().toISOString()

        }

    };
}


module.exports = {

    runJobPipeline

};