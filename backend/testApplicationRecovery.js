require("dotenv").config();

const assert = require("node:assert/strict");

const db = require("./config/db");

const {
    createMessageId,
    buildEmail,
    getAuthenticatedSender,
    findSentMessage
} = require("./services/gmailSendService");

const {
    reconcileApplications
} = require("./services/applicationRecoveryService");


async function test() {

    try {

        const first = createMessageId(
            "test@example.com"
        );

        const second = createMessageId(
            "test@example.com"
        );

        assert.notEqual(first, second);

        assert.ok(
            first.endsWith("@example.com>")
        );

        console.log(
            "Message-ID tests passed."
        );


        const sender =
            await getAuthenticatedSender();

        console.log(
            "Gmail sender verified."
        );


        const [users] = await db.execute(
            `SELECT resume_path
             FROM users
             WHERE id = 1`
        );

        const email = await buildEmail({

            from: sender,

            to: sender,

            subject: "Application Recovery Test",

            body: "This email is prepared but not sent.",

            resumePath: users[0].resume_path

        });

        assert.ok(email.raw);

        assert.ok(email.message_id);

        const mime = Buffer.from(
            email.raw,
            "base64url"
        ).toString("utf8");

        assert.ok(
            mime.includes(email.message_id)
        );

        console.log(
            "Prepared email validation passed."
        );


        const search = await findSentMessage(
            email.message_id
        );

        assert.equal(search.found, false);

        console.log(
            "Gmail Sent-folder search passed."
        );


        const recovery =
            await reconcileApplications(1, 20);

        console.log(
            "\nRECOVERY SUMMARY"
        );

        console.log(recovery);

        assert.equal(
            recovery.emails_resent,
            0
        );

        console.log(
            "\nAll recovery checks completed."
        );

        console.log(
            "No test email was sent."
        );

    } catch (error) {

        console.error(error.message);

        process.exitCode = 1;

    } finally {

        await db.end();
    }
}

test();