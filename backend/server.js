const express = require("express");
const cors = require("cors");

require("dotenv").config();

const isProduction =
    process.env.NODE_ENV === "production";

if (!process.env.JWT_SECRET ||
    process.env.JWT_SECRET.length < 64
) {
    throw new Error("A secure JWT_SECRET is required");
}

const helmet = require("helmet");

const {
    rateLimit
} = require("express-rate-limit");

const db = require("./config/db");

const profileRoutes = require("./routes/profileRoutes");
const jobRoutes = require("./routes/jobRoutes");
const aiMatchingRoutes = require("./routes/aiMatchingRoutes");
const emailRoutes = require("./routes/emailRoutes");
const portalRoutes = require("./routes/portalRoutes");
const applicationRoutes = require("./routes/applicationRoutes");
const automationRoutes = require("./routes/automationRoutes");
const authRoutes = require("./routes/authRoutes");

const authenticate = require(
    "./middleware/authMiddleware"
);

const {
    startScheduler
} = require("./services/schedulerService");

const app = express();

app.disable("x-powered-by");

if (isProduction) {
    app.set("trust proxy", 1);
}

app.use(helmet());

// Allowed frontend origins

const allowedOrigins = (
        process.env.FRONTEND_URL ||
        (isProduction ? "" : "http://localhost:5173")
    )
    .split(",")
    .map(origin => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);

app.use(cors({

    origin: function(origin, callback) {

        if (!origin) {
            return callback(null, true);
        }

        if (allowedOrigins.includes(origin)) {
            return callback(null, true);
        }

        return callback(null, false);
    },

    methods: [
        "GET",
        "POST",
        "PUT",
        "PATCH",
        "DELETE",
        "OPTIONS"
    ],

    allowedHeaders: [
        "Content-Type",
        "Authorization"
    ]
}));

// Public health endpoint

app.get("/api/health", (req, res) => {

    res.json({
        success: true,
        message: "AI Job Auto Applier backend is running!"
    });
});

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

app.use(express.json({
    limit: "100kb"
}));

// Protected database test

app.get(
    "/api/db-test",
    authenticate,
    async function(req, res) {

        try {

            await db.query("SELECT 1");

            res.json({
                success: true,
                message: "Database connected successfully!"
            });

        } catch (error) {

            console.error(
                "Database connection failed:",
                error.code || error.name
            );

            res.status(500).json({
                success: false,
                message: "Database connection failed"
            });
        }
    }
);

// Authentication routes

app.use("/api/auth", authRoutes);

// Protected routes

app.use("/api/profile", authenticate, profileRoutes);

app.use("/api/jobs", authenticate, jobRoutes);

app.use("/api/ai", authenticate, aiMatchingRoutes);

app.use("/api/emails", authenticate, emailRoutes);

app.use("/api/portal", authenticate, portalRoutes);

app.use(
    "/api/applications",
    authenticate,
    applicationRoutes
);

app.use(
    "/api/automation",
    authenticate,
    automationRoutes
);

// Unknown endpoints

app.use((req, res) => {

    res.status(404).json({
        success: false,
        message: "Endpoint not found"
    });
});

// Error handling

app.use((err, req, res, next) => {

    console.error(
        "Request failed:",
        err.code || err.name
    );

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

// Server configuration

const PORT = Number(process.env.PORT || 5000);

const HOST = isProduction ?
    "0.0.0.0" :
    "127.0.0.1";

app.listen(PORT, HOST, () => {

    console.log(
        `Server running on ${HOST}:${PORT}`
    );

    console.log(
        "Environment:",
        process.env.NODE_ENV || "development"
    );

    if (!isProduction) {

        startScheduler();

    } else {

        console.log(
            "Cloud scheduling managed by GitHub Actions."
        );
    }
});