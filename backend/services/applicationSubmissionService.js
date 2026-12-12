const db = require("../config/db");

const {
    checkApplicationSafety
} = require("./applicationSafetyService");

const {
    buildEmail,
    getAuthenticatedSender,
    sendPreparedEmail
} = require("./gmailSendService");


async function submitApplication(
    userId,
    draftId,
    automatic = false
) {

    const sender = await getAuthenticatedSender();

    const connection = await db.getConnection();

    let applicationId = null;
    let preparedEmail = null;

    try {

        await connection.beginTransaction();

        const [settings] = await connection.execute(
            `SELECT *
             FROM automation_settings
             WHERE user_id = ?
             FOR UPDATE`, [userId]
        );

        if (settings.length === 0) {
            throw new Error("Automation settings missing");
        }

        const setting = settings[0];

        if (
            automatic &&
            (!setting.automation_enabled ||
                !setting.auto_email_apply
            )
        ) {

            await connection.rollback();

            return {

                success: false,

                sent: false,

                blockers: [
                    "Automatic email application is disabled"
                ]

            };
        }

        const [drafts] = await connection.execute(
            `SELECT
                d.*,
                u.resume_path,
                u.email AS user_email

             FROM application_email_drafts d

             JOIN users u
                ON u.id = d.user_id

             WHERE d.id = ?
                AND d.user_id = ?

             FOR UPDATE`,

            [draftId, userId]
        );

        if (drafts.length === 0) {
            throw new Error("Draft not found");
        }

        const draft = drafts[0];

        if (
            sender.toLowerCase() !==
            draft.user_email.toLowerCase()
        ) {
            throw new Error(
                "Authenticated Gmail account does not match user"
            );
        }


        // Lock eligibility records during reservation.

        await connection.execute(
            `SELECT id
             FROM jobs
             WHERE id = ?
             FOR UPDATE`, [draft.job_id]
        );

        await connection.execute(
            `SELECT id
             FROM job_filter_results
             WHERE user_id = ?
                AND job_id = ?
             FOR UPDATE`, [userId, draft.job_id]
        );

        await connection.execute(
            `SELECT id
             FROM job_ai_matches
             WHERE user_id = ?
                AND job_id = ?
             FOR UPDATE`, [userId, draft.job_id]
        );


        const safety = await checkApplicationSafety(
            userId,
            draftId,
            connection
        );

        if (!safety.eligible) {

            await connection.rollback();

            return {

                success: false,

                sent: false,

                blockers: safety.blockers

            };
        }


        // Prepare the exact email that will be sent.

        preparedEmail = await buildEmail({

            from: sender,

            to: draft.recipient_email,

            subject: draft.email_subject,

            body: draft.email_body,

            resumePath: draft.resume_path

        });


        if (Boolean(setting.dry_run)) {

            await connection.rollback();

            return {

                success: true,

                sent: false,

                dry_run: true,

                message: "Application validated. Nothing sent."

            };
        }


        if (process.env.EMAIL_SEND_ENABLED !== "true") {

            await connection.rollback();

            return {

                success: false,

                sent: false,

                blockers: ["Live sending is disabled"]

            };
        }


        await connection.execute(
            `INSERT INTO email_usage_daily (
                user_id,
                usage_date,
                requests_used
             )

             VALUES (
                ?,
                DATE(
                    UTC_TIMESTAMP()
                    + INTERVAL 330 MINUTE
                ),
                1
             )

             ON DUPLICATE KEY UPDATE
                requests_used = requests_used + 1`,

            [userId]
        );


        const [result] = await connection.execute(
            `INSERT INTO applications (

                user_id,

                job_id,

                match_score,

                application_method,

                status,

                email_subject,

                email_body,

                outbound_message_id,

                submission_attempted_at

             )

             VALUES (
                ?, ?, ?, 'Email',
                'Submitting', ?, ?, ?,
                UTC_TIMESTAMP()
             )`,

            [

                userId,

                draft.job_id,

                safety.match_score,

                draft.email_subject,

                draft.email_body,

                preparedEmail.message_id

            ]
        );

        applicationId = result.insertId;

        await connection.commit();

    } catch (error) {

        await connection.rollback();

        throw error;

    } finally {

        connection.release();
    }


    // Send the exact previously validated email.

    try {

        const result = await sendPreparedEmail(
            preparedEmail
        );

        const updateConnection =
            await db.getConnection();

        try {

            await updateConnection.beginTransaction();

            await updateConnection.execute(
                `UPDATE applications
                 SET
                    status = 'Applied',
                    submission_reference = ?,
                    applied_at = UTC_TIMESTAMP()
                 WHERE id = ?
                    AND user_id = ?
                    AND status = 'Submitting'`,

                [

                    result.gmail_message_id,

                    applicationId,

                    userId

                ]
            );


            await updateConnection.execute(
                `UPDATE application_email_drafts
                 SET
                    status = 'Sent',
                    sent_at = UTC_TIMESTAMP(),
                    gmail_message_id = ?
                 WHERE id = ?
                    AND user_id = ?`,

                [

                    result.gmail_message_id,

                    draftId,

                    userId

                ]
            );

            await updateConnection.commit();

        } catch (error) {

            await updateConnection.rollback();

            throw error;

        } finally {

            updateConnection.release();
        }

        return {

            success: true,

            sent: true,

            application_id: applicationId,

            gmail_message_id: result.gmail_message_id

        };

    } catch (error) {

        console.error(
            "Submission requires reconciliation:",
            applicationId,
            error.message
        );

        return {

            success: false,

            sent: null,

            application_id: applicationId,

            message: "Submission requires verification. " +
                "Do not resend automatically."

        };
    }
}


module.exports = {
    submitApplication
};