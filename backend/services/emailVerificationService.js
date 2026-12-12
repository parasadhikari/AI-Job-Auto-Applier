const db = require("../config/db");
const cheerio = require("cheerio");

const {
    isValidEmail
} = require("./gmailSendService");


// Extract readable text from job descriptions.

function extractText(description) {

    const $ = cheerio.load(
        String(description || "").slice(0, 200000)
    );

    $("script, style, noscript").remove();

    $("br").replaceWith("\n");

    $("p, div, li, section").append("\n");

    return $.root()
        .text()
        .replace(/\r/g, "")
        .replace(/[ \t]+/g, " ")
        .trim();
}


// Extract possible recruitment email addresses.

function extractRecruitmentEmails(description) {

    const text = extractText(description);

    const lines = text.split("\n");

    const candidates = new Map();

    const emailPattern =
        /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

    const applicationPattern =
        /\b(send|submit|email|forward|share)\b.{0,100}\b(resume|cv|application|cover letter)\b|\b(apply|applications?)\b.{0,50}\b(email|via|to)\b/i;

    const exclusionPattern =
        /\b(do not|don't|must not|no applications|not accept|not accepted|queries only|support only|accommodation|privacy|unsubscribe)\b/i;

    const blockedAddressPattern =
        /^(no-?reply|do-?not-?reply|support|privacy|legal|unsubscribe|security|abuse|sales|billing)@/i;

    for (let i = 0; i < lines.length; i++) {

        const line = lines[i];

        const emails = line.match(emailPattern) || [];

        const context = lines.slice(
            Math.max(0, i - 1),
            i + 2
        ).join(" ");

        for (const value of emails) {

            const email = value.toLowerCase();

            if (!isValidEmail(email)) {
                continue;
            }

            if (blockedAddressPattern.test(email)) {
                continue;
            }

            if (exclusionPattern.test(context)) {
                continue;
            }

            if (!applicationPattern.test(context)) {
                continue;
            }

            // Extraction alone is not verification.

            candidates.set(email, {
                email: email,
                evidence: context.slice(0, 1000),
                verification_status: "Review Required",
                email_application_allowed: false
            });
        }
    }

    return Array.from(candidates.values());
}


// Scan stored job descriptions.

async function scanRecruitmentEmails(userId = 1) {

    const [jobs] = await db.execute(
        `SELECT
            j.id,
            j.title,
            j.company,
            j.source,
            j.job_url,
            j.description,
            j.is_active,
            f.filter_status
         FROM jobs j
         JOIN job_filter_results f
            ON f.job_id = j.id
         WHERE f.user_id = ?
            AND f.filter_status != 'Rejected'
            AND j.description IS NOT NULL
            AND (
                j.is_active = 1
                OR j.is_active IS NULL
            )
         ORDER BY j.last_seen_at DESC`, [userId]
    );

    const results = [];

    for (const job of jobs) {

        const candidates =
            extractRecruitmentEmails(
                job.description
            );

        if (candidates.length === 0) {
            continue;
        }

        results.push({
            job_id: job.id,
            title: job.title,
            company: job.company,
            source: job.source,
            job_url: job.job_url,
            candidates: candidates
        });
    }

    return {
        jobs_scanned: jobs.length,
        jobs_with_candidates: results.length,
        candidates_found: results.reduce(
            (total, job) =>
            total + job.candidates.length,
            0
        ),
        results: results
    };
}


module.exports = {
    extractRecruitmentEmails,
    scanRecruitmentEmails
};