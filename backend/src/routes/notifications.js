// Mounted at /api/notifications with authMiddleware in index.js.
const express = require("express");
const router  = express.Router();
const { listMine, unreadCount, markRead, markAllRead, clearMine } = require("../controllers/notificationController");

router.get("/",              listMine);
router.get("/unread-count",  unreadCount);
router.post("/read-all",     markAllRead);
router.post("/:id/read",     markRead);
router.delete("/",           clearMine);

module.exports = router;
