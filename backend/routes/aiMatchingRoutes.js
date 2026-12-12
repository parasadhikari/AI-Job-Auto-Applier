const express = require("express");

const router = express.Router();

const {
    analyzeJobs,
    getAiMatches,
    getAiStats
} = require("../controllers/aiMatchingController");

router.get("/stats", getAiStats);

router.get("/matches", getAiMatches);

router.post("/analyze", analyzeJobs);

module.exports = router;