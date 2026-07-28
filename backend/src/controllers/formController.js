// Form builder. Admin + Super Admin manage the public query form fields.
const { pool } = require("../config/db");

const TYPES = ["text","textarea","email","tel","number","date","time","select","radio","checkbox","file","heading","office-select","group-select"];
const parseOpts = (o) => (o || "").split("\n").map(s => s.trim()).filter(Boolean);

// Live, active QUERIST group names in display order. Drives the "group-select" dropdown
// on the public form. Only kind='querist' groups (the Group Official / SAO-AAO tier) are
// querist-selectable destinations. Higher-official desks (kind='higher_official'), DG
// groups (kind='dg') and the internal escalation group (kind='internal') are escalation
// tiers only and must never appear on the public form.
async function activeGroupNames() {
  const [rows] = await pool.execute(
    "SELECT name FROM `groups` WHERE is_active=1 AND kind='querist' ORDER BY sort_order, id"
  );
  return rows.map(r => r.name);
}

// Public: fields the querist form should render
async function publicFields(req, res) {
  try {
    const [rows] = await pool.execute(
      "SELECT field_key, label, description, field_type, options, is_required FROM form_fields WHERE is_active=1 ORDER BY sort_order, id"
    );
    const groupOpts = await activeGroupNames();
    res.json(rows.map(r => ({
      field_key: r.field_key, label: r.label, description: r.description || "",
      field_type: r.field_type, required: !!r.is_required,
      // For group-select, ignore any stored options and inject the live group list.
      options: r.field_type === "group-select" ? groupOpts : parseOpts(r.options),
    })));
  } catch (e) { console.error("publicFields:", e.message); res.status(500).json({ error: "Failed to load form" }); }
}

// Admin: full list incl inactive
async function listFields(req, res) {
  try {
    const [rows] = await pool.execute("SELECT * FROM form_fields ORDER BY sort_order, id");
    res.json(rows);
  } catch (e) { console.error("listFields:", e.message); res.status(500).json({ error: "Failed to load fields" }); }
}

async function createField(req, res) {
  let { label, description, field_type, options, is_required, is_active } = req.body || {};
  if (!label) return res.status(400).json({ error: "Label is required" });
  if (!TYPES.includes(field_type)) field_type = "text";
  try {
    const key = "custom_" + Date.now();
    const [m] = await pool.execute("SELECT COALESCE(MAX(sort_order),0)+10 n FROM form_fields");
    await pool.execute(
      `INSERT INTO form_fields (field_key, column_name, label, description, field_type, options, is_required, is_active, is_core, sort_order)
       VALUES (?,NULL,?,?,?,?,?,?,0,?)`,
      [key, label.trim(), description || null, field_type, options || null, is_required ? 1 : 0, is_active === false ? 0 : 1, m[0].n]
    );
    res.json({ success: true });
  } catch (e) { console.error("createField:", e.message); res.status(500).json({ error: "Failed to add field" }); }
}

async function updateField(req, res) {
  const { id } = req.params;
  const { label, description, field_type, options, is_required, is_active } = req.body || {};
  try {
    const [rows] = await pool.execute("SELECT * FROM form_fields WHERE id=?", [id]);
    if (!rows.length) return res.status(404).json({ error: "Field not found" });
    const f = rows[0];
    // Core fields keep their type (changing it could break storage/routing); custom can change type.
    const newType = f.is_core ? f.field_type : (TYPES.includes(field_type) ? field_type : f.field_type);
    await pool.execute(
      `UPDATE form_fields SET label=?, description=?, field_type=?, options=?, is_required=?, is_active=? WHERE id=?`,
      [
        label ?? f.label, description === undefined ? f.description : (description || null),
        newType, options ?? f.options,
        is_required === undefined ? f.is_required : (is_required ? 1 : 0),
        is_active   === undefined ? f.is_active   : (is_active ? 1 : 0),
        id,
      ]
    );
    res.json({ success: true });
  } catch (e) { console.error("updateField:", e.message); res.status(500).json({ error: "Failed to update field" }); }
}

async function deleteField(req, res) {
  const { id } = req.params;
  try {
    const [rows] = await pool.execute("SELECT is_core FROM form_fields WHERE id=?", [id]);
    if (!rows.length) return res.status(404).json({ error: "Field not found" });
    if (rows[0].is_core) return res.status(400).json({ error: "Core fields can be hidden but not deleted" });
    await pool.execute("DELETE FROM form_fields WHERE id=?", [id]);
    res.json({ success: true });
  } catch (e) { console.error("deleteField:", e.message); res.status(500).json({ error: "Failed to delete field" }); }
}

// Save a new order: body { order: [id, id, ...] }
async function reorder(req, res) {
  const { order } = req.body || {};
  if (!Array.isArray(order)) return res.status(400).json({ error: "order array required" });
  try {
    for (let i = 0; i < order.length; i++)
      await pool.execute("UPDATE form_fields SET sort_order=? WHERE id=?", [i * 10, order[i]]);
    res.json({ success: true });
  } catch (e) { console.error("reorder:", e.message); res.status(500).json({ error: "Failed to reorder" }); }
}

module.exports = { publicFields, listFields, createField, updateField, deleteField, reorder };
