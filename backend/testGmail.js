const {
    testGmailConnection
} = require("./services/gmailService");

async function test() {
    try {
        console.log("Connecting to Gmail...");

        const result = await testGmailConnection();

        console.log("Gmail connected successfully!");
        console.log("Email:", result.email);
        console.log("Total Messages:", result.totalMessages);
        console.log("Total Threads:", result.totalThreads);

    } catch (error) {
        console.error("Gmail connection failed:");
        console.error(error.message);
        process.exitCode = 1;
    }
}

test();