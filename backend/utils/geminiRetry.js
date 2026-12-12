function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function isRetryableError(error) {

    const status = Number(
        error.status || error.code || 0
    );

    if ([429, 500, 502, 503, 504].includes(status)) {
        return true;
    }

    const message = String(error.message || "");

    return /\b(429|500|502|503|504)\b/.test(message);
}

async function generateWithRetry(
    operation,
    reserveRequest,
    maxRetries = 2
) {

    for (
        let attempt = 0; attempt <= maxRetries; attempt++
    ) {

        // Every attempt counts towards the daily budget.
        await reserveRequest();

        try {

            return await operation();

        } catch (error) {

            if (!isRetryableError(error) ||
                attempt === maxRetries
            ) {
                throw error;
            }

            const delay =
                10000 * Math.pow(2, attempt);

            console.warn(
                `Gemini temporarily unavailable. ` +
                `Retrying in ${delay / 1000} seconds...`
            );

            await sleep(delay);
        }
    }
}

module.exports = {
    generateWithRetry
};