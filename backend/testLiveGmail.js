require("dotenv").config();

const db = require("./config/db");

const {
    getGmailClient
} = require("./services/gmailService");

const {
    sendApplicationEmail
} = require("./services/gmailSendService");


async function testLiveGmail() {

    try {

        if (!process.argv.includes("--confirm")) {
            throw new Error("Test confirmation required");
        }

        const [users] = await db.execute(
            `SELECT name, resume_path
             FROM users
             WHERE id = ?`, [1]
        );

        if (users.length === 0) {
            throw new Error("User not found");
        }

        const user = users[0];

        const gmail = await getGmailClient();

        const profile = await gmail.users.getProfile({
            userId: "me"
        });

        const recipient = profile.data.emailAddress;

        console.log("Test recipient:", recipient);

        // Enable sending only inside this test process.

        process.env.EMAIL_SEND_ENABLED = "true";

        const result = await sendApplicationEmail({

            to: recipient,

            subject: "AI Job Auto Applier - Live Test",

            body: "Hello " + user.name + ",\n\n" +
                "This is a test email from your AI Job Auto Applier.\n\n" +
                "Please verify that the resume attachment is available.\n\n" +
                "No employer has been contacted.",

            resumePath: user.resume_path

        }, false);

        console.table(result);

        console.log("Gmail test completed successfully.");

    } catch (error) {

        console.error("Test failed:", error.message);

        process.exitCode = 1;

    } finally {

        process.env.EMAIL_SEND_ENABLED = "false";

        await db.end();
    }
}

testLiveGmail();