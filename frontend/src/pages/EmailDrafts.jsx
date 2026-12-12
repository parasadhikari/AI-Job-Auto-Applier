import { useEffect, useState } from "react";
import RecruitmentApproval from "../components/RecruitmentApproval";
import axios from "axios";

import {
    Mail,
    Sparkles,
    Copy,
    Save,
    LoaderCircle
} from "lucide-react";

import { API_BASE_URL } from "../config/api";

import "./EmailDrafts.css";


function EmailDrafts() {

    const [jobs, setJobs] = useState([]);

    const [drafts, setDrafts] = useState([]);

    const [selectedJob, setSelectedJob] = useState("");

    const [method, setMethod] = useState("AI");

    const [generating, setGenerating] = useState(false);

    const [saving, setSaving] = useState(false);

    const [activeDraft, setActiveDraft] = useState(null);

    const [subject, setSubject] = useState("");

    const [body, setBody] = useState("");

    const [message, setMessage] = useState("");

    const [error, setError] = useState("");

    const [safetyResult, setSafetyResult] = useState(null);

    const [applicationLoading, setApplicationLoading] = useState(false);

    const [applicationMessage, setApplicationMessage] = useState("");

    const busy = saving || generating || applicationLoading;
    const dirty = Boolean(activeDraft && (
        subject !== activeDraft.email_subject || body !== activeDraft.email_body
    ));

    async function loadData() {

        try {

            const [jobResponse, draftResponse] =
                await Promise.all([

                    axios.get(
                        `${API_BASE_URL}/ai/matches`
                    ),

                    axios.get(
                        `${API_BASE_URL}/emails/drafts`
                    )

                ]);

            const eligibleJobs =
                jobResponse.data.matches.filter(job =>

                    job.recommendation !==
                        "Not Recommended" &&

                    job.filter_status !== "Rejected"

                );

            setJobs(eligibleJobs);

            setDrafts(draftResponse.data.drafts);

        } catch {

            setError("Unable to load email data.");

        }
    }


    useEffect(() => {

        loadData();

    }, []);


    function openDraft(draft) {

        setSafetyResult(null);
        setApplicationMessage("");
        setActiveDraft(draft);

        setSubject(draft.email_subject);

        setBody(draft.email_body);
    }


    async function handleGenerate() {

        if (!selectedJob || busy) {
            return;
        }

        setGenerating(true);

        setMessage("");

        setError("");

        try {

            const response = await axios.post(

                `${API_BASE_URL}/emails/generate`,

                {
                    job_id: Number(selectedJob),
                    method: method
                },

                {
                    timeout: 300000
                }

            );

            openDraft(response.data.result.draft);

            setMessage(

                response.data.result.cached
                    ? "Existing draft loaded."
                    : "Application email generated."

            );

            await loadData();

        } catch {

            setError(
                "Email generation failed. Check the backend or try Template mode."
            );

        } finally {

            setGenerating(false);
        }
    }


    async function handleSave() {

        if (!activeDraft || busy || activeDraft.status === "Sent") {
            return;
        }

        setSaving(true);

        setError("");

        setMessage("");

        try {

            await axios.put(

                `${API_BASE_URL}/emails/drafts/${activeDraft.id}`,

                {
                    email_subject: subject,
                    email_body: body
                }

            );

            setActiveDraft(previous => ({
                ...previous, email_subject: subject, email_body: body, status: "Draft"
            }));
            setSafetyResult(null);
            setApplicationMessage("");
            setMessage("Draft saved successfully.");

            await loadData();

        } catch {

            setError("Unable to save draft.");

        } finally {

            setSaving(false);
        }
    }


    async function handleCopy() {

        try {

            await navigator.clipboard.writeText(

                `Subject: ${subject}\n\n${body}`

            );

            setMessage("Email copied to clipboard.");

        } catch {

            setError("Unable to copy email.");
        }
    }


    function applicationError(error, fallback) {
        const data = error.response && error.response.data;
        return data && data.message ? data.message : fallback;
    }

    async function handleApproveDraft() {
        if (!activeDraft || busy || dirty || activeDraft.status !== "Draft") return;
        if (!window.confirm("Have you reviewed the saved email content?")) return;
        setApplicationLoading(true);
        setSafetyResult(null);
        setApplicationMessage("");
        try {
            const response = await axios.post(
                `${API_BASE_URL}/emails/drafts/${activeDraft.id}/approve`
            );
            setActiveDraft(previous => ({ ...previous, status: "Approved" }));
            setApplicationMessage(response.data.message);
            await loadData();
        } catch (error) {
            setApplicationMessage(applicationError(error, "Unable to approve draft."));
        } finally {
            setApplicationLoading(false);
        }
    }

    async function handleCheckSafety() {
        if (!activeDraft || busy || dirty) return;
        setApplicationLoading(true);
        setSafetyResult(null);
        setApplicationMessage("");
        try {
            const response = await axios.get(
                `${API_BASE_URL}/emails/drafts/${activeDraft.id}/safety`
            );
            setSafetyResult(response.data.safety);
            setApplicationMessage(response.data.safety.eligible
                ? "Application safety checks passed."
                : "Application blocked by safety checks.");
        } catch (error) {
            setApplicationMessage(applicationError(error, "Unable to check safety."));
        } finally {
            setApplicationLoading(false);
        }
    }

    async function handleSubmitApplication() {
        if (!activeDraft || busy || dirty || !safetyResult ||
            !safetyResult.eligible || safetyResult.draft_id !== activeDraft.id ||
            activeDraft.status !== "Approved" ||
            (!safetyResult.dry_run && !safetyResult.live_sending_enabled)) return;
        if (!window.confirm(safetyResult.dry_run
            ? "Validate application without sending?"
            : "Send this application with your resume?")) return;
        setApplicationLoading(true);
        setApplicationMessage("");
        setSafetyResult(null);
        try {
            const response = await axios.post(
                `${API_BASE_URL}/emails/drafts/${activeDraft.id}/submit`,
                { confirm: true }
            );
            if (response.data.sent === true) {
                setActiveDraft(previous => ({ ...previous, status: "Sent" }));
                setApplicationMessage("Application submitted successfully.");
                await loadData();
            } else {
                setApplicationMessage(response.data.message || "Nothing sent.");
            }
        } catch (error) {
            const data = error.response && error.response.data;
            setApplicationMessage(data && Array.isArray(data.blockers)
                ? data.blockers.join("; ")
                : applicationError(error, "Submission outcome unknown. Verify before retrying."));
        } finally {
            setApplicationLoading(false);
        }
    }

    return (
        

        <main className="email-page">

            <header className="email-heading">

                <h1>
                    <Mail size={30} />
                    Application Emails
                </h1>

                <p>
                    Generate and manage personalized
                    job application drafts.
                </p>

            </header>


            {message && (

                <div className="email-success">
                    {message}
                </div>

            )}

            {error && (

                <div className="email-error">
                    {error}
                </div>

            )}


            <section className="email-generator">

                <h2>Generate Application Email</h2>

                <label>Select a job</label>

                <select
                    value={selectedJob}
                    onChange={event =>
                        setSelectedJob(event.target.value)
                    }
                >

                    <option value="">
                        Choose an analyzed job
                    </option>

                    {jobs.map(job => (

                        <option
                            key={job.job_id}
                            value={job.job_id}
                        >

                            {job.title} — {job.company}
                            {" — "}
                            {Number(job.match_score)}%

                        </option>

                    ))}

                </select>


                <label>Generation method</label>

                <select
                    value={method}
                    onChange={event =>
                        setMethod(event.target.value)
                    }
                >

                    <option value="AI">
                        Gemini AI — Personalized
                    </option>

                    <option value="Template">
                        Template — No API usage
                    </option>

                </select>


                <button
                    className="email-primary"
                    disabled={!selectedJob || busy}
                    onClick={handleGenerate}
                >

                    {generating

                        ? <LoaderCircle
                            size={18}
                            className="email-spinner"
                        />

                        : <Sparkles size={18} />

                    }

                    {generating
                        ? "Generating..."
                        : "Generate Email"
                    }

                </button>

            </section>


            <section className="email-workspace">

                <aside className="email-drafts">

                    <h2>Saved Drafts ({drafts.length})</h2>

                    {drafts.length === 0 && (

                        <p>No saved drafts yet.</p>

                    )}

                    {drafts.map(draft => (

                        <button
                            key={draft.id}
                            className={
                                activeDraft &&
                                activeDraft.id === draft.id
                                    ? "email-draft-item selected"
                                    : "email-draft-item"
                            }
                            onClick={() => openDraft(draft)}
                            disabled={busy}
                        >

                            <strong>{draft.company}</strong>

                            <span>{draft.title}</span>

                            <small>
                                {draft.generation_method}
                                {" · "}
                                {draft.status}
                            </small>

                        </button>

                    ))}

                </aside>


                <section className="email-editor">

                    <h2>Email Preview</h2>

                    {!activeDraft ? (

                        <div className="email-empty">

                            <Mail size={42} />

                            <p>
                                Generate or select an email draft.
                            </p>

                        </div>

                    ) : (

                        <>

                            <label>Recipient</label>

                            <div className="email-recipient">

                                {activeDraft.recipient_email ||
                                    "No verified email recipient available"
                                }

                            </div>


                            <label>Subject</label>

                            <input
                                value={subject}
                                maxLength={255}
                                disabled={busy || activeDraft.status === "Sent"}
                                onChange={event => {
                                    setSubject(event.target.value);
                                    setSafetyResult(null);
                                    setApplicationMessage("");
                                }}
                            />


                            <label>Email body</label>

                            <textarea
                                value={body}
                                rows={18}
                                maxLength={10000}
                                disabled={busy || activeDraft.status === "Sent"}
                                onChange={event => {
                                    setBody(event.target.value);
                                    setSafetyResult(null);
                                    setApplicationMessage("");
                                }}
                            />


                            <div className="email-actions">

                                <button
                                    className="email-secondary"
                                    onClick={handleCopy}
                                >

                                    <Copy size={17} />

                                    Copy Email

                                </button>


                                <button
                                    className="email-primary"
                                    disabled={
                                        busy ||
                                        activeDraft.status === "Sent" ||
                                        !subject.trim() ||
                                        !body.trim()
                                    }
                                    onClick={handleSave}
                                >

                                    <Save size={17} />

                                    {saving
                                        ? "Saving..."
                                        : "Save Changes"
                                    }

                                </button>

                            </div>


                            <div className="application-controls">
                                <h3>Application Submission</h3>
                                <div className="application-status">
                                    Draft Status: <span>{activeDraft.status || "Draft"}</span>
                                </div>
                                {dirty && <p>Save changes before approval or submission.</p>}
                                <div className="application-action-buttons">
                                    <button className="application-btn approve-btn"
                                        onClick={handleApproveDraft}
                                        disabled={busy || dirty || activeDraft.status !== "Draft"}>
                                        Approve Email
                                    </button>
                                    <button className="application-btn safety-btn"
                                        onClick={handleCheckSafety} disabled={busy || dirty}>
                                        Check Safety
                                    </button>
                                    <button className="application-btn submit-btn"
                                        onClick={handleSubmitApplication}
                                        disabled={busy || dirty || !safetyResult ||
                                            !safetyResult.eligible || safetyResult.draft_id !== activeDraft.id ||
                                            activeDraft.status !== "Approved" ||
                                            (!safetyResult.dry_run && !safetyResult.live_sending_enabled)}>
                                        {safetyResult && safetyResult.dry_run ? "Run Dry Test" : "Submit Application"}
                                    </button>
                                </div>
                                {applicationLoading && <p>Processing application...</p>}
                                {applicationMessage && <div className="application-message" role="status">{applicationMessage}</div>}
                                {safetyResult && (
                                    <div className="application-safety-result">
                                        <h4>{safetyResult.eligible ? "Safety Checks Passed" : "Application Blocked"}</h4>
                                        <p>Daily usage: {safetyResult.daily_used} / {safetyResult.daily_limit}</p>
                                        <p>Dry-run mode: {safetyResult.dry_run ? "ON" : "OFF"}</p>
                                        <p>Live sending: {safetyResult.live_sending_enabled ? "Enabled" : "Disabled"}</p>
                                        {safetyResult.blockers.map((blocker, index) => (
                                            <div className="application-blocker" key={index}>⚠ {blocker}</div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <p className="email-note">

                                {activeDraft.status === "Sent"
                                    ? "Gmail submission recorded."
                                    : "Draft approval alone does not send email."}

                            </p>

                        </>

                    )}

                </section>

            </section>

            
<RecruitmentApproval />
        </main>

    );
}

export default EmailDrafts;