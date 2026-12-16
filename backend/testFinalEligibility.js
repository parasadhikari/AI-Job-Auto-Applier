const assert = require("node:assert/strict");

const {
    detectJobType,
    detectExperience
} = require("./utils/jobAttributes");

const {
    evaluateJob
} = require("./services/jobFilterService");

const {
    findOfficialJob
} = require("./services/jobAvailabilityService");

const preferences = {
    preferred_roles: ["Software Developer"],
    preferred_locations: ["Delhi NCR", "Remote"],
    remote_allowed: true,
    max_experience: 1,
    experience_years: 0,
    job_types: ["Full-time", "Internship"]
};

const base = {
    title: "Backend Developer Intern",
    company: "Example Company",
    source: "Company Website",
    location: "India (Remote)",
    description: (
        "Develop backend APIs using Node.js, " +
        "Express and SQL. Work with the engineering " +
        "team to build and maintain web applications. "
    ).repeat(3)
};

let passed = 0;

function test(name, callback) {

    callback();

    passed++;

    console.log("PASS:", name);
}

async function main() {

    test("Explicit internship is matched", function() {

        assert.equal(
            evaluateJob(base, preferences).filter_status,
            "Matched"
        );
    });

    test("Experienced internship is rejected", function() {

        const job = {
            ...base,
            description: base.description +
                " Minimum 3 years of experience."
        };

        assert.equal(
            evaluateJob(job, preferences).filter_status,
            "Rejected"
        );
    });

    test("Unknown remote country requires review", function() {

        const job = {
            ...base,
            location: "Remote"
        };

        assert.equal(
            evaluateJob(job, preferences).filter_status,
            "Review"
        );
    });

    test("Senior vacancy remains rejected", function() {

        const job = {
            ...base,
            title: "Senior Backend Developer"
        };

        assert.equal(
            evaluateJob(job, preferences).filter_status,
            "Rejected"
        );
    });

    test("Employment type extracted from description", function() {

        assert.equal(
            detectJobType({
                title: "Software Developer",
                description: "Employment type: Full-time"
            }),
            "Full-time"
        );
    });

    test("Unknown experience remains unknown", function() {

        assert.equal(
            detectExperience(base).min,
            null
        );
    });

    test("Unlisted Ashby vacancy excluded", function() {

        const details = {
            provider: "Ashby",
            board: "example",
            jobId: "123"
        };

        const jobs = [{
            jobUrl: "https://jobs.ashbyhq.com/example/123",
            isListed: false
        }];

        assert.equal(
            findOfficialJob(jobs, details),
            null
        );
    });

    test("Incomplete alert requires review", function() {

        const job = {
            ...base,
            source: "LinkedIn",
            description: ""
        };

        assert.equal(
            evaluateJob(job, preferences).filter_status,
            "Review"
        );
    });

    console.log("\nTests passed:", passed + "/8");
    console.log("Gemini requests: 0");
    console.log("Applications submitted: 0");
}

main()
    .catch(function(error) {

        console.error(error);
        process.exitCode = 1;

    })
    .finally(async function() {

        await require("./config/db").end();
    });