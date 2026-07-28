// LMS Knowledge Corner: public listing route.
// Content is managed from Manage -> Knowledge Corner (Super Admin), backed by the
// lms_documents table. PDFs themselves are still served as static files from
// /uploads/lms/ (mounted in index.js).

const express = require("express");
const router  = express.Router();
const { listPublicDocs } = require("../controllers/lmsController");

router.get("/", listPublicDocs);

module.exports = router;
