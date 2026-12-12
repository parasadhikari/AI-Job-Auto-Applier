const {
    getGeminiClient
} = require("./config/gemini");

async function testGemini() {
    try {
        const ai = getGeminiClient();

        console.log("Connecting to Gemini API...");

        const models = await ai.models.list();

        console.log("\nAvailable Gemini models:\n");

        for await (const model of models) {
            console.log(model.name);
        }

        console.log("\nGemini connection successful!");

    } catch (error) {
        console.error("Gemini connection failed:");
        console.error(error.message);
        process.exitCode = 1;
    }
}

testGemini();