const db = require("../config/db");
const cheerio = require("cheerio");

const {
    getBoardDetails,
    fetchBoard,
    findOfficialJob
} = require("./jobAvailabilityService");

const {
    getOfficialDescription
} = require("./officialEmailVerificationService");

const {
    isValidEmail
} = require("./gmailSendService");


function findExplicitInvitation(description) {

    const $ = cheerio.load(
        String(description || "")
    );

    $("script, style, noscript").remove();

    $("br").replaceWith("\n");

    $("p, div, li, section").append("\n");

    const text = $.root().text()
        .replace(/\r/g, "")
        .replace(/[ \t]+/g, " ")
        .trim();

    // Ambiguous or restrictive instructions
    // must be reviewed manually.

    const restriction =
        /\b(do not|don't|must not|cannot|not accept|not accepted|no applications|portal only|apply only|only through|only via|accommodation|queries only|no unsolicited)\b/i;

    if (restriction.test(text)) {
        return null;
    }

    const pattern =
        /\b(?:please\s+)?(?:(?:send|submit|email|forward)\s+(?:us\s+)?(?:your\s+)?(?:resume|cv|application)\s+(?:to|at)|apply\s+(?:at|to|via|by\s+emailing))\s+([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/gi;

    const invitations = new Map();

    for (const match of text.matchAll(pattern)) {

        const email = match[1].toLowerCase();

        if (!isValidEmail(email)) {
            continue;
        }

        if (
            /^(no-?reply|support|privacy|legal|security|sales|billing|abuse|unsubscribe|do-?not-?reply)@/i
            .test(email)
        ) {
            continue;
        }

        invitations.set(email, {
            email: email,
            evidence: match[0]
        });
    }

    if (invitations.size !== 1) {
        return null;
    }

    return Array.from(
        invitations.values()
    )[0];
}


async function reviewRecruitmentRecipients(
    userId = 1,
    limit = 50
) {

    if (!Number.isInteger(limit) ||
        limit < 1 ||
        limit > 100
    ) {
        throw new Error("Invalid review limit");
    }

    const [jobs] = await db.execute(
        `SELECT
            j.id,
            j.company,
            j.title,
            j.job_url

         FROM jobs j

         JOIN job_filter_results f
            ON f.job_id = j.id

         WHERE f.user_id = ?
            AND f.filter_status != 'Rejected'
            AND j.source = 'Company Website'
            AND j.is_active = 1
            AND j.availability_verified_at >=
                UTC_TIMESTAMP() - INTERVAL 12 HOUR
            AND j.availability_verified_at <=
                UTC_TIMESTAMP()

         ORDER BY j.last_seen_at DESC

         LIMIT ?`,

        [userId, limit]
    );

    const cache = new Map();

    const summary = {
        checked: 0,
        explicit_invitations: 0,
        blocked: 0,
        failed: 0,
        results: []
    };

    for (const job of jobs) {

        try {

            const details =
                getBoardDetails(job.job_url);

            if (!details) {

                summary.blocked++;

                continue;
            }

            const key =
                details.provider + ":" + details.board;

            if (!cache.has(key)) {

                cache.set(
                    key,
                    fetchBoard(details)
                );
            }

            const officialJob = findOfficialJob(
                await cache.get(key),
                details
            );

            const invitation = officialJob ?
                findExplicitInvitation(
                    getOfficialDescription(officialJob)
                ) :
                null;

            summary.checked++;

            // Preserve only an existing approval with identical evidence.
            const evidence = invitation ? JSON.stringify([invitation]) : null;
            const connection = await db.getConnection();
            try {
                await connection.beginTransaction();
                const [rows] = await connection.execute(
                    `SELECT hr_email, email_application_allowed,
                        email_verification_url, email_verification_evidence,
                        is_active, (availability_verified_at BETWEEN
                        UTC_TIMESTAMP() - INTERVAL 12 HOUR AND UTC_TIMESTAMP()) AS fresh
                     FROM jobs WHERE id = ? AND job_url = ? FOR UPDATE`,
                    [job.id, job.job_url]
                );
                const old = rows[0];
                const preserve = Boolean(invitation && old &&
                    Number(old.email_application_allowed) === 1 &&
                    Number(old.is_active) === 1 && Number(old.fresh) === 1 &&
                    old.hr_email === invitation.email &&
                    old.email_verification_url === job.job_url &&
                    old.email_verification_evidence === evidence);
                await connection.execute(
                    `UPDATE jobs SET hr_email = ?, email_application_allowed = ?,
                        email_verified_at = CASE WHEN ? = 1 THEN UTC_TIMESTAMP() ELSE NULL END,
                        email_verification_url = ?, email_verification_evidence = ?
                     WHERE id = ? AND job_url = ?`,
                    [preserve ? invitation.email : null, preserve ? 1 : 0,
                     preserve ? 1 : 0, invitation ? job.job_url : null,
                     evidence, job.id, job.job_url]
                );
                await connection.commit();
            } catch (error) {
                await connection.rollback();
                throw error;
            } finally {
                connection.release();
            }

            if (invitation) {

                summary.explicit_invitations++;

            } else {

                summary.blocked++;
            }

            summary.results.push({

                job_id: job.id,

                company: job.company,

                status: invitation ?
                    "Explicit Invitation - Review Required" :
                    "Email Application Blocked",

                invitation: invitation

            });

        } catch (error) {

            summary.failed++;

            await db.execute(
                `UPDATE jobs
                 SET email_application_allowed = FALSE,
                     email_verified_at = NULL
                 WHERE id = ?`, [job.id]
            );

            summary.results.push({

                job_id: job.id,

                company: job.company,

                status: "Verification Failed"

            });
        }
    }

    return summary;
}


module.exports = {
    findExplicitInvitation,
    reviewRecruitmentRecipients
};
