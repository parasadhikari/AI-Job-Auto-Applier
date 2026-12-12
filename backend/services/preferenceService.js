const db = require("../config/db");


// 1. Safely parse MySQL JSON arrays
function parseJsonArray(value) {

    let result = value;

    if (typeof value === "string") {

        try {

            result = JSON.parse(value);

        } catch (error) {

            throw new Error(
                "Invalid JSON preference data."
            );
        }
    }

    if (!Array.isArray(result)) {

        throw new Error(
            "Expected an array in job preferences."
        );
    }

    const cleaned = result
        .filter(item => typeof item === "string")
        .map(item => item.trim())
        .filter(Boolean);

    return [...new Set(cleaned)];
}


// 2. Retrieve user preferences
async function getUserPreferences(userId) {

    const id = Number(userId);

    if (!Number.isInteger(id) || id <= 0) {

        throw new Error("Invalid user ID.");
    }


    const query = `

        SELECT
            u.id AS user_id,
            u.name,
            u.qualification,
            u.graduation_year,
            u.experience_years,
            u.skills,
            jp.preferred_roles,
            jp.preferred_locations,
            jp.job_types,
            jp.max_experience,
            jp.expected_salary,
            jp.remote_allowed

        FROM users u

        INNER JOIN job_preferences jp
            ON u.id = jp.user_id

        WHERE u.id = ?

        LIMIT 1

    `;


    const [rows] = await db.execute(
        query, [id]
    );


    if (rows.length === 0) {

        throw new Error(
            "User or job preferences not found."
        );
    }


    const row = rows[0];


    const preferences = {

        user_id: row.user_id,

        name: row.name,

        qualification: row.qualification,

        graduation_year: row.graduation_year,

        experience_years: Number(row.experience_years),

        skills: row.skills || "",

        preferred_roles: parseJsonArray(row.preferred_roles),

        preferred_locations: parseJsonArray(row.preferred_locations),

        job_types: parseJsonArray(row.job_types),

        max_experience: Number(row.max_experience),

        expected_salary: row.expected_salary === null ?
            null :
            Number(row.expected_salary),

        remote_allowed: Number(row.remote_allowed) === 1

    };


    // Validate required preferences
    if (
        preferences.preferred_roles.length === 0 ||
        preferences.preferred_locations.length === 0 ||
        preferences.job_types.length === 0
    ) {

        throw new Error(
            "Required job preferences are incomplete."
        );
    }


    if (!Number.isInteger(preferences.max_experience) ||
        preferences.max_experience < 0
    ) {

        throw new Error(
            "Invalid maximum experience preference."
        );
    }


    return preferences;
}


// 3. Retrieve the default user
async function getDefaultUserPreferences() {

    const [rows] = await db.execute(`

        SELECT id
        FROM users
        ORDER BY id ASC
        LIMIT 1

    `);


    if (rows.length === 0) {

        throw new Error(
            "No user profile found. Create a profile first."
        );
    }


    return getUserPreferences(rows[0].id);
}


module.exports = {

    parseJsonArray,
    getUserPreferences,
    getDefaultUserPreferences

};