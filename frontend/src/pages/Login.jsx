import { useState } from "react";
import axios from "axios";

import {
    BriefcaseBusiness,
    Mail,
    Lock,
    Eye,
    EyeOff,
    LogIn
} from "lucide-react";

import { API_BASE_URL } from "../config/api";
import { saveToken } from "../utils/auth";

import "./Login.css";

function Login({ onLogin }) {

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    async function handleLogin(event) {

        event.preventDefault();

        if (loading) return;

        setLoading(true);
        setError("");

        try {

            const response = await axios.post(
                `${API_BASE_URL}/auth/login`,
                {
                    email: email.trim(),
                    password
                }
            );

            if (!response.data.token) {
                throw new Error("Login token missing");
            }

            saveToken(response.data.token);

            setPassword("");

            onLogin(response.data.user);

        } catch (error) {

            if (
                error.response &&
                error.response.data &&
                error.response.data.message
            ) {

                setError(error.response.data.message);

            } else {

                setError(
                    "Unable to connect. Please check your backend."
                );
            }

        } finally {

            setLoading(false);
        }
    }

    return (

        <main className="login-page">

            <section className="login-card">

                <div className="login-logo">
                    <BriefcaseBusiness size={32} />
                </div>

                <h1>AI Job Auto Applier</h1>

                <p className="login-subtitle">
                    Sign in to manage your job applications.
                </p>

                {error && (
                    <div className="login-error" role="alert">
                        {error}
                    </div>
                )}

                <form onSubmit={handleLogin}>

                    <label htmlFor="login-email">
                        Email Address
                    </label>

                    <div className="login-input-group">

                        <Mail size={19} />

                        <input
                            id="login-email"
                            type="email"
                            placeholder="Enter your email"
                            value={email}
                            onChange={event =>
                                setEmail(event.target.value)
                            }
                            autoComplete="username"
                            required
                            disabled={loading}
                        />

                    </div>

                    <label htmlFor="login-password">
                        Password
                    </label>

                    <div className="login-input-group">

                        <Lock size={19} />

                        <input
                            id="login-password"
                            type={
                                showPassword
                                    ? "text"
                                    : "password"
                            }
                            placeholder="Enter your password"
                            value={password}
                            onChange={event =>
                                setPassword(event.target.value)
                            }
                            autoComplete="current-password"
                            required
                            disabled={loading}
                        />

                        <button
                            type="button"
                            className="login-password-toggle"
                            aria-label={
                                showPassword
                                    ? "Hide password"
                                    : "Show password"
                            }
                            onClick={() =>
                                setShowPassword(!showPassword)
                            }
                        >

                            {showPassword
                                ? <EyeOff size={19} />
                                : <Eye size={19} />
                            }

                        </button>

                    </div>

                    <button
                        type="submit"
                        className="login-submit"
                        disabled={loading}
                    >

                        <LogIn size={19} />

                        {loading ? "Signing in..." : "Sign In"}

                    </button>

                </form>

                <p className="login-footer">
                    Private access · Authorized user only
                </p>

            </section>

        </main>
    );
}

export default Login;