const cron = require("node-cron");

const {
    runAutomation
} = require("./automationPipelineService");

let scheduledTask = null;

function startScheduler() {

    const enabled =
        process.env.LOCAL_SCHEDULER_ENABLED === "true";

    if (!enabled) {

        console.log(
            "Local scheduler disabled. GitHub Actions manages scheduled automation."
        );

        return null;
    }

    if (scheduledTask) {
        return scheduledTask;
    }

    scheduledTask = cron.schedule(

        "0 9 * * *",

        async function() {

            console.log(
                "Scheduled automation started:",
                new Date().toISOString()
            );

            try {

                const result = await runAutomation(
                    1,
                    "Scheduled"
                );

                console.log(
                    "Scheduled automation result:",
                    result
                );

            } catch (error) {

                console.error(
                    "Scheduled automation failed:",
                    error.code || error.name
                );
            }
        },

        {
            timezone: "Asia/Kolkata",
            noOverlap: true
        }
    );

    console.log(
        "Local scheduler initialized: Daily at 9 AM IST"
    );

    return scheduledTask;
}

module.exports = {
    startScheduler
};