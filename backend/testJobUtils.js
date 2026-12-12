const assert = require("node:assert/strict");

const {
    normalizeJob
} = require("./utils/jobUtils");


const sampleJobs = [

    {
        title: "  Full Stack Developer  ",
        company: "Example Technologies",
        location: "Noida",
        source: "LinkedIn",
        job_url: "https://www.linkedin.com/jobs/view/123456/?trk=email"
    },

    {
        title: "Backend Developer",
        company: "Example Software",
        location: "Gurugram",
        source: "Indeed",
        job_url: "https://in.indeed.com/viewjob?jk=abc123&utm_source=email"
    },

    {
        title: "Software Engineer",
        company: "Example Company",
        location: "Remote - India",
        source: "Company Website",
        job_url: "https://jobs.example.com/software-engineer",
        description: "Looking for a   fresher software developer.",
        job_type: "FullTime",
        workplace_type: "remote",
        country: "IN",
        posted_at: "2026-12-06T10:30:00.000Z"
    }

];


console.log("Testing job standardization...\n");


const normalizedJobs = sampleJobs
    .map(normalizeJob)
    .filter(Boolean);


console.log("--- STANDARDIZED JOBS ---\n");

console.dir(normalizedJobs, {
    depth: null
});


console.log("\n--- DUPLICATE KEY TEST ---");

const firstJob = normalizeJob(sampleJobs[0]);

const duplicateJob = normalizeJob({

    ...sampleJobs[0],

    job_url: "https://www.linkedin.com/jobs/view/123456/?utm_source=test"

});


assert.equal(
    firstJob.job_key,
    duplicateJob.job_key
);

assert.equal(normalizedJobs.length, 3);

assert.equal(
    normalizedJobs[2].job_type,
    "Full-time"
);

assert.equal(
    normalizedJobs[2].country,
    "India"
);

assert.equal(
    normalizedJobs[2].workplace_type,
    "Remote"
);

assert.equal(
    normalizedJobs[2].posted_at,
    "2026-12-06 10:30:00"
);

assert.equal(
    normalizedJobs[0].job_key.length,
    64
);

assert.equal(
    normalizeJob({ title: "Invalid job" }),
    null
);


console.log("Duplicate key test: PASSED");

console.log("Standardization assertions: PASSED");

console.log(
    "\nTotal normalized jobs:",
    normalizedJobs.length
);

console.log(
    "\nJob standardization test completed!"
);