function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function getErrorStatus(error) {

    const candidates = [
        error.status,
        error.statusCode,
        error.code,
        error.response && error.response.status
    ];

    for (const value of candidates) {

        const status = Number(value);

        if (
            Number.isInteger(status) &&
            status >= 400 &&
            status <= 599
        ) {
            return status;
        }
    }

    const message = String(error.message || "");

    const match = message.match(
        /\b(400|401|403|404|408|429|500|502|503|504)\b/
    );

    return match ? Number(match[1]) : 0;
}

function classifyGeminiError(error) {

    const status = getErrorStatus(error);

    const message = String(error.message || "");

    if (
        message.includes("Daily AI matching limit reached")
    ) {
        return "DAILY_LIMIT";
    }

    if (status === 429) {
        return "RATE_LIMIT";
    }

    if ([408, 500, 502, 503, 504].includes(status)) {
        return "TEMPORARY_UNAVAILABLE";
    }

    if ([401, 403].includes(status)) {
        return "AUTHORIZATION_ERROR";
    }

    if (status === 404) {
        return "MODEL_OR_RESOURCE_NOT_FOUND";
    }

    if (status === 400) {
        return "INVALID_REQUEST";
    }

    if (
        message.includes("Insufficient job description") ||
        message.includes("Job already has an application") ||
        message.includes("Job is inactive") ||
        message.includes("Rejected jobs are excluded") ||
        message === "Job not found"
    ) {
        return "JOB_NOT_ELIGIBLE";
    }

    if (
        error instanceof SyntaxError ||
        message.startsWith("Invalid AI") ||
        message === "Invalid match reason" ||
        message === "Invalid confidence"
    ) {
        return "INVALID_AI_RESPONSE";
    }

    return "UNKNOWN_ERROR";
}

async function generateWithRetry(
    operation,
    reserveRequest,
    maxRetries = 2
) {

    for (
        let attempt = 0; attempt <= maxRetries; attempt++
    ) {

        // Every attempt consumes our internal daily budget.
        await reserveRequest();

        try {

            return await operation();

        } catch (error) {

            const status = getErrorStatus(error);

            const category = classifyGeminiError(error);

            console.warn(
                "Gemini request failed:",
                JSON.stringify({
                    status: status || "Unknown",
                    category: category,
                    attempt: attempt + 1,
                    maximum_attempts: maxRetries + 1
                })
            );

            // Do not repeatedly consume quota on HTTP 429.
            if (category === "RATE_LIMIT") {
                throw error;
            }

            if (
                category !== "TEMPORARY_UNAVAILABLE" ||
                attempt === maxRetries
            ) {
                throw error;
            }

            const delay =
                15000 * Math.pow(2, attempt);

            console.warn(
                "Retrying Gemini in " +
                delay / 1000 +
                " seconds..."
            );

            await sleep(delay);
        }
    }
}

module.exports = {
    generateWithRetry,
    getErrorStatus,
    classifyGeminiError
};