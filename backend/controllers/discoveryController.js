const {
    runAndSaveJobPipeline
} = require("../services/jobStorageService");


let discoveryRunning = false;


async function discoverJobs(req, res) {

    if (discoveryRunning) {

        return res.status(409).json({

            success: false,

            message: "Job discovery is already running."

        });

    }


    discoveryRunning = true;


    try {

        console.log("Manual job discovery started...");


        const result = await runAndSaveJobPipeline();


        console.log("Manual job discovery completed.");


        return res.status(200).json({

            success: true,

            message: "Job discovery completed successfully.",

            result: result

        });


    } catch (error) {

        console.error("Job discovery error:", error);


        return res.status(500).json({

            success: false,

            message: "Job discovery failed. Please try again."

        });


    } finally {

        discoveryRunning = false;

    }

}


module.exports = {

    discoverJobs

};