const express = require("express");

const router = express.Router();

const {
    listApplications,
    applicationStats,
    recordManual,
    changeStatus
} = require("../controllers/applicationController");


router.get("/stats", applicationStats);

router.get("/", listApplications);

router.post("/manual", recordManual);

router.patch("/:id/status", changeStatus);


module.exports = router;