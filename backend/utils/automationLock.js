const db = require("../config/db");

async function acquireAutomationLock(userId) {

    const connection = await db.getConnection();

    const lockName = `job_applier_automation_${userId}`;

    try {

        const [rows] = await connection.execute(
            "SELECT GET_LOCK(?, 0) AS acquired", [lockName]
        );

        if (Number(rows[0].acquired) !== 1) {

            connection.release();

            return null;
        }

        return {
            connection,
            lockName
        };

    } catch (error) {

        connection.destroy();

        throw error;
    }
}

async function releaseAutomationLock(lock) {

    if (!lock) return;

    try {

        await lock.connection.execute(
            "SELECT RELEASE_LOCK(?)", [lock.lockName]
        );

        lock.connection.release();

    } catch (error) {

        lock.connection.destroy();

        console.error(
            "Unable to release automation lock:",
            error.message
        );
    }
}

module.exports = {
    acquireAutomationLock,
    releaseAutomationLock
};