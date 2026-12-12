const {
    detectPortal,
    getPortalPolicy
} = require(
    "./services/portalAutomation/portalDetector"
);


const urls = [

    "https://www.linkedin.com/jobs/view/123456",

    "https://www.naukri.com/job-listings-example",

    "https://in.indeed.com/viewjob?jk=123456",

    "https://boards.greenhouse.io/example/jobs/123",

    "https://jobs.lever.co/example/123",

    "https://jobs.ashbyhq.com/example/123",

    "https://example.com/careers"

];


const results = urls.map(url => {

    const portal = detectPortal(url);

    const policy = getPortalPolicy(portal);

    return {
        portal: portal,
        automation_allowed: policy.automation_allowed,
        application_mode: policy.application_mode
    };
});


console.table(results);

console.log("Portal detection test completed.");