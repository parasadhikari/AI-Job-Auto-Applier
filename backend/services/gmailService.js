const fs = require("fs").promises;
const path = require("path");

const {
    google
} = require("googleapis");

const {
    authenticate
} = require("@google-cloud/local-auth");

const SCOPES = [
    "https://www.googleapis.com/auth/gmail.readonly",
    "https://www.googleapis.com/auth/gmail.send"
];

const CREDENTIALS_PATH = path.join(
    __dirname,
    "../credentials.json"
);

const TOKEN_PATH = path.join(
    __dirname,
    "../token.json"
);

let gmailClient = null;
let gmailClientPromise = null;

function createOAuthClient(credentials) {

    if (!credentials.client_id ||
        !credentials.client_secret ||
        !credentials.refresh_token
    ) {
        throw new Error(
            "Invalid Gmail OAuth credentials"
        );
    }

    const client = new google.auth.OAuth2(
        credentials.client_id,
        credentials.client_secret
    );

    client.setCredentials({
        refresh_token: credentials.refresh_token
    });

    return client;
}

async function loadSavedCredentials() {

    // Cloud environment credentials

    if (process.env.GMAIL_TOKEN_JSON) {

        return createOAuthClient(
            JSON.parse(process.env.GMAIL_TOKEN_JSON)
        );
    }

    // Local credentials or GitHub Actions files

    try {

        const content = await fs.readFile(
            TOKEN_PATH,
            "utf8"
        );

        return createOAuthClient(
            JSON.parse(content)
        );

    } catch (error) {

        if (error.code === "ENOENT") {
            return null;
        }

        throw error;
    }
}

async function saveCredentials(client) {

    const content = await fs.readFile(
        CREDENTIALS_PATH,
        "utf8"
    );

    const keys = JSON.parse(content);

    const key = keys.installed || keys.web;

    if (!client.credentials.refresh_token) {

        throw new Error(
            "Refresh token was not received"
        );
    }

    const payload = JSON.stringify({
        type: "authorized_user",
        client_id: key.client_id,
        client_secret: key.client_secret,
        refresh_token: client.credentials.refresh_token
    });

    await fs.writeFile(
        TOKEN_PATH,
        payload, {
            mode: 0o600
        }
    );
}

async function authorize() {

    let client = await loadSavedCredentials();

    if (client) {
        return client;
    }

    // Never launch browser authentication on cloud.

    if (
        process.env.NODE_ENV === "production" ||
        process.env.CI === "true"
    ) {

        throw new Error(
            "Gmail cloud credentials are missing"
        );
    }

    client = await authenticate({
        scopes: SCOPES,
        keyfilePath: CREDENTIALS_PATH
    });

    await saveCredentials(client);

    return client;
}

async function getGmailClient() {

    if (gmailClient) {
        return gmailClient;
    }

    if (gmailClientPromise) {
        return gmailClientPromise;
    }

    gmailClientPromise = (async function() {

        console.log(
            "Initializing shared Gmail client..."
        );

        const auth = await authorize();

        gmailClient = google.gmail({
            version: "v1",
            auth: auth
        });

        return gmailClient;

    })();

    try {

        return await gmailClientPromise;

    } finally {

        gmailClientPromise = null;
    }
}

async function testGmailConnection() {

    const gmail = await getGmailClient();

    const response = await gmail.users.getProfile({
        userId: "me"
    });

    return {
        email: response.data.emailAddress,
        totalMessages: response.data.messagesTotal,
        totalThreads: response.data.threadsTotal
    };
}

async function searchEmails(
    query,
    maxResults = 20
) {

    const gmail = await getGmailClient();

    const response = await gmail.users.messages.list({
        userId: "me",
        q: query,
        maxResults: maxResults
    });

    return response.data.messages || [];
}

async function getEmailById(messageId) {

    const gmail = await getGmailClient();

    const response = await gmail.users.messages.get({
        userId: "me",
        id: messageId,
        format: "full"
    });

    return response.data;
}

function extractEmailHtml(payload) {

    if (!payload) {
        return "";
    }

    if (
        payload.mimeType === "text/html" &&
        payload.body &&
        payload.body.data
    ) {

        return Buffer.from(
            payload.body.data,
            "base64url"
        ).toString("utf8");
    }

    if (payload.parts) {

        for (const part of payload.parts) {

            const html = extractEmailHtml(part);

            if (html) {
                return html;
            }
        }
    }

    return "";
}

module.exports = {
    authorize,
    getGmailClient,
    testGmailConnection,
    searchEmails,
    getEmailById,
    extractEmailHtml
};