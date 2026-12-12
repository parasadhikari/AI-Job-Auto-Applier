const db = require("../config/db");

const {
    checkApplicationSafety
} = require("./applicationSafetyService");

const {
    buildEmail,
    getAuthenticatedSender
} = require("./gmailSendService");

async function runApplicationDryRun(userId = 1) {

    const summary = {
        success: true,
        checked: 0,
        eligible: 0,
        prepared: 0,
        blocked: 0,
        failed: 0,
        emails_sent: 0,
        results: []
    };

    const [users] = await db.execute(
        `SELECT email, resume_path
         FROM users
         WHERE id = ?`, [userId]
    );

    if (users.length === 0) {
        throw new Error("User not found");
    }

    const user = users[0];

    const [drafts] = await db.execute(
        `SELECT
            d.id,
            d.job_id,
            d.recipient_email,
            d.email_subject,
            d.email_body,
            j.title,
            j.company

         FROM application_email_drafts d

         JOIN jobs j
            ON j.id = d.job_id

         LEFT JOIN applications ap
            ON ap.job_id = d.job_id
            AND ap.user_id = d.user_id

         WHERE d.user_id = ?
            AND d.status != 'Sent'
            AND ap.id IS NULL

         ORDER BY d.id DESC

         LIMIT 20`, [userId]
    );

    let sender = null;

    for (const draft of drafts) {

        summary.checked++;

        try {

            const safety = await checkApplicationSafety(
                userId,
                draft.id
            );

            if (!safety.eligible) {

                summary.blocked++;

                summary.results.push({
                    draft_id: draft.id,
                    company: draft.company,
                    title: draft.title,
                    status: "Blocked",
                    blockers: safety.blockers
                });

                continue;
            }

            summary.eligible++;

            if (!sender) {
                sender = await getAuthenticatedSender();
            }

            if (
                sender.toLowerCase() !==
                user.email.toLowerCase()
            ) {
                throw new Error("Gmail account mismatch");
            }

            const prepared = await buildEmail({
                from: sender,
                to: draft.recipient_email,
                subject: draft.email_subject,
                body: draft.email_body,
                resumePath: user.resume_path
            });

            if (!prepared.raw || !prepared.message_id) {
                throw new Error("Email preparation failed");
            }

            summary.prepared++;

            summary.results.push({
                draft_id: draft.id,
                company: draft.company,
                title: draft.title,
                status: "Dry Run Passed",
                attachment: prepared.attachment,
                sent: false
            });

        } catch (error) {

            summary.failed++;

            summary.results.push({
                draft_id: draft.id,
                company: draft.company,
                status: "Failed",
                error: error.code || error.name
            });
        }
    }

    summary.success = summary.failed === 0;

    return summary;
}

module.exports = {
    runApplicationDryRun
};