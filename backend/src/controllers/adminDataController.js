// Query-data management for Admin / Super Admin. Built for large data:
// server-side pagination, search and filters, full edit, delete, bulk delete.
// Mounted at /api/data with authMiddleware + adminOnly (set in index.js).

const { pool } = require("../config/db");

// Columns an admin is allowed to edit (whitelist; protects ticket_number, ids, timestamps).
const EDITABLE = [
  "name", "office_name", "designation", "mobile_number", "alternate_mobile",
  "email", "ind_as", "company_name", "year_of_accounts", "query_text",
  "additional_points", "select_wing", "group_name", "status", "assigned_to",
  "mode_of_solution", "remarks", "discussion_box", "final_solution",
  "consultation_date", "slot", "meeting_date", "meeting_time_slot",
];

function buildFilter(q) {
  const where = [];
  const params = [];
  if (q.status) { where.push("status = ?"); params.push(q.status); }
  if (q.group)  { where.push("group_name = ?"); params.push(q.group); }
  if (q.from)   { where.push("DATE(submitted_at) >= ?"); params.push(q.from); }
  if (q.to)     { where.push("DATE(submitted_at) <= ?"); params.push(q.to); }
  if (q.q) {
    where.push("(ticket_number LIKE ? OR name LIKE ? OR company_name LIKE ? OR ind_as LIKE ? OR query_text LIKE ? OR assigned_to LIKE ?)");
    const like = `%${q.q}%`;
    params.push(like, like, like, like, like, like);
  }
  return { clause: where.length ? `WHERE ${where.join(" AND ")}` : "", params };
}

// GET /api/data/tickets?page=&limit=&status=&group=&from=&to=&q=
async function listTickets(req, res) {
  try {
    const page  = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(200, Math.max(1, parseInt(req.query.limit) || 25));
    const offset = (page - 1) * limit;
    const { clause, params } = buildFilter(req.query);

    const [[{ total }]] = await pool.execute(
      `SELECT COUNT(*) total FROM tickets ${clause}`, params
    );
    // LIMIT/OFFSET interpolated from validated integers (mysql2 execute dislikes them as params).
    const [rows] = await pool.execute(
      `SELECT id, ticket_number, submitted_at, name, company_name, ind_as,
              group_name, status, assigned_to, resolved_on
         FROM tickets ${clause}
        ORDER BY submitted_at DESC
        LIMIT ${limit} OFFSET ${offset}`, params
    );
    res.json({
      rows: rows.map(r => ({
        id: r.id,
        ticket: r.ticket_number || "",
        submitted: r.submitted_at || "",
        name: r.name || "",
        company: r.company_name || "",
        indAS: r.ind_as || "",
        group: r.group_name || "",
        status: r.status || "Pending",
        assignedTo: r.assigned_to || "",
        resolvedOn: r.resolved_on || "",
      })),
      total, page, limit, pages: Math.ceil(total / limit) || 1,
    });
  } catch (e) { console.error("listTickets:", e.message); res.status(500).json({ error: "Failed to load" }); }
}

// GET /api/data/tickets/:id  — full record for the edit form
async function getTicket(req, res) {
  try {
    const [rows] = await pool.execute("SELECT * FROM tickets WHERE id=?", [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: "Not found" });
    res.json(rows[0]);
  } catch (e) { console.error("getTicket:", e.message); res.status(500).json({ error: "Failed" }); }
}

// PUT /api/data/tickets/:id  — full edit of any whitelisted field
async function updateTicket(req, res) {
  const { id } = req.params;
  const body = req.body || {};
  const fields = [], params = [];
  EDITABLE.forEach(col => {
    if (Object.prototype.hasOwnProperty.call(body, col)) {
      fields.push(`${col} = ?`);
      params.push(body[col] === "" ? null : body[col]);
    }
  });
  if (!fields.length) return res.status(400).json({ error: "No editable fields supplied" });
  fields.push("last_updated_on = NOW()");
  fields.push("last_updated_by = ?"); params.push(req.user.name || req.user.username);
  params.push(id);
  try {
    const [r] = await pool.execute(`UPDATE tickets SET ${fields.join(", ")} WHERE id=?`, params);
    if (!r.affectedRows) return res.status(404).json({ error: "Not found" });
    res.json({ success: true });
  } catch (e) { console.error("data.updateTicket:", e.message); res.status(500).json({ error: "Update failed" }); }
}

// DELETE /api/data/tickets/:id
async function deleteTicket(req, res) {
  try {
    const [r] = await pool.execute("DELETE FROM tickets WHERE id=?", [req.params.id]);
    if (!r.affectedRows) return res.status(404).json({ error: "Not found" });
    res.json({ success: true });
  } catch (e) { console.error("data.deleteTicket:", e.message); res.status(500).json({ error: "Delete failed" }); }
}

// POST /api/data/tickets/bulk-delete  { ids: [...] }
async function bulkDelete(req, res) {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(Number).filter(Boolean) : [];
  if (!ids.length) return res.status(400).json({ error: "No ids supplied" });
  try {
    const placeholders = ids.map(() => "?").join(",");
    const [r] = await pool.execute(`DELETE FROM tickets WHERE id IN (${placeholders})`, ids);
    res.json({ success: true, deleted: r.affectedRows });
  } catch (e) { console.error("data.bulkDelete:", e.message); res.status(500).json({ error: "Bulk delete failed" }); }
}

module.exports = { listTickets, getTicket, updateTicket, deleteTicket, bulkDelete };
