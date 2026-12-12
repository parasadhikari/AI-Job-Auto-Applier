require("dotenv").config();

const assert = require("node:assert/strict");

const db = require("./config/db");

const {
    findExplicitInvitation,
    reviewRecruitmentRecipients
} = require("./services/recruitmentApprovalService");

const {
    synchronizeDraftRecipients
} = require("./services/draftRecipientService");


async function test() {

    try {

        const cases = [

            {
                text: "Please send your resume to careers@example.com",
                expected: "careers@example.com"
            },

            {
                text: "Submit your CV to hiring@example.com",
                expected: "hiring@example.com"
            },

            {
                text: "Contact support@example.com for assistance",
                expected: null
            },

            {
                text: "Do not send your resume to careers@example.com",
                expected: null
            },

            {
                text: "Send your resume to careers@example.com. Apply only through our portal.",
                expected: null
            },

            {
                text: "Send your resume to support@example.com",
                expected: null
            },

            {
                text: "Send your resume to jobs@example.com or send your CV to hr@example.com",
                expected: null
            },

            {
                text: "Send your resume to no-reply@example.com",
                expected: null
            }

        ];


        for (const item of cases) {

            const result =
                findExplicitInvitation(item.text);

            assert.equal(

                result ? result.email : null,

                item.expected

            );
        }


        console.log(
            "All 8 recruitment verification unit tests passed."
        );


        console.log(
            "\nChecking official vacancies..."
        );


        const verification =
            await reviewRecruitmentRecipients(
                1,
                50
            );


        console.log(
            JSON.stringify(
                verification,
                null,
                2
            )
        );


        console.log(
            "\nSynchronizing draft recipients..."
        );


        const synchronization =
            await synchronizeDraftRecipients(1);


        console.log(synchronization);


        console.log(
            "\nRecruitment verification checks completed."
        );

        if (verification.failed > 0) {
            process.exitCode = 1;
        }

    } catch (error) {

        console.error(error.message);

        process.exitCode = 1;

    } finally {

        await db.end();
    }
}

test();