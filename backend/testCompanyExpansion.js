const {
    fetchLeverJobs,
    fetchAshbyJobs,
    discoverCompanyJobs
} = require("./services/jobSources/companyCareers");

const newCompanies = [{
        name: "Drivetrain",
        boardToken: "drivetrain",
        fetch: fetchLeverJobs
    },
    {
        name: "Paytm",
        boardToken: "paytm",
        fetch: fetchLeverJobs
    },
    {
        name: "Interview Kickstart",
        boardToken: "interview-kickstart",
        fetch: fetchAshbyJobs
    },
    {
        name: "Emergence Software",
        boardToken: "emergence",
        fetch: fetchAshbyJobs
    },
    {
        name: "Outmarket AI",
        boardToken: "outmarket",
        fetch: fetchAshbyJobs
    }
];

async function main() {

    let passed = 0;
    let failed = 0;

    console.log("\nTEST 1: NEW COMPANY API CONNECTIONS\n");

    for (const company of newCompanies) {

        try {

            const jobs = await company.fetch(company);

            if (!Array.isArray(jobs)) {
                throw new Error("Invalid response");
            }

            passed++;

            console.log(
                "PASS:",
                company.name,
                "| Developer jobs:",
                jobs.length
            );

        } catch (error) {

            failed++;

            console.error(
                "FAIL:",
                company.name,
                error.message
            );
        }
    }

    console.log("\nTEST 2: COMPLETE COMPANY DISCOVERY\n");

    const jobs = await discoverCompanyJobs();

    const withDescriptions = jobs.filter(job =>
        String(job.description || "").trim().length >= 200
    );

    const relevantLocations = jobs.filter(job => {

        const location = String(job.location || "");

        return /\b(delhi|noida|gurgaon|gurugram|faridabad|ghaziabad)\b/i
            .test(location) ||
            (
                /\bindia\b/i.test(location) &&
                (
                    /remote/i.test(location) ||
                    /remote/i.test(
                        String(job.workplace_type || "")
                    )
                )
            );
    });

    const entryLevelCandidates = relevantLocations.filter(job =>

        /\b(intern|internship|junior|associate|graduate|trainee|entry[\s-]?level|fresher)\b/i
        .test(job.title || "")

    );

    const uniqueUrls = new Set(
        jobs.map(job => job.job_url)
    );

    console.log("\n========== COMPANY SUMMARY ==========");

    console.table(
        Object.entries(
            jobs.reduce((result, job) => {

                result[job.company] =
                    (result[job.company] || 0) + 1;

                return result;

            }, {})
        ).map(([company, count]) => ({
            company: company,
            jobs: count
        }))
    );

    console.log("\nENTRY-LEVEL CANDIDATES");

    console.table(
        entryLevelCandidates.slice(0, 30).map(job => ({
            title: job.title,
            company: job.company,
            location: job.location,
            description_length: String(job.description || "").length
        }))
    );

    console.log("\n========== FINAL RESULT ==========");
    console.log("New API tests passed:", passed + "/5");
    console.log("New API tests failed:", failed);
    console.log("Total company jobs:", jobs.length);
    console.log("Descriptions >= 200 characters:", withDescriptions.length);
    console.log("Relevant location candidates:", relevantLocations.length);
    console.log("Entry-level title candidates:", entryLevelCandidates.length);
    console.log("Duplicate URLs:", jobs.length - uniqueUrls.size);
    console.log("Gemini requests: 0");
    console.log("Database writes: 0");
    console.log("Emails sent: 0");
    console.log("==================================");

    if (failed > 0 || jobs.length !== uniqueUrls.size) {
        process.exitCode = 1;
    }
}

main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});