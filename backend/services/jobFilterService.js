const {
    enrichJob
} = require("../utils/jobAttributes");


// Normalize text for comparison
function normalize(value) {

    return String(value || "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
}


// 1. Check role compatibility
function matchesRole(job, preferences) {

    const role = normalize(job.detected_role);

    const title = normalize(job.title);

    const preferredRoles =
        preferences.preferred_roles.map(normalize);


    const roleGroups = {

        fullstackdeveloper: [
            "fullstackdeveloper",
            "softwaredeveloper",
            "softwaredeveloperintern"
        ],

        frontenddeveloper: [
            "frontenddeveloper",
            "reactdeveloper",
            "reactjsdeveloper",
            "softwaredeveloper",
            "softwaredeveloperintern"
        ],

        backenddeveloper: [
            "backenddeveloper",
            "nodejsdeveloper",
            "softwaredeveloper",
            "softwaredeveloperintern"
        ],

        softwaredeveloper: [
            "softwaredeveloper",
            "softwareengineer",
            "softwaredeveloperintern"
        ],

        webdeveloper: [
            "webdeveloper",
            "softwaredeveloper",
            "frontenddeveloper",
            "fullstackdeveloper"
        ],

        pythondeveloper: [
            "pythondeveloper",
            "softwaredeveloper"
        ]

    };


    if (role === "softwaretesting") {

        return preferredRoles.includes(role);
    }


    const compatibleRoles =
        roleGroups[role] || [role];


    const developerRoles = [
        "fullstackdeveloper",
        "frontenddeveloper",
        "backenddeveloper",
        "webdeveloper",
        "pythondeveloper",
        "softwaredeveloper",
        "softwaredeveloperintern"
    ];

    if (
        preferredRoles.includes("softwaredeveloper") &&
        developerRoles.includes(role)
    ) {
        return true;
    }

    return preferredRoles.some(preferred =>

        compatibleRoles.includes(preferred) ||

        title.includes(preferred)

    );
}


// 2. Check location compatibility
function checkLocation(job, preferences) {

    const preferredLocations =
        preferences.preferred_locations.map(normalize);

    const location = normalize(job.location);

    const country = normalize(job.country);


    // Remote jobs
    if (job.workplace_type === "Remote") {

        if (!preferences.remote_allowed) {

            return {
                status: "Rejected",
                reason: "Remote jobs are not allowed."
            };
        }

        if (country === "india") {

            return {
                status: "Matched",
                reason: "Remote opportunity in India."
            };
        }

        return {
            status: "Review",
            reason: "Remote eligibility for India is unverified."
        };
    }


    // Delhi NCR jobs
    const ncrLocations = [
        "delhincr",
        "ncr"
    ];

    if (
        job.is_delhi_ncr &&
        ncrLocations.some(item =>
            preferredLocations.includes(item)
        )
    ) {

        return {
            status: "Matched",
            reason: "Delhi NCR location matched."
        };
    }


    // Unknown location
    if (!location) {

        return {
            status: "Review",
            reason: "Job location is unavailable."
        };
    }


    // Other preferred locations
    const matched = preferredLocations.some(item =>

        item !== "remote" &&
        location.includes(item)

    );


    if (matched) {

        return {
            status: "Matched",
            reason: "Preferred location matched."
        };
    }


    return {
        status: "Rejected",
        reason: "Location does not match preferences."
    };
}


// 3. Evaluate an individual job
function evaluateJob(rawJob, preferences) {

    const job = enrichJob(rawJob);

    const rejectionReasons = [];

    const reviewReasons = [];

    const matchedReasons = [];


    // Role checking
    if (!matchesRole(job, preferences)) {

        rejectionReasons.push(
            "Job role does not match preferences."
        );

    } else {

        matchedReasons.push(
            "Preferred developer role matched."
        );
    }


    // Location checking
    const locationResult =
        checkLocation(job, preferences);


    if (locationResult.status === "Rejected") {

        rejectionReasons.push(locationResult.reason);

    } else if (locationResult.status === "Review") {

        reviewReasons.push(locationResult.reason);

    } else {

        matchedReasons.push(locationResult.reason);
    }


    // Seniority checking
    if (
        job.seniority === "Senior" ||
        job.seniority === "Experienced"
    ) {

        rejectionReasons.push(
            "Job targets experienced or senior candidates."
        );

    } else if (job.seniority === "Entry-level") {

        matchedReasons.push(
            "Entry-level position detected."
        );
    }


    // Experience checking
    if (job.min_experience !== null) {

        if (
            job.min_experience >
            preferences.max_experience
        ) {

            rejectionReasons.push(
                `Requires ${job.min_experience}+ years of experience.`
            );

        } else if (
            job.min_experience >
            preferences.experience_years
        ) {

            reviewReasons.push(
                "Required experience exceeds actual user experience."
            );

        } else {

            matchedReasons.push(
                "Experience requirement matched."
            );
        }

    } else {

        const explicitInternship =
            job.seniority === "Entry-level" &&
            job.job_type === "Internship" &&
            /\b(intern|internship)\b/i.test(job.title || "") &&
            job.source === "Company Website" &&
            String(job.description || "").trim().length >= 200;

        if (explicitInternship) {

            matchedReasons.push(
                "Explicit internship; exact experience unspecified."
            );

        } else {

            reviewReasons.push(
                "Exact experience requirement is unknown."
            );
        }
    }


    // Employment type checking
    const preferredJobTypes =
        preferences.job_types.map(normalize);


    if (!job.job_type) {

        reviewReasons.push(
            "Employment type is unknown."
        );

    } else if (!preferredJobTypes.includes(
            normalize(job.job_type)
        )) {

        rejectionReasons.push(
            "Employment type does not match preferences."
        );

    } else {

        matchedReasons.push(
            "Preferred employment type matched."
        );
    }


    // Detect conflicting employment information
    if (
        rawJob.job_type &&
        job.job_type &&
        normalize(rawJob.job_type) !==
        normalize(job.job_type)
    ) {

        reviewReasons.push(
            "Job title and employment metadata conflict."
        );
    }


    // Determine final status
    let status = "Matched";


    if (rejectionReasons.length > 0) {

        status = "Rejected";

    } else if (reviewReasons.length > 0) {

        status = "Review";
    }


    return {

        ...job,

        filter_status: status,

        matched_reasons: matchedReasons,

        review_reasons: reviewReasons,

        rejection_reasons: rejectionReasons

    };
}


// 4. Filter the complete job collection
function filterJobs(jobs, preferences) {

    const matched = [];

    const review = [];

    const rejected = [];


    for (const job of jobs) {

        const result = evaluateJob(
            job,
            preferences
        );


        if (result.filter_status === "Matched") {

            matched.push(result);

        } else if (
            result.filter_status === "Review"
        ) {

            review.push(result);

        } else {

            rejected.push(result);
        }
    }


    return {

        matched,

        review,

        rejected,

        summary: {

            total_jobs: jobs.length,

            matched_jobs: matched.length,

            review_jobs: review.length,

            rejected_jobs: rejected.length

        }

    };
}


module.exports = {

    matchesRole,

    checkLocation,

    evaluateJob,

    filterJobs

};