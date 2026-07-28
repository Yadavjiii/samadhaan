// Help contacts. listHelp is readable by any logged-in user. Create / update /
// delete are restricted to Super Admin (enforced at the route level).

const { pool } = require("../config/db");

const FIELDS = ["category", "name", "designation", "email", "phone", "notes", "sort_order", "is_active"];

async function listHelp(req, res) {
  try {
    const onlyActive = req.user?.role !== "super_admin"; // staff see active only; super admin sees all
    const [rows] = await pool.query(
      `SELECT * FROM help_contacts ${onlyActive ? "WHERE is_active=1" : ""} ORDER BY sort_order, id`
    );
    res.json(rows);
  } catch (e) { console.error("listHelp:", e.message); res.status(500).json({ error: "Failed to load help contacts" }); }
}

async function createHelp(req, res) {
  const b = req.body || {};
  if (!b.category && !b.name && !b.email && !b.phone)
    return res.status(400).json({ error: "Provide at least a category, name, email or phone" });
  try {
    await pool.execute(
      `INSERT INTO help_contacts (category, name, designation, email, phone, notes, sort_order, is_active)
       VALUES (?,?,?,?,?,?,?,?)`,
      [b.category || "General", b.name || null, b.designation || null, b.email || null,
       b.phone || null, b.notes || null, parseInt(b.sort_order) || 0, b.is_active === false ? 0 : 1]
    );
    res.json({ success: true });
  } catch (e) { console.error("createHelp:", e.message); res.status(500).json({ error: "Failed to add contact" }); }
}

async function updateHelp(req, res) {
  const { id } = req.params;
  const b = req.body || {};
  const sets = [], params = [];
  FIELDS.forEach(f => {
    if (Object.prototype.hasOwnProperty.call(b, f)) {
      if (f === "sort_order") { sets.push("sort_order=?"); params.push(parseInt(b[f]) || 0); }
      else if (f === "is_active") { sets.push("is_active=?"); params.push(b[f] ? 1 : 0); }
      else { sets.push(`${f}=?`); params.push(b[f] === "" ? null : b[f]); }
    }
  });
  if (!sets.length) return res.status(400).json({ error: "Nothing to update" });
  params.push(id);
  try {
    const [r] = await pool.execute(`UPDATE help_contacts SET ${sets.join(", ")} WHERE id=?`, params);
    if (!r.affectedRows) return res.status(404).json({ error: "Not found" });
    res.json({ success: true });
  } catch (e) { console.error("updateHelp:", e.message); res.status(500).json({ error: "Failed to update contact" }); }
}

async function deleteHelp(req, res) {
  try {
    const [r] = await pool.execute("DELETE FROM help_contacts WHERE id=?", [req.params.id]);
    if (!r.affectedRows) return res.status(404).json({ error: "Not found" });
    res.json({ success: true });
  } catch (e) { console.error("deleteHelp:", e.message); res.status(500).json({ error: "Failed to delete contact" }); }
}

module.exports = { listHelp, createHelp, updateHelp, deleteHelp };
