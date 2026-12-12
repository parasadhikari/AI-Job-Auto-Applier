const cheerio = require("cheerio");

const {
    getEmailById,
    extractEmailHtml
} = require("./services/gmailService");

const {
    fetchLinkedInAlerts
} = require("./services/jobSources/linkedin");

async function inspect() {
    try {
        const messages = await fetchLinkedInAlerts();

        if (messages.length === 0) {
            console.log("No LinkedIn emails found.");
            return;
        }

        const email = await getEmailById(messages[0].id);

        const html = extractEmailHtml(email.payload);

        const $ = cheerio.load(html);

        const jobLink = $("a[href]").filter((i, element) => {
            const href = $(element).attr("href") || "";
            const text = $(element).text().trim();

            return href.includes("/jobs/view/") &&
                text.includes("Crossing Infotech");
        }).first();

        if (jobLink.length === 0) {
            console.log("Matching job link not found.");
            return;
        }

        // Inspect structure without printing tracking URLs
        const copy = jobLink.clone();

        copy.find("img, script, style").remove();

        copy.find("*").addBack().each((i, element) => {
            for (const attr of Object.keys(element.attribs || {})) {
                if (attr !== "class") {
                    $(element).removeAttr(attr);
                }
            }
        });

        console.log("\n--- JOB HTML STRUCTURE ---\n");

        console.log($.html(copy));

        console.log("\n--- JOB TEXT ---\n");

        console.log(jobLink.text());

    } catch (error) {
        console.error("Inspection failed:", error.message);
        process.exitCode = 1;
    }
}

inspect();