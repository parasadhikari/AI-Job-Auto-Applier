const express = require("express");

const router = express.Router();

const {
    getSettings,
    updateSettings,
    runNow,
    getHistory
} = require("../controllers/automationController");

function allowManualRun(req, res, next) {

    if (process.env.NODE_ENV === "production") {

        return res.status(403).json({
            success: false,
            message: "Run cloud automation through GitHub Actions."
        });
    }

    next();
}

router.get("/settings", getSettings);

router.put("/settings", updateSettings);

router.post("/run", allowManualRun, runNow);

router.get("/history", getHistory);

module.exports = router;