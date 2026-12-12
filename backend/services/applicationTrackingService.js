const db = require("../config/db");


async function getApplications(userId) {

    const [rows] = await db.execute(
        `SELECT
            a.id,
            a.job_id,
            a.status,
            a.application_method,
            a.match_score,
            a.applied_at,
            a.created_at,
            a.updated_at,
            a.submission_reference,
            a.error_message,
            j.title,
            j.company,
            j.location,
            j.source,
            j.job_url,
            j.salary
         FROM applications a
         INNER JOIN jobs j
            ON j.id = a.job_id
         WHERE a.user_id = ?
         ORDER BY a.updated_at DESC`, [userId]
    );

    return rows;
}


async function getApplicationStats(userId) {

    const [rows] = await db.execute(
        `SELECT
            COUNT(*) AS total,
            COUNT(CASE WHEN status = 'Applied'
                THEN 1 END) AS applied,
            COUNT(CASE WHEN status = 'Interview'
                THEN 1 END) AS interviews,
            COUNT(CASE WHEN status = 'Rejected'
                THEN 1 END) AS rejected,
            COUNT(CASE WHEN status = 'Selected'
                THEN 1 END) AS selected,
            COUNT(CASE WHEN status = 'Pending'
                THEN 1 END) AS pending,
            COUNT(CASE WHEN status = 'Failed'
                THEN 1 END) AS failed,
            COUNT(CASE WHEN status = 'Submitting'
                THEN 1 END) AS submitting,
            COUNT(CASE WHEN status = 'Manual Required'
                THEN 1 END) AS manual_required
         FROM applications
         WHERE user_id = ?`, [userId]
    );

    return rows[0];
}


async function recordManualApplication(userId, jobId) {

    const [jobs] = await db.execute(
        `SELECT id FROM jobs WHERE id = ?`, [jobId]
    );

    if (jobs.length === 0) {
        return {
            success: false,
            message: "Job not found"
        };
    }

    try {

        const [result] = await db.execute(
            `INSERT INTO applications (
                user_id,
                job_id,
                match_score,
                match_reason,
                application_method,
                status,
                applied_at
            )
            VALUES (
                ?, ?,
                (
                    SELECT match_score
                    FROM job_ai_matches
                    WHERE user_id = ?
                    AND job_id = ?
                ),
                (
                    SELECT match_reason
                    FROM job_ai_matches
                    WHERE user_id = ?
                    AND job_id = ?
                ),
                'Manual',
                'Applied',
                NOW()
            )`, [
                userId,
                jobId,
                userId,
                jobId,
                userId,
                jobId
            ]
        );

        return {
            success: true,
            application_id: result.insertId,
            message: "Manual application recorded"
        };

    } catch (error) {

        if (error.code === "ER_DUP_ENTRY") {

            return {
                success: false,
                message: "Application already exists"
            };
        }

        throw error;
    }
}


async function updateApplicationStatus(
    userId,
    applicationId,
    status
) {

    const transitions = {
        Applied: ["Interview", "Rejected", "Selected"],
        Interview: ["Rejected", "Selected"]
    };

    const [rows] = await db.execute(
        `SELECT status
         FROM applications
         WHERE id = ? AND user_id = ?`, [applicationId, userId]
    );

    if (rows.length === 0) {

        return {
            success: false,
            message: "Application not found"
        };
    }

    const currentStatus = rows[0].status;

    const allowed = transitions[currentStatus] || [];

    if (!allowed.includes(status)) {

        return {
            success: false,
            message: "Invalid status transition"
        };
    }

    const [result] = await db.execute(
        `UPDATE applications
         SET status = ?
         WHERE id = ?
         AND user_id = ?
         AND status = ?`, [
            status,
            applicationId,
            userId,
            currentStatus
        ]
    );

    return {
        success: result.affectedRows === 1,
        message: result.affectedRows === 1 ?
            "Application status updated" :
            "Application status changed. Please refresh."
    };
}


module.exports = {
    getApplications,
    getApplicationStats,
    recordManualApplication,
    updateApplicationStatus
};