const db = require("../config/db");
const fs = require("fs/promises");
const path = require("path");


// 1. Get authenticated user profile

exports.getProfile = async(req, res) => {

    try {

        const [rows] = await db.execute(
            `SELECT
                id,
                name,
                email,
                phone,
                qualification,
                graduation_year,
                experience_years,
                skills,
                resume_path,
                linkedin_url,
                github_url,
                portfolio_url,
                created_at
             FROM users
             WHERE id = ?`, [req.user.userId]
        );

        return res.json({
            success: true,
            data: rows[0] || null
        });

    } catch (error) {

        console.error("Profile fetch failed");

        return res.status(500).json({
            success: false,
            message: "Failed to fetch profile"
        });
    }
};


// 2. Update authenticated user profile

exports.saveProfile = async(req, res) => {

    let connection;

    try {

        const userId = req.user.userId;

        const {
            name,
            email,
            phone,
            qualification,
            graduation_year,
            experience_years,
            skills,
            linkedin_url,
            github_url,
            portfolio_url
        } = req.body;

        if (
            typeof name !== "string" ||
            !name.trim() ||
            name.trim().length > 100 ||
            typeof email !== "string" ||
            email.length > 255 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
        ) {

            return res.status(400).json({
                success: false,
                message: "Valid name and email are required"
            });
        }

        const optionalFields = [
            [phone, 20],
            [qualification, 150],
            [skills, 10000],
            [linkedin_url, 500],
            [github_url, 500],
            [portfolio_url, 500]
        ];

        for (const [value, maxLength] of optionalFields) {

            if (
                value != null &&
                (
                    typeof value !== "string" ||
                    value.length > maxLength
                )
            ) {

                return res.status(400).json({
                    success: false,
                    message: "Invalid profile field"
                });
            }
        }

        const experience = Number(
            experience_years || 0
        );

        const year = graduation_year ?
            Number(graduation_year) :
            null;

        if (!Number.isFinite(experience) ||
            experience < 0 ||
            experience > 99 ||
            (
                year !== null &&
                (!Number.isInteger(year) ||
                    year < 1900 ||
                    year > 2100
                )
            )
        ) {

            return res.status(400).json({
                success: false,
                message: "Invalid experience or graduation year"
            });
        }

        connection = await db.getConnection();

        await connection.beginTransaction();

        const [existing] = await connection.execute(
            `SELECT id, email
             FROM users
             WHERE id = ?
             FOR UPDATE`, [userId]
        );

        if (existing.length === 0) {

            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Profile not found"
            });
        }

        // Login email cannot be changed through profile API.

        if (
            existing[0].email.toLowerCase() !==
            email.trim().toLowerCase()
        ) {

            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Login email cannot be changed here"
            });
        }

        await connection.execute(
            `UPDATE users SET
                name = ?,
                phone = ?,
                qualification = ?,
                graduation_year = ?,
                experience_years = ?,
                skills = ?,
                linkedin_url = ?,
                github_url = ?,
                portfolio_url = ?
             WHERE id = ?`, [
                name.trim(),
                phone || null,
                qualification || null,
                year,
                experience,
                skills || null,
                linkedin_url || null,
                github_url || null,
                portfolio_url || null,
                userId
            ]
        );

        await connection.execute(
            `INSERT INTO automation_settings (user_id)
             VALUES (?)
             ON DUPLICATE KEY UPDATE user_id = user_id`, [userId]
        );

        await connection.commit();

        return res.json({
            success: true,
            message: "Profile saved successfully",
            userId
        });

    } catch (error) {

        if (connection) {
            await connection.rollback();
        }

        console.error("Profile update failed");

        return res.status(500).json({
            success: false,
            message: "Failed to save profile"
        });

    } finally {

        if (connection) {
            connection.release();
        }
    }
};


// 3. Upload resume securely

exports.uploadResume = async(req, res) => {

    let saved = false;
    let connection;
    let previousResume = null;

    try {

        if (!req.file) {

            return res.status(400).json({
                success: false,
                message: "Please select a PDF resume"
            });
        }

        const file = await fs.readFile(req.file.path);

        if (
            file.length > 5 * 1024 * 1024 ||
            file.subarray(0, 5).toString() !== "%PDF-"
        ) {

            return res.status(400).json({
                success: false,
                message: "Invalid PDF file"
            });
        }

        const userId = req.user.userId;

        connection = await db.getConnection();

        await connection.beginTransaction();

        const [users] = await connection.execute(
            `SELECT id, resume_path
             FROM users
             WHERE id = ?
             FOR UPDATE`, [userId]
        );

        if (users.length === 0) {

            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Profile not found"
            });
        }

        previousResume = users[0].resume_path;

        const resumePath =
            `uploads/resumes/${req.file.filename}`;

        await connection.execute(
            `UPDATE users
             SET resume_path = ?
             WHERE id = ?`, [resumePath, userId]
        );

        await connection.commit();

        saved = true;

        if (
            previousResume &&
            previousResume !== resumePath
        ) {

            const oldFile = path.join(
                __dirname,
                "../uploads/resumes",
                path.basename(previousResume)
            );

            await fs.unlink(oldFile).catch(() => {
                console.error("Old resume cleanup failed");
            });
        }

        return res.json({
            success: true,
            message: "Resume uploaded successfully",
            resumePath
        });

    } catch (error) {

        if (connection && !saved) {
            await connection.rollback();
        }

        console.error("Resume upload failed");

        return res.status(500).json({
            success: false,
            message: "Resume upload failed"
        });

    } finally {

        if (connection) {
            connection.release();
        }

        if (req.file && !saved) {

            await fs.unlink(req.file.path).catch(() => {
                console.error("Upload cleanup failed");
            });
        }
    }
};


// 4. Get authenticated user's preferences

exports.getPreferences = async(req, res) => {

    try {

        const [rows] = await db.execute(
            `SELECT *
             FROM job_preferences
             WHERE user_id = ?`, [req.user.userId]
        );

        return res.json({
            success: true,
            data: rows[0] || null
        });

    } catch (error) {

        console.error("Preferences fetch failed");

        return res.status(500).json({
            success: false,
            message: "Failed to fetch preferences"
        });
    }
};


// 5. Save authenticated user's preferences

exports.savePreferences = async(req, res) => {

    try {

        const {
            preferred_roles,
            preferred_locations,
            job_types,
            max_experience,
            expected_salary,
            remote_allowed
        } = req.body;

        const validList = value =>

            Array.isArray(value) &&
            value.length > 0 &&
            value.length <= 30 &&
            value.every(item =>
                typeof item === "string" &&
                item.trim() &&
                item.length <= 150
            );

        const experience = Number(
            max_experience != null ?
            max_experience :
            1
        );

        const salary = expected_salary ?
            Number(expected_salary) :
            null;

        if (!validList(preferred_roles) ||
            !validList(preferred_locations) ||
            !validList(job_types) ||
            !Number.isInteger(experience) ||
            experience < 0 ||
            experience > 50 ||
            (
                salary !== null &&
                (!Number.isInteger(salary) ||
                    salary < 0 ||
                    salary > 2147483647
                )
            ) ||
            ![true, false, 0, 1].includes(remote_allowed)
        ) {

            return res.status(400).json({
                success: false,
                message: "Invalid job preferences"
            });
        }

        const userId = req.user.userId;

        const values = [
            JSON.stringify(preferred_roles),
            JSON.stringify(preferred_locations),
            JSON.stringify(job_types),
            experience,
            salary,
            remote_allowed ? 1 : 0
        ];

        await db.execute(
            `INSERT INTO job_preferences (
                user_id,
                preferred_roles,
                preferred_locations,
                job_types,
                max_experience,
                expected_salary,
                remote_allowed
             )
             VALUES (?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
                preferred_roles = ?,
                preferred_locations = ?,
                job_types = ?,
                max_experience = ?,
                expected_salary = ?,
                remote_allowed = ?`, [userId, ...values, ...values]
        );

        return res.json({
            success: true,
            message: "Job preferences saved successfully"
        });

    } catch (error) {

        console.error("Preferences update failed");

        return res.status(500).json({
            success: false,
            message: "Failed to save preferences"
        });
    }
};