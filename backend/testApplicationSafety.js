require("dotenv").config();

process.env.EMAIL_SEND_ENABLED = "false";
process.env.EMAIL_DAILY_SEND_LIMIT = "20";

const assert = require("node:assert/strict");

const db = require("./config/db");

const {
    checkApplicationSafety
} = require("./services/applicationSafetyService");

// Simulated eligible application.
// No real database records are modified.

const validDraft = {
    id: 999999,
    job_id: 999999,
    title: "Software Developer",
    company: "Test Company",
    status: "Approved",

    recipient_email: "careers@example.com",
    hr_email: "careers@example.com",

    email_application_allowed: 1,
    is_active: 1,

    email_verification_url: "https://example.com/careers",

    email_verification_evidence: "Simulated recruitment invitation",

    availability_fresh: 1,
    email_verification_fresh: 1,
    ai_match_fresh: 1,

    resume_path: "uploads/resumes/test.pdf",

    filter_status: "Matched",
    match_score: 90,
    recommendation: "Recommended",
    confidence: "High",

    dry_run: 1,
    automation_enabled: 1,
    auto_email_apply: 1,

    daily_application_limit: 20,
    minimum_match_score: 75
};

function createExecutor(
    changes = {},
    existingApplication = false,
    dailyUsed = 0
) {

    return {

        async execute(sql) {

            if (
                sql.includes(
                    "FROM application_email_drafts d"
                )
            ) {

                return [
                    [{
                        ...validDraft,
                        ...changes
                    }]
                ];
            }

            if (sql.includes("FROM applications")) {

                return [
                    existingApplication ?
                    [{ id: 1, status: "Applied" }] :
                    []
                ];
            }

            if (sql.includes("FROM email_usage_daily")) {

                return [
                    [{
                        total: dailyUsed
                    }]
                ];
            }

            throw new Error(
                "Unexpected SQL in safety test"
            );
        }
    };
}

async function main() {

    let passed = 0;

    try {

        console.log("==============================");
        console.log("APPLICATION SAFETY TESTS");
        console.log("==============================");

        const eligible = await checkApplicationSafety(
            1,
            999999,
            createExecutor()
        );

        assert.equal(eligible.eligible, true);
        assert.equal(eligible.blockers.length, 0);
        assert.equal(eligible.live_sending_enabled, false);

        console.log("PASS: Eligible application");

        passed++;

        const tests = [

            {
                name: "Unapproved draft",
                changes: { status: "Draft" }
            },

            {
                name: "Email application not permitted",
                changes: { email_application_allowed: 0 }
            },

            {
                name: "Invalid recipient",
                changes: { recipient_email: null }
            },

            {
                name: "Recipient mismatch",
                changes: {
                    recipient_email: "other@example.com"
                }
            },

            {
                name: "Missing recruitment evidence",
                changes: {
                    email_verification_evidence: null
                }
            },

            {
                name: "Expired email verification",
                changes: { email_verification_fresh: 0 }
            },

            {
                name: "Expired vacancy verification",
                changes: { availability_fresh: 0 }
            },

            {
                name: "Inactive vacancy",
                changes: { is_active: 0 }
            },

            {
                name: "Expired AI match",
                changes: { ai_match_fresh: 0 }
            },

            {
                name: "Missing AI match",
                changes: { ai_match_fresh: null }
            },

            {
                name: "Low matching score",
                changes: { match_score: 60 }
            },

            {
                name: "Low AI confidence",
                changes: { confidence: "Low" }
            },

            {
                name: "Job requires review",
                changes: { filter_status: "Review" }
            },

            {
                name: "Job not recommended",
                changes: {
                    recommendation: "Not Recommended"
                }
            },

            {
                name: "Missing resume",
                changes: { resume_path: null }
            },

            {
                name: "Duplicate application",
                existingApplication: true
            },

            {
                name: "Daily application limit reached",
                dailyUsed: 20
            },

            {
                name: "Invalid minimum score",
                changes: { minimum_match_score: 30 }
            },

            {
                name: "Invalid daily limit",
                changes: { daily_application_limit: 100 }
            }
        ];

        for (const test of tests) {

            const result = await checkApplicationSafety(
                1,
                999999,
                createExecutor(
                    test.changes || {},
                    test.existingApplication || false,
                    test.dailyUsed || 0
                )
            );

            assert.equal(
                result.eligible,
                false,
                test.name + " should be blocked"
            );

            assert.ok(result.blockers.length > 0);

            console.log("PASS:", test.name);

            passed++;
        }

        console.log("==============================");

        console.log(
            JSON.stringify({
                success: true,
                tests_passed: passed,
                tests_failed: 0,
                database_records_modified: 0,
                emails_sent: 0
            }, null, 2)
        );

    } catch (error) {

        console.error(
            "Safety test failed:",
            error.message
        );

        process.exitCode = 1;

    } finally {

        await db.end();
    }
}

main().catch(function() {

    console.error("Test shutdown failed");

    process.exitCode = 1;
});