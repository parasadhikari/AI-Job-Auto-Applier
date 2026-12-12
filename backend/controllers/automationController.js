const {
    getAutomationSettings,
    updateAutomationSettings
} = require("../services/automationSettingsService");

const {
    runAutomation,
    getAutomationHistory
} = require("../services/automationPipelineService");
async function getSettings(req, res) {

    try {

        const settings = await getAutomationSettings(1);

        res.json({
            success: true,
            settings
        });

    } catch (error) {

        console.error(error.message);

        res.status(500).json({
            success: false,
            message: "Unable to load automation settings"
        });
    }
}


async function updateSettings(req, res) {

    try {

        const settings = await updateAutomationSettings(
            1,
            req.body
        );

        res.json({
            success: true,
            settings
        });

    } catch (error) {

        console.error(error.message);

        res.status(
            error.message === "Invalid automation settings" ?
            400 :
            500
        ).json({
            success: false,
            message: "Unable to update automation settings"
        });
    }
}

async function runNow(req, res) {

    if (!req.body || req.body.confirm !== true) {

        return res.status(400).json({
            success: false,
            message: "Confirmation required"
        });
    }

    try {

        const result = await runAutomation(
            1,
            "Manual"
        );

        return res.json(result);

    } catch (error) {

        console.error("AUTOMATION ERROR:", error);

        return res.status(500).json({
            success: false,
            message: "Automation execution failed"
        });
    }
}


async function getHistory(req, res) {

    try {

        const history =
            await getAutomationHistory(1);

        return res.json({
            success: true,
            history
        });

    } catch (error) {

        console.error(error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to load automation history"
        });
    }
}


module.exports = {
    getSettings,
    updateSettings,
    runNow,
    getHistory
};