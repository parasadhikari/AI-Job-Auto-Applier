const db = require("../config/db");


async function synchronizeDraftRecipients(
    userId = 1
) {

    const connection =
        await db.getConnection();

    try {

        await connection.beginTransaction();

        // Remove recipients whose verification
        // is no longer valid.

        const [cleared] =
        await connection.execute(
            `UPDATE application_email_drafts d

                 JOIN jobs j
                    ON j.id = d.job_id

                 LEFT JOIN applications ap
                    ON ap.user_id = d.user_id
                    AND ap.job_id = d.job_id

                 SET
                    d.recipient_email = NULL,
                    d.status = 'Draft',
                    d.approved_at = NULL

                 WHERE d.user_id = ?
                    AND d.status != 'Sent'
                    AND ap.id IS NULL
                    AND d.recipient_email IS NOT NULL

                    AND (
                        COALESCE(j.email_application_allowed, 0) != 1
                        OR j.email_verification_url IS NULL
                        OR j.email_verification_url = ''
                        OR j.email_verification_evidence IS NULL
                        OR j.email_verification_evidence = ''
                        OR j.hr_email IS NULL
                        OR j.email_verified_at IS NULL
                        OR j.email_verified_at <
                            UTC_TIMESTAMP() - INTERVAL 12 HOUR
                        OR j.email_verified_at >
                            UTC_TIMESTAMP()
                        OR j.is_active IS NULL
                        OR j.is_active != 1
                        OR j.availability_verified_at IS NULL
                        OR j.availability_verified_at <
                            UTC_TIMESTAMP() - INTERVAL 12 HOUR
                        OR j.availability_verified_at >
                            UTC_TIMESTAMP()
                    )`,

            [userId]
        );


        // Synchronize recipients only after
        // official verification has been approved.

        const [updated] =
        await connection.execute(
            `UPDATE application_email_drafts d

                 JOIN jobs j
                    ON j.id = d.job_id

                 LEFT JOIN applications ap
                    ON ap.user_id = d.user_id
                    AND ap.job_id = d.job_id

                 SET
                    d.recipient_email = j.hr_email,
                    d.status = 'Draft',
                    d.approved_at = NULL

                 WHERE d.user_id = ?
                    AND d.status != 'Sent'
                    AND ap.id IS NULL

                    AND j.email_application_allowed = 1
                    AND j.hr_email IS NOT NULL
                    AND j.email_verification_url IS NOT NULL
                    AND j.email_verification_url != ''
                    AND j.email_verification_evidence IS NOT NULL
                    AND j.email_verification_evidence != ''

                    AND j.email_verified_at >=
                        UTC_TIMESTAMP() - INTERVAL 12 HOUR

                    AND j.email_verified_at <=
                        UTC_TIMESTAMP()

                    AND j.is_active = 1

                    AND j.availability_verified_at >=
                        UTC_TIMESTAMP() - INTERVAL 12 HOUR

                    AND j.availability_verified_at <=
                        UTC_TIMESTAMP()

                    AND (
                        d.recipient_email IS NULL
                        OR BINARY d.recipient_email != BINARY j.hr_email
                    )`,

            [userId]
        );


        await connection.commit();

        return {

            success: true,

            recipients_cleared: cleared.affectedRows,

            recipients_synchronized: updated.affectedRows

        };

    } catch (error) {

        await connection.rollback();

        throw error;

    } finally {

        connection.release();
    }
}


module.exports = {
    synchronizeDraftRecipients
};
