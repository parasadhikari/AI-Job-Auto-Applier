const db = require("../config/db");

const {
    generateApplicationEmail,
    validateEmailDraft
} = require("../services/emailGenerationService");

const {
    checkApplicationSafety
} = require("../services/applicationSafetyService");

const {
    submitApplication
} = require("../services/applicationSubmissionService");

let generationInProgress = false;


async function generateEmail(req, res) {

    const jobId = Number(req.body.job_id);

    const method = req.body.method || "AI";

    if (!Number.isInteger(jobId) ||
        jobId < 1 ||
        !["AI", "Template"].includes(method)
    ) {
        return res.status(400).json({
            success: false,
            message: "Invalid job ID or generation method"
        });
    }

    if (generationInProgress) {
        return res.status(409).json({
            success: false,
            message: "Email generation is already running"
        });
    }

    generationInProgress = true;

    try {

        const result =
            await generateApplicationEmail(
                1,
                jobId,
                method
            );

        return res.json({
            success: true,
            result: result
        });

    } catch (error) {

        console.error(
            "Email generation failed:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Unable to generate email. Check eligibility, API availability and request budget."
        });

    } finally {

        generationInProgress = false;
    }
}


async function getEmailDrafts(req, res) {

    try {

        const [rows] = await db.execute(
            `SELECT
                d.*,
                j.title,
                j.company,
                j.job_url,
                j.source,
                a.match_score
             FROM application_email_drafts d
             JOIN jobs j
                ON j.id = d.job_id
             LEFT JOIN job_ai_matches a
                ON a.job_id = d.job_id
                AND a.user_id = d.user_id
             WHERE d.user_id = ?
             ORDER BY d.created_at DESC`, [1]
        );

        return res.json({
            success: true,
            drafts: rows
        });

    } catch (error) {

        console.error(error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve drafts"
        });
    }
}


async function updateEmailDraft(req, res) {

    const draftId = Number(req.params.id);

    if (!Number.isInteger(draftId) ||
        draftId < 1
    ) {
        return res.status(400).json({
            success: false,
            message: "Invalid draft ID"
        });
    }

    let draft;

    try {

        draft = validateEmailDraft({
            subject: req.body.email_subject,
            body: req.body.email_body
        });

    } catch {

        return res.status(400).json({
            success: false,
            message: "Invalid email content"
        });
    }

    try {

        const [result] = await db.execute(
            `UPDATE application_email_drafts
             SET email_subject = ?,
                 email_body = ?,
                 status = 'Draft',
approved_at = NULL
             WHERE id = ?
                AND user_id = ?
            AND status != 'Sent'
AND NOT EXISTS (
    SELECT 1
    FROM applications a
    WHERE a.user_id = application_email_drafts.user_id
      AND a.job_id = application_email_drafts.job_id
      AND a.status IN ('Submitting', 'Applied')
)`, [
                draft.subject,
                draft.body,
                draftId,
                1
            ]
        );

        if (result.affectedRows === 0) {

            return res.status(404).json({
                success: false,
                message: "Editable draft not found"
            });
        }

        return res.json({
            success: true,
            message: "Draft updated successfully"
        });

    } catch (error) {

        console.error(error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to update draft"
        });
    }
}

async function approveEmailDraft(req, res) {

    const draftId = Number(req.params.id);

    if (!Number.isInteger(draftId) || draftId < 1) {

        return res.status(400).json({
            success: false,
            message: "Invalid draft ID"
        });
    }

    try {

        const [result] = await db.execute(
            `UPDATE application_email_drafts
             SET status = 'Approved',
                 approved_at = NOW()
             WHERE id = ?
                AND user_id = ?
                AND status = 'Draft'`, [draftId, 1]
        );

        if (result.affectedRows === 0) {

            return res.status(409).json({
                success: false,
                message: "Draft cannot be approved"
            });
        }

        return res.json({
            success: true,
            message: "Email content approved. Nothing sent."
        });

    } catch (error) {

        console.error(error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to approve draft"
        });
    }
}


async function getApplicationSafety(req, res) {

    const draftId = Number(req.params.id);

    if (!Number.isInteger(draftId) || draftId < 1) {

        return res.status(400).json({
            success: false,
            message: "Invalid draft ID"
        });
    }

    try {

        const result = await checkApplicationSafety(
            1,
            draftId
        );

        return res.json({
            success: true,
            safety: result
        });

    } catch (error) {

        console.error(error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to verify application safety"
        });
    }
}

async function submitEmailApplication(req, res) {

    const draftId = Number(req.params.id);

    if (!Number.isInteger(draftId) || draftId < 1) {

        return res.status(400).json({
            success: false,
            message: "Invalid draft ID"
        });
    }

    if (!req.body || req.body.confirm !== true) {

        return res.status(400).json({
            success: false,
            message: "Explicit submission confirmation required"
        });
    }

    try {

        const result = await submitApplication(
            1,
            draftId
        );

        return res.status(
            result.success ? 200 : 409
        ).json(result);

    } catch (error) {

        console.error(error.message);

        return res.status(500).json({
            success: false,
            message: "Application submission failed"
        });
    }
}

module.exports = {
    generateEmail,
    getEmailDrafts,
    updateEmailDraft,
    approveEmailDraft,
    getApplicationSafety,
    submitEmailApplication
};