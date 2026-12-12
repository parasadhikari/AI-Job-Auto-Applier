require("dotenv").config();

const db = require("./config/db");

const {
    buildEmail,
    getAuthenticatedSender,
    sendPreparedEmail
} = require("./services/gmailSendService");

async function main() {

    process.env.EMAIL_SEND_ENABLED = "false";
    process.env.PORTAL_AUTOMATION_ENABLED = "false";
    process.env.AUTOMATIC_APPLICATION_ENABLED = "false";

    let attempted = false;

    try {

        console.log("==============================");
        console.log("CONTROLLED LIVE GMAIL TEST");
        console.log("==============================");

        const [users] = await db.execute(
            `SELECT email, resume_path
             FROM users
             WHERE id = ?`, [1]
        );

        if (!users.length) {
            throw new Error("User not found");
        }

        const user = users[0];

        const sender = await getAuthenticatedSender();

        if (
            sender.toLowerCase() !==
            user.email.toLowerCase()
        ) {
            throw new Error("Gmail account mismatch");
        }

        console.log("PASS: Gmail authentication");
        console.log("PASS: Account ownership");

        const email = await buildEmail({

            from: sender,

            to: sender,

            subject: "AI Job Auto Applier - Live Email Test",

            body: "This is a controlled test of the AI Job Auto Applier.\n\n" +
                "The attached PDF verifies resume attachment handling.\n\n" +
                "No recruiter has been contacted.",

            resumePath: user.resume_path

        });

        console.log("PASS: Email preparation");
        console.log("PASS: Resume attachment");

        if (!process.argv.includes("--confirm-self-send")) {

            console.log("Preview successful. Nothing sent.");

            return;
        }

        if (email.sender !== email.recipient) {
            throw new Error("Self-send protection failed");
        }

        process.env.EMAIL_SEND_ENABLED = "true";

        attempted = true;

        console.log("Sending one email to your own account...");

        const result = await sendPreparedEmail(email);

        if (!result.gmail_message_id) {
            throw new Error("Gmail message ID missing");
        }

        console.log("PASS: Gmail API accepted email");

        console.log(JSON.stringify({

            success: true,
            recipient: "Authenticated Gmail account",
            emails_sent: 1,
            attachment: email.attachment,
            gmail_message_id: result.gmail_message_id,
            applications_created: 0

        }, null, 2));

        console.log("Check your Gmail inbox and Sent folder.");

    } catch (error) {

        console.error("TEST FAILED:", error.message);

        if (attempted) {
            console.error(
                "Delivery may be uncertain. Check Gmail before retrying."
            );
        }

        process.exitCode = 1;

    } finally {

        process.env.EMAIL_SEND_ENABLED = "false";

        await db.end();
    }
}

main().catch(function(error) {

    console.error(error.message);

    process.exitCode = 1;
});