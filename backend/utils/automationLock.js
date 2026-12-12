const db = require("../config/db");

async function assertAutomationLock(lock) {

    if (!lock || lock.lost || lock.closed) {
        throw new Error("Automation lock unavailable");
    }

    const [rows] = await lock.connection.execute(
        `SELECT
            IS_USED_LOCK(?) AS owner,
            CONNECTION_ID() AS current_connection`, [lock.lockName]
    );

    if (!rows.length ||
        rows[0].owner === null ||
        String(rows[0].owner) !==
        String(rows[0].current_connection)
    ) {
        lock.lost = true;

        throw new Error("Automation lock ownership lost");
    }

    return true;
}

async function acquireAutomationLock(userId) {

    const connection = await db.getConnection();

    const lockName =
        "job_applier_automation_" + userId;

    try {

        const [rows] = await connection.execute(
            "SELECT GET_LOCK(?, 1) AS acquired", [lockName]
        );

        if (Number(rows[0].acquired) !== 1) {

            connection.release();

            return null;
        }

        const lock = {
            connection,
            lockName,
            lost: false,
            closed: false,
            heartbeat: null,
            pending: null
        };

        lock.heartbeat = setInterval(function() {

            if (lock.closed || lock.lost || lock.pending) {
                return;
            }

            lock.pending = assertAutomationLock(lock)
                .catch(function(error) {

                    lock.lost = true;

                    clearInterval(lock.heartbeat);

                    console.error(
                        "Automation lock heartbeat failed:",
                        error.message
                    );
                })
                .finally(function() {
                    lock.pending = null;
                });

        }, 15000);

        lock.heartbeat.unref();

        return lock;

    } catch (error) {

        connection.destroy();

        throw error;
    }
}

async function releaseAutomationLock(lock) {

    if (!lock || lock.closed) {
        return;
    }

    clearInterval(lock.heartbeat);

    if (lock.pending) {
        await lock.pending;
    }

    lock.closed = true;

    if (lock.lost) {

        lock.connection.destroy();

        return;
    }

    try {

        const [rows] = await lock.connection.execute(
            "SELECT RELEASE_LOCK(?) AS released", [lock.lockName]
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
    assertAutomationLock,
    releaseAutomationLock
};