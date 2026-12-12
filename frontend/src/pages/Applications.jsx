import { useEffect, useState } from "react";
import axios from "axios";

import {
    Briefcase,
    Send,
    Calendar,
    CheckCircle,
    XCircle,
    Clock,
    RefreshCw,
    ExternalLink
} from "lucide-react";

import { API_BASE_URL } from "../config/api";
import "./Applications.css";

const API = `${API_BASE_URL}/applications`;

const transitions = {
    Applied: ["Interview", "Rejected", "Selected"],
    Interview: ["Rejected", "Selected"]
};

function Applications() {

    const [applications, setApplications] = useState([]);
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [updating, setUpdating] = useState(null);
    const [filter, setFilter] = useState("All");
    const [search, setSearch] = useState("");
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    async function loadData() {

        setLoading(true);

        try {

            const [historyResponse, statsResponse] =
                await Promise.all([
                    axios.get(API),
                    axios.get(`${API}/stats`)
                ]);

            setApplications(
                historyResponse.data.applications
            );

            setStats(
                statsResponse.data.statistics
            );

        } catch {

            setError("Unable to load applications.");

        } finally {

            setLoading(false);
        }
    }

    useEffect(() => {
        loadData();
    }, []);

    async function changeStatus(id, status) {

        if (!status) return;

        if (!window.confirm(
            "Update application status to " + status + "?"
        )) return;

        setUpdating(id);
        setError("");
        setMessage("");

        try {

            await axios.patch(
                `${API}/${id}/status`,
                { status: status }
            );

            setMessage("Application status updated.");

            await loadData();

        } catch (error) {

            const response = error.response;

            setError(
                response && response.data.message
                    ? response.data.message
                    : "Unable to update application."
            );

        } finally {

            setUpdating(null);
        }
    }

    function safeUrl(value) {

        try {

            const url = new URL(value);

            return url.protocol === "https:"
                ? url.href
                : null;

        } catch {

            return null;
        }
    }

    function formatDate(value) {

        if (!value) return "Not available";

        return new Date(value).toLocaleDateString(
            "en-IN",
            {
                day: "numeric",
                month: "short",
                year: "numeric"
            }
        );
    }

    const filteredApplications = applications.filter(
        application => {

            const matchesStatus =
                filter === "All" ||
                application.status === filter;

            const text = (
                application.title + " " +
                application.company
            ).toLowerCase();

            return matchesStatus &&
                text.includes(search.toLowerCase());
        }
    );

    const statCards = stats ? [
        ["Total Records", stats.total, Briefcase],
        ["Applied", stats.applied, Send],
        ["Interviews", stats.interviews, Calendar],
        ["Selected", stats.selected, CheckCircle],
        ["Rejected", stats.rejected, XCircle],
        ["Pending", stats.pending, Clock]
    ] : [];

    return (

        <main className="applications-page">

            <header className="applications-heading">

                <div>

                    <h1>Application Tracker</h1>

                    <p>
                        Manage and monitor your job applications.
                    </p>

                </div>

                <button
                    className="applications-refresh"
                    onClick={() => {
                        setError("");
                        setMessage("");
                        loadData();
                    }}
                    disabled={loading}
                >
                    <RefreshCw size={17} />
                    Refresh
                </button>

            </header>

            <section className="applications-stats">

                {statCards.map(([label, value, Icon]) => (

                    <article
                        className="applications-stat-card"
                        key={label}
                    >

                        <Icon size={23} />

                        <span>{label}</span>

                        <strong>{value}</strong>

                    </article>

                ))}

            </section>

            {error && (
                <p className="applications-error">
                    {error}
                </p>
            )}

            {message && (
                <p className="applications-success">
                    {message}
                </p>
            )}

            <section className="applications-filters">

                <h2>Application History</h2>

                <input
                    type="search"
                    placeholder="Search job or company..."
                    value={search}
                    onChange={event =>
                        setSearch(event.target.value)
                    }
                />

                <select
                    value={filter}
                    onChange={event =>
                        setFilter(event.target.value)
                    }
                >

                    {[
                        "All",
                        "Applied",
                        "Interview",
                        "Selected",
                        "Rejected",
                        "Pending",
                        "Failed",
                        "Submitting",
                        "Manual Required",
                        "Matched",
                        "Skipped"
                    ].map(status => (

                        <option
                            key={status}
                            value={status}
                        >
                            {status}
                        </option>

                    ))}

                </select>

            </section>

            {loading && <p>Loading applications...</p>}

            {!loading &&
                filteredApplications.length === 0 && (

                <section className="applications-empty">

                    <Briefcase size={42} />

                    <h3>No applications found</h3>

                    <p>
                        Your recorded applications will appear here.
                    </p>

                </section>

            )}

            <section className="applications-list">

                {filteredApplications.map(application => {

                    const url = safeUrl(
                        application.job_url
                    );

                    const allowedStatuses =
                        transitions[application.status] || [];

                    return (

                        <article
                            className="application-card"
                            key={application.id}
                        >

                            <div className="application-card-header">

                                <div>

                                    <h3>{application.title}</h3>

                                    <p>{application.company}</p>

                                    <small>
                                        {application.location ||
                                            "Location unknown"}
                                    </small>

                                </div>

                                <span
                                    className={
                                        "application-badge status-" +
                                        application.status
                                            .toLowerCase()
                                            .replaceAll(" ", "-")
                                    }
                                >
                                    {application.status}
                                </span>

                            </div>

                            <div className="application-details">

                                <span>
                                    Source: {application.source}
                                </span>

                                <span>
                                    Method: {
                                        application.application_method
                                        || "Not specified"
                                    }
                                </span>

                                <span>
                                    AI Score: {
                                        application.match_score !== null
                                            ? application.match_score + "%"
                                            : "Not analyzed"
                                    }
                                </span>

                                <span>
                                    Applied: {
                                        formatDate(
                                            application.applied_at
                                        )
                                    }
                                </span>

                            </div>

                            {application.error_message && (

                                <p className="applications-error">
                                    {application.error_message}
                                </p>

                            )}

                            <footer className="application-card-footer">

                                {url && (

                                    <a
                                        href={url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        Open Job
                                        <ExternalLink size={15} />
                                    </a>

                                )}

                                {allowedStatuses.length > 0 && (

                                    <select
                                        value=""
                                        disabled={
                                            updating === application.id
                                        }
                                        onChange={event =>
                                            changeStatus(
                                                application.id,
                                                event.target.value
                                            )
                                        }
                                    >

                                        <option value="">
                                            Update Status
                                        </option>

                                        {allowedStatuses.map(status => (

                                            <option
                                                key={status}
                                                value={status}
                                            >
                                                {status}
                                            </option>

                                        ))}

                                    </select>

                                )}

                            </footer>

                        </article>

                    );
                })}

            </section>

        </main>

    );
}

export default Applications;