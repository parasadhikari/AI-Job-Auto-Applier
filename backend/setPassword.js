require("dotenv").config();

const bcrypt = require("bcryptjs");
const db = require("./config/db");
const readline = require("readline");

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

rl.question("Enter your new password: ", async(password) => {

    try {

        if (password.length < 12 || Buffer.byteLength(password) > 72) {
            throw new Error(
                "Password must have at least 12 characters and at most 72 bytes"
            );
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const [result] = await db.execute(
            `UPDATE users
             SET password_hash = ?
             WHERE id = 1`, [passwordHash]
        );

        if (result.affectedRows === 0) {
            throw new Error("User not found");
        }

        console.log("Password configured successfully.");

    } catch (error) {

        console.error(error.message);
        process.exitCode = 1;

    } finally {

        rl.close();
        await db.end();
    }
});