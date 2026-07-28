// Super Admin only (enforced at the route/index.js level). CRUD for the `groups`
// table that drives assign-to-group dropdowns, Teams links, and group listings
// across the app.

const { pool } = require("../config/db");
const { invalidate } = require("../utils/groupCache");

async function listGroups(req, res) {
  try {
    const [rows] = await pool.execute("SELECT * FROM `groups` ORDER BY sort_order, id");
    res.json(rows.map(r => ({ ...r,
      escalation_targets: (() => { try { return JSON.parse(r.escalation_targets || "[]"); } catch { return []; } })(),
    })));
  } catch (e) { console.error("listGroups:", e.message); res.status(500).json({ error: "Failed to load groups" }); }
}

async function createGroup(req, res) {
  const b = req.body || {};
  const name = (b.name || "").trim();
  if (!name) return res.status(400).json({ error: "Group name is required" });
  try {
    await pool.execute(
      `INSERT INTO \`groups\` (name, kind, escalation_targets, teams_link, is_system, is_active, sort_order) VALUES (?,?,?,?,0,?,?)`,
      [name, b.kind || "querist", JSON.stringify(Array.isArray(b.escalation_targets) ? b.escalation_targets : []),
       b.teams_link || null, b.is_active === false ? 0 : 1, parseInt(b.sort_order) || 99]
    );
    invalidate();
    res.json({ success: true });
  } catch (e) {
    if (e.code === "ER_DUP_ENTRY") return res.status(409).json({ error: "A group with this name already exists" });
    console.error("createGroup:", e.message); res.status(500).json({ error: "Failed to create group" });
  }
}

async function updateGroup(req, res) {
  const { id } = req.params;
  const b = req.body || {};
  try {
    const [rows] = await pool.execute("SELECT * FROM `groups` WHERE id=?", [id]);
    if (!rows.length) return res.status(404).json({ error: "Group not found" });
    const g = rows[0];

    // Renaming a built-in group would silently orphan existing tickets/users tied
    // to the old name, so only the Teams link / active state are editable for those.
    const name = g.is_system ? g.name : (b.name !== undefined ? b.name.trim() : g.name);
    if (!name) return res.status(400).json({ error: "Group name is required" });

    await pool.execute(
      `UPDATE \`groups\` SET name=?, kind=?, escalation_targets=?, teams_link=?, is_active=?, sort_order=? WHERE id=?`,
      [
        name,
        b.kind !== undefined ? b.kind : (g.kind || "querist"),
        JSON.stringify(b.escalation_targets !== undefined
          ? (Array.isArray(b.escalation_targets) ? b.escalation_targets : [])
          : (() => { try { return JSON.parse(g.escalation_targets || "[]"); } catch { return []; } })()),
        b.teams_link !== undefined ? (b.teams_link || null) : g.teams_link,
        b.is_active !== undefined ? (b.is_active ? 1 : 0) : g.is_active,
        b.sort_order !== undefined ? (parseInt(b.sort_order) || 0) : g.sort_order,
        id,
      ]
    );
    invalidate();
    res.json({ success: true });
  } catch (e) {
    if (e.code === "ER_DUP_ENTRY") return res.status(409).json({ error: "A group with this name already exists" });
    console.error("updateGroup:", e.message); res.status(500).json({ error: "Failed to update group" });
  }
}

async function deleteGroup(req, res) {
  const { id } = req.params;
  try {
    const [rows] = await pool.execute("SELECT * FROM `groups` WHERE id=?", [id]);
    if (!rows.length) return res.status(404).json({ error: "Group not found" });
    const g = rows[0];
    if (g.is_system) return res.status(400).json({ error: "Built-in groups cannot be deleted." });

    const [inUse] = await pool.execute("SELECT COUNT(*) c FROM users WHERE group_name=?", [g.name]);
    if (inUse[0].c > 0)
      return res.status(400).json({ error: `Cannot delete: ${inUse[0].c} user(s) still belong to this group. Reassign them first.` });

    await pool.execute("DELETE FROM `groups` WHERE id=?", [id]);
    invalidate();
    res.json({ success: true });
  } catch (e) { console.error("deleteGroup:", e.message); res.status(500).json({ error: "Failed to delete group" }); }
}

module.exports = { listGroups, createGroup, updateGroup, deleteGroup };
