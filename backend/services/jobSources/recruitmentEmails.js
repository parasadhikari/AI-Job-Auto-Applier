const cheerio = require("cheerio");

const {
    searchEmails,
    getEmailById,
    extractEmailHtml
} = require("../gmailService");

const {
    getBoardDetails,
    fetchBoard,
    findOfficialJob
} = require("../jobAvailabilityService");

const {
    getOfficialDescription
} = require("../officialEmailVerificationService");

const {
    findExplicitInvitation
} = require("../recruitmentApprovalService");

function extractPlainText(payload) {
    if (!payload) return "";

    if (
        payload.mimeType === "text/plain" &&
        payload.body &&
        payload.body.data
    ) {
        return Buffer.from(
            payload.body.data,
            "base64url"
        ).toString("utf8");
    }

    return (payload.parts || [])
        .map(extractPlainText)
        .join("\n");
}

async function discoverRecruitmentEmails() {
    const query = [
        "in:inbox",
        "newer_than:14d",
        "{hiring recruitment vacancy opening careers}",
        "{developer engineer software fresher graduate}",
        "-from:linkedin.com",
        "-from:naukri.com",
        "-from:indeed.com"
    ].join(" ");

    const messages = await searchEmails(query, 30);

    const jobs = new Map();
    const boardCache = new Map();

    let failed = 0;

    console.log(
        "Recruitment emails found:",
        messages.length
    );

    for (const message of messages) {
        try {
            const email = await getEmailById(
                message.id
            );

            const html = extractEmailHtml(
                email.payload
            );

            const plain = extractPlainText(
                email.payload
            );

            const $ = cheerio.load(html || "");

            const links = new Set();

            $("a[href]").each(function() {
                links.add($(this).attr("href"));
            });

            const text = plain + "\n" + $.root().text();

            const textLinks = text.match(
                /https:\/\/[^\s<>"']+/gi
            ) || [];

            for (const link of textLinks) {
                links.add(
                    link.replace(/[.,);]+$/, "")
                );
            }

            for (const link of links) {
                if (!link) continue;

                let url;

                try {
                    url = new URL(link);
                } catch {
                    continue;
                }

                if (
                    url.protocol !== "https:" ||
                    url.username ||
                    url.password ||
                    url.port
                ) {
                    continue;
                }

                const details = getBoardDetails(
                    url.toString()
                );

                if (!details) continue;

                const key =
                    details.provider + ":" +
                    details.board;

                if (!boardCache.has(key)) {
                    boardCache.set(
                        key,
                        fetchBoard(details)
                    );
                }

                let official;

                try {
                    official = findOfficialJob(
                        await boardCache.get(key),
                        details
                    );
                } catch {
                    failed++;
                    continue;
                }

                if (!official) continue;

                const description =
                    getOfficialDescription(official);

                const invitation =
                    findExplicitInvitation(description);

                if (!invitation) continue;

                const title =
                    official.title || official.text;

                if (!title ||
                    !/\b(software|developer|engineer|frontend|backend|full.?stack|programmer|sde)\b/i
                    .test(title)
                ) {
                    continue;
                }

                const categories =
                    official.categories || {};

                const rawLocation =
                    official.location ||
                    categories.location ||
                    "";

                const location =
                    typeof rawLocation === "string" ?
                    rawLocation :
                    rawLocation.name || null;

                const jobUrl =
                    official.absolute_url ||
                    official.hostedUrl ||
                    official.jobUrl ||
                    url.origin + url.pathname;

                const officialDetails =
                    getBoardDetails(jobUrl);

                if (!officialDetails ||
                    officialDetails.provider !==
                    details.provider ||
                    officialDetails.board !==
                    details.board ||
                    officialDetails.jobId !==
                    details.jobId
                ) {
                    continue;
                }

                const canonical = new URL(jobUrl);

                canonical.search = "";
                canonical.hash = "";

                jobs.set(canonical.toString(), {
                    title: title,
                    company: details.board,
                    location: location,
                    source: "Company Website",
                    job_url: canonical.toString(),
                    description: cheerio
                        .load(String(description || ""))
                        .root()
                        .text(),
                    job_type: official.employmentType ||
                        categories.commitment ||
                        null,
                    workplace_type: official.workplaceType ||
                        null,
                    experience_required: null,
                    salary: null
                });
            }
        } catch {
            failed++;
        }
    }

    console.log(
        "Verified email-application vacancies:",
        jobs.size
    );

    console.log(
        "Recruitment discovery failures:",
        failed
    );

    return Array.from(jobs.values());
}

module.exports = {
    discoverRecruitmentEmails
};