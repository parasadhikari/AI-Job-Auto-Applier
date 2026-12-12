import { useEffect, useState } from "react";
import axios from "axios";

import {
    Settings,
    Clock,
    Play,
    Save,
    ShieldCheck,
    RefreshCw
} from "lucide-react";

import { API_BASE_URL } from "../config/api";
import "./Automation.css";

const API = `${API_BASE_URL}/automation`;

function Automation() {

    const [settings, setSettings] = useState(null);
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [running, setRunning] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    async function loadData() {

        try {

            const [settingsResponse, historyResponse] =
                await Promise.all([
                    axios.get(`${API}/settings`),
                    axios.get(`${API}/history`)
                ]);

            setSettings(settingsResponse.data.settings);
            setHistory(historyResponse.data.history);

        } catch {

            setError("Unable to load automation data.");

        } finally {

            setLoading(false);
        }
    }

    useEffect(() => {
        loadData();
    }, []);

    function updateField(name, value) {

        setSettings(previous => ({
            ...previous,
            [name]: value
        }));
    }

    async function saveSettings() {

        setSaving(true);
        setMessage("");
        setError("");

        try {

            const response = await axios.put(
                `${API}/settings`,
                {
                    automation_enabled:
                        Boolean(settings.automation_enabled),

                    auto_email_apply:
                        Boolean(settings.auto_email_apply),

                    daily_application_limit:
                        Number(settings.daily_application_limit),

                    minimum_match_score:
                        Number(settings.minimum_match_score)
                }
            );

            setSettings(response.data.settings);
            setMessage("Automation settings saved.");

        } catch {

            setError("Unable to save automation settings.");

        } finally {

            setSaving(false);
        }
    }

    async function runNow() {

        if (running || saving) return;

        if (!window.confirm(
            "Run job discovery, AI matching and draft generation now?"
        )) return;

        setRunning(true);
        setMessage("");
        setError("");

        try {

            const response = await axios.post(
                `${API}/run`,
                { confirm: true },
                { timeout: 600000 }
            );

            const result = response.data;

            if (result.success) {

                setMessage("Automation completed successfully.");

            } else {

                setError(
                    result.message ||
                    "Automation completed with errors. Check history."
                );
            }

        } catch {

            setError(
                "Automation result could not be confirmed. Check history before retrying."
            );

        } finally {

            await loadData();
            setRunning(false);
        }
    }

    function formatDate(value) {

        if (!value) return "Not available";

        return new Date(value).toLocaleString("en-IN", {
            timeZone: "Asia/Kolkata"
        });
    }

    return (

        <main className="automation-page">

            <header className="automation-heading">

                <div>

                    <h1>
                        <Settings size={28} />
                        Automation Settings
                    </h1>

                    <p>
                        Configure and monitor your daily job automation.
                    </p>

                </div>

                <button
                    className="automation-primary"
                    onClick={runNow}
                    disabled={running || loading || saving}
                >
                    <Play size={17} />

                    {running ? "Running..." : "Run Now"}

                </button>

            </header>

            {error && (
                <p className="automation-error">{error}</p>
            )}

            {message && (
                <p className="automation-success">{message}</p>
            )}

            {running && (

                <div className="automation-notice">

                    Job discovery, AI matching and email draft
                    generation are running. Please wait.

                </div>

            )}

            {loading && <p>Loading automation settings...</p>}

            {settings && (

                <section className="automation-grid">

                    <article className="automation-card">

                        <h2>Automation Controls</h2>

                        <label className="automation-toggle">

                            <div>
                                <strong>Daily Automation</strong>

                                <small>
                                    Enable scheduled job discovery
                                    and matching.
                                </small>
                            </div>

                            <input
                                type="checkbox"
                                checked={
                                    Boolean(settings.automation_enabled)
                                }
                                onChange={event =>
                                    updateField(
                                        "automation_enabled",
                                        event.target.checked
                                    )
                                }
                                disabled={running || saving}
                            />

                        </label>

                        <label className="automation-toggle">

                            <div>
                                <strong>Automatic Email Applications</strong>

                                <small>
                                    Live sending is currently unavailable.
                                </small>
                            </div>

                            <input
                                type="checkbox"
                                checked={false}
                                disabled
                            />

                        </label>

                        <label className="automation-toggle">

                            <div>
                                <strong>Portal Auto Apply</strong>

                                <small>
                                    Manual application assistance only.
                                </small>
                            </div>

                            <input
                                type="checkbox"
                                checked={false}
                                disabled
                            />

                        </label>

                        <label className="automation-field">

                            Daily Application Limit

                            <input
                                type="number"
                                min="1"
                                max="5"
                                value={
                                    settings.daily_application_limit
                                }
                                onChange={event =>
                                    updateField(
                                        "daily_application_limit",
                                        event.target.value
                                    )
                                }
                                disabled={running || saving}
                            />

                        </label>

                        <label className="automation-field">

                            Minimum Match Score (%)

                            <input
                                type="number"
                                min="75"
                                max="100"
                                value={
                                    settings.minimum_match_score
                                }
                                onChange={event =>
                                    updateField(
                                        "minimum_match_score",
                                        event.target.value
                                    )
                                }
                                disabled={running || saving}
                            />

                        </label>

                        <button
                            className="automation-primary"
                            onClick={saveSettings}
                            disabled={saving || running}
                        >
                            <Save size={17} />

                            {saving ? "Saving..." : "Save Settings"}

                        </button>

                    </article>

                    <div className="automation-side">

                        <article className="automation-card">

                            <h2>
                                <Clock size={22} />
                                Daily Schedule
                            </h2>

                            <div className="automation-time">
                                09:00 AM
                            </div>

                            <p>Asia/Kolkata — IST</p>

                            <p>
                                Status: {
                                    settings.automation_enabled
                                        ? "Enabled"
                                        : "Disabled"
                                }
                            </p>

                            <p>
                                Last Run: {
                                    formatDate(settings.last_run_at)
                                }
                            </p>

                        </article>

                        <article className="automation-card">

                            <h2>
                                <ShieldCheck size={22} />
                                Safety Controls
                            </h2>

                            <p>Dry-run mode: Enabled</p>

                            <p>Live email sending: Disabled</p>

                            <p>Portal submission: Disabled</p>

                            <div className="automation-notice">

                                No employer emails are sent
                                by the current automated pipeline.

                            </div>

                        </article>

                    </div>

                </section>

            )}

            <section className="automation-card automation-history">

                <header className="automation-history-heading">

                    <h2>Automation History</h2>

                    <button
                        className="automation-secondary"
                        onClick={loadData}
                        disabled={running || loading}
                    >
                        <RefreshCw size={16} />
                        Refresh
                    </button>

                </header>

                {history.length === 0 && (

                    <p>No automation runs recorded yet.</p>

                )}

                {history.map(run => (

                    <article
                        className="automation-run"
                        key={run.id}
                    >

                        <div className="automation-run-heading">

                            <strong>
                                Run #{run.id} — {run.trigger_type}
                            </strong>

                            <span
                                className={
                                    "automation-status " +
                                    run.status.toLowerCase()
                                }
                            >
                                {run.status}
                            </span>

                        </div>

                        <small>
                            {formatDate(run.started_at)}
                        </small>

                        <div className="automation-run-stats">

                            <div>
                                <span>Discovered</span>
                                <strong>{run.jobs_discovered}</strong>
                            </div>

                            <div>
                                <span>Analyzed</span>
                                <strong>{run.jobs_analyzed}</strong>
                            </div>

                            <div>
                                <span>Drafts</span>
                                <strong>{run.emails_generated}</strong>
                            </div>

                            <div>
                                <span>Sent</span>
                                <strong>{run.emails_sent}</strong>
                            </div>

                        </div>

                        {run.error_message && (

                            <p className="automation-error">
                                {run.error_message}
                            </p>

                        )}

                    </article>

                ))}

            </section>

        </main>

    );
}

export default Automation;