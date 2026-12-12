require("dotenv").config();

const assert = require("node:assert/strict");

const db = require("./config/db");

const {
    extractRecruitmentEmails,
    scanRecruitmentEmails
} = require("./services/emailVerificationService");


async function test() {

    try {

        console.log("\nTesting email extraction...\n");

        const samples = [{
                name: "Valid recruitment instruction",
                text: "Send your resume to careers@example.com",
                expected: 1
            },
            {
                name: "Valid CV submission",
                text: "Submit your CV to hr@example.com",
                expected: 1
            },
            {
                name: "Support email",
                text: "Contact support@example.com for help",
                expected: 0
            },
            {
                name: "Prohibited email application",
                text: "Do not send your resume to hr@example.com",
                expected: 0
            },
            {
                name: "No-reply email",
                text: "Send your resume to noreply@example.com",
                expected: 0
            },
            {
                name: "Unrelated company email",
                text: "Company contact: info@example.com",
                expected: 0
            },
            {
                name: "HTML job description",
                text: "<p>Send your resume to jobs@example.com</p>",
                expected: 1
            },
            {
                name: "Duplicate email",
                text: "Send your resume to hr@example.com or hr@example.com",
                expected: 1
            }
        ];

        for (const sample of samples) {

            const result =
                extractRecruitmentEmails(sample.text);

            assert.equal(
                result.length,
                sample.expected,
                sample.name
            );

            console.log("PASS:", sample.name);
        }

        console.log(
            "\nScanning actual database jobs...\n"
        );

        const result =
            await scanRecruitmentEmails(1);

        console.log(
            JSON.stringify(result, null, 2)
        );

        console.log("\nAll tests passed.");

    } catch (error) {

        console.error(
            "Test failed:",
            error.message
        );

        process.exitCode = 1;

    } finally {

        await db.end();
    }
}

test();