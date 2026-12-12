const cheerio = require("cheerio");

const {
    searchEmails,
    getEmailById,
    extractEmailHtml
} = require("./services/gmailService");

async function inspectNaukriHtml() {
    try {
        console.log("Searching Naukri job recommendations...");

        const emails = await searchEmails(
            'from:recommendationnc@naukri.com newer_than:7d',
            5
        );

        console.log("Recommendation emails found:", emails.length);

        if (emails.length === 0) {
            console.log("No recommendation emails found.");
            return;
        }

        const email = await getEmailById(emails[0].id);

        const html = extractEmailHtml(email.payload);

        if (!html) {
            console.log("No HTML content found.");
            return;
        }

        const $ = cheerio.load(html);

        const links = [];

        $("a[href]").each((index, element) => {
            const text = $(element)
                .text()
                .replace(/\s+/g, " ")
                .trim();

            const href = $(element).attr("href");

            if (!text || !href) {
                return;
            }

            try {
                const url = new URL(href);

                links.push({
                    text: text.substring(0, 150),
                    domain: url.hostname,
                    path: url.pathname.substring(0, 100),
                    class: $(element).attr("class") || ""
                });
            } catch (error) {
                // Ignore invalid URLs
            }
        });

        console.log("\n--- EMAIL LINKS ---\n");

        console.table(links);
        console.log("\n--- FIRST JOB CARD STRUCTURE ---\n");

        const jobLinks = $("a[href]").filter((index, element) => {
            const href = $(element).attr("href") || "";

            return href.includes("/jd/job-listings-");
        });

        if (jobLinks.length > 0) {
            const firstJob = jobLinks.first().clone();

            firstJob.find("img").remove();

            firstJob.find("*").addBack().each((index, element) => {
                $(element).removeAttr("href");
                $(element).removeAttr("src");
                $(element).removeAttr("style");
            });

            console.log(firstJob.toString());
        }

        console.log("\n--- JOB CARD TEXT ---\n");

        if (jobLinks.length > 0) {
            console.log(jobLinks.first().text().trim());
        }

        console.log("\nTotal links:", links.length);

        console.log("\nHTML inspection completed!");

    } catch (error) {
        console.error("Inspection failed:", error.message);
    }
}

inspectNaukriHtml();