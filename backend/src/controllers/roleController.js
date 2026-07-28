// Super Admin only (enforced at the route/index.js level). CRUD for the `roles`
// table that drives login OTP requirement, form-edit access, escalation-team
// access, ticket view scope, and escalation targets across the whole app.

const { pool } = require("../config/db");
const { invalidate } = require("../utils/permissions");

const KEY_RE = /^[a-z][a-z0-9_]{2,39}$/; // lowercase, starts with a letter, 3-40 chars

function parseTargets(v) {
  if (Array.isArray(v)) return v.filter(Boolean);
  if (typeof v === "string") return v.split(",").map(s => s.trim()).filter(Boolean);
  return [];
}

async function listRoles(req, res) {
  try {
    const [rows] = await pool.execute("SELECT * FROM roles ORDER BY sort_order, id");
    res.json(rows.map(r => ({ ...r,
      escalation_targets: (() => { try { return JSON.parse(r.escalation_targets || "[]"); } catch { return []; } })(),
      analytics_tabs: (() => { try { return JSON.parse(r.analytics_tabs || "[]"); } catch { return []; } })(),
      nav_hidden: (() => { try { return JSON.parse(r.nav_hidden || "[]"); } catch { return []; } })(),
    })));
    // exposes edit_all_tickets / see_all_meetings / view_all_reports via ...r
  } catch (e) { console.error("listRoles:", e.message); res.status(500).json({ error: "Failed to load roles" }); }
}

async function createRole(req, res) {
  const b = req.body || {};
  const role_key = (b.role_key || "").trim().toLowerCase();
  const label    = (b.label || "").trim();
  if (!role_key || !label) return res.status(400).json({ error: "Role key and label are required" });
  if (!KEY_RE.test(role_key))
    return res.status(400).json({ error: "Role key must be lowercase letters/numbers/underscore, starting with a letter (3-40 chars)" });

  try {
    // OTP is mandatory for every non-super role (super_admin can never be created here),
    // so requires_otp is forced on regardless of what the form sent.
    await pool.execute(
      `INSERT INTO roles (role_key, label, is_system, is_admin, requires_otp, view_all_tickets, can_edit_form, can_edit_tickets, edit_all_tickets, see_all_meetings, view_all_reports, is_escalation_team, escalation_targets, analytics_tabs, nav_hidden, sort_order)
       VALUES (?,?,0,0,1,?,?,1,?,?,?,?,?,?,?,?)`,
      [
        role_key, label,
        b.view_all_tickets ? 1 : 0,
        b.can_edit_form ? 1 : 0,
        b.edit_all_tickets ? 1 : 0,
        b.see_all_meetings ? 1 : 0,
        b.view_all_reports ? 1 : 0,
        b.is_escalation_team ? 1 : 0,
        JSON.stringify(parseTargets(b.escalation_targets)),
        JSON.stringify(parseTargets(b.analytics_tabs)),
        JSON.stringify(parseTargets(b.nav_hidden)),
        parseInt(b.sort_order) || 99,
      ]
    );
    invalidate();
    res.json({ success: true });
  } catch (e) {
    if (e.code === "ER_DUP_ENTRY") return res.status(409).json({ error: "A role with this key already exists" });
    console.error("createRole:", e.message); res.status(500).json({ error: "Failed to create role" });
  }
}

async function updateRole(req, res) {
  const { id } = req.params;
  const b = req.body || {};
  try {
    const [rows] = await pool.execute("SELECT * FROM roles WHERE id=?", [id]);
    if (!rows.length) return res.status(404).json({ error: "Role not found" });
    const role = rows[0];

    // Safety valve: Super Admin can never have is_admin (or itself) demoted via this screen,
    // to prevent locking every developer out of the app.
    if (role.role_key === "super_admin" && b.is_admin === false)
      return res.status(400).json({ error: "Super Admin's admin access cannot be removed." });

    const label = b.label !== undefined ? b.label.trim() : role.label;
    if (!label) return res.status(400).json({ error: "Label is required" });

    // OTP is locked by policy: super_admin is always exempt, every other role always requires it.
    const lockedOtp = role.role_key === "super_admin" ? 0 : 1;

    await pool.execute(
      `UPDATE roles SET label=?, requires_otp=?, view_all_tickets=?, can_edit_form=?,
        edit_all_tickets=?, see_all_meetings=?, view_all_reports=?,
        is_escalation_team=?, escalation_targets=?, analytics_tabs=?, nav_hidden=?, is_admin=?, sort_order=? WHERE id=?`,
      [
        label,
        lockedOtp,
        b.view_all_tickets !== undefined ? (b.view_all_tickets ? 1 : 0) : role.view_all_tickets,
        b.can_edit_form !== undefined ? (b.can_edit_form ? 1 : 0) : role.can_edit_form,
        b.edit_all_tickets !== undefined ? (b.edit_all_tickets ? 1 : 0) : (role.edit_all_tickets ?? 0),
        b.see_all_meetings !== undefined ? (b.see_all_meetings ? 1 : 0) : (role.see_all_meetings ?? 0),
        b.view_all_reports !== undefined ? (b.view_all_reports ? 1 : 0) : (role.view_all_reports ?? 0),
        b.is_escalation_team !== undefined ? (b.is_escalation_team ? 1 : 0) : role.is_escalation_team,
        JSON.stringify(b.escalation_targets !== undefined ? parseTargets(b.escalation_targets) : JSON.parse(role.escalation_targets || "[]")),
        JSON.stringify(b.analytics_tabs !== undefined ? parseTargets(b.analytics_tabs) : JSON.parse(role.analytics_tabs || "[]")),
        JSON.stringify(b.nav_hidden !== undefined ? parseTargets(b.nav_hidden) : JSON.parse(role.nav_hidden || "[]")),
        role.role_key === "super_admin" ? 1 : (b.is_admin !== undefined ? (b.is_admin ? 1 : 0) : role.is_admin),
        b.sort_order !== undefined ? (parseInt(b.sort_order) || 0) : role.sort_order,
        id,
      ]
    );
    invalidate();
    res.json({ success: true });
  } catch (e) { console.error("updateRole:", e.message); res.status(500).json({ error: "Failed to update role" }); }
}

async function deleteRole(req, res) {
  const { id } = req.params;
  try {
    const [rows] = await pool.execute("SELECT * FROM roles WHERE id=?", [id]);
    if (!rows.length) return res.status(404).json({ error: "Role not found" });
    const role = rows[0];
    if (role.is_system) return res.status(400).json({ error: "Built-in roles cannot be deleted." });

    const [inUse] = await pool.execute("SELECT COUNT(*) c FROM users WHERE role=?", [role.role_key]);
    if (inUse[0].c > 0)
      return res.status(400).json({ error: `Cannot delete: ${inUse[0].c} user(s) still have this role. Reassign them first.` });

    await pool.execute("DELETE FROM roles WHERE id=?", [id]);
    invalidate();
    res.json({ success: true });
  } catch (e) { console.error("deleteRole:", e.message); res.status(500).json({ error: "Failed to delete role" }); }
}

module.exports = { listRoles, createRole, updateRole, deleteRole };
