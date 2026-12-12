const express = require("express");

const router = express.Router();

const {

    getJobs,

    getJobStats,

    getJobDetails

} = require("../controllers/jobController");

const {
    discoverJobs
} = require("../controllers/discoveryController");

// Retrieve dashboard statistics
router.get("/stats", getJobStats);


// Retrieve all jobs
router.get("/", getJobs);


// Retrieve individual job details
router.get("/:id", getJobDetails);

router.post("/discover", discoverJobs);

module.exports = router;