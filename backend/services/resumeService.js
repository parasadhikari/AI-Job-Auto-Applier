const fs = require("fs/promises");
const path = require("path");

const { PDFParse } = require("pdf-parse");

async function extractResumeText(resumePath) {
    if (!resumePath) {
        throw new Error("Resume has not been uploaded");
    }

    const resumeDirectory = path.resolve(
        __dirname,
        "../uploads/resumes"
    );

    const fullPath = path.resolve(
        __dirname,
        "..",
        resumePath
    );

    if (!fullPath.startsWith(
            resumeDirectory + path.sep
        )) {
        throw new Error("Invalid resume path");
    }

    const buffer = await fs.readFile(fullPath);

    const parser = new PDFParse({
        data: buffer
    });

    try {
        const result = await parser.getText();

        const text = result.text
            .replace(/\s+/g, " ")
            .trim();

        if (!text) {
            throw new Error(
                "No readable text found in resume"
            );
        }

        return text;

    } finally {
        await parser.destroy();
    }
}

module.exports = {
    extractResumeText
};