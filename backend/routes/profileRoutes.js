const express = require("express");
const router = express.Router();

const profileController = require(
    "../controllers/profileController"
);

const upload = require("../middleware/upload");

// Profile
router.get("/", profileController.getProfile);

router.post("/", profileController.saveProfile);

// Resume
router.post(
    "/resume",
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