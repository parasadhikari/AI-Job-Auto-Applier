const cron = require("node-cron");

const {
    runAutomation
} = require("./automationPipelineService");


let scheduledTask = null;


function startScheduler() {

    if (scheduledTask) {
        return scheduledTask;
    }

    scheduledTask = cron.schedule(

        "0 9 * * *",

        async() => {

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
                    error.message
                );
            }
        },

        {
            timezone: "Asia/Kolkata",
            noOverlap: true
        }
    );

    console.log(
        "Scheduler initialized: Daily at 9:00 AM IST"
    );

    return scheduledTask;
}


module.exports = {
    startScheduler
};