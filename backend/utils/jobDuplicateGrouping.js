function normalize(value) {

    return String(value || "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
}

function normalizeTitle(title) {

    return normalize(title)
        .replace(/\bmern stack\b/g, "full stack")
        .replace(/\bmern\b/g, "full stack")
        .replace(/\bfullstack\b/g, "full stack")
        .replace(/\bdevelopment\b/g, "developer")
        .replace(/\bweb developer\b/g, "developer")
        .replace(/\binternship\b/g, "intern")
        .replace(/\bentry level\b/g, "")
        .replace(/\bfreshers? welcome\b/g, "")
        .replace(/\s+/g, " ")
        .trim();
}

function normalizeLocation(location) {

    const text = normalize(location);

    if (/\bremote\b/.test(text)) {

        if (/\bindia\b/.test(text)) {
            return "india remote";
        }

        return text;
    }

    if (/\bgreater noida\b/.test(text)) {
        return "greater noida";
    }

    if (/\bnoida\b/.test(text)) {
        return "noida";
    }

    if (/\b(gurgaon|gurugram)\b/.test(text)) {
        return "gurugram";
    }

    return text;
}

function getDuplicateKey(job) {

    return [
        normalize(job.company),
        normalizeTitle(job.title),
        normalizeLocation(job.location)
    ].join("|");
}

function groupDuplicateJobs(jobs) {

    const groups = new Map();

    const sorted = [...jobs].sort(function(a, b) {

        return Number(b.priority || 0) -
            Number(a.priority || 0);
    });

    for (const job of sorted) {

        const key = getDuplicateKey(job);

        if (!groups.has(key)) {

            groups.set(key, {
                ...job,
                possible_duplicates: []
            });

            continue;
        }

        const primary = groups.get(key);

        if (
            primary.url === job.url ||
            primary.possible_duplicates.some(function(item) {
                return item.url === job.url;
            })
        ) {
            continue;
        }

        primary.possible_duplicates.push({
            id: job.id,
            title: job.title,
            location: job.location,
            source: job.source,
            url: job.url
        });
    }

    return Array.from(groups.values());
}

module.exports = {
    normalizeTitle,
    normalizeLocation,
    getDuplicateKey,
    groupDuplicateJobs
};