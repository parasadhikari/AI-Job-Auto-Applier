const assert = require("node:assert/strict");

const {
    detectExperience,
    detectSeniority
} = require("./utils/jobAttributes");

const tests = [
    ["0-1 years", 0],
    ["3-5 years", 3],
    ["Minimum 2 years", 2],
    ["Minimum of 2 years", 2],
    ["At least 3 years", 3],
    ["2+ years", 2],
    ["2 years of experience", 2],
    ["Freshers are welcome", 0],
    ["Freshers can apply", 0],
    ["No prior experience required", 0],
    ["0-6 months of experience", 0],
    ["1-2 years and 3+ years", 3],
    ["Freshers welcome but 2+ years required", 2],
    ["Backend Developer Intern", null],
    ["Experience not specified", null]
];

let passed = 0;

console.log("\nEXPERIENCE DETECTION TESTS\n");

for (const [description, expected] of tests) {

    const result = detectExperience({
        description: description
    });

    assert.equal(
        result.min,
        expected,
        description
    );

    passed++;

    console.log("PASS:", description);
}

const seniorityTests = [
    ["Software Engineer - II", "Experienced"],
    ["Software Development Engineer in Test 2", "Experienced"],
    ["Software Engineer 1", "Entry-level"],
    ["Backend Engineer - Fresh Grad", "Entry-level"],
    ["Senior Frontend Developer", "Senior"],
    ["Backend Developer Intern", "Entry-level"],
    ["Software Engineer", "Unknown"]
];

console.log("\nSENIORITY DETECTION TESTS\n");

for (const [title, expected] of seniorityTests) {

    assert.equal(
        detectSeniority(title),
        expected,
        title
    );

    passed++;

    console.log("PASS:", title);
}

console.log("\n========== FINAL RESULT ==========");

console.log("Tests passed:", passed + "/22");
console.log("Database writes: 0");
console.log("Gemini requests: 0");
console.log("Emails sent: 0");
console.log("==================================");