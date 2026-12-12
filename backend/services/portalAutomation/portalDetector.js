function detectPortal(jobUrl) {

    let url;

    try {
        url = new URL(jobUrl);
    } catch {
        throw new Error("Invalid job URL");
    }

    if (url.protocol !== "https:") {
        throw new Error("Only HTTPS job URLs are supported");
    }

    const host = url.hostname.toLowerCase();

    function belongsTo(domain) {
        return host === domain ||
            host.endsWith("." + domain);
    }

    if (belongsTo("linkedin.com")) {
        return "LinkedIn";
    }

    if (belongsTo("naukri.com")) {
        return "Naukri";
    }

    if (
        belongsTo("indeed.com") ||
        belongsTo("indeed.co.in")
    ) {
        return "Indeed";
    }

    if (belongsTo("greenhouse.io")) {
        return "Greenhouse";
    }

    if (belongsTo("lever.co")) {
        return "Lever";
    }

    if (belongsTo("ashbyhq.com")) {
        return "Ashby";
    }

    if (belongsTo("myworkdayjobs.com")) {
        return "Workday";
    }

    return "Company Website";
}


function getPortalPolicy(portal) {

    const restricted = [
        "LinkedIn",
        "Naukri",
        "Indeed"
    ];

    if (restricted.includes(portal)) {

        return {
            automation_allowed: false,
            application_mode: "Manual",
            reason: "Complete the application directly on the portal."
        };
    }

    return {
        automation_allowed: false,
        application_mode: "Manual",
        reason: "Employer-specific automation permission must be verified."
    };
}


module.exports = {
    detectPortal,
    getPortalPolicy
};