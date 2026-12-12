const db = require("../config/db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

async function login(req, res) {

    try {

        const { email, password } = req.body || {};

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            email.length > 255 ||
            !password ||
            Buffer.byteLength(password) > 72
        ) {

            return res.status(400).json({
                success: false,
                message: "Valid email and password are required"
            });
        }

        const [rows] = await db.execute(
            `SELECT id, name, email, password_hash
             FROM users
             WHERE id = 1 AND email = ?
             LIMIT 1`, [email.trim()]
        );

        if (
            rows.length === 0 ||
            !rows[0].password_hash
        ) {

            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const user = rows[0];

        const validPassword = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!validPassword) {

            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const token = jwt.sign({
                userId: user.id
            },
            process.env.JWT_SECRET, {
                algorithm: "HS256",
                expiresIn: process.env.JWT_EXPIRES_IN || "1h",
                issuer: "ai-job-auto-applier",
                audience: "job-applier-user"
            }
        );

        return res.json({
            success: true,
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email
            }
        });

    } catch (error) {

        console.error("Login error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Login failed"
        });
    }
}


async function getCurrentUser(req, res) {

    try {

        const [rows] = await db.execute(
            `SELECT id, name, email
             FROM users
             WHERE id = ?`, [req.user.userId]
        );

        if (rows.length === 0) {

            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        return res.json({
            success: true,
            user: rows[0]
        });

    } catch {

        return res.status(500).json({
            success: false,
            message: "Unable to load user"
        });
    }
}

module.exports = {
    login,
    getCurrentUser
};