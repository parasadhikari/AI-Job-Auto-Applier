require("dotenv").config();

const {
    getGmailClient
} = require("./services/gmailService");

async function testPermissions() {

    try {

        const gmail = await getGmailClient();

        const auth = gmail.context._options.auth;

        const token = await auth.getAccessToken();

        const info = await auth.getTokenInfo(
            token.token
        );

        const scopes = info.scopes || [];

        console.table({

            gmail_read_permission: scopes.includes(
                "https://www.googleapis.com/auth/gmail.readonly"
            ),

            gmail_send_permission: scopes.includes(
                "https://www.googleapis.com/auth/gmail.send"
            ),

            live_sending_enabled: process.env.EMAIL_SEND_ENABLED === "true",

            daily_send_limit: process.env.EMAIL_DAILY_SEND_LIMIT

        });

        console.log(
            "Permission test completed. No email sent."
        );

    } catch (error) {

        console.error(
            "Permission test failed:",
            error.message
        );
    }
}

testPermissions();