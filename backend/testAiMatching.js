const db = require("./config/db");

const {
    runAiMatching
} = require("./services/aiMatchingPipeline");

async function testAiMatching() {

    try {

        console.log("Starting AI job matching...");

        const result = await runAiMatching(1, 3);

        console.log("\n--- AI MATCHING RESULTS ---");

        console.dir(result, {
            depth: null
        });

        console.log("\n--- SUMMARY ---");

        console.table({
            selected: result.selected,
            processed: result.processed,
            failed: result.failed
        });

        if (result.failed > 0) {
            process.exitCode = 1;
        }

    } catch (error) {

        console.error(
            "AI matching test failed:",
            error.message
        );

        process.exitCode = 1;

    } finally {

        await db.end();
    }
}

testAiMatching();