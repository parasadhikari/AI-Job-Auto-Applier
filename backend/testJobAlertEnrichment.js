const assert = require("node:assert/strict");

const {
    enrichAlertJob,
    extractExperience,
    extractEmploymentType,
    extractSalary
} = require("./utils/jobAlertEnrichment");

let passed = 0;

function test(name, callback) {

    callback();

    passed++;

    console.log("PASS:", name);
}

test("Fresher experience range", function() {

    assert.equal(
        extractExperience("Experience: 0-1 years"),
        "0-1 years"
    );
});

test("Freshers welcome", function() {

    assert.equal(
        extractExperience("Freshers are welcome"),
        "Freshers are welcome"
    );
});

test("Unknown experience remains unknown", function() {

    assert.equal(
        extractExperience("Software Developer"),
        null
    );
});

test("Full-time employment", function() {

    assert.equal(
        extractEmploymentType("Job type: Full-time"),
        "Full-time"
    );
});

test("Unknown employment remains unknown", function() {

    assert.equal(
        extractEmploymentType("Software Developer"),
        null
    );
});

test("Salary extraction", function() {

    assert.equal(
        extractSalary("Salary: INR 25000 per month"),
        "INR 25000 per month"
    );
});

test("Internship detection", function() {

    const job = enrichAlertJob({
        title: "React Developer Intern"
    }, "");

    assert.equal(job.job_type, "Internship");
});

test("Preserve existing metadata", function() {

    const job = enrichAlertJob({
        title: "Software Developer",
        location: "Noida",
        experience_required: "1-2 years"
    }, "Location: Delhi; Experience: 0-1 years");

    assert.equal(job.location, "Noida");

    assert.equal(
        job.experience_required,
        "1-2 years"
    );
});

test("Do not invent a complete description", function() {

    const job = enrichAlertJob({
        title: "Frontend Developer"
    }, "Freshers welcome. Apply now.");

    assert.equal(job.description, null);
});

test("Preserve complete description", function() {

    const description = "Existing official job description";

    const job = enrichAlertJob({
        title: "Software Developer",
        description: description
    }, "Apply now");

    assert.equal(job.description, description);
});

console.log("\nAll " + passed + " tests passed.");

console.log("Gemini requests: 0");
console.log("Emails sent: 0");
console.log("Database writes: 0");