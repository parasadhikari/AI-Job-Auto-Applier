const express = require("express");

const router = express.Router();

const profileController = require(
    "../controllers/profileController"
);

const upload = require("../middleware/upload");

// Protect shared cloud resume reference

function allowResumeUpload(req, res, next) {

    if (process.env.NODE_ENV === "production") {

        return res.status(403).json({
            success: false,
            message: "Cloud resume uploads are temporarily disabled. The automation uses the configured resume."
        });
    }

    if (process.env.DB_MODE === "cloud") {

        return res.status(403).json({
            success: false,
            message: "Resume replacement requires synchronization with GitHub Actions."
        });
    }

    next();
}

// Profile

router.get(
    "/",
    profileController.getProfile
);

router.post(
    "/",
    profileController.saveProfile
);

// Resume

router.post(
    "/resume",
    allowResumeUpload,
    upload.single("resume"),
    profileController.uploadResume
);

// Job preferences

router.get(
    "/preferences",
    profileController.getPreferences
);

router.post(
    "/preferences",
    profileController.savePreferences
);

module.exports = router;