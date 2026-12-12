const express = require("express");

const router = express.Router();

const {
    getSettings,
    updateSettings,
    runNow,
    getHistory
} = require("../controllers/automationController");

router.get("/settings", getSettings);

router.put("/settings", updateSettings);

router.post("/run", runNow);

router.get("/history", getHistory);

module.exports = router;