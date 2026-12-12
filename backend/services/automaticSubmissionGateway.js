const {
    getAutomationSettings
} = require("./automationSettingsService");

const {
    runAutomaticApplications
} = require("./automaticApplicationService");

const {
    assertAutomationLock
} = require("../utils/automationLock");

async function executeAutomaticSubmission(
    userId,
    lock,
    pipelineErrors = []
) {

    const skipped = function(reason) {

        return {
            success: true,
            skipped: true,
            reason: reason,
            sent: 0
        };
    };

    if (process.env.EMAIL_SEND_ENABLED !== "true") {

        return skipped("Live email sending disabled");
    }

    if (
        process.env.AUTOMATIC_APPLICATION_ENABLED !==
        "true"
    ) {

        return skipped("Automatic submission disabled");
    }

    if (pipelineErrors.length > 0) {

        return skipped("Earlier pipeline stages failed");
    }

    const settings =
        await getAutomationSettings(userId);

    if (!settings) {
        throw new Error("Automation settings missing");
    }

    if (
        Number(settings.automation_enabled) !== 1 ||
        Number(settings.auto_email_apply) !== 1 ||
        Number(settings.dry_run) !== 0
    ) {

        return skipped("Live application settings disabled");
    }

    const limit =
        Number(settings.daily_application_limit);

    const score =
        Number(settings.minimum_match_score);

    if (!Number.isInteger(limit) ||
        limit < 1 ||
        limit > 20 ||
        !Number.isInteger(score) ||
        score < 75 ||
        score > 100
    ) {

        throw new Error("Unsafe automation settings");
    }

    await assertAutomationLock(lock);

    return await runAutomaticApplications(
    userId,
    function() {
        return assertAutomationLock(lock);
    }
);
}

module.exports = {
    executeAutomaticSubmission
};
