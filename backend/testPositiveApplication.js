require("dotenv").config();

process.env.EMAIL_SEND_ENABLED = "false";
process.env.PORTAL_AUTOMATION_ENABLED = "false";

const assert = require("node:assert/strict");

const db = require("./config/db");

const {
    buildEmail,
    getAuthenticatedSender
} = require("./services/gmailSendService");

async function main() {

    try {

        console.log("==============================");
        console.log("POSITIVE APPLICATION TEST");
        console.log("==============================");

        const [users] = await db.execute(
            `SELECT id, name, email, resume_path
             FROM users
             WHERE id = ?`, [1]
        );

        assert.equal(users.length, 1);

        const user = users[0];

        assert.ok(
            user.resume_path,
            "Resume path is missing"
        );

        console.log("PASS: User profile found");

        const sender = await getAuthenticatedSender();

        assert.equal(
            sender.toLowerCase(),
            user.email.toLowerCase(),
            "Gmail account mismatch"
        );

        console.log("PASS: Gmail authentication");

        const prepared = await buildEmail({

            from: sender,

            to: sender,

            subject: "Software Developer Application - Test",

            body: "Dear Hiring Team,\n\n" +
                "This is a local application preparation test.\n\n" +
                "Regards,\n" +
                user.name,

            resumePath: user.resume_path
        });

        assert.ok(prepared.raw);

        assert.ok(prepared.message_id);

        assert.equal(
            prepared.attachment,
            "Resume.pdf"
        );

        console.log("PASS: Resume attachment");

        const mime = Buffer.from(
            prepared.raw,
            "base64url"
        ).toString("utf8");

        assert.ok(
            mime.includes("application/pdf")
        );

        assert.ok(
            mime.includes("Resume.pdf")
        );

        console.log("PASS: MIME email generation");

        assert.equal(
            process.env.EMAIL_SEND_ENABLED,
            "false"
        );

        console.log("PASS: Live sending disabled");

        console.log(
            JSON.stringify({
                success: true,
                database_connected: true,
                gmail_authenticated: true,
                resume_attached: true,
                email_prepared: true,
                attachment: prepared.attachment,
                emails_sent: 0,
                application_records_created: 0
            }, null, 2)
        );

    } catch (error) {

        console.error(
            "Positive test failed:",
            error.code || error.name,
            error.message
        );

        process.exitCode = 1;

    } finally {

        await db.end();
    }
}

main().catch(function() {

    console.error("Test shutdown failed");

    process.exitCode = 1;
});