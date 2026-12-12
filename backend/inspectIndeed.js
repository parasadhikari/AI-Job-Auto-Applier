const {
    getGmailClient
} = require("./services/gmailService");

const {
    fetchIndeedAlerts
} = require("./services/jobSources/indeed");

async function inspect() {
    try {
        console.log("Inspecting Indeed emails...");

        const messages = await fetchIndeedAlerts();

        const gmail = await getGmailClient();

        const results = [];

        for (const message of messages) {

            const response = await gmail.users.messages.get({
                userId: "me",
                id: message.id,
                format: "metadata",
                metadataHeaders: [
                    "Subject",
                    "From",
                    "Date"
                ]
            });

            const headers =
                response.data.payload.headers || [];

            function getHeader(name) {
                const header = headers.find(
                    item =>
                    item.name.toLowerCase() ===
                    name.toLowerCase()
                );

                return header ? header.value : "";
            }

            results.push({
                subject: getHeader("Subject"),
                sender: getHeader("From"),
                date: getHeader("Date")
            });
        }

        console.table(results);

        console.log("Inspection completed successfully!");

    } catch (error) {
        console.error("Inspection failed:", error.message);
        console.error("Error code:", error.code);

        process.exitCode = 1;
    }
}

inspect();