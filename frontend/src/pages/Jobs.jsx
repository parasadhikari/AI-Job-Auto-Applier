
import { useEffect, useState, useRef } from "react";

import axios from "axios";
import { API_BASE_URL } from "../config/api";

import "./Jobs.css";

import {
    BriefcaseBusiness,
    CheckCircle,
    Clock,
    XCircle,
    BarChart3,
    Search,
    Filter,
    RotateCcw,
    ChevronLeft,
    ChevronRight,
    ExternalLink,
    X,
    MapPin,
    Building2,
    Info,
    RefreshCw,
LoaderCircle
} from "lucide-react";

const API = `${API_BASE_URL}/jobs`;


function Jobs() {

    const [jobs, setJobs] = useState([]);
const [stats, setStats] = useState(null);

const [sources, setSources] = useState([]);
    const [loading, setLoading] = useState(true);

    const [error, setError] = useState("");

    const [selectedJob, setSelectedJob] = useState(null);

const [detailsOpen, setDetailsOpen] = useState(false);

const [detailsLoading, setDetailsLoading] = useState(false);

const [detailsError, setDetailsError] = useState("");

const [selectedJobId, setSelectedJobId] = useState(null);
const detailsRequestRef = useRef(null);
const [search, setSearch] = useState("");

const [debouncedSearch, setDebouncedSearch] = useState("");

const [status, setStatus] = useState("All");

const [source, setSource] = useState("All");

const [page, setPage] = useState(1);

const [limit, setLimit] = useState(10);

const [discovering, setDiscovering] = useState(false);

const [discoveryResult, setDiscoveryResult] = useState(null);

const [discoveryError, setDiscoveryError] = useState("");
const [refreshKey, setRefreshKey] = useState(0);

const [pagination, setPagination] = useState({
    current_page: 1,
    limit: 10,
    total_jobs: 0,
    total_pages: 0
});

    
// 1. Delay search requests while typing
useEffect(() => {

    const timer = setTimeout(() => {

        setDebouncedSearch(search.trim());

    }, 400);

    return () => clearTimeout(timer);

}, [search]);


// 2. Fetch dashboard statistics
useEffect(() => {

    const controller = new AbortController();

    async function fetchStats() {

        try {

            const response = await axios.get(
                `${API}/stats`,
                {
                    signal: controller.signal
                }
            );

            setStats(response.data.statistics);

            setSources(response.data.sources);

        } catch (error) {

            if (!axios.isCancel(error)) {

                console.error(
                    "Statistics error:",
                    error
                );

            }
        }
    }

    fetchStats();

    return () => controller.abort();

}, [refreshKey]);


// 3. Fetch jobs using search and filters
useEffect(() => {

    const controller = new AbortController();

    async function fetchJobs() {

        try {

            setLoading(true);

            setError("");

            const response = await axios.get(API, {

                params: {

                    search: debouncedSearch,

                    status: status,

                    source: source,

                    page: page,

                    limit: limit

                },

                signal: controller.signal

            });


            if (!controller.signal.aborted) {

                setJobs(response.data.jobs);

                setPagination(
                    response.data.pagination
                );

            }

        } catch (error) {

            if (!axios.isCancel(error)) {

                setError(
                    "Failed to load jobs. Please check your backend server."
                );

                console.error(error);

            }

        } finally {

            if (!controller.signal.aborted) {

                setLoading(false);

            }
        }
    }

    fetchJobs();

    return () => controller.abort();

}, [debouncedSearch, status, source, page, limit, refreshKey]);


async function openJobDetails(jobId) {

    if (detailsRequestRef.current) {
        detailsRequestRef.current.abort();
    }

    const controller = new AbortController();

    detailsRequestRef.current = controller;

    setSelectedJob(null);
    setDetailsError("");
    setDetailsLoading(true);
    setSelectedJobId(jobId);
    setDetailsOpen(true);

    try {

        const response = await axios.get(
            `${API}/${jobId}`,
            {
                timeout: 10000,
                signal: controller.signal
            }
        );

        if (!controller.signal.aborted) {
            setSelectedJob(response.data.job);
        }

    } catch (error) {

        if (!controller.signal.aborted) {

            setDetailsError(
                "Unable to load job details. Please try again."
            );

        }

    } finally {

        if (!controller.signal.aborted) {
            setDetailsLoading(false);
        }

    }
}




function closeJobDetails() {

    if (detailsRequestRef.current) {

        detailsRequestRef.current.abort();

        detailsRequestRef.current = null;

    }

    setDetailsOpen(false);
    setSelectedJobId(null);
    setSelectedJob(null);
    setDetailsError("");
    setDetailsLoading(false);

}



function parseReasons(value) {

    if (Array.isArray(value)) {
        return value;
    }

    if (typeof value === "string") {

        try {

            const parsed = JSON.parse(value);

            return Array.isArray(parsed)
                ? parsed
                : [];

        } catch (error) {

            return [];

        }

    }

    return [];

}


function formatExperience(job) {

    const min = job.min_experience;

    const max = job.max_experience;

    if (min !== null && min !== undefined) {

        if (max !== null && max !== undefined) {

            return `${min} - ${max} years`;

        }

        return `${min}+ years`;

    }

    return job.experience_required ||
        "Not specified";

}


function getSafeJobUrl(value) {

    try {

        const url = new URL(value);

        if (
            url.protocol === "https:" ||
            url.protocol === "http:"
        ) {

            return url.href;

        }

        return null;

    } catch (error) {

        return null;

    }

}
// Close job details using Escape key
useEffect(() => {

    if (!detailsOpen) {
        return;
    }

    function handleKeyDown(event) {

        if (event.key === "Escape") {
            closeJobDetails();
        }

    }

    const previousOverflow =
        document.body.style.overflow;

    document.body.style.overflow = "hidden";

    window.addEventListener("keydown", handleKeyDown);

    return () => {

        window.removeEventListener("keydown", handleKeyDown);

        document.body.style.overflow = previousOverflow;

    };

}, [detailsOpen]);


// Cancel pending request when leaving dashboard
useEffect(() => {

    return () => {

        if (detailsRequestRef.current) {
            detailsRequestRef.current.abort();
        }

    };

}, []);

async function handleDiscoverJobs() {

    if (discovering) {
        return;
    }

    setDiscovering(true);
    setDiscoveryResult(null);
    setDiscoveryError("");

    try {

        const response = await axios.post(
            `${API}/discover`,
            {},
            {
                timeout: 300000
            }
        );

        setDiscoveryResult(response.data.result);
setPage(1);

setRefreshKey(previous => previous + 1);
        console.log(
            "Discovery completed:",
            response.data.result
        );

    } catch (error) {

        console.error("Discovery error:", error);

        setDiscoveryError(
            "Job discovery could not be confirmed. Please try again later."
        );

    } finally {

        setDiscovering(false);

    }

}

function resetFilters() {

    setSearch("");

    setDebouncedSearch("");

    setStatus("All");

    setSource("All");

    setPage(1);

    setLimit(10);

}

    const statCards = [

    {
        label: "Total Jobs",
        value: stats ? stats.total_jobs : 0,
        icon: BriefcaseBusiness,
        color: "blue",
        description: "Across all sources"
    },

    {
        label: "Matched Jobs",
        value: stats ? stats.matched_jobs : 0,
        icon: CheckCircle,
        color: "green",
        description: "Matches your preferences"
    },

    {
        label: "Needs Review",
        value: stats ? stats.review_jobs : 0,
        icon: Clock,
        color: "orange",
        description: "Requires further evaluation"
    },

    {
        label: "Rejected Jobs",
        value: stats ? stats.rejected_jobs : 0,
        icon: XCircle,
        color: "red",
        description: "Does not meet preferences"
    }

];

    return (

        <main className="jobs-page">

            <div className="jobs-heading">

                <div>

                    <h1>Job Opportunities</h1>

                    <p>
                        Discover and manage your career opportunities.
                    </p>

                </div>

                <button
    className="discover-jobs-btn"
    onClick={handleDiscoverJobs}
    disabled={discovering}
>
    {discovering ? (

        <>
            <LoaderCircle
                size={19}
                className="discover-spinner"
            />

            Discovering Jobs...
        </>

    ) : (

        <>
            <RefreshCw size={19} />

            Discover Jobs
        </>

    )}
</button>

{/* Discovery Loading Message */}

{discovering && (

    <div className="discovery-loading">

        <LoaderCircle
            size={24}
            className="discover-spinner"
        />

        <div>
            <strong>Discovering job opportunities...</strong>

            <p>
                Fetching, filtering and saving jobs.
                Please wait.
            </p>
        </div>

    </div>

)}


{/* Discovery Success Message */}

{discoveryResult && (

    <div className="discovery-success">

        <div className="discovery-result-header">

            <CheckCircle size={25} />

            <div>
                <h3>Job discovery completed!</h3>

                <p>
                    Jobs successfully processed and saved.
                </p>
            </div>

            <button
                className="discovery-close-btn"
                onClick={() => setDiscoveryResult(null)}
                aria-label="Dismiss discovery results"
            >
                <X size={20} />
            </button>

        </div>

        <div className="discovery-result-grid">

            <div className="discovery-result-item">
                <span>Discovered</span>
                <strong>
                    {discoveryResult.pipeline_summary.total_discovered}
                </strong>
            </div>

            <div className="discovery-result-item">
                <span>New Jobs</span>
                <strong>
                    {discoveryResult.database_summary.net_new_jobs}
                </strong>
            </div>

            <div className="discovery-result-item">
                <span>Candidates</span>
                <strong>
                    {discoveryResult.pipeline_summary.candidate_jobs}
                </strong>
            </div>

            <div className="discovery-result-item">
                <span>Matched</span>
                <strong>
                    {discoveryResult.pipeline_summary.matched_jobs}
                </strong>
            </div>

            <div className="discovery-result-item">
                <span>Review</span>
                <strong>
                    {discoveryResult.pipeline_summary.review_jobs}
                </strong>
            </div>

            <div className="discovery-result-item">
                <span>Execution Time</span>
                <strong>
                    {discoveryResult.duration_seconds}s
                </strong>
            </div>

        </div>

    </div>

)}


{/* Discovery Error Message */}

{discoveryError && (

    <div className="discovery-error">

        <XCircle size={24} />

        <p>{discoveryError}</p>

        <button
            className="discovery-close-btn"
            onClick={() => setDiscoveryError("")}
            aria-label="Dismiss discovery error"
        >
            <X size={20} />
        </button>

    </div>

)}

            </div>


{stats && (

    <>

        <section className="jobs-stats-grid">

            {statCards.map(card => {

                const Icon = card.icon;

                return (

                    <article
                        className={`jobs-stat-card ${card.color}`}
                        key={card.label}
                    >

                        <div className="jobs-stat-header">

                            <span>{card.label}</span>

                            <div className="jobs-stat-icon">

                                <Icon size={22} />

                            </div>

                        </div>

                        <h2>{card.value}</h2>

                        <p>{card.description}</p>

                    </article>

                );

            })}

        </section>


        <section className="jobs-source-panel">

            <div className="jobs-source-heading">

                <BarChart3 size={20} />

                <h2>Jobs by Source</h2>

            </div>


            <div className="jobs-source-grid">

                {sources.map(source => {

                    const percentage =
                        stats.total_jobs > 0
                            ? (source.total / stats.total_jobs) * 100
                            : 0;

                    return (

                        <div
                            className="jobs-source-item"
                            key={source.source}
                        >

                            <div className="jobs-source-info">

                                <span>{source.source}</span>

                                <strong>{source.total}</strong>

                            </div>


                            <div className="jobs-source-track">

                                <div
                                    className="jobs-source-fill"
                                    style={{
                                        width: `${percentage}%`
                                    }}
                                />

                            </div>


                            <p>
                                {percentage.toFixed(1)}% of total jobs
                            </p>

                        </div>

                    );

                })}

            </div>

        </section>

    </>

)}


<section className="jobs-filter-panel">

    <div className="jobs-filter-heading">

        <Filter size={20} />

        <h2>Explore Jobs</h2>

    </div>


    <div className="jobs-filter-controls">

        <div className="jobs-search-box">

            <Search size={19} />

            <input

                type="text"

                placeholder="Search job title, company or location..."

                value={search}

                maxLength={200}

                onChange={event => {

                    setSearch(event.target.value);

                    setPage(1);

                }}

            />

        </div>


        <select

            aria-label="Filter by status"

            value={status}

            onChange={event => {

                setStatus(event.target.value);

                setPage(1);

            }}

        >

            <option value="All">All Statuses</option>

            <option value="Matched">Matched</option>

            <option value="Review">Needs Review</option>

            <option value="Rejected">Rejected</option>

        </select>


        <select

            aria-label="Filter by source"

            value={source}

            onChange={event => {

                setSource(event.target.value);

                setPage(1);

            }}

        >

            <option value="All">All Sources</option>

            <option value="LinkedIn">LinkedIn</option>

            <option value="Indeed">Indeed</option>

            <option value="Naukri">Naukri</option>

            <option value="Company Website">
                Company Website
            </option>

        </select>


        <button

            className="jobs-reset-button"

            onClick={resetFilters}

        >

            <RotateCcw size={16} />

            Reset

        </button>

    </div>

</section>


<div className="jobs-results-toolbar">

    <p>

        {loading
            ? "Loading results..."
            : error
                ? "Results unavailable"
                : `${pagination.total_jobs} jobs found`
        }

    </p>


    <select

        aria-label="Jobs per page"

        value={limit}

        onChange={event => {

            setLimit(Number(event.target.value));

            setPage(1);

        }}

    >

        <option value={5}>5 per page</option>

        <option value={10}>10 per page</option>

        <option value={20}>20 per page</option>

        <option value={50}>50 per page</option>

    </select>

</div>

            {loading && (

                <div className="jobs-message">

                    Loading jobs...

                </div>

            )}


            {error && (

                <div className="jobs-error">

                    {error}

                </div>

            )}


            {!loading && !error && jobs.length === 0 && (

                <div className="jobs-message">

                    No jobs found.

                </div>

            )}


            {!loading && !error && (

                <div className="jobs-list">

                    {jobs.map(job => (

                        <article
                            className="job-card"
                            key={job.id}
                        >

                            <div className="job-card-header">

                                <div className="job-company-logo">

                                    {job.company.charAt(0).toUpperCase()}

                                </div>


                                <div className="job-information">

                                    <h2>{job.title}</h2>

                                    <p>{job.company}</p>

                                    <span className="job-location">

                                        {job.location || "Location not specified"}

                                    </span>

                                </div>


                                <span
                                    className={
                                        "job-status " +
                                        job.filter_status.toLowerCase()
                                    }
                                >

                                    {job.filter_status}

                                </span>

                            </div>


                            <div className="job-tags">

                                <span>{job.source}</span>

                                <span>
                                    {job.job_type || "Job type unknown"}
                                </span>

                                <span>
                                    {job.workplace_type || "Workplace unknown"}
                                </span>

                            </div>


<div className="job-card-actions">

    <button
        className="job-details-button"
        onClick={() => openJobDetails(job.id)}
    >

        <Info size={16} />

        View Details

    </button>


    {getSafeJobUrl(job.job_url) && (

        <a
            className="job-original-link"
            href={getSafeJobUrl(job.job_url)}
            target="_blank"
            rel="noopener noreferrer"
        >

            Open Job

            <ExternalLink size={15} />

        </a>

    )}

</div>


                        </article>

                    ))}

                </div>

            )}
            

{!loading && !error && pagination.total_jobs > 0 && (

    <div className="jobs-pagination">

        <p className="jobs-pagination-info">

            Showing{" "}

            {(pagination.current_page - 1) *
                pagination.limit + 1}

            {" - "}

            {Math.min(

                pagination.current_page *
                    pagination.limit,

                pagination.total_jobs

            )}

            {" of "}

            {pagination.total_jobs} jobs

        </p>


        <div className="jobs-pagination-buttons">

            <button

                disabled={page <= 1}

                onClick={() =>

                    setPage(previous => previous - 1)

                }

            >

                <ChevronLeft size={17} />

                Previous

            </button>


            <span className="jobs-page-number">

                {pagination.current_page}

                {" / "}

                {pagination.total_pages}

            </span>


            <button

                disabled={page >= pagination.total_pages}

                onClick={() =>

                    setPage(previous => previous + 1)

                }

            >

                Next

                <ChevronRight size={17} />

            </button>

        </div>

    </div>

)}


{detailsOpen && (

    <div
        className="job-modal-overlay"
        onClick={closeJobDetails}
    >

        <section
            className="job-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Job details"
            onClick={event => event.stopPropagation()}
        >

            <button
                className="job-modal-close"
                onClick={closeJobDetails}
                aria-label="Close job details"
                autoFocus
            >

                <X size={23} />

            </button>


            {detailsLoading && (

                <div className="jobs-message">

                    Loading job details...

                </div>

            )}


            {detailsError && (

                <div className="jobs-error">

                    {detailsError}

                </div>

            )}


            {!detailsLoading &&
                !detailsError &&
                selectedJob && (

                <>

                    <div className="job-modal-header">

                        <div className="job-modal-logo">

                            <Building2 size={30} />

                        </div>

                        <div>

                            <h2>{selectedJob.title}</h2>

                            <p>{selectedJob.company}</p>

                            <span className="job-modal-location">

                                <MapPin size={15} />

                                {selectedJob.location ||
                                    "Location not specified"}

                            </span>

                        </div>

                    </div>


                    <div className="job-modal-status">

                        <span
                            className={
                                "job-status " +
                                selectedJob.filter_status.toLowerCase()
                            }
                        >

                            {selectedJob.filter_status}

                        </span>

                    </div>


                    <div className="job-modal-info-grid">

                        <div>

                            <span>Experience</span>

                            <strong>
                                {formatExperience(selectedJob)}
                            </strong>

                        </div>


                        <div>

                            <span>Employment Type</span>

                            <strong>
                                {selectedJob.job_type ||
                                    "Not specified"}
                            </strong>

                        </div>


                        <div>

                            <span>Workplace</span>

                            <strong>
                                {selectedJob.workplace_type ||
                                    "Not specified"}
                            </strong>

                        </div>


                        <div>

                            <span>Source</span>

                            <strong>{selectedJob.source}</strong>

                        </div>


                        <div>

                            <span>Detected Role</span>

                            <strong>
                                {selectedJob.detected_role ||
                                    "Unknown"}
                            </strong>

                        </div>


                        <div>

                            <span>Seniority</span>

                            <strong>
                                {selectedJob.seniority ||
                                    "Unknown"}
                            </strong>

                        </div>


                        <div>

                            <span>Salary</span>

                            <strong>
                                {selectedJob.salary ||
                                    "Not specified"}
                            </strong>

                        </div>


                        <div>

                            <span>Vacancy Status</span>

                            <strong>

                                {selectedJob.is_active === null
                                    ? "Unverified"
                                    : Number(selectedJob.is_active) === 1
                                        ? "Active"
                                        : "Inactive"}

                            </strong>

                        </div>

                    </div>


                    {[
                        {
                            title: "Matching Reasons",
                            reasons: parseReasons(
                                selectedJob.matched_reasons
                            ),
                            color: "green",
                            icon: CheckCircle
                        },
                        {
                            title: "Reasons for Review",
                            reasons: parseReasons(
                                selectedJob.review_reasons
                            ),
                            color: "orange",
                            icon: Clock
                        },
                        {
                            title: "Rejection Reasons",
                            reasons: parseReasons(
                                selectedJob.rejection_reasons
                            ),
                            color: "red",
                            icon: XCircle
                        }
                    ].map(group => {

                        const Icon = group.icon;

                        if (group.reasons.length === 0) {
                            return null;
                        }

                        return (

                            <div
                                className={
                                    `job-reasons-section ${group.color}`
                                }
                                key={group.title}
                            >

                                <h3>{group.title}</h3>

                                {group.reasons.map(
                                    (reason, index) => (

                                        <div
                                            className="job-reason-item"
                                            key={index}
                                        >

                                            <Icon size={17} />

                                            <span>{reason}</span>

                                        </div>

                                    )
                                )}

                            </div>

                        );

                    })}


                    <div className="job-description-section">

                        <h3>Job Description</h3>

                        <p>

                            {selectedJob.description ||
                                "Full description is not available. Please visit the original job listing."}

                        </p>

                    </div>


                    <div className="job-modal-footer">

                        <button
                            className="job-details-button"
                            onClick={closeJobDetails}
                        >

                            Close

                        </button>


                        {getSafeJobUrl(selectedJob.job_url) && (

                            <a
                                className="job-original-link"
                                href={getSafeJobUrl(
                                    selectedJob.job_url
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                            >

                                Open Original Job

                                <ExternalLink size={17} />

                            </a>

                        )}

                    </div>

                </>

            )}

        </section>

    </div>

)}


        </main>

    );
}


export default Jobs;
