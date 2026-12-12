const express = require("express");

const router = express.Router();

const {
    prepareApplication
} = require("../controllers/portalController");


router.get(
    "/prepare/:jobId",
    prepareApplication
);


module.exports = router;