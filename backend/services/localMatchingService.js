const db = require("../config/db");
const cheerio = require("cheerio");

const {
    getCandidateProfile
} = require("./candidateService");

const {
    prepareCandidate
} = require("./aiMatchingService");


const SKILLS = [
    "HTML", "CSS", "JavaScript",
    "TypeScript", "React", "Node.js",
    "Express", "MySQL", "SQL",
    "MongoDB", "Python", "FastAPI",
    "Flask", "Docker", "Git",
    "GitHub", "REST API", "JWT",
    "Tailwind CSS", "Bootstrap",
    "Flutter", "Firebase", "AWS",
    "Java", "C++", "SQLite",
    "Postman", "Meilisearch",
    "Next.js", "Redis", "Linux",
    "Angular", "Vue", "Spring Boot",
    "Django", "PHP", "Kubernetes",
    "PostgreSQL", "C#", ".NET",
    "Go", "Ruby"
];


function extractSkills(text) {

    const content = String(text || "")
        .toLowerCase();

    return SKILLS.filter(skill => {

        const escaped = skill
            .toLowerCase()
            .replace(
                /[.*+?^${}()|[\]\\]/g,
                "\\$&"
            );

        const pattern = new RegExp(
            "(^|[^a-z0-9])" +
            escaped +
            "($|[^a-z0-9])",
            "i"
        );

        return pattern.test(content);
    });
}


function calculateLocalMatch(candidate, job) {

    const $ = cheerio.load(
        String(job.description || "")
        .slice(0, 200000)
    );

    $("script, style, noscript").remove();

    const description = $.root().text();

    const mentionedSkills = extractSkills(
        job.title + " " + description
    );

    const candidateSkills = new Set(
        candidate.skills.map(
            skill => skill.toLowerCase()
        )
    );

    const matchingSkills =
        mentionedSkills.filter(skill =>
            candidateSkills.has(
                skill.toLowerCase()
            )
        );

    const missingSkills =
        mentionedSkills.filter(skill =>
            !candidateSkills.has(
                skill.toLowerCase()
            )
        );

    let skillScore = 0;

    if (mentionedSkills.length > 0) {

        skillScore = Math.round(
            matchingSkills.length /
            mentionedSkills.length * 40
        );
    }


    let experienceScore = 0;

    const experience = Number(
        candidate.experience_years
    );

    if (
        job.min_experience !== null &&
        Number.isFinite(experience)
    ) {

        const minimum = Number(
            job.min_experience
        );

        if (experience >= minimum) {
            experienceScore = 25;
        }

    } else {

        experienceScore = 5;
    }


    const roleScore =
        job.filter_status === "Matched" ?
        20 :
        5;


    // Education requirements require
    // further assessment.

    const educationScore = 0;


    const score = Math.min(
        100,
        skillScore +
        experienceScore +
        roleScore +
        educationScore
    );


    let recommendation = "Review";

    if (
        job.filter_status === "Rejected" ||
        job.is_active === 0
    ) {

        recommendation = "Not Recommended";
    }


    return {

        match_score: score,

        matching_skills: matchingSkills,

        missing_skills: missingSkills,

        recommendation: recommendation,

        confidence: "Low",

        model_name: "Local-Rule-Based-v1",

        match_reason: "Local preliminary screening. " +
            matchingSkills.length +
            " of " +
            mentionedSkills.length +
            " mentioned technical skills matched. " +
            "Requirements and education need review.",

        gemini_requests_used: 0

    };
}


async function runLocalMatching(
    userId = 1,
    limit = 100
) {

    if (!Number.isInteger(limit) ||
        limit < 1 ||
        limit > 500
    ) {
        throw new Error("Invalid local matching limit");
    }

    const candidate = prepareCandidate(
        await getCandidateProfile(userId)
    );

    const [jobs] = await db.execute(
        `SELECT
            j.*,
            f.filter_status

         FROM jobs j

         JOIN job_filter_results f
            ON f.job_id = j.id

         LEFT JOIN job_ai_matches a
            ON a.job_id = j.id
            AND a.user_id = f.user_id

         WHERE f.user_id = ?

            AND f.filter_status IN (
                'Matched', 'Review'
            )

            AND (
                j.is_active IS NULL
                OR j.is_active = 1
            )

            AND a.id IS NULL

         ORDER BY
            FIELD(
                f.filter_status,
                'Matched',
                'Review'
            ),
            j.last_seen_at DESC

         LIMIT ?`, [userId, limit]
    );


    const results = jobs.map(job => ({

        job_id: job.id,

        title: job.title,

        company: job.company,

        ...calculateLocalMatch(
            candidate,
            job
        )

    }));


    results.sort(
        (a, b) => b.match_score - a.match_score
    );


    return {

        success: true,

        jobs_screened: results.length,

        gemini_requests_used: 0,

        results: results

    };
}


module.exports = {
    extractSkills,
    calculateLocalMatch,
    runLocalMatching
};