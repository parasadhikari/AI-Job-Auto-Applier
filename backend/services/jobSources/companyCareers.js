const axios = require("axios");
const cheerio = require("cheerio");

// Companies using Greenhouse

// Greenhouse target companies
const greenhouseCompanies = [{
    name: "Agoda",
    boardToken: "agoda"
}];

// Lever target companies
const leverCompanies = [{
        name: "Foxit",
        boardToken: "foxitsoftware"
    },
    {
        name: "Welo Global",
        boardToken: "weloglobal"
    }
];

// Ashby target companies
const ashbyCompanies = [{
        name: "Secfix",
        boardToken: "secfix"
    },
    {
        name: "Sophos",
        boardToken: "sophos"
    },
    {
        name: "FirstWork",
        boardToken: "firstwork"
    },
    {
        name: "Skyflow",
        boardToken: "skyflow"
    },
    {
        name: "Certa",
        boardToken: "certa"
    },
    {
        name: "PlayPower Labs",
        boardToken: "playpowerlabs"
    },
    {
        name: "Commure",
        boardToken: "Commure"
    }
];



leverCompanies.push(
    {
        name: "Drivetrain",
        boardToken: "drivetrain"
    },
    {
        name: "Paytm",
        boardToken: "paytm"
    }
);


ashbyCompanies.push(
    {
        name: "Interview Kickstart",
        boardToken: "interview-kickstart"
    },
    {
        name: "Emergence Software",
        boardToken: "emergence"
    },
    {
        name: "Outmarket AI",
        boardToken: "outmarket"
    }
);

// Clean unnecessary spaces
greenhouseCompanies.push(
    { name: "Canonical", boardToken: "canonical" },
    { name: "Graviton Research Capital", boardToken: "gravitonresearchcapital" },
    { name: "Particle41", boardToken: "particle41llc" }
);

leverCompanies.push(
    { name: "ShyftLabs", boardToken: "shyftlabs" },
    { name: "Wing Assistant", boardToken: "getwingapp" }
);

function cleanText(text) {
    return String(text || "")
        .replace(/\s+/g, " ")
        .trim();
}

// Convert HTML description into plain text
function cleanDescription(html) {

    let value = String(html || "");

    if (/&lt;\/?[a-z][\s\S]*?&gt;/i.test(value)) {

        value = cheerio.load(value)
            .root()
            .text();
    }

    const $ = cheerio.load(value);

    $("script, style, noscript, iframe").remove();

    $("br").replaceWith(" ");

    $("p, div, li, h1, h2, h3, h4, h5, section, tr, td")
        .append(" ");

    return cleanText($.root().text());
}

// Extract actual geographical locations
function extractLocation(job) {

    const offices = (job.offices || [])
        .map(office => {
            return cleanText(
                office.location || office.name
            );
        })
        .filter(Boolean);

    const uniqueOffices = [...new Set(offices)];

    if (uniqueOffices.length > 0) {
        return uniqueOffices.join("; ");
    }

    const location = job.location ?
        cleanText(job.location.name) :
        "";

    // Working arrangements are not cities
    if (/^(hybrid|in-office|remote)$/i.test(location)) {
        return null;
    }

    return location || null;
}

// Identify software development roles
function isDeveloperJob(title) {

    const pattern =
        /\b(software|full[\s-]?stack|front[\s-]?end|back[\s-]?end|mern|web developer|react|node\.?js|python developer|application developer|sde|swe|ui developer|javascript developer|typescript developer)\b/i;

    return pattern.test(title);
}

// Retrieve jobs from one Greenhouse company
async function fetchGreenhouseJobs(company) {

    const url =
        `https://boards-api.greenhouse.io/v1/boards/${company.boardToken}/jobs?content=true`;

    const response = await axios.get(url, {
        timeout: 15000,
        maxRedirects: 0,
        maxContentLength: 15000000,
        headers: {
            Accept: "application/json"
        }
    });

    const jobs = response.data.jobs || [];

    console.log(
        `${company.name}: ${jobs.length} total jobs found`
    );

    const developerJobs = jobs.filter(job => {

        return isDeveloperJob(job.title);
    });

    const results = developerJobs
        .filter(job => job.title && job.absolute_url)
        .map(job => {

            return {
                title: cleanText(job.title),

                company: company.name,

                location: extractLocation(job),

                source: "Company Website",

                job_url: job.absolute_url,

                description: cleanDescription(
                    job.content
                ),

                posted_at: job.first_published || null
            };
        });

    console.log(
        `${company.name}: ${results.length} developer-related jobs`
    );

    return results;
}

// Discover jobs from configured companies
async function discoverGreenhouseJobs() {

    const jobs = new Map();

    for (const company of greenhouseCompanies) {

        try {

            const companyJobs =
                await fetchGreenhouseJobs(company);

            for (const job of companyJobs) {

                jobs.set(job.job_url, job);
            }

        } catch (error) {

            console.error(
                `Failed to fetch ${company.name}:`,
                error.message
            );
        }
    }

    return Array.from(jobs.values());
}


// Retrieve jobs from one Lever company
async function fetchLeverJobs(company) {

    const url =
        `https://api.lever.co/v0/postings/${company.boardToken}?mode=json`;

    const response = await axios.get(url, {
        timeout: 15000,
        maxRedirects: 0,
        maxContentLength: 15000000,
        headers: {
            Accept: "application/json"
        }
    });

    const jobs = response.data;

    if (!Array.isArray(jobs)) {
        throw new Error("Unexpected Lever API response.");
    }

    console.log(
        `${company.name}: ${jobs.length} total jobs found`
    );

    const results = jobs
        .filter(job => {

            return job.text &&
                job.hostedUrl &&
                isDeveloperJob(job.text);

        })
        .map(job => {

            const categories = job.categories || {};

            // Extract geographical locations
            const locations = Array.isArray(
                    categories.allLocations
                ) ?
                categories.allLocations : [];

            const uniqueLocations = [
                ...new Set(
                    locations.map(cleanText).filter(Boolean)
                )
            ];

            const location = uniqueLocations.length > 0 ?
                uniqueLocations.join("; ") :
                cleanText(categories.location) || null;

            // Extract complete job description
            const descriptionParts = [
                job.descriptionPlain ||
                cleanDescription(job.description)
            ];

            for (const list of job.lists || []) {

                descriptionParts.push(
                    cleanText(list.text)
                );

                descriptionParts.push(
                    cleanDescription(list.content)
                );
            }

            descriptionParts.push(
                job.additionalPlain ||
                cleanDescription(job.additional)
            );

            // Convert timestamp into ISO date
            let postedAt = null;

            if (job.createdAt) {

                const date = new Date(job.createdAt);

                if (!isNaN(date.getTime())) {
                    postedAt = date.toISOString();
                }
            }

            return {
                title: cleanText(job.text),

                company: company.name,

                location: location,

                source: "Company Website",

                job_url: job.hostedUrl,

                description: cleanText(
                    descriptionParts
                    .filter(Boolean)
                    .join(" ")
                ),

                job_type: categories.commitment || null,

                workplace_type: job.workplaceType || null,

                country: job.country || null,

                posted_at: postedAt
            };
        });

    console.log(
        `${company.name}: ${results.length} developer-related jobs`
    );

    return results;
}


// Discover jobs from configured Lever companies
async function discoverLeverJobs() {

    const jobs = new Map();

    for (const company of leverCompanies) {

        try {

            const companyJobs =
                await fetchLeverJobs(company);

            for (const job of companyJobs) {

                jobs.set(job.job_url, job);
            }

        } catch (error) {

            console.error(
                `Failed to fetch ${company.name}:`,
                error.message
            );
        }
    }

    return Array.from(jobs.values());
}


// Retrieve jobs from one Ashby company
async function fetchAshbyJobs(company) {

    const url =
        `https://api.ashbyhq.com/posting-api/job-board/${company.boardToken}`;

    const response = await axios.get(url, {
        timeout: 15000,
        maxRedirects: 0,
        maxContentLength: 15000000,
        headers: {
            Accept: "application/json"
        }
    });

    const jobs = response.data.jobs;

    if (!Array.isArray(jobs)) {
        throw new Error("Unexpected Ashby API response.");
    }

    console.log(
        `${company.name}: ${jobs.length} total jobs found`
    );

    const results = jobs
        .filter(job => {

            return job.title &&
                job.jobUrl &&
                job.isListed !== false &&
                isDeveloperJob(job.title);

        })
        .map(job => {

            // Extract primary and secondary locations
            const locations = [
                cleanText(job.location)
            ];

            for (const secondary of job.secondaryLocations || []) {

                const location = typeof secondary === "string" ?
                    secondary :
                    secondary.location;

                locations.push(cleanText(location));
            }

            const uniqueLocations = [
                ...new Set(locations.filter(Boolean))
            ];

            // Extract country information
            const address = job.address || {};

            const postalAddress =
                address.postalAddress || {};

            const country =
                postalAddress.addressCountry || null;

            // Normalize workplace type
            let workplaceType = null;

            if (job.workplaceType) {

                workplaceType =
                    cleanText(job.workplaceType).toLowerCase();

            } else if (job.isRemote === true) {

                // Remote eligibility is not confirmed
                workplaceType = "unknown";
            }

            // Normalize employment type
            const employmentTypes = {
                FullTime: "Full-time",
                PartTime: "Part-time",
                Intern: "Internship",
                Internship: "Internship",
                Contract: "Contract",
                Temporary: "Temporary"
            };

            const jobType =
                employmentTypes[job.employmentType] ||
                job.employmentType ||
                null;

            // Extract publication date
            let postedAt = null;

            if (job.publishedAt) {

                const date = new Date(job.publishedAt);

                if (!isNaN(date.getTime())) {
                    postedAt = date.toISOString();
                }
            }

            return {

                title: cleanText(job.title),

                company: company.name,

                location: uniqueLocations.join("; ") || null,

                source: "Company Website",

                job_url: job.jobUrl,

                description: cleanText(
                    job.descriptionPlain ||
                    cleanDescription(job.descriptionHtml)
                ),

                job_type: jobType,

                workplace_type: workplaceType,

                country: country,

                posted_at: postedAt
            };
        });

    console.log(
        `${company.name}: ${results.length} developer-related jobs`
    );

    return results;
}


// Discover jobs from configured Ashby companies
async function discoverAshbyJobs() {

    const jobs = new Map();

    for (const company of ashbyCompanies) {

        try {

            const companyJobs =
                await fetchAshbyJobs(company);

            for (const job of companyJobs) {

                jobs.set(job.job_url, job);
            }

        } catch (error) {

            console.error(
                `Failed to fetch ${company.name}:`,
                error.message
            );
        }
    }

    return Array.from(jobs.values());
}


// Combined company career discovery
async function discoverCompanyJobs() {

    console.log("\nStarting company career discovery...");

    const allJobs = new Map();

    const sources = [{
            name: "Greenhouse",
            discover: discoverGreenhouseJobs
        },
        {
            name: "Lever",
            discover: discoverLeverJobs
        },
        {
            name: "Ashby",
            discover: discoverAshbyJobs
        }
    ];

    for (const source of sources) {

        try {

            console.log(
                `\nDiscovering ${source.name} jobs...`
            );

            const jobs = await source.discover();

            console.log(
                `${source.name}: ${jobs.length} jobs extracted`
            );

            for (const job of jobs) {

                if (!job.job_url) {
                    continue;
                }

                allJobs.set(job.job_url, job);
            }

        } catch (error) {

            console.error(
                `${source.name} discovery failed:`,
                error.message
            );
        }
    }

    const results = Array.from(allJobs.values());

    console.log(
        "\nTotal unique company jobs:",
        results.length
    );

    return results;
}


module.exports = {
    fetchGreenhouseJobs,
    discoverGreenhouseJobs,
    fetchLeverJobs,
    discoverLeverJobs,
    fetchAshbyJobs,
    discoverAshbyJobs,
    discoverCompanyJobs
};