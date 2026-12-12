require("dotenv").config();

const db = require("./config/db");

const {
    getGmailClient
} = require("./services/gmailService");

const {
    sendApplicationEmail
} = require("./services/gmailSendService");


async function testGmailSend() {

    try {

        console.log("Starting Gmail dry-run test...");

        const [users] = await db.execute(

            `SELECT id, name, resume_path
             FROM users
             WHERE id = ?`,

            [1]

        );

        if (users.length === 0) {

            throw new Error("User not found");
        }

        const user = users[0];

        const gmail = await getGmailClient();

        const profile = await gmail.users.getProfile({
            userId: "me"
        });

        const result = await sendApplicationEmail({

            to: profile.data.emailAddress,

            subject: "AI Job Auto Applier - Dry Run",

            body: "This is a dry-run test of the email " +
                "application system.",

            resumePath: user.resume_path

        }, true);


        console.log("\n--- DRY RUN RESULT ---");

        console.table(result);

        console.log("\nDry-run test completed!");

        console.log("No actual email was sent.");

    } catch (error) {

        console.error(
            "Dry-run failed:",
            error.message
        );

        process.exitCode = 1;

    } finally {

        await db.end();
    }
}

testGmailSend();