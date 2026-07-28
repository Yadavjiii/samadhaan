// Public routes (no login): submit a query, track a query, verify email OTP.

const express = require("express");
const multer  = require("multer");
const path    = require("path");
const fs      = require("fs");
const { submitQuery, trackQuery, sendFormEmailOtp, verifyFormEmailOtp, resendFormEmailOtp, submitReopenRequest } = require("../controllers/queryController");
const { publicFields } = require("../controllers/formController");
const { rateLimit } = require("../utils/rateLimit");

const router = express.Router();
const otpLimiter    = rateLimit({ windowMs: 15 * 60000, max: 20 });
const trackLimiter  = rateLimit({ windowMs: 15 * 60000, max: 15 });
const reopenLimiter = rateLimit({ windowMs: 15 * 60000, max: 10 });

const UPLOAD_DIR = path.join(__dirname, "..", "..", "uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, `${Date.now()}_${safe}`);
  },
});

const ALLOWED = [".pdf", ".png", ".jpg", ".jpeg", ".doc", ".docx", ".xls", ".xlsx"];
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024, files: 5 }, // 10 MB each, max 5
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(ALLOWED.includes(ext) ? null : new Error("File type not allowed"), ALLOWED.includes(ext));
  },
});

// Reopen attachments: querist may attach "any type of document". We allow anything
// EXCEPT active-content / executable formats, because /uploads is served statically
// and hosting those would be an XSS / malware-hosting risk.
const REOPEN_DIR = path.join(UPLOAD_DIR, "reopen");
fs.mkdirSync(REOPEN_DIR, { recursive: true });
const BLOCKED_EXT = new Set([
  ".exe", ".bat", ".cmd", ".com", ".scr", ".msi", ".dll", ".jar",
  ".js", ".mjs", ".cjs", ".vbs", ".ps1", ".sh", ".php", ".html", ".htm", ".svg", ".xhtml",
]);
const reopenStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, REOPEN_DIR),
  filename: (req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, `${Date.now()}_${safe}`);
  },
});
const reopenUpload = multer({
  storage: reopenStorage,
  limits: { fileSize: 15 * 1024 * 1024, files: 5 }, // 15 MB each, max 5
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (BLOCKED_EXT.has(ext)) return cb(new Error("This file type is not allowed for security reasons."), false);
    cb(null, true);
  },
});

router.post("/", upload.array("documents", 5), submitQuery);
router.get("/track", trackLimiter, trackQuery);
router.post("/:ticketNumber/reopen", reopenLimiter, reopenUpload.array("documents", 5), submitReopenRequest);
router.get("/form", publicFields);   // public: fields to render
router.post("/email-otp/send",   otpLimiter, sendFormEmailOtp);
router.post("/email-otp/verify", otpLimiter, verifyFormEmailOtp);
router.post("/email-otp/resend", otpLimiter, resendFormEmailOtp);

module.exports = router;
