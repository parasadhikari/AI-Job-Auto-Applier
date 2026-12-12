const db = require("./config/db");

const {
    getCandidateProfile
} = require("./services/candidateService");

async function testCandidate() {
    try {
        const candidate = await getCandidateProfile(1);

        console.log("\nCandidate profile loaded!");

        console.log({
            user_id: candidate.user_id,
            qualification: candidate.qualification,
            graduation_year: candidate.graduation_year,
            experience_years: candidate.experience_years,
            skills: candidate.skills,
            resume_characters: candidate.resume_text.length
        });

        console.log("\nResume extraction successful!");

    } catch (error) {
        console.error("Test failed:", error.message);
        process.exitCode = 1;

    } finally {
        await db.end();
    }
}

testCandidate();