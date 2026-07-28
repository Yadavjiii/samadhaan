// Super Admin management of the Ind AS -> Group routing table.

const { pool } = require("../config/db");

async function listRouting(req, res) {
  try {
    const [rows] = await pool.execute("SELECT * FROM ind_as_groups ORDER BY id");
    res.json(rows);
  } catch (e) { console.error("listRouting:", e.message); res.status(500).json({ error: "Failed to load routing" }); }
}

async function createRouting(req, res) {
  const { ind_as, group_name } = req.body || {};
  if (!ind_as || !group_name) return res.status(400).json({ error: "ind_as and group_name are required" });
  try {
    await pool.execute(
      "INSERT INTO ind_as_groups (ind_as, group_name) VALUES (?,?) ON DUPLICATE KEY UPDATE group_name=VALUES(group_name)",
      [ind_as.trim(), group_name.trim()]
    );
    res.json({ success: true });
  } catch (e) { console.error("createRouting:", e.message); res.status(500).json({ error: "Failed to save routing" }); }
}

async function updateRouting(req, res) {
  const { id } = req.params;
  const { ind_as, group_name } = req.body || {};
  if (!ind_as || !group_name) return res.status(400).json({ error: "ind_as and group_name are required" });
  try {
    const [r] = await pool.execute(
      "UPDATE ind_as_groups SET ind_as=?, group_name=? WHERE id=?",
      [ind_as.trim(), group_name.trim(), id]
    );
    if (!r.affectedRows) return res.status(404).json({ error: "Routing not found" });
    res.json({ success: true });
  } catch (e) {
    if (e.code === "ER_DUP_ENTRY") return res.status(409).json({ error: "That Ind AS already exists" });
    console.error("updateRouting:", e.message); res.status(500).json({ error: "Failed to update routing" });
  }
}

async function deleteRouting(req, res) {
  const { id } = req.params;
  try {
    const [r] = await pool.execute("DELETE FROM ind_as_groups WHERE id=?", [id]);
    if (!r.affectedRows) return res.status(404).json({ error: "Routing not found" });
    res.json({ success: true });
  } catch (e) { console.error("deleteRouting:", e.message); res.status(500).json({ error: "Failed to delete routing" }); }
}

module.exports = { listRouting, createRouting, updateRouting, deleteRouting };
