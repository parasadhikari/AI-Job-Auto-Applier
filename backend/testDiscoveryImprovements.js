const assert = require("node:assert/strict");

const {
    detectWorkplaceType,
    detectExperience,
    detectCountry,
    isDelhiNCR
} = require("./utils/jobAttributes");

const {
    extractLinkedInJobs
} = require("./services/jobSources/linkedin");

let passed = 0;

function test(name, callback) {
    try {
        callback();
        passed++;
        console.log("PASS:", name);
    } catch (error) {
        console.error("FAIL:", name);
        console.error(error.message);
        process.exitCode = 1;
    }
}

test("Lowercase remote", () => {
    assert.equal(
        detectWorkplaceType({
            workplace_type: "remote"
        }),
        "Remote"
    );
});

test("Hybrid workplace", () => {
    assert.equal(
        detectWorkplaceType({
            workplace_type: "hybrid"
        }),
        "Hybrid"
    );
});

test("On-site workplace", () => {
    assert.equal(
        detectWorkplaceType({
            workplace_type: "on_site"
        }),
        "On-site"
    );
});

test("Unknown workplace falls back to location", () => {
    assert.equal(
        detectWorkplaceType({
            workplace_type: "unknown",
            location: "India (Remote)"
        }),
        "Remote"
    );
});

test("Normal experience range", () => {
    const result = detectExperience({
        description: "Requires 0-1 years of experience"
    });

    assert.equal(result.min, 0);
    assert.equal(result.max, 1);
});

test("Unicode experience range", () => {
    const result = detectExperience({
        description: "Requires 0\u20131 years of experience"
    });

    assert.equal(result.min, 0);
    assert.equal(result.max, 1);
});

test("Minimum experience", () => {
    const result = detectExperience({
        description: "Requires 2+ years of experience"
    });

    assert.equal(result.min, 2);
});

test("Unknown experience remains unknown", () => {
    const result = detectExperience({
        description: "Looking for a software developer"
    });

    assert.equal(result.min, null);
});

test("India remote country detection", () => {
    assert.equal(
        detectCountry({
            location: "India (Remote)"
        }),
        "India"
    );
});

test("Delhi NCR location detection", () => {
    assert.equal(isDelhiNCR("Noida"), true);
    assert.equal(isDelhiNCR("Gurugram"), true);
    assert.equal(isDelhiNCR("Mumbai"), false);
});

test("LinkedIn parser handles empty input", () => {
    assert.deepEqual(
        extractLinkedInJobs(""), []
    );
});

console.log("\n==============================");
console.log("Tests passed:", passed + "/11");
console.log("Gemini requests: 0");
console.log("Emails sent: 0");
console.log("Database writes: 0");
console.log("==============================");