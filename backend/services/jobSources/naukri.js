const { enrichAlertJob } = require("../../utils/jobAlertEnrichment");

const cheerio = require("cheerio");

const {
    searchEmails,
    getEmailById,
    extractEmailHtml
} = require("../gmailService");


// Fetch Naukri recommendation emails

async function fetchNaukriAlerts() {
    const query =
        "from:recommendationnc@naukri.com newer_than:7d";

    const emails = await searchEmails(query, 20);

    console.log("Naukri alert emails found:", emails.length);

    return emails;
}


// Normalize Naukri job URL

function normalizeNaukriUrl(href) {
    try {
        const url = new URL(href);

        if (
            url.hostname !== "www.naukri.com" &&
            url.hostname !== "naukri.com"
        ) {
            return null;
        }

        if (url.protocol !== "https:") {
            return null;
        }

        if (!url.pathname.startsWith("/jd/job-listings-")) {
            return null;
        }

        return "https://www.naukri.com" + url.pathname;

    } catch (error) {
        return null;
    }
}


// Extract experience from job URL

function extractExperience(jobUrl) {
    const range = jobUrl.match(
        /-(\d+)-to-(\d+)-years?-\d+\/?$/i
    );

    if (range) {
        return `${range[1]}-${range[2]} years`;
    }

    return null;
}


// Extract individual jobs from email HTML

function extractNaukriJobs(html) {
    if (!html) {
        return [];
    }

    const $ = cheerio.load(html);

    const uniqueJobs = new Map();

    $("a[href]").each((index, element) => {

        const anchor = $(element);

        const href = anchor.attr("href");

        const jobUrl = normalizeNaukriUrl(href);

        if (!jobUrl) {
            return;
        }

        // Ignore outer job card links.
        // Only process the inner job title link.

        if (anchor.find("table").length > 0) {
            return;
        }

        const title = anchor.text()
            .replace(/\s+/g, " ")
            .trim();

        if (!title) {
            return;
        }

        const titleRow = anchor.closest("tr");

        // Company name appears in the next
        // non-empty row after the title.

        const companyRow = titleRow
            .nextAll("tr")
            .filter((i, row) => {
                return $(row).text().trim().length > 0;
            })
            .first();

        const company = companyRow
            .find("td")
            .filter((i, td) => {
                return $(td).children().length === 0 &&
                    $(td).text().trim().length > 0;
            })
            .first()
            .text()
            .trim();

        if (!company) {
            return;
        }

        const jobCard = titleRow.closest("table");

        const cardText = jobCard.text();

        let jobType = null;

        if (
            /internship/i.test(cardText) ||
            /\bintern\b/i.test(title)
        ) {
            jobType = "Internship";
        }

        const experience = extractExperience(jobUrl);

        const job = {
            title: title,
            company: company,
            location: null,
            source: "Naukri",
            job_url: jobUrl,
            experience_required: experience,
            job_type: jobType,
            salary: null,
            description: null,
            posted_at: null
        };

        if (!uniqueJobs.has(jobUrl)) {
            uniqueJobs.set(jobUrl, enrichAlertJob(job, ""));
        }
    });

    return Array.from(uniqueJobs.values());
}


// Main Naukri discovery function

async function discoverNaukriJobs() {
    const emails = await fetchNaukriAlerts();

    const uniqueJobs = new Map();

    for (const email of emails) {
        try {
            const fullEmail = await getEmailById(email.id);

            const html = extractEmailHtml(fullEmail.payload);

            const jobs = extractNaukriJobs(html);

            console.log(
                "Jobs extracted from Naukri email:",
                jobs.length
            );

            for (const job of jobs) {
                if (!uniqueJobs.has(job.job_url)) {
                    uniqueJobs.set(job.job_url, job);
                }
            }

        } catch (error) {
            console.error(
                "Naukri email extraction failed:",
                error.message
            );
        }
    }

    const jobs = Array.from(uniqueJobs.values());

    console.log("Total unique Naukri jobs:", jobs.length);

    return jobs;
}


module.exports = {
    fetchNaukriAlerts,
    extractNaukriJobs,
    discoverNaukriJobs
};
