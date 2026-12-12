import { useEffect, useState } from "react";

import axios from "axios";

import {
    BrainCircuit,
    Sparkles,
    Target,
    Clock,
    CheckCircle,
    ExternalLink,
    LoaderCircle
} from "lucide-react";

import { API_BASE_URL } from "../config/api";

import "./AiMatches.css";

import PortalApplication from "../components/PortalApplication";

const API = `${API_BASE_URL}/ai`;


function parseSkills(value) {

    if (Array.isArray(value)) {
        return value;
    }

    try {

        const parsed = JSON.parse(value || "[]");

        return Array.isArray(parsed)
            ? parsed
            : [];

    } catch {

        return [];
    }
}


function safeUrl(value) {

    try {

        const url = new URL(value);

        if (
            url.protocol === "https:" ||
            url.protocol === "http:"
        ) {
            return url.href;
        }

    } catch {

        return null;
    }

    return null;
}


function AiMatches() {

    const [matches, setMatches] = useState([]);

    const [stats, setStats] = useState(null);

    const [quota, setQuota] = useState(null);

    const [loading, setLoading] = useState(true);

    const [analyzing, setAnalyzing] = useState(false);

    const [error, setError] = useState("");

    const [message, setMessage] = useState("");

    const [filter, setFilter] = useState("All");


    async function loadData() {

        try {

            const [matchesResponse, statsResponse] =
                await Promise.all([
                    axios.get(`${API}/matches`),
                    axios.get(`${API}/stats`)
                ]);

            setMatches(matchesResponse.data.matches);

            setStats(statsResponse.data.statistics);

            setQuota(statsResponse.data.quota);

        } catch {

            setError("Unable to load AI matching data.");

        } finally {

            setLoading(false);
        }
    }


    useEffect(() => {

        loadData();

    }, []);


    async function handleAnalyze() {

        if (analyzing || !quota || quota.remaining === 0) {
            return;
        }

        setAnalyzing(true);

        setError("");

        setMessage("");

        try {

            const response = await axios.post(
                `${API}/analyze`,
                {
                    limit: Math.min(5, quota.remaining)
                },
                {
                    timeout: 300000
                }
            );

            const result = response.data.result;

            if (response.data.success) {

                setMessage(
                    `${result.processed} jobs analyzed successfully.`
                );

            } else {

                setError(
                    `Matching stopped. ${result.processed} jobs completed.`
                );
            }

        } catch {

            setError(
                "AI matching could not be confirmed. Refresh to check saved results."
            );

        } finally {

            await loadData();

            setAnalyzing(false);
        }
    }


    const filteredMatches = matches.filter(match => {

        return filter === "All" ||
            match.recommendation === filter;
    });


    return (

        <main className="ai-page">

            <header className="ai-heading">

                <div>

                    <h1>
                        <BrainCircuit size={30} />
                        AI Job Matching
                    </h1>

                    <p>
                        Discover how well jobs match your
                        skills and qualifications.
                    </p>

                </div>

                <button
                    className="ai-analyze-button"
                    onClick={handleAnalyze}
                    disabled={
                        analyzing ||
                        !quota ||
                        quota.remaining === 0
                    }
                >

                    {analyzing
                        ? <LoaderCircle className="ai-spinner" size={19} />
                        : <Sparkles size={19} />
                    }

                    {analyzing
                        ? "Analyzing jobs..."
                        : "Analyze Jobs"
                    }

                </button>

            </header>


            {stats && (

                <section className="ai-stats-grid">

                    <article className="ai-stat-card">

                        <BrainCircuit size={22} />

                        <span>Analyzed Jobs</span>

                        <strong>{stats.analyzed}</strong>

                    </article>

                    <article className="ai-stat-card">

                        <Target size={22} />

                        <span>Average Score</span>

                        <strong>
                            {Number(stats.average_score).toFixed(0)}%
                        </strong>

                    </article>

                    <article className="ai-stat-card">

                        <CheckCircle size={22} />

                        <span>Recommended</span>

                        <strong>{stats.recommended}</strong>

                    </article>

                    <article className="ai-stat-card">

                        <Clock size={22} />

                        <span>Needs Review</span>

                        <strong>{stats.review}</strong>

                    </article>

                </section>

            )}


            {quota && (

                <section className="ai-quota">

                    <div className="ai-quota-header">

                        <strong>Daily AI request budget</strong>

                        <span>
                            {quota.used} / {quota.daily_limit}
                        </span>

                    </div>

                    <div className="ai-progress">

                        <div
                            style={{
                                width: `${Math.min(
                                    100,
                                    quota.used /
                                    quota.daily_limit * 100
                                )}%`
                            }}
                        />

                    </div>

                    <p>
                        {quota.remaining} requests remaining
                        in today's application budget.
                    </p>

                </section>

            )}


            {error && (
                <div className="ai-error">{error}</div>
            )}

            {message && (
                <div className="ai-success">{message}</div>
            )}

            {analyzing && (

                <div className="ai-loading">

                    Gemini is analyzing job requirements.
                    Please wait...

                </div>

            )}


            <section className="ai-filter">

                <h2>Matching Results</h2>

                <select
                    value={filter}
                    onChange={event =>
                        setFilter(event.target.value)
                    }
                >

                    <option value="All">All Results</option>

                    <option value="Recommended">
                        Recommended
                    </option>

                    <option value="Review">
                        Needs Review
                    </option>

                    <option value="Not Recommended">
                        Not Recommended
                    </option>

                </select>

            </section>


            {loading && <p>Loading AI matches...</p>}


            {!loading && filteredMatches.length === 0 && (

                <div className="ai-empty">

                    <BrainCircuit size={36} />

                    <h3>No matching results found</h3>

                    <p>
                        Analyze jobs to generate AI scores.
                    </p>

                </div>

            )}


            <section className="ai-results">

                {filteredMatches.map(match => {

                    const score = Number(match.match_score);

                    const scoreColor =
                        score >= 75
                            ? "#16a34a"
                            : score >= 50
                                ? "#d97706"
                                : "#dc2626";

                    const url = safeUrl(match.job_url);

                    return (

                        <article
                            className="ai-result-card"
                            key={match.id}
                        >

                            <div className="ai-result-header">

                                <div>

                                    <h3>{match.title}</h3>

                                    <p>{match.company}</p>

                                    <small>
                                        {match.source}
                                        {" · "}
                                        {match.location || "Location unknown"}
                                    </small>

                                </div>

                                <div
                                    className="ai-score"
                                    style={{ color: scoreColor }}
                                >

                                    {score}%

                                </div>

                            </div>


                            <div className="ai-progress">

                                <div
                                    style={{
                                        width: `${score}%`,
                                        background: scoreColor
                                    }}
                                />

                            </div>


                            <div className="ai-result-tags">

                                <span>{match.recommendation}</span>

                                <span>
                                    {match.confidence} confidence
                                </span>

                                <span>
                                    Filter: {match.filter_status}
                                </span>

                            </div>


                            <h4>AI Analysis</h4>

                            <p className="ai-reason">
                                {match.match_reason}
                            </p>


                            <div className="ai-skills-grid">

                                <div>

                                    <h4>Matching Skills</h4>

                                    <div className="ai-skill-list">

                                        {parseSkills(
                                            match.matching_skills
                                        ).map((skill, index) => (

                                            <span
                                                className="ai-skill-match"
                                                key={index}
                                            >
                                                {skill}
                                            </span>

                                        ))}

                                    </div>

                                </div>

                                <div>

                                    <h4>Missing Skills</h4>

                                    <div className="ai-skill-list">

                                        {parseSkills(
                                            match.missing_skills
                                        ).map((skill, index) => (

                                            <span
                                                className="ai-skill-missing"
                                                key={index}
                                            >
                                                {skill}
                                            </span>

                                        ))}

                                    </div>

                                </div>

                            </div>


                            <footer className="ai-result-footer">

                                <small>{match.model_name}</small>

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

                                <PortalApplication jobId={match.job_id} />

                            </footer>

                        </article>

                    );
                })}

            </section>

        </main>

    );
}

export default AiMatches;