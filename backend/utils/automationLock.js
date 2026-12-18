const db = require("../config/db");

const LOCK_TIMEOUT = 10000;
const HEARTBEAT_INTERVAL = 15000;

async function lockQuery(connection, sql, values) {
    let timer;

    try {
        return await Promise.race([
            connection.execute(sql, values),
            new Promise(function(resolve, reject) {
                timer = setTimeout(function() {
                    const error = new Error(
                        "Automation lock query timed out"
                    );

                    error.code = "LOCK_TIMEOUT";
                    reject(error);
                }, LOCK_TIMEOUT);
            })
        ]);
    } catch (error) {
        connection.destroy();
        throw error;
    } finally {
        clearTimeout(timer);
    }
}

async function assertAutomationLock(lock) {
    if (!lock || lock.lost || lock.closed) {
        throw new Error("Automation lock unavailable");
    }

    if (lock.pending) {
        await lock.pending;
    }

    if (lock.lost || lock.closed) {
        throw new Error("Automation lock unavailable");
    }

    const operation = (async function() {
        try {
            const [rows] = await lockQuery(
                lock.connection,
                `SELECT
                    IS_USED_LOCK(?) AS owner,
                    CONNECTION_ID() AS current_connection`, [lock.lockName]
            );

            if (!rows.length ||
                rows[0].owner === null ||
                String(rows[0].owner) !==
                String(rows[0].current_connection)
            ) {
                throw new Error(
                    "Automation lock ownership lost"
                );
            }

            return true;

        } catch (error) {
            lock.lost = true;
            clearInterval(lock.heartbeat);
            lock.connection.destroy();
            throw error;
        }
    })();

    lock.pending = operation;

    try {
        return await operation;
    } finally {
        if (lock.pending === operation) {
            lock.pending = null;
        }
    }
}

async function acquireAutomationLock(userId) {
    const connection = await db.getConnection();
    const lockName = "job_applier_automation_" + userId;

    try {
        const [rows] = await lockQuery(
            connection,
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

            assertAutomationLock(lock).catch(function(error) {
                console.error(
                    "Automation lock heartbeat failed:",
                    error.message
                );
            });

        }, HEARTBEAT_INTERVAL);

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
    lock.closed = true;

    if (lock.pending) {
        try {
            await lock.pending;
        } catch (error) {
            lock.lost = true;
        }
    }

    if (lock.lost) {
        lock.connection.destroy();
        return;
    }

    try {
        const [rows] = await lockQuery(
            lock.connection,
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