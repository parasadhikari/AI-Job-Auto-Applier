const fs = require("fs/promises");
const path = require("path");
const crypto = require("crypto");
const nodemailer = require("nodemailer");

const {
    getGmailClient
} = require("./gmailService");


const transport = nodemailer.createTransport({
    streamTransport: true,
    buffer: true,
    newline: "windows"
});


function isValidEmail(email) {

    return typeof email === "string" &&
        /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) &&
        !/[\r\n,;]/.test(email);
}


async function getResumeAttachment(resumePath) {

    if (!resumePath) {
        throw new Error("Resume is not uploaded");
    }

    const uploadDirectory = path.resolve(
        __dirname,
        "../uploads/resumes"
    );

    const absolutePath = path.resolve(
        __dirname,
        "..",
        resumePath
    );

    const realPath = await fs.realpath(
        absolutePath
    );

    const realDirectory = await fs.realpath(
        uploadDirectory
    );

    if (!realPath.startsWith(
            realDirectory + path.sep
        )) {
        throw new Error("Invalid resume path");
    }

    const content = await fs.readFile(realPath);

    if (
        content.length > 5 * 1024 * 1024 ||
        content.subarray(0, 5).toString() !== "%PDF-"
    ) {
        throw new Error("Invalid resume PDF");
    }

    return {
        filename: "Resume.pdf",
        content: content,
        contentType: "application/pdf"
    };
}


function createMessageId(sender) {

    if (!isValidEmail(sender)) {
        throw new Error("Invalid sender");
    }

    const domain = sender.split("@")[1];

    return "<" +
        crypto.randomUUID() +
        "@" +
        domain +
        ">";
}


async function buildEmail({
    from,
    to,
    subject,
    body,
    resumePath,
    messageId
}) {

    if (!isValidEmail(from) || !isValidEmail(to)) {
        throw new Error("Invalid email address");
    }

    if (
        typeof subject !== "string" ||
        !subject.trim() ||
        subject.length > 255 ||
        /[\r\n]/.test(subject)
    ) {
        throw new Error("Invalid email subject");
    }

    if (
        typeof body !== "string" ||
        !body.trim() ||
        body.length > 10000
    ) {
        throw new Error("Invalid email body");
    }

    const attachment =
        await getResumeAttachment(resumePath);

    const outboundId =
        messageId || createMessageId(from);

    if (
        typeof outboundId !== "string" ||
        outboundId.length > 255 ||
        !/^<[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+>$/
        .test(outboundId)
    ) {
        throw new Error("Invalid Message-ID");
    }

    const message = await transport.sendMail({

        from: from,

        to: to,

        subject: subject,

        text: body,

        messageId: outboundId,

        attachments: [attachment]

    });

    return {

        raw: message.message.toString("base64url"),

        attachment: attachment.filename,

        message_id: message.messageId,

        sender: from,

        recipient: to,

        subject: subject

    };
}


async function getAuthenticatedSender() {

    const gmail = await getGmailClient();

    const profile = await gmail.users.getProfile({
        userId: "me"
    });

    const sender = profile.data.emailAddress;

    if (!isValidEmail(sender)) {
        throw new Error("Invalid Gmail sender");
    }

    return sender;
}


async function sendPreparedEmail(email) {

    if (process.env.EMAIL_SEND_ENABLED !== "true") {
        throw new Error("Live email sending is disabled");
    }

    if (!email ||
        typeof email.raw !== "string" ||
        !email.raw ||
        !email.message_id
    ) {
        throw new Error("Invalid prepared email");
    }

    const gmail = await getGmailClient();

    const sender = await getAuthenticatedSender();

    if (
        sender.toLowerCase() !==
        String(email.sender).toLowerCase()
    ) {
        throw new Error("Gmail sender has changed");
    }

    const response = await gmail.users.messages.send({
        userId: "me",
        requestBody: {
            raw: email.raw
        }
    }, {
        retry: false,
        timeout: 30000
    });

    if (!response.data.id) {
        throw new Error(
            "Gmail submission could not be confirmed"
        );
    }

    return {

        success: true,

        sent: true,

        gmail_message_id: response.data.id,

        gmail_thread_id: response.data.threadId,

        outbound_message_id: email.message_id

    };
}


async function findSentMessage(messageId) {

    if (
        typeof messageId !== "string" ||
        !/^<[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+>$/
        .test(messageId)
    ) {
        throw new Error("Invalid Message-ID");
    }

    const gmail = await getGmailClient();

    const normalizedId = messageId.slice(1, -1);

    const response = await gmail.users.messages.list({

        userId: "me",

        labelIds: ["SENT"],

        q: "rfc822msgid:" + normalizedId,

        maxResults: 10

    });

    const messages = response.data.messages || [];

    if (
        messages.length !== 1 ||
        response.data.nextPageToken
    ) {
        return {

            found: false,

            matches: messages.length,

            gmail_message_id: null

        };
    }

    const message = await gmail.users.messages.get({

        userId: "me",

        id: messages[0].id,

        format: "metadata",

        metadataHeaders: [
            "Message-ID",
            "From",
            "To",
            "Subject"
        ]

    });

    const headers = message.data.payload.headers || [];

    const header = headers.find(item =>
        item.name.toLowerCase() === "message-id"
    );

    if (!header || header.value.trim() !== messageId) {

        return {
            found: false,
            matches: messages.length,
            gmail_message_id: null
        };
    }

    return {

        found: true,

        matches: 1,

        gmail_message_id: message.data.id,

        gmail_thread_id: message.data.threadId,

        headers: headers

    };
}


async function sendApplicationEmail(
    emailData,
    dryRun = true
) {

    const sender = await getAuthenticatedSender();

    const email = await buildEmail({

        ...emailData,

        from: sender

    });

    if (dryRun === true) {

        return {

            success: true,

            dry_run: true,

            sent: false,

            recipient: emailData.to,

            subject: emailData.subject,

            attachment: email.attachment,

            outbound_message_id: email.message_id,

            message: "Email prepared. Nothing sent."

        };
    }

    return sendPreparedEmail(email);
}


module.exports = {

    isValidEmail,

    createMessageId,

    buildEmail,

    getAuthenticatedSender,

    sendPreparedEmail,

    findSentMessage,

    sendApplicationEmail

};