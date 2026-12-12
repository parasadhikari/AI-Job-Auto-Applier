import { useState } from "react";
import axios from "axios";

import {
    ExternalLink,
    Copy,
    X,
    LoaderCircle
} from "lucide-react";

import { API_BASE_URL } from "../config/api";

import "./PortalApplication.css";


function PortalApplication({ jobId }) {

    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [open, setOpen] = useState(false);
const [recording, setRecording] = useState(false);
const [recorded, setRecorded] = useState(false);

    async function prepareApplication() {

        setLoading(true);
        setOpen(true);
        setError("");
        setMessage("");
        setResult(null);
setRecorded(false);

        try {

            const response = await axios.get(
                `${API_BASE_URL}/portal/prepare/${jobId}`
            );

            setResult(response.data.result);

        } catch {

            setError("Unable to prepare application.");

        } finally {

            setLoading(false);
        }
    }


    async function copyValue(value, label) {

        try {

            await navigator.clipboard.writeText(
                String(value)
            );

            setMessage(label + " copied!");

        } catch {

            setMessage("Unable to copy value.");
        }
    }


    function openPortal() {

        if (!result || !result.can_prepare) return;

        try {

            const url = new URL(result.application_url);

            if (url.protocol !== "https:") {
                throw new Error("Invalid URL");
            }

            window.open(
                url.href,
                "_blank",
                "noopener,noreferrer"
            );

        } catch {

            setError("Invalid application URL.");
        }
    }

async function recordApplication() {

    if (!result || recorded || recording) return;

    const confirmed = window.confirm(
        "Have you actually submitted this job application?"
    );

    if (!confirmed) return;

    setRecording(true);
    setMessage("");
    setError("");

    try {

        await axios.post(
            `${API_BASE_URL}/applications/manual`,
            {
                job_id: result.job_id,
                confirm: true
            }
        );

        setRecorded(true);

        setMessage(
            "Application recorded successfully!"
        );

    } catch (error) {

        const response = error.response;

        setError(
            response && response.data.message
                ? response.data.message
                : "Unable to record application."
        );

    } finally {

        setRecording(false);
    }
}
    const candidateFields = result ? [

        ["Full Name", result.candidate.name],

        ["Email", result.candidate.email],

        ["Phone", result.candidate.phone],

        ["Qualification", result.candidate.qualification],

        ["Graduation Year", result.candidate.graduation_year],

        ["Experience", result.candidate.experience_years],

        ["Skills", result.candidate.skills],

        ["LinkedIn", result.candidate.linkedin_url],

        ["GitHub", result.candidate.github_url],

        ["Portfolio", result.candidate.portfolio_url]

    ] : [];


    return (

        <>

            <button
                className="portal-prepare-btn"
                onClick={prepareApplication}
                disabled={loading}
            >
                <ExternalLink size={16} />
                Prepare Application
            </button>

            {open && (

                <div className="portal-overlay">

                    <section
                        className="portal-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Prepare job application"
                    >

                        <header className="portal-header">

                            <h2>Prepare Application</h2>

                            <button
                                className="portal-close"
                                aria-label="Close"
                                onClick={() => setOpen(false)}
                            >
                                <X size={22} />
                            </button>

                        </header>

                        {loading && (

                            <div className="portal-loading">
                                <LoaderCircle size={24} />
                                Preparing application...
                            </div>

                        )}

                        {error && (

                            <p className="portal-error">
                                {error}
                            </p>

                        )}

                        {result && (

                            <>

                                <div className="portal-job">

                                    <h3>{result.title}</h3>

                                    <p>{result.company}</p>

                                    <p>{result.location}</p>

                                    <p>
                                        Portal: {result.portal}
                                    </p>

                                    <p>
                                        Mode: {result.application_mode}
                                    </p>

                                </div>

                                <div className="portal-info">
                                    {result.reason}
                                </div>

                                {result.blockers.map(
                                    (blocker, index) => (

                                        <p
                                            key={index}
                                            className="portal-error"
                                        >
                                            {blocker}
                                        </p>

                                    )
                                )}

                                {result.warnings.map(
                                    (warning, index) => (

                                        <p
                                            key={index}
                                            className="portal-warning"
                                        >
                                            {warning}
                                        </p>

                                    )
                                )}

                                <h3>Candidate Information</h3>

                                <p>
                                    Copy these details while
                                    completing the application.
                                </p>

                                <div className="portal-fields">

                                    {candidateFields.map(
                                        ([label, value]) => (

                                            <div
                                                className="portal-field"
                                                key={label}
                                            >

                                                <div>

                                                    <small>
                                                        {label}
                                                    </small>

                                                    <strong>
                                                        {
                                                            value === null ||
                                                            value === ""
                                                                ? "Not provided"
                                                                : value
                                                        }
                                                    </strong>

                                                </div>

                                                <button
                                                    disabled={
                                                        value === null ||
                                                        value === ""
                                                    }
                                                    aria-label={
                                                        "Copy " + label
                                                    }
                                                    onClick={() =>
                                                        copyValue(
                                                            value,
                                                            label
                                                        )
                                                    }
                                                >
                                                    <Copy size={16} />
                                                </button>

                                            </div>

                                        )
                                    )}

                                </div>

                                <p className="portal-info">

                                    Resume: {
                                        result.candidate.resume_available
                                            ? "Available — upload manually"
                                            : "Not uploaded"
                                    }

                                </p>

                                {message && (

                                    <p className="portal-message">
                                        {message}
                                    </p>

                                )}

                                <button
                                    className="portal-open-btn"
                                    disabled={!result.can_prepare}
                                    onClick={openPortal}
                                >

                                    <ExternalLink size={18} />

                                    Open Application Portal

                                </button>

                                <p className="portal-note">
                                    Opening the portal does not
                                    submit your application.
                                </p>
                                <button
    className="portal-record-btn"
    disabled={recording || recorded}
    onClick={recordApplication}
>
    {
        recorded
            ? "Application Recorded"
            : recording
                ? "Recording..."
                : "Mark as Applied"
    }
</button>

<p className="portal-note">
    Only mark as applied after submitting
    your application on the job portal.
</p>

                            </>

                        )}

                    </section>

                </div>

            )}

        </>

    );
}

export default PortalApplication;