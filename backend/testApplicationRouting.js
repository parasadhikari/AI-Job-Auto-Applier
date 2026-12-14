require("dotenv").config();

const assert = require("node:assert/strict");
const db = require("./config/db");

const {
    classifyApplicationRoute,
    getApplicationRoutes
} = require("./services/applicationRoutingService");

const baseJob = {
    id: 1,
    title: "Frontend Developer",
    company: "Test Company",
    location: "Delhi NCR",
    source: "Company Website",
    job_url: "https://jobs.lever.co/example/test",
    is_active: 1,
    availability_fresh: 1,
    ai_match_fresh: 1,
    filter_status: "Matched",
    match_score: 85,
    confidence: "High",
    recommendation: "Recommended",
    resume_path: "uploads/resumes/test.pdf",
    application_id: null,
    email_application_allowed: 0
};

const invitation = {
    email: "careers@example.com",
    evidence: "Send your resume to careers@example.com"
};

const emailJob = {
    ...baseJob,
    hr_email: invitation.email,
    recipient_email: invitation.email,
    email_verification_url: baseJob.job_url,
    email_verification_evidence: JSON.stringify([
        invitation
    ]),
    email_application_allowed: 1,
    email_verification_fresh: 1,
    draft_status: "Approved"
};

const tests = [{
        name: "Suitable portal job",
        job: baseJob,
        expected: "PORTAL_MANUAL"
    },
    {
        name: "Existing application",
        job: {
            ...baseJob,
            application_id: 10
        },
        expected: "BLOCKED"
    },
    {
        name: "Inactive vacancy",
        job: {
            ...baseJob,
            is_active: 0
        },
        expected: "BLOCKED"
    },
    {
        name: "Rejected eligibility",
        job: {
            ...baseJob,
            filter_status: "Rejected"
        },
        expected: "BLOCKED"
    },
    {
        name: "Expired vacancy verification",
        job: {
            ...baseJob,
            availability_fresh: 0
        },
        expected: "REVIEW_REQUIRED"
    },
    {
        name: "Expired AI match",
        job: {
            ...baseJob,
            ai_match_fresh: 0
        },
        expected: "REVIEW_REQUIRED"
    },
    {
        name: "Insufficient matching score",
        job: {
            ...baseJob,
            match_score: 60
        },
        expected: "REVIEW_REQUIRED"
    },
    {
        name: "Email ready for safety checks",
        job: emailJob,
        expected: "EMAIL_READY"
    },
    {
        name: "Unapproved email recipient",
        job: {
            ...emailJob,
            email_application_allowed: 0
        },
        expected: "EMAIL_APPROVAL_REQUIRED"
    },
    {
        name: "Unapproved email draft",
        job: {
            ...emailJob,
            draft_status: "Draft"
        },
        expected: "EMAIL_APPROVAL_REQUIRED"
    },
    {
        name: "Invalid application URL",
        job: {
            ...baseJob,
            job_url: "http://example.com"
        },
        expected: "BLOCKED"
    },
    {
        name: "Email address without invitation",
        job: {
            ...baseJob,
            hr_email: "careers@example.com"
        },
        expected: "PORTAL_MANUAL"
    },
    {
        name: "Missing resume",
        job: {
            ...baseJob,
            resume_path: null
        },
        expected: "REVIEW_REQUIRED"
    },
    {
        name: "Recipient mismatch",
        job: {
            ...emailJob,
            recipient_email: "other@example.com"
        },
        expected: "EMAIL_APPROVAL_REQUIRED"
    }
];

async function main() {

    console.log("\nAPPLICATION ROUTING TESTS\n");

    for (const test of tests) {

        const result = classifyApplicationRoute(
            test.job,
            75
        );

        assert.equal(
            result.route,
            test.expected,
            test.name
        );

        assert.equal(
            result.automatic_submission_allowed,
            false
        );

        console.log("PASS:", test.name);
    }

    console.log(
        "\nUnit tests passed:",
        tests.length + "/" + tests.length
    );

    console.log("\nChecking database jobs...\n");

    const result = await getApplicationRoutes(1, 500);

    console.table(result.summary);

    const actionable = result.routes.filter(
        item => [
            "EMAIL_READY",
            "EMAIL_APPROVAL_REQUIRED",
            "PORTAL_MANUAL"
        ].includes(item.route)
    );

    console.log("\nACTIONABLE JOBS\n");

    console.table(
        actionable.map(function(item) {
            return {
                id: item.job_id,
                company: item.company,
                title: item.title,
                score: item.match_score,
                route: item.route
            };
        })
    );

    console.log("\nREVIEW REASONS\n");

    const reasons = {};

    for (const item of result.routes) {

        if (item.route === "REVIEW_REQUIRED") {

            for (const reason of item.reasons) {
                reasons[reason] =
                    (reasons[reason] || 0) + 1;
            }
        }
    }

    console.table(reasons);

    console.log("\n========== FINAL RESULT ==========");
    console.log("Unit tests:", tests.length + "/" + tests.length);
    console.log("Jobs checked:", result.summary.total);
    console.log("Actionable jobs:", actionable.length);
    console.log("Database writes: 0");
    console.log("Gemini requests: 0");
    console.log("Emails sent: 0");
    console.log("Portal submissions: 0");
    console.log("==================================");
}

main()
    .catch(function(error) {
        console.error("TEST FAILED:", error.message);
        process.exitCode = 1;
    })
    .finally(async function() {
        await db.end();
    });