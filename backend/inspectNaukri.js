const {
    getGmailClient
} = require("./services/gmailService");

const {
    fetchNaukriAlerts
} = require("./services/jobSources/naukri");


async function test() {

    try {

        console.log("Inspecting recent Naukri emails...\n");

        const gmail = await getGmailClient();

        const messages = await fetchNaukriAlerts();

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

            const payload = response.data.payload || {};

            const headers = payload.headers || [];

            function getHeader(name) {

                const header = headers.find(
                    item =>
                    item.name.toLowerCase() ===
                    name.toLowerCase()
                );

                return header ?
                    header.value :
                    "Unknown";
            }

            results.push({

                subject: getHeader("Subject"),

                sender: getHeader("From"),

                date: getHeader("Date")

            });
        }

        console.log("\n--- RECENT NAUKRI EMAILS ---\n");

        console.table(results);

        console.log(
            "\nTotal emails inspected:",
            results.length
        );

        console.log(
            "\nNaukri email inspection completed!"
        );

    } catch (error) {

        console.error(
            "Inspection failed:",
            error.message
        );

        process.exitCode = 1;
    }
}

test();