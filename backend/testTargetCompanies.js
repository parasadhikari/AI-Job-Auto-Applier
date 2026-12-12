const axios = require("axios");

const companies = [

    // Greenhouse
    {
        name: "Agoda",
        platform: "Greenhouse",
        boardToken: "agoda"
    },

    // Lever
    {
        name: "Foxit",
        platform: "Lever",
        boardToken: "foxitsoftware"
    },
    {
        name: "Welo Global",
        platform: "Lever",
        boardToken: "weloglobal"
    },

    // Ashby
    {
        name: "Secfix",
        platform: "Ashby",
        boardToken: "secfix"
    },
    {
        name: "Sophos",
        platform: "Ashby",
        boardToken: "sophos"
    },
    {
        name: "FirstWork",
        platform: "Ashby",
        boardToken: "firstwork"
    },
    {
        name: "Skyflow",
        platform: "Ashby",
        boardToken: "skyflow"
    },
    {
        name: "Certa",
        platform: "Ashby",
        boardToken: "certa"
    },
    {
        name: "PlayPower Labs",
        platform: "Ashby",
        boardToken: "playpowerlabs"
    },
    {
        name: "Commure",
        platform: "Ashby",
        boardToken: "Commure"
    }
];

function getApiUrl(company) {

    const token = company.boardToken;

    switch (company.platform) {

        case "Greenhouse":
            return `https://boards-api.greenhouse.io/v1/boards/${token}/jobs`;

        case "Lever":
            return `https://api.lever.co/v0/postings/${token}?mode=json`;

        case "Ashby":
            return `https://api.ashbyhq.com/posting-api/job-board/${token}`;

        default:
            throw new Error("Unsupported platform");
    }
}

async function testCompany(company) {

    try {

        const url = getApiUrl(company);

        const response = await axios.get(url, {
            timeout: 30000
        });

        const jobs = company.platform === "Lever" ?
            response.data :
            response.data.jobs;

        if (!Array.isArray(jobs)) {
            throw new Error("Unexpected API response");
        }

        console.log(
            `${company.name}: ${jobs.length} jobs found`
        );

        return {
            company: company.name,
            platform: company.platform,
            board_token: company.boardToken,
            total_jobs: jobs.length,
            status: "Working"
        };

    } catch (error) {

        const status = error.response ?
            error.response.status :
            error.code || "Error";

        console.log(
            `${company.name}: Failed (${status})`
        );

        return {
            company: company.name,
            platform: company.platform,
            board_token: company.boardToken,
            total_jobs: 0,
            status: `Failed: ${status}`
        };
    }
}

async function test() {

    console.log("Testing target company APIs...\n");

    const results = [];

    for (const company of companies) {

        const result = await testCompany(company);

        results.push(result);
    }

    console.log("\n--- COMPANY API RESULTS ---\n");

    console.table(results);

    const working = results.filter(
        result => result.status === "Working"
    );

    const totalJobs = working.reduce(
        (total, result) => total + result.total_jobs,
        0
    );

    console.log(
        "\nTotal companies tested:",
        companies.length
    );

    console.log(
        "Working company APIs:",
        working.length
    );

    console.log(
        "Failed company APIs:",
        companies.length - working.length
    );

    console.log(
        "Total vacancies available:",
        totalJobs
    );

    console.log("\nTarget company testing completed!");
}

test().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});