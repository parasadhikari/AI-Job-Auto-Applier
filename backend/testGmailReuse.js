const assert = require("node:assert/strict");

const {
    getGmailClient,
    searchEmails,
    getEmailById
} = require("./services/gmailService");


async function test() {

    try {

        console.log("Testing Gmail client reuse...\n");

        // Test 1: Concurrent client initialization
        const clients = await Promise.all([

            getGmailClient(),
            getGmailClient(),
            getGmailClient()

        ]);

        assert.strictEqual(clients[0], clients[1]);

        assert.strictEqual(clients[1], clients[2]);

        console.log(
            "Concurrent client reuse: PASSED"
        );


        // Test 2: Sequential client reuse
        const anotherClient = await getGmailClient();

        assert.strictEqual(
            clients[0],
            anotherClient
        );

        console.log(
            "Sequential client reuse: PASSED"
        );


        // Test 3: Search LinkedIn job alerts
        const linkedInEmails = await searchEmails(
            "from:linkedin.com subject:(job OR jobs) newer_than:7d",
            5
        );

        console.log(
            "LinkedIn emails found:",
            linkedInEmails.length
        );


        // Test 4: Search Indeed job alerts
        const indeedEmails = await searchEmails(
            "{from:donotreply@jobalert.indeed.com from:donotreply@match.indeed.com} newer_than:7d",
            5
        );

        console.log(
            "Indeed emails found:",
            indeedEmails.length
        );


        // Test 5: Check for fresh Naukri alerts
        const naukriEmails = await searchEmails(
            "from:naukri.com newer_than:7d",
            5
        );

        console.log(
            "Naukri emails found:",
            naukriEmails.length
        );


        // Test 6: Retrieve one email
        const messages = [
            ...linkedInEmails,
            ...indeedEmails,
            ...naukriEmails
        ];

        if (messages.length > 0) {

            const email = await getEmailById(
                messages[0].id
            );

            assert.equal(
                email.id,
                messages[0].id
            );

            console.log(
                "Email retrieval: PASSED"
            );

        } else {

            console.log(
                "Email retrieval: SKIPPED (no emails found)"
            );
        }


        console.log(
            "\nGmail client reuse test completed!"
        );

    } catch (error) {

        console.error(
            "Test failed:",
            error.message
        );

        process.exitCode = 1;
    }
}

test();