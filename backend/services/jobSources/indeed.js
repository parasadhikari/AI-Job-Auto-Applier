const { enrichAlertJob } = require("../../utils/jobAlertEnrichment");

const cheerio = require("cheerio");

const {
    searchEmails,
    getEmailById,
    extractEmailHtml
} = require("../gmailService");

// Clean unnecessary spaces
function cleanText(text) {
    return text.replace(/\s+/g, " ").trim();
}

// Retrieve Indeed job alert emails
async function fetchIndeedAlerts() {

    const query =
        "{from:donotreply@jobalert.indeed.com from:donotreply@match.indeed.com} newer_than:7d";

    const messages = await searchEmails(query, 20);

    console.log(
        `Indeed emails found: ${messages.length}`
    );

    return messages;
}

// Extract structured job details
function extractIndeedJobs(html) {

    const $ = cheerio.load(html);

    const jobs = new Map();

    $("a.strong-text-link[href]").each(
        (index, element) => {

            const href = $(element).attr("href");

            let url;

            try {
                url = new URL(href);
            } catch {
                return;
            }

            const host = url.hostname.toLowerCase();

            if (
                host !== "indeed.com" &&
                !host.endsWith(".indeed.com")
            ) {
                return;
            }

            if (
                url.pathname !== "/rc/clk/dl" &&
                url.pathname !== "/viewjob"
            ) {
                return;
            }

            // Extract unique Indeed job key
            const jobKey = url.searchParams.get("jk");

            if (!jobKey ||
                !/^[a-f0-9]{16}$/i.test(jobKey)
            ) {
                return;
            }

            // Extract job title
            const title = cleanText(
                $(element).text()
            );

            // Find title row
            const titleRow = $(element).closest("tr");

            // Find company and location row
            const detailsRow = titleRow.next("tr");

            const details = detailsRow
                .find("p")
                .map((i, item) => {
                    return cleanText($(item).text());
                })
                .get()
                .filter(Boolean);

            const company = details[0] || null;

            const location = details[1] || null;

            // Skip incomplete job records
            if (!title || !company) {
                return;
            }

            // Generate clean job URL
            const jobUrl =
                `https://in.indeed.com/viewjob?jk=${jobKey}`;

            // Prevent duplicate jobs
            if (!jobs.has(jobKey)) {

                jobs.set(jobKey, enrichAlertJob({
                    title: title,
                    company: company,
                    location: location,
                    source: "Indeed",
                    job_url: jobUrl
                }, detailsRow.text()));
            }
        }
    );

    return Array.from(jobs.values());
}

// Discover jobs from Indeed emails
async function discoverIndeedJobs() {

    const messages = await fetchIndeedAlerts();

    const jobs = new Map();

    for (const message of messages) {

        const email = await getEmailById(message.id);

        const html = extractEmailHtml(email.payload);

        if (!html) {
            console.log("No HTML content found.");
            continue;
        }

        const extractedJobs = extractIndeedJobs(html);

        console.log(
            `Jobs extracted from email: ${extractedJobs.length}`
        );

        for (const job of extractedJobs) {

            jobs.set(job.job_url, job);
        }
    }

    return Array.from(jobs.values());
}

module.exports = {
    fetchIndeedAlerts,
    extractIndeedJobs,
    discoverIndeedJobs
};
