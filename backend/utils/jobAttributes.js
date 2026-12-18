const {
    cleanText
} = require("./jobUtils");


// 1. Detect developer role
function detectRole(title) {

    const text = cleanText(title) || "";

    if (/\b(full[\s-]?stack|mern|mean)\b/i.test(text)) {
        return "Full Stack Developer";
    }

    if (/\b(front[\s-]?end|react(?:\.?js)?)\b/i.test(text)) {
        return "Frontend Developer";
    }

    if (/\b(back[\s-]?end|node\.?js)\b/i.test(text)) {
        return "Backend Developer";
    }

    if (/\bweb\s+(?:application\s+)?(developer|development|engineer)\b/i.test(text)) {
        return "Web Developer";
    }

    if (/\bapplication\s+(developer|development|engineer)\b/i.test(text)) {
        return "Software Developer";
    }

    if (/\bpython\s+(developer|engineer)\b/i.test(text)) {
        return "Python Developer";
    }

    if (/\b(sdet|software testing|software.*\btest\b|qa engineer)\b/i.test(text)) {
        return "Software Testing";
    }

    if (/\b(software|sde)\b/i.test(text)) {
        return "Software Developer";
    }

    return "Other";
}


// 2. Detect employment type
function detectJobType(job) {

    const title = job.title || "";

    if (/\b(intern|internship|internships)\b/i.test(title)) {
        return "Internship";
    }

    if (job.job_type) {
        return job.job_type;
    }

    if (/\bpart[\s-]?time\b/i.test(title)) {
        return "Part-time";
    }

    if (/\bfull[\s-]?time\b/i.test(title)) {
        return "Full-time";
    }

    if (/\b(contract|contractor)\b/i.test(title)) {
        return "Contract";
    }

    const description = String(job.description || "");

    const match = description.match(
        /\b(?:employment type|job type|position type)\s*:\s*(full[\s-]?time|part[\s-]?time|internship|contract)\b/i
    );

    if (match) {

        const type = match[1]
            .toLowerCase()
            .replace(/[\s-]+/g, "");

        const types = {
            fulltime: "Full-time",
            parttime: "Part-time",
            internship: "Internship",
            contract: "Contract"
        };

        return types[type] || null;
    }

    return null;
}


// 3. Detect workplace type
function detectWorkplaceType(job) {

    const workplace = String(job.workplace_type || "")
        .toLowerCase()
        .replace(/[\s_-]+/g, "");

    if (workplace === "remote") {
        return "Remote";
    }

    if (workplace === "hybrid") {
        return "Hybrid";
    }

    if (
        workplace === "onsite" ||
        workplace === "inoffice"
    ) {
        return "On-site";
    }

    const location = job.location || "";

    if (/\bhybrid\b/i.test(location)) {
        return "Hybrid";
    }

    if (/\b(on[\s-]?site|in[\s-]?office)\b/i.test(location)) {
        return "On-site";
    }

    if (/\bremote\b/i.test(location)) {
        return "Remote";
    }

    return null;
}


// 4. Detect seniority from job title
function detectSeniority(title) {

    const text = cleanText(title) || "";

    if (/\b(senior|sr\.?|lead|staff|principal|manager|director|head|architect)\b/i.test(text)) {
        return "Senior";
    }

    if (/\b(sde[\s-]?[234]|engineer[\s-]+(?:ii|iii|iv|2|3|4)|engineer\s+in\s+test[\s-]+(?:ii|iii|iv|2|3|4)|level\s+[2-9])\b/i.test(text)) {
        return "Experienced";
    }

    if (/\b(intern|internship|fresher|freshers|fresh grad|graduate|junior|jr\.?|entry[\s-]?level|trainee)\b/i.test(text)) {
        return "Entry-level";
    }

    if (/\b(sde[\s-]?1|engineer\s+(i|1)|level\s+1)\b/i.test(text)) {
        return "Entry-level";
    }

    return "Unknown";
}


// 5. Detect Delhi NCR location
function isDelhiNCR(location) {

    const text = cleanText(location) || "";

    return /\b(delhi|new delhi|ncr|noida|greater noida|gurgaon|gurugram|faridabad|ghaziabad)\b/i.test(text);
}


// 6. Detect India location
function detectCountry(job) {

    if (job.country) {
        return job.country;
    }

    const location = job.location || "";

    if (
        /\bindia\b/i.test(location) ||
        isDelhiNCR(location)
    ) {
        return "India";
    }

    if (/\b(bengaluru|bangalore|mumbai|pune|hyderabad|chennai|kolkata|patna|jaipur|ahmedabad)\b/i.test(location)) {
        return "India";
    }

    return null;
}


// 7. Detect experience requirements
function detectExperience(job) {

    const text = [
        job.experience_required || "",
        job.title || "",
        job.description || ""
    ].join(" ")
     .replace(/\u00a0/g, " ")
     .replace(/[\u2013\u2014]/g, "-");

    const candidates = [];
    const matchedRanges = [];

    const patterns = [
        {
            regex: /\b(\d{1,2})\s*(?:-|to)\s*(\d{1,2})\s*(?:years?|yrs?)\b/gi,
            range: true,
            divisor: 1
        },
        {
            regex: /\b(\d{1,2})\s*\+\s*(?:years?|yrs?)\b/gi,
            range: false,
            divisor: 1
        },
        {
            regex: /\b(?:minimum(?:\s+of)?|at least)\s+(\d{1,2})\s*(?:years?|yrs?)\b/gi,
            range: false,
            divisor: 1
        },
        {
            regex: /\b(\d{1,2})\s*(?:years?|yrs?)\s+(?:of\s+)?(?:relevant\s+|professional\s+|work\s+)?experience\b/gi,
            range: false,
            divisor: 1
        },
        {
            regex: /\b(\d{1,2})\s*(?:-|to)\s*(\d{1,2})\s*months?\s+(?:of\s+)?experience\b/gi,
            range: true,
            divisor: 12
        }
    ];

    for (const pattern of patterns) {

        for (const match of text.matchAll(pattern.regex)) {

            const start = match.index;
            const end = start + match[0].length;

            const overlapsRange = matchedRanges.some(function(range) {
                return start < range.end && end > range.start;
            });

            if (overlapsRange) {
                continue;
            }

            const min = Number(match[1]) / pattern.divisor;

            const max = pattern.range
                ? Number(match[2]) / pattern.divisor
                : null;

            if (min > 30 ||
                (max !== null && max < min)) {
                continue;
            }

            if (pattern.range) {
                matchedRanges.push({
                    start: start,
                    end: end
                });
            }

            candidates.push({
                min: min,
                max: max,
                evidence: match[0]
            });
        }
    }

    // Prefer conservative review when requirements differ.
    if (candidates.length > 0) {

        candidates.sort(function(a, b) {
            return b.min - a.min;
        });

        const selected = candidates[0];

        return {
            min: selected.min,
            max: selected.max,
            evidence: candidates.map(function(item) {
                return item.evidence;
            }).join("; ").slice(0, 250)
        };
    }

    const entryLevel = text.match(
        /\b(?:no\s+(?:prior\s+|previous\s+|work\s+)?experience\s+(?:is\s+)?required|freshers?\s+(?:are\s+)?welcome|freshers?\s+(?:can|may)\s+apply)\b/i
    );

    if (entryLevel) {

        return {
            min: 0,
            max: null,
            evidence: entryLevel[0]
        };
    }

    return {
        min: null,
        max: null,
        evidence: null
    };
}


// 8. Enrich standardized job

function enrichJob(job) {

    const experience = detectExperience(job);

    return {

        ...job,

        detected_role: detectRole(job.title),

        job_type: detectJobType(job),

        workplace_type: detectWorkplaceType(job),

        country: detectCountry(job),

        seniority: detectSeniority(job.title),

        is_delhi_ncr: isDelhiNCR(job.location),

        min_experience: experience.min,

        max_experience: experience.max,

        experience_evidence: experience.evidence

    };
}


module.exports = {

    detectRole,
    detectJobType,
    detectWorkplaceType,
    detectSeniority,
    isDelhiNCR,
    detectCountry,
    detectExperience,
    enrichJob

};