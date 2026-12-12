const jwt = require("jsonwebtoken");

function authenticate(req, res, next) {

    const authorization = req.headers.authorization;

    if (!authorization ||
        !authorization.startsWith("Bearer ")
    ) {

        return res.status(401).json({
            success: false,
            message: "Authentication required"
        });
    }

    const token = authorization.split(" ")[1];

    try {

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET, {
                algorithms: ["HS256"],
                issuer: "ai-job-auto-applier",
                audience: "job-applier-user"
            }
        );

        if (decoded.userId !== 1) {

            return res.status(403).json({
                success: false,
                message: "Access denied"
            });
        }

        req.user = decoded;

        next();

    } catch {

        return res.status(401).json({
            success: false,
            message: "Invalid or expired token"
        });
    }
}

module.exports = authenticate;