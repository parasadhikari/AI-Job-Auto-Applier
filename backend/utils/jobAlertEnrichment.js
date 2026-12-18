const { normalizeJobType } = require("./jobUtils");

function clean(value) {
    return String(value || "")
        .replace(/\u00a0/g, " ")
        .replace(/[\u2013\u2014]/g, "-")
        .replace(/\s+/g, " ")
        .trim();
}

function extractExperience(text) {

    const patterns = [
        /\b\d{1,2}\s*(?:-|to)\s*\d{1,2}\s*(?:years?|yrs?)\b/i,
        /\b\d{1,2}\s*\+\s*(?:years?|yrs?)\b/i,
        /\b\d{1,2}\s*(?:years?|yrs?)\s+(?:of\s+)?experience\b/i,
        /\bno\s+(?:prior\s+|previous\s+)?experience\s+(?:is\s+)?required\b/i,
        /\bfreshers?\s+(?:are\s+)?welcome\b/i,
        /\bfreshers?\s+(?:can|may)\s+apply\b/i
    ];

    const matches = [];

    for (const pattern of patterns) {

        const match = text.match(pattern);

        if (match) {
            matches.push(match[0]);
        }
    }

    return matches.length ?
        matches.join("; ") :
        null;
}

function extractEmploymentType(text) {

    const match = text.match(
        /\b(?:job type|employment type|position type)\s*:\s*(full[\s-]?time|part[\s-]?time|internship|contract|temporary)\b/i
    );

    return match ?
        normalizeJobType(match[1]) :
        null;
}

function extractSalary(text) {

    const match = text.match(
        /\b(?:salary|stipend|compensation|ctc)\s*:\s*((?:INR|Rs\.?|₹)\s*[\d,.]+(?:\s*(?:-|to)\s*(?:INR|Rs\.?|₹)?\s*[\d,.]+)?(?:\s*(?:lpa|lakhs?|per month|per annum|\/month|\/year))?)/i
    );

    return match ? clean(match[1]) : null;
}

function extractLocation(text) {

    const match = text.match(
        /\b(?:job location|location)\s*:\s*([^\n\r|;]{2,100})/i
    );

    if (!match) {
        return null;
    }

    return clean(
        match[1].split(
            /\b(?:salary|stipend|experience|job type|employment type)\s*:/i
        )[0]
    ) || null;
}

function enrichAlertJob(job, cardText) {

    const title = clean(job.title);
    const text = clean(cardText).slice(0, 5000);

    const experience = extractExperience(
        title + " " + text
    );

    return {
        ...job,

        experience_required: job.experience_required ||
            experience ||
            null,

        job_type: job.job_type ||
            extractEmploymentType(text) ||
            (/\b(intern|internship)\b/i.test(title) ?
                "Internship" :
                null),

        location: job.location ||
            extractLocation(String(cardText || "")) ||
            null,

        salary: job.salary ||
            extractSalary(text) ||
            null,

        description: job.description || null
    };
}

module.exports = {
    extractExperience,
    extractEmploymentType,
    extractSalary,
    extractLocation,
    enrichAlertJob
};