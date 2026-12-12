const express = require("express");
const { rateLimit } = require("express-rate-limit");

const authenticate = require(
    "../middleware/authMiddleware"
);

const {
    login,
    getCurrentUser
} = require("../controllers/authController");

const router = express.Router();

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    message: {
        success: false,
        message: "Too many login attempts. Try again later."
    }
});

router.post("/login", loginLimiter, login);

router.get("/me", authenticate, getCurrentUser);

module.exports = router;