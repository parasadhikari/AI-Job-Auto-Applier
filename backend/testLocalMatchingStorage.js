require("dotenv").config();

const db = require("./config/db");

const {
    runAndSaveLocalMatching
} = require(
    "./services/localMatchingStorageService"
);

const {
    checkApplicationSafety
} = require(
    "./services/applicationSafetyService"
);


async function test() {

    try {

        const result =
            await runAndSaveLocalMatching(
                1,
                100
            );

        console.log("\nLOCAL MATCHING STORAGE");

        console.log(
            "Jobs screened:",
            result.jobs_screened
        );

        console.log(
            "Jobs saved:",
            result.jobs_saved
        );

        console.log(
            "Gemini requests:",
            result.gemini_requests_used
        );


        const [drafts] = await db.execute(
            `SELECT id
             FROM application_email_drafts
             WHERE user_id = 1`
        );


        console.log("\nAPPLICATION SAFETY");

        for (const draft of drafts) {

            const safety =
                await checkApplicationSafety(
                    1,
                    draft.id
                );

            console.log({

                draft_id: safety.draft_id,

                company: safety.company,

                eligible: safety.eligible,

                blockers: safety.blockers

            });
        }


        console.log(
            "\nStorage and safety checks completed."
        );

    } catch (error) {

        console.error(error.message);

        process.exitCode = 1;

    } finally {

        await db.end();
    }
}

test();