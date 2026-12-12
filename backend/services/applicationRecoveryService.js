const db = require("../config/db");

const {
    findSentMessage,
    getAuthenticatedSender
} = require("./gmailSendService");


async function reconcileApplications(
    userId = 1,
    limit = 20
) {

    if (!Number.isInteger(limit) ||
        limit < 1 ||
        limit > 100
    ) {
        throw new Error("Invalid recovery limit");
    }

    const [users] = await db.execute(
        `SELECT email
         FROM users
         WHERE id = ?`, [userId]
    );

    if (users.length === 0) {
        throw new Error("User not found");
    }

    const [applications] = await db.execute(
        `SELECT
            id,
            job_id,
            outbound_message_id

         FROM applications

         WHERE user_id = ?
            AND application_method = 'Email'
            AND status = 'Submitting'
            AND outbound_message_id IS NOT NULL
            AND submission_attempted_at <=
                UTC_TIMESTAMP() - INTERVAL 5 MINUTE

         ORDER BY
            COALESCE(
                reconciled_at,
                submission_attempted_at
            ) ASC

         LIMIT ?`,

        [userId, limit]
    );

    const summary = {

        checked: 0,

        recovered: 0,

        unresolved: 0,

        failed: 0,

        emails_resent: 0

    };

    if (applications.length === 0) {
        return summary;
    }

    const sender = await getAuthenticatedSender();

    if (
        sender.toLowerCase() !==
        users[0].email.toLowerCase()
    ) {
        throw new Error("Gmail account mismatch");
    }


    for (const application of applications) {

        summary.checked++;

        try {

            const result = await findSentMessage(
                application.outbound_message_id
            );

            if (!result.found) {

                summary.unresolved++;

                await db.execute(
                    `UPDATE applications
                     SET reconciled_at = UTC_TIMESTAMP()
                     WHERE id = ?
                        AND user_id = ?
                        AND status = 'Submitting'`,

                    [application.id, userId]
                );

                continue;
            }

            const connection =
                await db.getConnection();

            try {

                await connection.beginTransaction();

                const [updated] =
                await connection.execute(
                    `UPDATE applications

                         SET
                            status = 'Applied',

                            submission_reference = ?,

                            applied_at = COALESCE(
                                applied_at,
                                submission_attempted_at
                            ),

                            reconciled_at = UTC_TIMESTAMP()

                         WHERE id = ?
                            AND user_id = ?
                            AND status = 'Submitting'`,

                    [

                        result.gmail_message_id,

                        application.id,

                        userId

                    ]
                );

                if (updated.affectedRows === 1) {

                    await connection.execute(
                        `UPDATE application_email_drafts

                         SET
                            status = 'Sent',

                            sent_at = UTC_TIMESTAMP(),

                            gmail_message_id = ?

                         WHERE user_id = ?
                            AND job_id = ?`,

                        [

                            result.gmail_message_id,

                            userId,

                            application.job_id

                        ]
                    );
                }

                await connection.commit();

                if (updated.affectedRows === 1) {
                    summary.recovered++;
                }

            } catch (error) {

                await connection.rollback();

                throw error;

            } finally {

                connection.release();
            }

        } catch (error) {

            summary.failed++;

            console.error(
                "Recovery failed:",
                application.id,
                error.message
            );
        }
    }

    return summary;
}


module.exports = {
    reconcileApplications
};