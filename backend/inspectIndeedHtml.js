const cheerio = require("cheerio");

const {
    getEmailById,
    extractEmailHtml
} = require("./services/gmailService");

const {
    fetchIndeedAlerts
} = require("./services/jobSources/indeed");

async function inspect() {
    try {
        const messages = await fetchIndeedAlerts();

        if (messages.length === 0) {
            console.log("No Indeed emails found.");
            return;
        }

        const email = await getEmailById(
            messages[0].id
        );

        const html = extractEmailHtml(email.payload);

        if (!html) {
            console.log("No HTML content found.");
            return;
        }

        const $ = cheerio.load(html);

        // Find the first Indeed job title
        const jobLink = $("a.strong-text-link[href]")
            .filter((index, element) => {
                const href = $(element).attr("href") || "";

                try {
                    const url = new URL(href);

                    return (
                        url.hostname === "in.indeed.com" &&
                        url.pathname === "/rc/clk/dl"
                    );
                } catch {
                    return false;
                }
            })
            .first();

        if (jobLink.length === 0) {
            console.log("No matching job link found.");
            return;
        }

        const url = new URL(jobLink.attr("href"));

        console.log("\n--- JOB TITLE ---\n");

        console.log(jobLink.text().trim());

        console.log("\n--- URL INFORMATION ---\n");

        console.log("Host:", url.hostname);
        console.log("Path:", url.pathname);

        console.log(
            "Parameter names:",
            Array.from(url.searchParams.keys())
        );

        const jobKey = url.searchParams.get("jk");

        console.log(
            "Job key:",
            jobKey && /^[a-f0-9]{16}$/i.test(jobKey) ?
            jobKey :
            "Not identified"
        );

        // Inspect larger parent containers
        let parent = jobLink;

        for (let level = 1; level <= 6; level++) {

            parent = parent.parent();

            if (parent.length === 0) {
                break;
            }

            const copy = parent.clone();

            copy.find("img, script, style").remove();

            copy.find("*").addBack().each(
                (index, element) => {

                    for (const attr of Object.keys(
                            element.attribs || {}
                        )) {

                        if (attr !== "class") {
                            $(element).removeAttr(attr);
                        }
                    }
                }
            );

            console.log(
                `\n--- PARENT LEVEL ${level} ---\n`
            );

            console.log(
                $.html(copy).slice(0, 6000)
            );
        }

        console.log("\nInspection completed!");

    } catch (error) {
        console.error(
            "Inspection failed:",
            error.message
        );

        console.error("Error code:", error.code);

        process.exitCode = 1;
    }
}

inspect();