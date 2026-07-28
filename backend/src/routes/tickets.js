const express = require("express");
const multer  = require("multer");
const path    = require("path");
const fs      = require("fs");
const { authMiddleware, adminOnly, escalationTeam } = require("../middleware/auth");
const {
  getTickets, updateTicket, getAdminStats, getGroupMembers,
  reassignGroup, markViewed, getTicketTimeline,
  getTimelapse, getGroupAnalytics, getEscalatedTickets, getMeetings,
  getJourneyFunnel, reopenTicket, getOfficeAnalytics, getMyActions, getEscalationTargets,
  listReopenRequests, acceptReopenRequest, rejectReopenRequest, listActionableReopenRequests,
} = require("../controllers/ticketController");
const { listComments, addComment, updateComment } = require("../controllers/commentController");

const router = express.Router();

// --- Document attachments for comments and the Final Solution ---
// Files are saved under uploads/comments and uploads/solutions and served
// statically from /uploads/... (see index.js). Same safe extension set the
// public query form uses. Multer only touches multipart/form-data requests;
// ordinary JSON PUT/POST bodies pass straight through untouched.
const UPLOAD_ROOT   = path.join(__dirname, "..", "..", "uploads");
const COMMENTS_DIR  = path.join(UPLOAD_ROOT, "comments");
const SOLUTIONS_DIR = path.join(UPLOAD_ROOT, "solutions");
fs.mkdirSync(COMMENTS_DIR,  { recursive: true });
fs.mkdirSync(SOLUTIONS_DIR, { recursive: true });

const ALLOWED_EXT = [".pdf", ".png", ".jpg", ".jpeg", ".doc", ".docx", ".xls", ".xlsx", ".txt", ".csv", ".ppt", ".pptx"];
function makeUpload(dir) {
  return multer({
    storage: multer.diskStorage({
      destination: (req, file, cb) => cb(null, dir),
      filename: (req, file, cb) => {
        const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
        cb(null, `${Date.now()}_${safe}`);
      },
    }),
    limits: { fileSize: 10 * 1024 * 1024, files: 5 }, // 10 MB each, max 5
    fileFilter: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(ALLOWED_EXT.includes(ext) ? null : new Error("File type not allowed"), ALLOWED_EXT.includes(ext));
    },
  });
}
const commentUpload  = makeUpload(COMMENTS_DIR);
const solutionUpload = makeUpload(SOLUTIONS_DIR);

router.get("/",                      authMiddleware,             getTickets);
router.get("/my-actions",            authMiddleware,             getMyActions);
router.get("/escalation-targets",    authMiddleware,             getEscalationTargets);
router.get("/escalated",             authMiddleware,             getEscalatedTickets);
router.get("/meetings",              authMiddleware,             getMeetings);
router.get("/reopen-requests",       authMiddleware,             listActionableReopenRequests);
router.put("/:id",                   authMiddleware, solutionUpload.array("solutionDocs", 5), updateTicket);
router.post("/:id/viewed",           authMiddleware,             markViewed);
router.put("/:id/reassign-group",    authMiddleware,             reassignGroup);
router.put("/:id/reopen",           authMiddleware,             reopenTicket);
router.get("/:id/reopen-requests",  authMiddleware,             listReopenRequests);
router.put("/:id/reopen-requests/:reqId/accept", authMiddleware, acceptReopenRequest);
router.put("/:id/reopen-requests/:reqId/reject", authMiddleware, rejectReopenRequest);
router.get("/:id/timeline",          authMiddleware,             getTicketTimeline);
router.get("/:id/comments",          authMiddleware,             listComments);
router.post("/:id/comments",         authMiddleware, commentUpload.array("attachments", 5), addComment);
router.put("/:id/comments/:commentId", authMiddleware,           updateComment);
router.get("/admin/stats",           authMiddleware, escalationTeam, getAdminStats);
router.get("/admin/timelapse",       authMiddleware,             getTimelapse);
router.get("/admin/office-analytics",  authMiddleware,             getOfficeAnalytics);
router.get("/admin/journey-funnel",  authMiddleware,             getJourneyFunnel);
router.get("/admin/group-analytics", authMiddleware,             getGroupAnalytics);
router.get("/members/:group",        authMiddleware,             getGroupMembers);

module.exports = router;
