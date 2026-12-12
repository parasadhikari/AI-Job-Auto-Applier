require("dotenv").config();

const db = require("./config/db");

async function main() {

    let first = null;
    let second = null;

    const lockName = "job_applier_cloud_test_v2";

    try {

        const [stats] = await db.execute(
            `SELECT
                DATABASE() AS database_name,
                VERSION() AS version,
                (SELECT COUNT(*) FROM jobs) AS jobs`
        );

        console.table(stats);

        first = await db.getConnection();

        second = await db.getConnection();

        const [tls] = await first.query(
            "SHOW STATUS LIKE 'Ssl_cipher'"
        );

        console.table(tls);

        if (!tls.length || !tls[0].Value) {
            throw new Error("TLS verification failed");
        }

        const [firstResult] = await first.execute(
            "SELECT GET_LOCK(?, 1) AS acquired", [lockName]
        );

        if (Number(firstResult[0].acquired) !== 1) {
            throw new Error("First lock failed");
        }

        console.log("First automation lock: PASS");

        console.log("Testing duplicate lock...");

        const [secondResult] = await second.query({
            sql: "SELECT GET_LOCK(?, 1) AS acquired",
            timeout: 10000
        }, [lockName]);

        if (Number(secondResult[0].acquired) !== 0) {
            throw new Error("Duplicate lock test failed");
        }

        console.log("Duplicate lock prevention: PASS");

        const [released] = await first.execute(
            "SELECT RELEASE_LOCK(?) AS released", [lockName]
        );

        if (Number(released[0].released) !== 1) {
            throw new Error("Lock release failed");
        }

        console.log("Lock release: PASS");

        console.log("\nALL CLOUD DATABASE TESTS PASSED");

    } catch (error) {

        console.error("TEST FAILED:", error.message);

        process.exitCode = 1;

    } finally {

        if (second) {
            second.destroy();
        }

        if (first) {
            first.destroy();
        }

        await db.end();
    }
}

main();