// Public, read-only help contacts. Reuses listHelp, which already filters to
// is_active=1 whenever req.user is absent/not super_admin, so this safely
// exposes only the active contacts, no admin actions are wired here.

const express = require("express");
const router  = express.Router();
const { listHelp } = require("../controllers/helpController");

router.get("/", listHelp);

module.exports = router;
