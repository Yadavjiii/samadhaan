// Mounted at /api/help with authMiddleware in index.js. Reads are open to any
// logged-in user; writes are Super Admin only.

const express = require("express");
const router  = express.Router();
const { superAdminOnly } = require("../middleware/auth");
const { listHelp, createHelp, updateHelp, deleteHelp } = require("../controllers/helpController");

router.get("/",        listHelp);
router.post("/",       superAdminOnly, createHelp);
router.put("/:id",     superAdminOnly, updateHelp);
router.delete("/:id",  superAdminOnly, deleteHelp);

module.exports = router;
