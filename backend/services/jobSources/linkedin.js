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

// Retrieve LinkedIn job alert emails
async function fetchLinkedInAlerts() {
    const query =
        "from:linkedin.com subject:(job OR jobs) newer_than:7d";

    const messages = await searchEmails(query, 20);

    console.log(
        `LinkedIn emails found: ${messages.length}`
    );

    return messages;
}

// Extract structured job details
function extractLinkedInJobs(html) {
    const $ = cheerio.load(html);
    const jobs = new Map();

    $("a[href]").each((index, element) => {
        const href = $(element).attr("href");

        if (!href) {
            return;
        }

        let url;

        try {
            url = new URL(href);
        } catch {
            return;
        }

        const host = url.hostname.toLowerCase();

        if (
            host !== "linkedin.com" &&
            !host.endsWith(".linkedin.com")
        ) {
            return;
        }

        const match = url.pathname.match(
            /\/jobs\/view\/(?:[^/]*-)?(\d+)\/?$/
        );

        if (!match) {
            return;
        }

        const jobId = match[1];

        // Extract job title
        const title = cleanText(
            $(element).find("a.font-bold").first().text()
        );

        // Extract company and location
        const companyLocation = cleanText(
            $(element)
            .find("p.text-system-gray-100")
            .first()
            .text()
        );

        const parts = companyLocation
            .split(/\u00C2?\u00B7/)
            .map(part => part.trim());

        const company = parts[0] || null;

        const location =
            parts.slice(1).join(", ").trim() || null;

        // Skip incomplete job listings
        if (!title || !company) {
            return;
        }

        // Generate clean job URL
        const jobUrl =
            `https://www.linkedin.com/jobs/view/${jobId}/`;

        // Prevent duplicate jobs
        if (!jobs.has(jobId)) {
            jobs.set(jobId, enrichAlertJob({
                title: title,
                company: company,
                location: location,
                source: "LinkedIn",
                job_url: jobUrl
            }, $(element).text()));
        }
    });

    return Array.from(jobs.values());
}

// Discover jobs from LinkedIn emails
async function discoverLinkedInJobs() {
    const messages = await fetchLinkedInAlerts();
    const jobs = new Map();

    for (const message of messages) {
        const email = await getEmailById(message.id);

        const html = extractEmailHtml(email.payload);

        if (!html) {
            console.log("No HTML content found.");
            continue;
        }

        const extractedJobs = extractLinkedInJobs(html);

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
    fetchLinkedInAlerts,
    extractLinkedInJobs,
    discoverLinkedInJobs
};
