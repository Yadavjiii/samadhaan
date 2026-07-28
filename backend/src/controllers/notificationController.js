// Per-user in-app notification feed. All handlers use req.user.username (set by
// authMiddleware), so a user only ever sees and mutates their own notifications.

const { pool } = require("../config/db");

// GET /api/notifications?limit=30  -> { items, unread }
async function listMine(req, res) {
  const me = req.user.username;
  const limit = Math.min(parseInt(req.query.limit) || 30, 100);
  try {
    const [items] = await pool.query(
      "SELECT id, type, title, body, ticket_id AS ticketId, ticket_number AS ticketNumber, is_read AS isRead, created_at AS createdAt " +
      "FROM notifications WHERE recipient=? ORDER BY created_at DESC LIMIT ?",
      [me, limit]
    );
    const [[{ unread }]] = await pool.query(
      "SELECT COUNT(*) AS unread FROM notifications WHERE recipient=? AND is_read=0", [me]
    );
    res.json({ items, unread });
  } catch (e) { console.error("listMine:", e.message); res.status(500).json({ error: "Failed to load notifications" }); }
}

// GET /api/notifications/unread-count -> { unread }  (cheap poll)
async function unreadCount(req, res) {
  try {
    const [[{ unread }]] = await pool.query(
      "SELECT COUNT(*) AS unread FROM notifications WHERE recipient=? AND is_read=0", [req.user.username]
    );
    res.json({ unread });
  } catch (e) { console.error("unreadCount:", e.message); res.status(500).json({ error: "Failed" }); }
}

// POST /api/notifications/:id/read
async function markRead(req, res) {
  try {
    await pool.execute(
      "UPDATE notifications SET is_read=1 WHERE id=? AND recipient=?", [req.params.id, req.user.username]
    );
    res.json({ success: true });
  } catch (e) { console.error("markRead:", e.message); res.status(500).json({ error: "Failed" }); }
}

// POST /api/notifications/read-all
async function markAllRead(req, res) {
  try {
    await pool.execute("UPDATE notifications SET is_read=1 WHERE recipient=? AND is_read=0", [req.user.username]);
    res.json({ success: true });
  } catch (e) { console.error("markAllRead:", e.message); res.status(500).json({ error: "Failed" }); }
}

// DELETE /api/notifications  -> clear all of mine
async function clearMine(req, res) {
  try {
    await pool.execute("DELETE FROM notifications WHERE recipient=?", [req.user.username]);
    res.json({ success: true });
  } catch (e) { console.error("clearMine:", e.message); res.status(500).json({ error: "Failed" }); }
}

module.exports = { listMine, unreadCount, markRead, markAllRead, clearMine };
