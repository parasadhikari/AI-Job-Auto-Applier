import { useEffect, useState } from "react";
import axios from "axios";
import {
    LogOut,
    Menu,
    X,
    User,
    BriefcaseBusiness,
    Sparkles,
    Mail,
    ClipboardList,
    Settings
} from "lucide-react";

import Profile from "./pages/Profile";
import Jobs from "./pages/Jobs";
import AiMatches from "./pages/AiMatches";
import EmailDrafts from "./pages/EmailDrafts";
import Applications from "./pages/Applications";
import Automation from "./pages/Automation";
import Login from "./pages/Login";

import { API_BASE_URL } from "./config/api";

import {
    getToken,
    logout
} from "./utils/auth";

import "./config/axiosConfig";
import "./App.css";

const navigation = [
    {
        id: "profile",
        label: "My Profile",
        icon: User
    },
    {
        id: "jobs",
        label: "Jobs Dashboard",
        icon: BriefcaseBusiness
    },
    {
        id: "ai",
        label: "AI Matches",
        icon: Sparkles
    },
    {
        id: "emails",
        label: "Application Emails",
        icon: Mail
    },
    {
        id: "applications",
        label: "Applications",
        icon: ClipboardList
    },
    {
        id: "automation",
        label: "Automation",
        icon: Settings
    }
];

function App() {

    const [activePage, setActivePage] = useState("jobs");
    const [menuOpen, setMenuOpen] = useState(false);
    const [user, setUser] = useState(null);
    const [checkingSession, setCheckingSession] =
        useState(true);

    useEffect(() => {

        let mounted = true;

      function handleLogout() {
    setUser(null);
    setActivePage("jobs");
    setMenuOpen(false);
}

        window.addEventListener(
            "auth:logout",
            handleLogout
        );

        async function verifySession() {

            try {

                if (!getToken()) return;

                const response = await axios.get(
                    `${API_BASE_URL}/auth/me`
                );

                if (mounted) {
                    setUser(response.data.user);
                }

            } catch {

                if (mounted) {
                    logout();
                }

            } finally {

                if (mounted) {
                    setCheckingSession(false);
                }
            }
        }

        verifySession();

        return () => {

            mounted = false;

            window.removeEventListener(
                "auth:logout",
                handleLogout
            );
        };

    }, []);

    function handleLogin(loggedInUser) {

        setUser(loggedInUser);
        setActivePage("jobs");
    }

    function handleLogout() {

        if (
            window.confirm(
                "Are you sure you want to log out?"
            )
        ) {
            logout();
        }
    }

    if (checkingSession) {

        return (
            <div className="session-loading">
                Checking session...
            </div>
        );
    }

    if (!user) {

        return <Login onLogin={handleLogin} />;
    }

    return (

        <div className="app">

          
          
            <nav className="navbar">

    <div className="navbar-header">

        <div className="navbar-brand">
            AI Job Auto Applier
        </div>

        <button
            type="button"
            className="hamburger-button"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label={
                menuOpen
                    ? "Close navigation"
                    : "Open navigation"
            }
            aria-expanded={menuOpen}
            aria-controls="main-navigation"
        >
            {menuOpen
                ? <X size={25} />
                : <Menu size={25} />
            }
        </button>

    </div>

    <div
        id="main-navigation"
        className={
            menuOpen
                ? "nav-links menu-open"
                : "nav-links"
        }
    >

        {navigation.map(item => {

            const Icon = item.icon;

            return (

                <button
                    key={item.id}
                    className={
                        activePage === item.id
                            ? "nav-button active"
                            : "nav-button"
                    }
                    onClick={() => {
                        setActivePage(item.id);
                        setMenuOpen(false);
                    }}
                >

                    <Icon
                        size={19}
                        className="mobile-nav-icon"
                    />

                    <span>{item.label}</span>

                </button>

            );

        })}

        <button
            className="nav-button logout-button"
            onClick={handleLogout}
        >
            <LogOut size={18} />
            Logout
        </button>

    </div>

</nav>

            <div className="app-content">

                {activePage === "profile" && <Profile />}

                {activePage === "jobs" && <Jobs />}

                {activePage === "ai" && <AiMatches />}

                {activePage === "emails" && <EmailDrafts />}

                {activePage === "applications" && <Applications />}

                {activePage === "automation" && <Automation />}

            </div>

        </div>
    );
}

export default App;