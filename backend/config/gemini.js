require("dotenv").config();

const { GoogleGenAI } = require("@google/genai");

let client = null;

function getGeminiClient() {
    if (!process.env.GEMINI_API_KEY) {
        throw new Error("GEMINI_API_KEY is missing");
    }

    if (!client) {
        client = new GoogleGenAI({
            apiKey: process.env.GEMINI_API_KEY
        });
    }

    return client;
}

module.exports = {
    getGeminiClient
};