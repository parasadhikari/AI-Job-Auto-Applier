const db = require("../config/db");

const {
    getDefaultUserPreferences
} = require("../services/preferenceService");

const {
    getFilterSummary
} = require("../repositories/jobFilterRepository");


// 1. Get jobs with search, filters and pagination
async function getJobs(req, res) {

    try {

        const preferences =
            await getDefaultUserPreferences();

        const userId = preferences.user_id;

        const page = Number(req.query.page || 1);

        const limit = Number(req.query.limit || 10);

        const search = String(
            req.query.search || ""
        ).trim();

        const status = req.query.status || "All";

        const source = req.query.source || "All";


        // Validate pagination
        if (!Number.isInteger(page) ||
            page < 1 ||
            page > 1000000 ||
            !Number.isInteger(limit) ||
            limit < 1 ||
            limit > 100
        ) {

            return res.status(400).json({

                message: "Invalid pagination parameters."

            });
        }


        // Validate status
        const allowedStatuses = [

            "All",
            "Matched",
            "Review",
            "Rejected"

        ];

        if (!allowedStatuses.includes(status)) {

            return res.status(400).json({

                message: "Invalid filtering status."

            });
        }


        // Validate source
        const allowedSources = [

            "All",
            "LinkedIn",
            "Indeed",
            "Naukri",
            "Company Website",
            "Email",
            "Other"

        ];

        if (!allowedSources.includes(source)) {

            return res.status(400).json({

                message: "Invalid job source."

            });
        }


        if (search.length > 200) {

            return res.status(400).json({

                message: "Search text is too long."

            });
        }


        const offset = (page - 1) * limit;


        const conditions = [

            "f.user_id = ?"

        ];


        const values = [userId];


        // Search by title, company or location
        if (search) {

            conditions.push(`

                (
                    j.title LIKE ?
                    OR j.company LIKE ?
                    OR j.location LIKE ?
                )

            `);


            const keyword = `%${search}%`;

            values.push(

                keyword,
                keyword,
                keyword

            );
        }


        // Filter by matching status
        if (status !== "All") {

            conditions.push(
                "f.filter_status = ?"
            );

            values.push(status);
        }


        // Filter by source
        if (source !== "All") {

            conditions.push(
                "j.source = ?"
            );

            values.push(source);
        }


        const whereClause =
            conditions.join(" AND ");


        // Count matching records
        const countQuery = `

            SELECT COUNT(*) AS total

            FROM jobs j

            INNER JOIN job_filter_results f
            ON j.id = f.job_id

            WHERE ${whereClause}

        `;


        const [countRows] = await db.execute(

            countQuery,

            values

        );


        const totalJobs = Number(
            countRows[0].total
        );


        // Retrieve paginated job records
        const jobsQuery = `

            SELECT

                j.id,
                j.title,
                j.company,
                j.location,
                j.source,
                j.job_url,
                j.job_type,
                j.workplace_type,
                j.country,
                j.detected_role,
                j.seniority,
                j.min_experience,
                j.max_experience,
                j.salary,
                j.posted_at,
                j.discovered_at,
                j.last_seen_at,
                j.is_active,

                f.filter_status

            FROM jobs j

            INNER JOIN job_filter_results f
            ON j.id = f.job_id

            WHERE ${whereClause}

            ORDER BY

                FIELD(
                    f.filter_status,
                    'Matched',
                    'Review',
                    'Rejected'
                ),

                j.discovered_at DESC,

                j.id DESC

            LIMIT ? OFFSET ?

        `;


        const [jobs] = await db.execute(

            jobsQuery,

            [...values, limit, offset]

        );


        return res.status(200).json({

            success: true,

            jobs: jobs,

            pagination: {

                current_page: page,

                limit: limit,

                total_jobs: totalJobs,

                total_pages: Math.ceil(
                    totalJobs / limit
                )

            }

        });


    } catch (error) {

        console.error(
            "Get jobs error:",
            error.message
        );


        return res.status(500).json({

            message: "Failed to retrieve jobs."

        });
    }
}


// 2. Get dashboard statistics
async function getJobStats(req, res) {

    try {

        const preferences =
            await getDefaultUserPreferences();

        const userId = preferences.user_id;


        const summary = await getFilterSummary(
            userId
        );


        const [sources] = await db.execute(`

            SELECT

                j.source,

                COUNT(*) AS total

            FROM jobs j

            INNER JOIN job_filter_results f
            ON j.id = f.job_id

            WHERE f.user_id = ?

            GROUP BY j.source

            ORDER BY total DESC

        `, [userId]);


        return res.status(200).json({

            success: true,

            statistics: summary,

            sources: sources.map(row => ({

                source: row.source,

                total: Number(row.total)

            }))

        });


    } catch (error) {

        console.error(
            "Job statistics error:",
            error.message
        );


        return res.status(500).json({

            message: "Failed to retrieve statistics."

        });
    }
}


// 3. Get individual job details
async function getJobDetails(req, res) {

    try {

        const jobId = Number(req.params.id);


        if (!Number.isInteger(jobId) ||
            jobId <= 0
        ) {

            return res.status(400).json({

                message: "Invalid job ID."

            });
        }


        const preferences =
            await getDefaultUserPreferences();

        const userId = preferences.user_id;


        const [rows] = await db.execute(`

            SELECT

                j.*,

                f.filter_status,
                f.matched_reasons,
                f.review_reasons,
                f.rejection_reasons,
                f.filtered_at

            FROM jobs j

            INNER JOIN job_filter_results f
            ON j.id = f.job_id

            WHERE j.id = ?
            AND f.user_id = ?

            LIMIT 1

        `, [jobId, userId]);


        if (rows.length === 0) {

            return res.status(404).json({

                message: "Job not found."

            });
        }


        return res.status(200).json({

            success: true,

            job: rows[0]

        });


    } catch (error) {

        console.error(
            "Job details error:",
            error.message
        );


        return res.status(500).json({

            message: "Failed to retrieve job details."

        });
    }
}


module.exports = {

    getJobs,

    getJobStats,

    getJobDetails

};