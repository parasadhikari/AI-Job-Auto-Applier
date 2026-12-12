const db = require("../config/db");

const {
    extractResumeText
} = require("./resumeService");

async function getCandidateProfile(userId = 1) {

    const [rows] = await db.execute(
        `SELECT
            id,
            qualification,
            graduation_year,
            experience_years,
            skills,
            resume_path
        FROM users
        WHERE id = ?`, [userId]
    );

    if (rows.length === 0) {
        throw new Error("Candidate profile not found");
    }

    const user = rows[0];

    const resumeText = await extractResumeText(
        user.resume_path
    );

    return {
        user_id: user.id,
        qualification: user.qualification,
        graduation_year: user.graduation_year,
        experience_years: Number(
            user.experience_years
        ),
        skills: user.skills || "",
        resume_text: resumeText
    };
}

module.exports = {
    getCandidateProfile
};