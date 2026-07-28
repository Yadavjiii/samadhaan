const { pool } = require("../config/db");
const { getRole } = require("../utils/permissions");
const { notifyGroup } = require("../utils/notify");

// Attachments are stored as a JSON string [{name, path}]. Parse defensively so a
// malformed/legacy value never breaks the comments list.
function safeParseFiles(val) {
  if (!val) return [];
  try { const a = JSON.parse(val); return Array.isArray(a) ? a : []; }
  catch { return []; }
}
// Turn multer's req.files into the stored shape (original name + public URL).
function filesToJson(files, urlPrefix) {
  if (!files || !files.length) return null;
  return JSON.stringify(files.map(f => ({ name: f.originalname, path: `${urlPrefix}/${f.filename}` })));
}

// Same visibility rule as getTicketTimeline: Admin sees everything, roles with
// view_all_tickets see everything, everyone else only their own group's tickets.
async function canViewTicket(user, ticket) {
  const { isAdmin, group, role } = user;
  if (isAdmin) return true;
  const roleDef = await getRole(role);
  return !!roleDef?.view_all_tickets || ticket.group_name === group;
}

// GET /api/tickets/:id/comments
async function listComments(req, res) {
  const { id } = req.params;
  try {
    const [tRows] = await pool.execute("SELECT id, group_name FROM tickets WHERE id=?", [id]);
    if (!tRows.length) return res.status(404).json({ error: "Ticket not found" });
    if (!(await canViewTicket(req.user, tRows[0])))
      return res.status(403).json({ error: "Forbidden" });

    const [rows] = await pool.execute(
      "SELECT * FROM ticket_comments WHERE ticket_id=? ORDER BY created_at ASC", [id]
    );
    res.json(rows.map(r => ({
      id: r.id,
      authorUsername: r.author_username,
      authorName: r.author_name,
      authorGroup: r.author_group,
      text: r.comment_text,
      attachments: safeParseFiles(r.attachments),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      edited: !!r.edited,
      canEdit: r.author_username === req.user.username || req.user.isAdmin,
    })));
  } catch (err) { console.error("listComments:", err.message); res.status(500).json({ error: "Failed to load comments" }); }
}

// POST /api/tickets/:id/comments  body: { text }  files: attachments[]
async function addComment(req, res) {
  const { id } = req.params;
  const text = (req.body?.text || "").trim();
  const attachmentsJson = filesToJson(req.files, "/uploads/comments");
  if (!text && !attachmentsJson) return res.status(400).json({ error: "Add a comment or attach a document" });
  try {
    const [tRows] = await pool.execute("SELECT id, group_name FROM tickets WHERE id=?", [id]);
    if (!tRows.length) return res.status(404).json({ error: "Ticket not found" });
    if (!(await canViewTicket(req.user, tRows[0])))
      return res.status(403).json({ error: "Forbidden" });

    const { username, name, group } = req.user;
    await pool.execute(
      `INSERT INTO ticket_comments (ticket_id, author_username, author_name, author_group, comment_text, attachments)
       VALUES (?,?,?,?,?,?)`,
      [id, username, name || username, group || null, text, attachmentsJson]
    );
    // Notify the ticket's group officials about the new comment (except the author).
    const [tnum] = await pool.execute("SELECT ticket_number FROM tickets WHERE id=?", [id]);
    const fileNote = attachmentsJson ? ` [${req.files.length} attachment(s)]` : "";
    notifyGroup(tRows[0].group_name, {
      type: "comment",
      title: `New comment on ${tnum[0]?.ticket_number || "a query"}`,
      body: `${name || username}: ${(text || "attached a document").slice(0, 80)}${fileNote}`,
      ticketId: Number(id), ticketNumber: tnum[0]?.ticket_number || null,
    }, username).catch(e => console.error("notify comment:", e.message));
    res.json({ success: true });
  } catch (err) { console.error("addComment:", err.message); res.status(500).json({ error: "Failed to add comment" }); }
}

// PUT /api/tickets/:id/comments/:commentId  body: { text }
async function updateComment(req, res) {
  const { id, commentId } = req.params;
  const text = (req.body?.text || "").trim();
  if (!text) return res.status(400).json({ error: "Comment text is required" });
  try {
    const [rows] = await pool.execute(
      "SELECT * FROM ticket_comments WHERE id=? AND ticket_id=?", [commentId, id]
    );
    if (!rows.length) return res.status(404).json({ error: "Comment not found" });
    const c = rows[0];
    if (c.author_username !== req.user.username && !req.user.isAdmin)
      return res.status(403).json({ error: "You can only edit your own comment" });

    await pool.execute(
      "UPDATE ticket_comments SET comment_text=?, edited=1 WHERE id=?", [text, commentId]
    );
    res.json({ success: true });
  } catch (err) { console.error("updateComment:", err.message); res.status(500).json({ error: "Failed to update comment" }); }
}

module.exports = { listComments, addComment, updateComment };
