const {
    getApplications,
    getApplicationStats,
    recordManualApplication,
    updateApplicationStatus
} = require("../services/applicationTrackingService");


async function listApplications(req, res) {

    try {

        const applications = await getApplications(1);

        res.json({
            success: true,
            applications
        });

    } catch (error) {

        console.error(error.message);

        res.status(500).json({
            success: false,
            message: "Unable to load applications"
        });
    }
}


async function applicationStats(req, res) {

    try {

        const statistics = await getApplicationStats(1);

        res.json({
            success: true,
            statistics
        });

    } catch (error) {

        console.error(error.message);

        res.status(500).json({
            success: false,
            message: "Unable to load statistics"
        });
    }
}


async function recordManual(req, res) {

    const jobId = Number(req.body.job_id);

    if (!Number.isInteger(jobId) ||
        jobId < 1 ||
        req.body.confirm !== true
    ) {

        return res.status(400).json({
            success: false,
            message: "Valid job ID and confirmation required"
        });
    }

    try {

        const result = await recordManualApplication(
            1,
            jobId
        );

        res.status(result.success ? 201 : 409)
            .json(result);

    } catch (error) {

        console.error(error.message);

        res.status(500).json({
            success: false,
            message: "Unable to record application"
        });
    }
}


async function changeStatus(req, res) {

    const applicationId = Number(req.params.id);

    const status = req.body.status;

    if (!Number.isInteger(applicationId) ||
        applicationId < 1 ||
        typeof status !== "string"
    ) {

        return res.status(400).json({
            success: false,
            message: "Invalid application ID or status"
        });
    }

    try {

        const result = await updateApplicationStatus(
            1,
            applicationId,
            status
        );

        res.status(result.success ? 200 : 409)
            .json(result);

    } catch (error) {

        console.error(error.message);

        res.status(500).json({
            success: false,
            message: "Unable to update application"
        });
    }
}


module.exports = {
    listApplications,
    applicationStats,
    recordManual,
    changeStatus
};