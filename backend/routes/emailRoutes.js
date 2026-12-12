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

const {
    getPendingInvitations,
    approveRecruitmentRecipient
} = require("../services/recipientApprovalService");

const {
    synchronizeDraftRecipients
} = require("../services/draftRecipientService");

router.get("/recruitment/pending", async function(req, res) {

    try {

        const userId = Number(req.user.userId);

        if (userId !== 1) {
            return res.sendStatus(403);
        }

        const invitations =
            await getPendingInvitations(userId);

        return res.json({
            success: true,
            invitations: invitations
        });

    } catch (error) {

        console.error(error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to load recruitment invitations"
        });
    }
});

router.post(
    "/recruitment/:id/approve",
    async function(req, res) {

        const userId = Number(req.user.userId);
        const jobId = Number(req.params.id);

        if (userId !== 1) {
            return res.sendStatus(403);
        }

        if (!Number.isInteger(jobId) ||
            jobId < 1 ||
            !req.body ||
            req.body.confirm !== true ||
            typeof req.body.email !== "string"
        ) {

            return res.status(400).json({
                success: false,
                message: "Invalid approval request"
            });
        }

        try {

            const result =
                await approveRecruitmentRecipient(
                    userId,
                    jobId,
                    req.body.email.trim().toLowerCase()
                );

            await synchronizeDraftRecipients(userId);

            return res.json(result);

        } catch (error) {

            console.error(error.message);

            return res.status(409).json({
                success: false,
                message: "Approval could not be completed. Refresh and verify the invitation."
            });
        }
    }
);

router.post("/generate", generateEmail);
router.get("/drafts", getEmailDrafts);
router.put("/drafts/:id", updateEmailDraft);
router.post("/drafts/:id/approve", approveEmailDraft);
router.get("/drafts/:id/safety", getApplicationSafety);
router.post("/drafts/:id/submit", submitEmailApplication);

module.exports = router;