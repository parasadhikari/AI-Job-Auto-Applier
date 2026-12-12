require("dotenv").config();

const db = require("./config/db");
const assert = require("node:assert/strict");

async function main() {

    try {

        const [firstPage] = await db.execute(
            `SELECT id, title, company
             FROM jobs
             ORDER BY id
             LIMIT ? OFFSET ?`, [10, 0]
        );

        assert.equal(firstPage.length, 10);

        console.log("First page: PASS");

        const [secondPage] = await db.execute(
            `SELECT id, title, company
             FROM jobs
             ORDER BY id
             LIMIT ? OFFSET ?`, [10, 10]
        );

        assert.equal(secondPage.length, 10);

        console.log("Second page: PASS");

        const firstPageIds = new Set(
            firstPage.map(job => job.id)
        );

        assert.ok(
            secondPage.every(
                job => !firstPageIds.has(job.id)
            )
        );

        console.log("Pagination without duplicates: PASS");

        const [limitedJobs] = await db.execute(
            `SELECT id
             FROM jobs
             LIMIT ?`, [5]
        );

        assert.equal(limitedJobs.length, 5);

        console.log("Single LIMIT query: PASS");

        const [searchResults] = await db.execute(
            `SELECT id, title
             FROM jobs
             WHERE title LIKE ?
             LIMIT ? OFFSET ?`, ["%Developer%", 10, 0]
        );

        assert.ok(searchResults.length <= 10);

        console.log("Search with pagination: PASS");

        console.log(
            "\nALL PAGINATION TESTS PASSED"
        );

    } catch (error) {

        console.error(
            "TEST FAILED:",
            error.message
        );

        process.exitCode = 1;

    } finally {

        await db.end();
    }
}

main();