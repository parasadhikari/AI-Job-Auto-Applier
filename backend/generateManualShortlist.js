require("dotenv").config();

const db = require("./config/db");
const fs = require("node:fs");

const {
    groupDuplicateJobs
} = require("./utils/jobDuplicateGrouping");

function parseReasons(value) {

    if (Array.isArray(value)) {
        return value;
    }

    try {
        const result = JSON.parse(value || "[]");
        return Array.isArray(result) ? result : [];
    } catch {
        return [String(value || "")];
    }
}

function calculatePriority(job) {

    let score = 0;

    const title = String(job.title || "");
    const location = String(job.location || "");

    if (/\b(intern|internship|trainee|fresher|graduate|junior|entry.level)\b/i.test(title)) {
        score += 30;
    }

    if (/\b(full.stack|frontend|front.end|backend|back.end|react|mern|software developer|software engineer)\b/i.test(title)) {
        score += 20;
    }

    if (/\b(delhi|noida|gurgaon|gurugram|faridabad|ghaziabad|greater noida)\b/i.test(location)) {
        score += 20;
    }

    if (/remote/i.test(location) &&
        /india/i.test(location)) {
        score += 20;
    }

    if (job.min_experience != null &&
        Number(job.min_experience) === 0) {
        score += 20;
    }

    if (Number(job.description_length || 0) >= 200) {
        score += 10;
    }

    if (job.source === "Company Website") {
        score += 10;
    }

    if (job.min_experience != null &&
        Number(job.min_experience) > 0) {
        score -= 25;
    }

    if (job.match_score != null) {
        score += Number(job.match_score) * 0.2;
    }

    const employmentType = String(job.job_type || "");

    if (/\b(intern|internship)\b/i.test(title + " " + employmentType)) {
        score -= 100;
    } else if (/full[\s-]?time/i.test(employmentType)) {
        score += 100;
    }

    return Math.round(score);
}

function isSuitableForReview(job) {

    const title = String(job.title || "");
    const location = String(job.location || "");

    if (/\b(senior|staff|principal|lead|manager|director|architect|head|ii|iii|iv|engineer[\s-]+[234]|sde[\s-]?[234])\b/i.test(title)) {
        return false;
    }

    if (job.min_experience != null &&
        Number(job.min_experience) > 1) {
        return false;
    }

    const relevantRole = /\b(software|developer|frontend|front.end|backend|back.end|full.stack|react|mern|programmer|sde)\b/i;

    if (!relevantRole.test(title)) {
        return false;
    }

    const local = /\b(delhi|noida|gurgaon|gurugram|faridabad|ghaziabad|greater noida)\b/i.test(location);

    const remote = /remote/i.test(location) ||
        String(job.workplace_type || "").toLowerCase() === "remote";

    if (!local && !remote) {
        return false;
    }

    if (remote && !local &&
        /\b(usa|united states|uk|united kingdom|europe|north america|amer|canada)\b/i.test(location) &&
        !/\bindia\b/i.test(location)) {
        return false;
    }

    try {

        const url = new URL(job.job_url);

        if (url.protocol !== "https:" ||
            url.username || url.password) {
            return false;
        }

    } catch {
        return false;
    }

    return true;
}

async function main() {

    const [rows] = await db.execute(
        `SELECT
            j.id,
            j.title,
            j.company,
            j.source,
            j.location,
            j.country,
            j.workplace_type,
            j.job_type,
            j.min_experience,
            j.job_url,
            j.is_active,
            j.last_seen_at,
            CHAR_LENGTH(j.description) AS description_length,
            f.filter_status,
            f.review_reasons,
            m.match_score

         FROM jobs j

         JOIN job_filter_results f
            ON f.job_id = j.id

         LEFT JOIN job_ai_matches m
            ON m.job_id = j.id
            AND m.user_id = f.user_id

         LEFT JOIN applications a
            ON a.job_id = j.id
            AND a.user_id = f.user_id

         WHERE f.user_id = ?
            AND f.filter_status IN ('Matched', 'Review')
            AND a.id IS NULL
            AND (j.is_active = 1 OR j.is_active IS NULL)
            AND j.last_seen_at >=
                DATE_SUB(UTC_TIMESTAMP(), INTERVAL 7 DAY)

         ORDER BY j.last_seen_at DESC`, [1]
    );

    const candidates = rows
        .filter(isSuitableForReview)
        .map(function(job) {

            return {
                id: job.id,
                title: job.title,
                company: job.company,
                location: job.location,
                source: job.source,
                experience: job.min_experience,
                priority: calculatePriority(job),
                ai_score: job.match_score,
                availability: "Manual verification required",
                reasons: parseReasons(job.review_reasons),
                url: job.job_url
            };
        })
        .sort(function(a, b) {
            return b.priority - a.priority;
        });

    const seen = new Set();

    const uniqueCandidates = candidates.filter(function(job) {

        const key = job.url;

        if (seen.has(key)) {
            return false;
        }

        seen.add(key);

        return true;

    });

    const groupedCandidates =
        groupDuplicateJobs(uniqueCandidates);

    const shortlist = groupedCandidates.slice(0, 20);

    console.log("\n===== MANUAL APPLICATION SHORTLIST =====");

    console.table(
        shortlist.map(function(job) {

            return {
                id: job.id,
                title: job.title,
                company: job.company,
                location: job.location,
                priority: job.priority,
                experience: job.experience
            };
        })
    );

    console.log("\n===== APPLICATION LINKS =====");

    for (const job of shortlist) {

        console.log("\n" + job.title + " - " + job.company);

        console.log("Job ID:", job.id);
        console.log("Location:", job.location);
        console.log("Priority:", job.priority);
        console.log("AI score:", job.ai_score);
        console.log("URL:", job.url);
        console.log("Status:", job.availability);

        if (job.possible_duplicates.length > 0) {

            console.log("Possible reposts:");

            for (const duplicate of job.possible_duplicates) {
                console.log(
                    "  Job ID:",
                    duplicate.id,
                    duplicate.url
                );
            }
        }

        console.log(
            "Review reasons:",
            job.reasons.join("; ") || "Verify vacancy"
        );
    }

    fs.writeFileSync(
        "manualApplicationShortlist.json",
        JSON.stringify(shortlist, null, 2),
        "utf8"
    );

    console.log("\n===== SUMMARY =====");

    console.log("Candidates inspected:", rows.length);
    console.log("Potential candidates:", candidates.length);
    console.log("Shortlisted:", shortlist.length);

    console.log(
        "Possible reposts grouped:",
        uniqueCandidates.length - groupedCandidates.length
    );
    console.log("Gemini requests: 0");
    console.log("Database writes: 0");
    console.log("Applications submitted: 0");
}

main()
    .catch(function(error) {
        console.error(error.message);
        process.exitCode = 1;
    })
    .finally(async function() {
        await db.end();
    });

