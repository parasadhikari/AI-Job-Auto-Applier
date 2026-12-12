const {
    preparePortalApplication
} = require(
    "../services/portalAutomation/portalApplicationService"
);


async function prepareApplication(req, res) {

    const jobId = Number(req.params.jobId);

    if (!Number.isInteger(jobId) || jobId < 1) {

        return res.status(400).json({
            success: false,
            message: "Invalid job ID"
        });
    }

    try {

        const result = await preparePortalApplication(
            1,
            jobId
        );

        return res.json({
            success: true,
            result: result
        });

    } catch (error) {

        console.error(error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to prepare portal application"
        });
    }
}


module.exports = {
    prepareApplication
};