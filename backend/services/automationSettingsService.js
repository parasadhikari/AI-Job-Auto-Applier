const db = require("../config/db");

async function getAutomationSettings(userId) {

    const [rows] = await db.execute(
        `SELECT *
         FROM automation_settings
         WHERE user_id = ?`, [userId]
    );

    if (rows.length === 0) {
        throw new Error("Automation settings not found");
    }

    return rows[0];
}

async function updateAutomationSettings(userId, settings) {

    const {
        automation_enabled,
        auto_email_apply,
        daily_application_limit,
        minimum_match_score
    } = settings;

    if (
        typeof automation_enabled !== "boolean" ||
        typeof auto_email_apply !== "boolean" ||
        !Number.isInteger(daily_application_limit) ||
        daily_application_limit < 1 ||
        daily_application_limit > 20 ||
        !Number.isInteger(minimum_match_score) ||
        minimum_match_score < 75 ||
        minimum_match_score > 100
    ) {
        throw new Error("Invalid automation settings");
    }

    await db.execute(
        `UPDATE automation_settings
         SET
            automation_enabled = ?,
            auto_email_apply = ?,
            auto_portal_apply = FALSE,
            dry_run = TRUE,
            daily_application_limit = ?,
            minimum_match_score = ?,
            schedule_time = '09:00:00',
            timezone = 'Asia/Kolkata'
         WHERE user_id = ?`, [
            automation_enabled,
            auto_email_apply,
            daily_application_limit,
            minimum_match_score,
            userId
        ]
    );

    return getAutomationSettings(userId);
}

module.exports = {
    getAutomationSettings,
    updateAutomationSettings
};