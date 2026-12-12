require("dotenv").config();

const mysql = require("mysql2/promise");
const fs = require("fs");

const mode = process.env.DB_MODE || "local";

if (!["local", "cloud"].includes(mode)) {
    throw new Error("Invalid DB_MODE");
}

const isCloud = mode === "cloud";

let config;

if (isCloud) {

    const requiredVariables = [
        "CLOUD_DB_HOST",
        "CLOUD_DB_USER",
        "CLOUD_DB_PASSWORD",
        "CLOUD_DB_NAME"
    ];

    for (const variable of requiredVariables) {

        if (!process.env[variable]) {
            throw new Error(
                "Missing environment variable: " + variable
            );
        }
    }

    let ca;

    if (process.env.CLOUD_DB_CA_BASE64) {

        ca = Buffer.from(
            process.env.CLOUD_DB_CA_BASE64,
            "base64"
        ).toString("utf8");

    } else if (process.env.CLOUD_DB_CA_PATH) {

        ca = fs.readFileSync(
            process.env.CLOUD_DB_CA_PATH,
            "utf8"
        );

    } else {

        throw new Error(
            "Cloud database CA certificate is required"
        );
    }

    config = {
        host: process.env.CLOUD_DB_HOST,
        port: Number(process.env.CLOUD_DB_PORT || 4000),
        user: process.env.CLOUD_DB_USER,
        password: process.env.CLOUD_DB_PASSWORD,
        database: process.env.CLOUD_DB_NAME,

        ssl: {
            ca: ca,
            rejectUnauthorized: true,
            verifyIdentity: true,
            minVersion: "TLSv1.2"
        }
    };

} else {

    config = {
        host: process.env.DB_HOST || "127.0.0.1",
        port: Number(process.env.DB_PORT || 3306),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME
    };
}

const pool = mysql.createPool({

    ...config,

    waitForConnections: true,

    connectionLimit: 5,

    queueLimit: 0,

    connectTimeout: 20000,

    enableKeepAlive: true,

    multipleStatements: false,

    charset: "utf8mb4",

    timezone: "Z"
});


// TiDB LIMIT and OFFSET compatibility

const originalExecute = pool.execute.bind(pool);

pool.execute = async function(sql, values) {

    const hasPagination =
        typeof sql === "string" &&
        /\b(?:LIMIT|OFFSET)\s+\?/i.test(sql);

    if (isCloud && hasPagination) {

        const connection = await pool.getConnection();

        try {

            const [rows] = await connection.query(
                "SELECT @@SESSION.sql_mode AS sql_mode"
            );

            const sqlMode = String(
                rows[0].sql_mode || ""
            );

            if (
                sqlMode.includes("NO_BACKSLASH_ESCAPES")
            ) {
                throw new Error(
                    "Unsupported SQL mode for pagination queries"
                );
            }

            return await connection.query(sql, values);

        } finally {

            connection.release();
        }
    }

    return originalExecute(sql, values);
};

module.exports = pool;