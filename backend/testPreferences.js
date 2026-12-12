const assert = require("node:assert/strict");

const db = require("./config/db");

const {
    getDefaultUserPreferences,
    getUserPreferences
} = require("./services/preferenceService");


async function test() {

    try {

        console.log(
            "Testing user preference retrieval...\n"
        );


        const preferences =
            await getDefaultUserPreferences();


        console.log("--- USER PROFILE ---\n");

        console.log(
            "User ID:",
            preferences.user_id
        );

        console.log(
            "Qualification:",
            preferences.qualification
        );

        console.log(
            "Graduation year:",
            preferences.graduation_year
        );

        console.log(
            "Experience:",
            preferences.experience_years
        );


        console.log("\n--- JOB PREFERENCES ---\n");

        console.log(
            "Preferred roles:",
            preferences.preferred_roles
        );

        console.log(
            "Preferred locations:",
            preferences.preferred_locations
        );

        console.log(
            "Job types:",
            preferences.job_types
        );

        console.log(
            "Maximum experience:",
            preferences.max_experience
        );

        console.log(
            "Expected salary:",
            preferences.expected_salary
        );

        console.log(
            "Remote allowed:",
            preferences.remote_allowed
        );


        // Validation tests
        assert.ok(preferences.user_id > 0);

        assert.ok(
            Array.isArray(preferences.preferred_roles)
        );

        assert.ok(
            Array.isArray(preferences.preferred_locations)
        );

        assert.ok(
            Array.isArray(preferences.job_types)
        );

        assert.ok(
            preferences.preferred_roles.length > 0
        );

        assert.ok(
            preferences.preferred_locations.length > 0
        );

        assert.ok(
            preferences.job_types.length > 0
        );

        assert.equal(
            typeof preferences.remote_allowed,
            "boolean"
        );

        assert.ok(
            Number.isInteger(preferences.max_experience)
        );


        // Verify specific user retrieval
        const sameUser = await getUserPreferences(
            preferences.user_id
        );

        assert.deepEqual(
            preferences,
            sameUser
        );


        console.log("\n--- VALIDATION TESTS ---");

        console.log("Database connection: PASSED");

        console.log("User retrieval: PASSED");

        console.log("Preference retrieval: PASSED");

        console.log("JSON array parsing: PASSED");

        console.log("Boolean conversion: PASSED");

        console.log("Specific user retrieval: PASSED");

        console.log(
            "\nUser preference test completed!"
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