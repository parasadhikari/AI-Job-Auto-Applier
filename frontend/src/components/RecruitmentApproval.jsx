
import { useEffect, useState } from "react";
import axios from "axios";
import { API_BASE_URL } from "../config/api";

import "./RecruitmentApproval.css";

export default function RecruitmentApproval() {

    const [invitations, setInvitations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    async function loadInvitations() {

        setLoading(true);
        setError("");

        try {

            const response = await axios.get(
                `${API_BASE_URL}/emails/recruitment/pending`
            );

            setInvitations(
                response.data.invitations || []
            );

        } catch {

            setError("Unable to load recruitment invitations.");

        } finally {

            setLoading(false);
        }
    }

    useEffect(function() {

        loadInvitations();

    }, []);

    function getEvidence(value) {

        try {

            const data = typeof value === "string"
                ? JSON.parse(value)
                : value;

            return Array.isArray(data) ? data : [];

        } catch {

            return [];
        }
    }

    async function approve(job, invitation) {

        const confirmed = window.confirm(
            `Approve ${invitation.email} for ${job.company}?\n\n` +
            "Only approve if the official vacancy explicitly accepts email applications."
        );

        if (!confirmed) return;

        setBusy(true);
        setError("");
        setMessage("");

        try {

            await axios.post(
                `${API_BASE_URL}/emails/recruitment/${job.id}/approve`,
                {
                    email: invitation.email,
                    confirm: true
                }
            );

            setMessage(
                "Recipient approved. Review the email draft before submission."
            );

            await loadInvitations();

        } catch {

            setError(
                "Approval failed. Refresh and review the official invitation."
            );

        } finally {

            setBusy(false);
        }
    }

    return (

        <section className="recruitment-panel">

            <div className="recruitment-header">

                <div>
                    <h2>Recruitment Approvals</h2>
                    <p>
                        Review verified email application invitations.
                    </p>
                </div>

                <button
                    onClick={loadInvitations}
                    disabled={loading || busy}
                >
                    Refresh
                </button>

            </div>

            {message && <p role="status">{message}</p>}

            {error && <p role="alert">{error}</p>}

            {loading && <p>Loading invitations...</p>}

            {!loading && !error &&
                invitations.length === 0 && (

                <div className="recruitment-empty">

                    <h3>No pending invitations</h3>

                    <p>
                        New official recruitment invitations
                        will appear here after verification.
                    </p>

                </div>
            )}

            {invitations.map(function(job) {

                const evidence = getEvidence(
                    job.email_verification_evidence
                );

                return (

                    <article
                        className="recruitment-item"
                        key={job.id}
                    >

                        <h3>{job.title}</h3>

                        <p>{job.company}</p>

                        <a
                            href={job.job_url}
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            Review official vacancy
                        </a>

                        {evidence.map(function(item, index) {

                            return (

                                <div
                                    className="recruitment-evidence"
                                    key={index}
                                >

                                    <strong>{item.email}</strong>

                                    <p>{item.evidence}</p>

                                    <button
                                        disabled={busy || loading}
                                        onClick={() => approve(job, item)}
                                    >
                                        Approve recipient
                                    </button>

                                </div>
                            );
                        })}

                    </article>
                );
            })}

        </section>
    );
}
