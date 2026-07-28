// Authenticated routes. Mounted at /api/content-pages with authMiddleware in index.js.

const express = require("express");
const router  = express.Router();
const { listVisiblePages, getPage } = require("../controllers/contentPageController");

router.get("/",       listVisiblePages);
router.get("/:slug",  getPage);

module.exports = router;
