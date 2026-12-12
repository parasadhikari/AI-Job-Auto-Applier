require("dotenv").config();

const db = require("./config/db");

const {
    refreshAiRecommendations
} = require(
    "./services/aiRecommendationService"
);


async function test() {

    try {

        console.log(
            "\nRefreshing AI recommendations...\n"
        );

        const result =
            await refreshAiRecommendations(1);

        console.log(
            JSON.stringify(result, null, 2)
        );

        console.log(
            "\nRecommendation refresh completed."
        );

    } catch (error) {

        console.error(error.message);

        process.exitCode = 1;

    } finally {

        await db.end();
    }
}

test();