const assert = require("node:assert/strict");

const {
    enrichJob,
    detectRole
} = require("./utils/jobAttributes");
const sampleJobs = [

    {
        title: "Full Stack Developer Intern (Freshers)",
        company: "Inspot IT",
        location: "India (Remote)"
    },

    {
        title: "Software Engineer - ReactJS FullStack",
        company: "Brevo",
        location: "Noida (Hybrid)"
    },

    {
        title: "Backend Lead Software Engineer",
        company: "Agoda",
        location: "Gurgaon, India"
    },

    {
        title: "Software Development Engineer",
        company: "Foxit",
        location: "Noida",
        description: "Looking for 3–5 years of experience."
    },

    {
        title: "Backend Engineer – GTM Engineering (Fresh grad, India)",
        company: "Secfix",
        location: "Remote - India",
        job_type: "Full-time"
    },

    {
        title: "Frontend Engineer - Internship",
        company: "Certa",
        location: "India",
        job_type: "Full-time"
    },

    {
        title: "Software Engineer",
        company: "Example Company",
        location: "United States",
        workplace_type: "Remote",
        country: "United States",
        description: "Requires 2+ years of experience."
    }

];


console.log("Testing job attribute extraction...\n");


const jobs = sampleJobs.map(enrichJob);


console.table(

    jobs.map(job => ({

        company: job.company,

        role: job.detected_role,

        job_type: job.job_type,

        workplace: job.workplace_type,

        seniority: job.seniority,

        country: job.country,

        delhi_ncr: job.is_delhi_ncr,

        min_exp: job.min_experience,

        max_exp: job.max_experience

    }))

);


// Validation tests

assert.equal(
    jobs[0].detected_role,
    "Full Stack Developer"
);

assert.equal(
    jobs[0].job_type,
    "Internship"
);

assert.equal(
    jobs[0].workplace_type,
    "Remote"
);

assert.equal(
    jobs[0].seniority,
    "Entry-level"
);

assert.equal(
    jobs[1].is_delhi_ncr,
    true
);

assert.equal(
    jobs[1].workplace_type,
    "Hybrid"
);

assert.equal(
    jobs[2].seniority,
    "Senior"
);

assert.equal(
    jobs[3].min_experience,
    3
);

assert.equal(
    jobs[3].max_experience,
    5
);

assert.equal(
    jobs[4].seniority,
    "Entry-level"
);

assert.equal(
    jobs[5].job_type,
    "Internship"
);

assert.equal(
    jobs[6].min_experience,
    2
);

assert.equal(
    jobs[6].country,
    "United States"
);

assert.equal(
    jobs[0].min_experience,
    null
);

// Additional role detection tests

assert.equal(
    detectRole("Web Application Developer Intern"),
    "Web Developer"
);

assert.equal(
    detectRole("Application Developer"),
    "Software Developer"
);

assert.equal(
    detectRole("Application Engineer"),
    "Software Developer"
);

assert.equal(
    detectRole("Web Application Engineer"),
    "Web Developer"
);

assert.equal(
    detectRole("Web Developer"),
    "Web Developer"
);

console.log("Extended role detection: PASSED");

console.log("\n--- VALIDATION TESTS ---");

console.log("Role detection: PASSED");

console.log("Employment type detection: PASSED");

console.log("Workplace detection: PASSED");

console.log("Seniority detection: PASSED");

console.log("Location detection: PASSED");

console.log("Experience extraction: PASSED");

console.log("Unknown experience handling: PASSED");

console.log("\nJob attribute extraction test completed!");