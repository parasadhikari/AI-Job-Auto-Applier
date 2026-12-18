const assert = require("node:assert/strict");

const {
    detectExperience
} = require("./utils/jobAttributes");

const cases = [
    ["0-1 years of experience", 0],
    ["0 to 2 years of experience", 0],
    ["1-2 years of experience", 1],
    ["2-4 years of experience", 2],
    ["Freshers are welcome", 0],
    ["No prior experience required", 0],
    ["Minimum 3 years of experience", 3],
    ["2+ years of experience", 2],
    ["Knowledge of React and Node.js", null],
    ["0-1 years of experience; minimum 3 years of experience in Java", 3],
    ["6-12 months of experience", 0.5]
];

let passed = 0;

for (const item of cases) {

    const result = detectExperience({
        title: "Software Developer",
        description: item[0]
    });

    assert.equal(
        result.min,
        item[1],
        item[0]
    );

    passed++;

    console.log(
        "PASS:",
        item[0],
        "=>",
        result.min
    );
}

console.log("\nAll " + passed + " tests passed.");
console.log("Gemini requests: 0");
console.log("Database writes: 0");
console.log("Applications submitted: 0");
