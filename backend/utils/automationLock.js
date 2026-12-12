const db = require("../config/db");

async function acquireAutomationLock(userId) {

    const connection = await db.getConnection();

    const lockName =
        "job_applier_automation_" + userId;

    try {

        const [rows] = await connection.execute(

            "SELECT GET_LOCK(?, 1) AS acquired",

            [lockName]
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

    if (!lock) {
        return;
    }

    try {

        const [rows] =
        await lock.connection.execute(

            "SELECT RELEASE_LOCK(?) AS released",

            [lock.lockName]
        );

        if (Number(rows[0].released) !== 1) {

            lock.connection.destroy();

            return;
        }

        lock.connection.release();

    } catch (error) {

        lock.connection.destroy();

        console.error(
            "Automation lock release failed:",
            error.message
        );
    }
}

module.exports = {
    acquireAutomationLock,
    releaseAutomationLock
};