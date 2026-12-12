require("dotenv").config();

const db = require("./config/db");

const {
    verifyRecruitmentEmails
} = require(
    "./services/officialEmailVerificationService"
);


async function test() {

    try {

        console.log(
            "\nChecking official recruitment emails...\n"
        );

        const result =
            await verifyRecruitmentEmails(1, 50);

        console.log(
            JSON.stringify(result, null, 2)
        );

        if (result.failed > 0) {

            console.log(
                "\nSome verification requests failed."
            );

            process.exitCode = 1;

        } else {

            console.log(
                "\nOfficial email scan completed."
            );
        }

    } catch (error) {

        console.error(error.message);

        process.exitCode = 1;

    } finally {

        await db.end();
    }
}

test();