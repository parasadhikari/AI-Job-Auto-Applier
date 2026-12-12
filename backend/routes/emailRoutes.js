const express = require("express");

const router = express.Router();

const {
    generateEmail,
    getEmailDrafts,
    updateEmailDraft,
    approveEmailDraft,
    getApplicationSafety,
    submitEmailApplication
} = require("../controllers/emailController");

router.post("/generate", generateEmail);

router.get("/drafts", getEmailDrafts);

router.put("/drafts/:id", updateEmailDraft);

router.post("/drafts/:id/approve", approveEmailDraft);

router.get("/drafts/:id/safety", getApplicationSafety);

router.post("/drafts/:id/submit", submitEmailApplication);

module.exports = router;