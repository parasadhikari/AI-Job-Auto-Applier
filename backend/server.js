const express = require("express");
const cors = require("cors");
require("dotenv").config();

// Validate JWT secret
if (!process.env.JWT_SECRET ||
    process.env.JWT_SECRET.length < 64
) {
    throw new Error("A secure JWT_SECRET is required");
}

// Security packages
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");

// Database
const db = require("./config/db");

// Routes
const profileRoutes = require("./routes/profileRoutes");
const jobRoutes = require("./routes/jobRoutes");
const aiMatchingRoutes = require("./routes/aiMatchingRoutes");
const emailRoutes = require("./routes/emailRoutes");
const portalRoutes = require("./routes/portalRoutes");
const applicationRoutes = require("./routes/applicationRoutes");
const automationRoutes = require("./routes/automationRoutes");
const authRoutes = require("./routes/authRoutes");

// Authentication middleware
const authenticate = require("./middleware/authMiddleware");

// Scheduler
const {
    startScheduler
} = require("./services/schedulerService");

const app = express();

// Security middleware
app.use(helmet());

// CORS
app.use(cors({
    origin: "http://localhost:5173"
}));

// Rate limiting
app.use(
    "/api",
    rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 200,
        standardHeaders: true,
        legacyHeaders: false,
        message: {
            success: false,
            message: "Too many requests"
        }
    })
);

// JSON middleware
app.use(express.json({ limit: "100kb" }));

// Public Health API
app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        message: "AI Job Auto Applier backend is running!"
    });
});

// Protected Database test API
app.get("/api/db-test", authenticate, async(req, res) => {
    try {

        await db.query("SELECT 1");

        res.json({
            success: true,
            message: "MySQL database connected successfully!"
        });

    } catch (error) {

        console.error(error.message);

        res.status(500).json({
            success: false,
            message: "Database connection failed"
        });
    }
});

// Authentication routes
app.use("/api/auth", authRoutes);

// Protected routes
app.use("/api/profile", authenticate, profileRoutes);

app.use("/api/jobs", authenticate, jobRoutes);

app.use("/api/ai", authenticate, aiMatchingRoutes);

app.use("/api/emails", authenticate, emailRoutes);

app.use("/api/portal", authenticate, portalRoutes);

app.use("/api/applications", authenticate, applicationRoutes);

app.use("/api/automation", authenticate, automationRoutes);

// Error handling middleware
app.use((err, req, res, next) => {

    console.error(err.message);

    if (res.headersSent) {
        return next(err);
    }

    if (err.code === "LIMIT_FILE_SIZE") {

        return res.status(400).json({
            success: false,
            message: "Resume must be smaller than 5 MB"
        });
    }

    if (err.message === "Only PDF files are allowed") {

        return res.status(400).json({
            success: false,
            message: err.message
        });
    }

    if (err.type === "entity.too.large") {

        return res.status(413).json({
            success: false,
            message: "Request body is too large"
        });
    }

    if (err.type === "entity.parse.failed") {

        return res.status(400).json({
            success: false,
            message: "Invalid JSON request"
        });
    }

    res.status(500).json({
        success: false,
        message: "Something went wrong"
    });
});

// Start server locally
const PORT = process.env.PORT || 5000;

app.listen(PORT, "127.0.0.1", () => {

    console.log(`Server running on http://localhost:${PORT}`);

    startScheduler();
});