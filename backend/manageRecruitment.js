require("dotenv").config();

process.env.EMAIL_SEND_ENABLED = "false";
process.env.PORTAL_AUTOMATION_ENABLED = "false";

const db = require("./config/db");

const {
    getPendingInvitations,
    approveRecruitmentRecipient
} = require("./services/recipientApprovalService");

const {
    synchronizeDraftRecipients
} = require("./services/draftRecipientService");

async function main() {

    const action = process.argv[2] || "list";

    try {

        console.log("==============================");
        console.log("RECRUITMENT APPROVAL MANAGER");
        console.log("==============================");

        if (action === "list") {

            const invitations =
                await getPendingInvitations(1);

            console.log(
                JSON.stringify({
                    success: true,
                    pending_invitations: invitations.length,
                    invitations: invitations,
                    emails_sent: 0
                }, null, 2)
            );

        } else if (action === "approve") {

            const jobId = Number(process.argv[3]);
            const email = process.argv[4];
            const confirmation = process.argv[5];

            if (!email || confirmation !== "--confirm") {
                throw new Error(
                    "Job ID, recipient and --confirm required"
                );
            }

            const result =
                await approveRecruitmentRecipient(
                    1,
                    jobId,
                    email
                );

            const synchronization =
                await synchronizeDraftRecipients(1);

            console.log(
                JSON.stringify({
                    ...result,
                    synchronization: synchronization
                }, null, 2)
            );

        } else {

            throw new Error("Unknown action");
        }

    } catch (error) {

        console.error("FAILED:", error.message);
        process.exitCode = 1;

    } finally {

        await db.end();
    }
}

main().catch(function(error) {
    console.error(error.message);
    process.exitCode = 1;
});