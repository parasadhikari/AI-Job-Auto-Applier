const crypto = require("crypto");


// 1. Clean unnecessary whitespace
function cleanText(value) {

    if (value === null || value === undefined) {
        return null;
    }

    const text = String(value)
        .replace(/\s+/g, " ")
        .trim();

    return text || null;
}


// 2. Normalize employment type
function normalizeJobType(value) {

    const text = cleanText(value);

    if (!text) {
        return null;
    }

    const type = text
        .toLowerCase()
        .replace(/[\s_-]+/g, "");

    const types = {

        fulltime: "Full-time",
        permanent: "Full-time",
        parttime: "Part-time",
        intern: "Internship",
        internship: "Internship",
        contract: "Contract",
        contractor: "Contract",
        temporary: "Temporary",
        freelance: "Freelance"

    };

    return types[type] || text;
}


// 3. Normalize workplace type
function normalizeWorkplaceType(value) {

    const text = cleanText(value);

    if (!text) {
        return null;
    }

    const type = text
        .toLowerCase()
        .replace(/[\s_-]+/g, "");

    const types = {

        remote: "Remote",
        hybrid: "Hybrid",
        onsite: "On-site",
        inoffice: "On-site"

    };

    return types[type] || null;
}


// 4. Normalize country
function normalizeCountry(value) {

    const text = cleanText(value);

    if (!text) {
        return null;
    }

    const countries = {

        IN: "India",
        INDIA: "India",
        US: "United States",
        USA: "United States",
        GB: "United Kingdom",
        UK: "United Kingdom",
        CA: "Canada",
        SG: "Singapore",
        SE: "Sweden",
        DE: "Germany",
        TH: "Thailand"

    };

    return countries[text.toUpperCase()] || text;
}


// 5. Clean job URL
function normalizeJobUrl(value) {

    if (!value) {
        return null;
    }

    try {

        const url = new URL(value);

        if (
            url.protocol !== "https:" &&
            url.protocol !== "http:"
        ) {
            return null;
        }

        url.hash = "";

        // Remove known tracking parameters
        const trackingParameters = [
            "utm_source",
            "utm_medium",
            "utm_campaign",
            "utm_content",
            "utm_term",
            "trk",
            "trackingId",
            "refId",
            "fbclid",
            "gclid"
        ];

        for (const parameter of trackingParameters) {
            url.searchParams.delete(parameter);
        }

        url.searchParams.sort();

        return url.toString();

    } catch (error) {

        return null;
    }
}


// 6. Convert date into MySQL UTC format
function normalizeDate(value) {

    if (!value) {
        return null;
    }

    const date = new Date(value);

    if (isNaN(date.getTime())) {
        return null;
    }

    return date
        .toISOString()
        .slice(0, 19)
        .replace("T", " ");
}


// 7. Generate unique job key
function generateJobKey(jobUrl) {

    return crypto
        .createHash("sha256")
        .update(jobUrl)
        .digest("hex");
}


// 8. Standardize complete job object
function normalizeJob(job) {

    if (!job || typeof job !== "object") {
        return null;
    }

    const title = cleanText(job.title);

    const company = cleanText(job.company);

    const jobUrl = normalizeJobUrl(job.job_url);

    const source = cleanText(job.source);

    const allowedSources = [
        "LinkedIn",
        "Naukri",
        "Indeed",
        "Company Website",
        "Email",
        "Other"
    ];

    // Required fields
    if (!title ||
        !company ||
        !jobUrl ||
        !allowedSources.includes(source)
    ) {
        return null;
    }

    return {

        title: title,

        company: company,

        location: cleanText(job.location),

        source: source,

        job_url: jobUrl,

        job_key: generateJobKey(jobUrl),

        description: cleanText(job.description),

        job_type: normalizeJobType(job.job_type),

        workplace_type: normalizeWorkplaceType(job.workplace_type),

        country: normalizeCountry(job.country),

        experience_required: cleanText(job.experience_required),

        salary: cleanText(job.salary),

        posted_at: normalizeDate(job.posted_at),

        hr_email: null,

        email_application_allowed: false,

        is_active: null

    };
}


module.exports = {

    cleanText,
    normalizeJobType,
    normalizeWorkplaceType,
    normalizeCountry,
    normalizeJobUrl,
    normalizeDate,
    generateJobKey,
    normalizeJob

};