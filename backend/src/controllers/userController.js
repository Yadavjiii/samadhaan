// Super Admin user management. All handlers assume superAdminOnly has already run.
// Roles and groups are now validated dynamically against the roles/groups tables
// (Manage → Roles / Manage → Groups) instead of a hardcoded list, so newly created
// custom roles and groups work here immediately with no code change.

const bcrypt = require("bcryptjs");
const { pool } = require("../config/db");
const { validatePassword } = require("../utils/passwordPolicy");

async function isValidRole(roleKey) {
  const [r] = await pool.execute("SELECT 1 FROM roles WHERE role_key=?", [roleKey]);
  return r.length > 0;
}
async function isValidGroup(name) {
  if (!name) return true; // group is optional for admin-type roles
  const [r] = await pool.execute("SELECT 1 FROM `groups` WHERE name=?", [name]);
  return r.length > 0;
}
async function isAdminRole(roleKey) {
  const [r] = await pool.execute("SELECT is_admin FROM roles WHERE role_key=?", [roleKey]);
  return r.length > 0 && !!r[0].is_admin;
}

async function countSuperAdmins() {
  const [r] = await pool.execute(
    "SELECT COUNT(*) c FROM users WHERE role='super_admin' AND is_active=1"
  );
  return r[0].c;
}

async function listUsers(req, res) {
  try {
    const [rows] = await pool.execute(
      `SELECT u.id, u.full_name, u.email, u.username, u.role, u.group_name, u.is_active, u.created_at
       FROM users u LEFT JOIN roles r ON r.role_key = u.role
       ORDER BY r.sort_order, u.group_name, u.full_name`
    );
    res.json(rows);
  } catch (e) { console.error("listUsers:", e.message); res.status(500).json({ error: "Failed to load users" }); }
}

async function createUser(req, res) {
  const { full_name, email, username, password, role, group_name, is_active } = req.body || {};
  if (!full_name || !username || !password || !role)
    return res.status(400).json({ error: "full_name, username, password and role are required" });
  const pwError = validatePassword(password);
  if (pwError) return res.status(400).json({ error: pwError });
  if (!(await isValidRole(role))) return res.status(400).json({ error: "Invalid role" });
  if (!(await isValidGroup(group_name))) return res.status(400).json({ error: "Invalid group" });
  try {
    const hash    = await bcrypt.hash(password, 10);
    const roleIsAdmin = await isAdminRole(role);
    const grp = roleIsAdmin ? null : (group_name || null);
    await pool.execute(
      `INSERT INTO users (full_name, email, username, password_hash, role, group_name, is_active)
       VALUES (?,?,?,?,?,?,?)`,
      [full_name.trim(), email || null, username.trim(), hash, role, grp, is_active === false ? 0 : 1]
    );
    res.json({ success: true });
  } catch (e) {
    if (e.code === "ER_DUP_ENTRY") return res.status(409).json({ error: "Username already exists" });
    console.error("createUser:", e.message); res.status(500).json({ error: "Failed to create user" });
  }
}

async function updateUser(req, res) {
  const { id } = req.params;
  const { full_name, email, username, role, group_name, is_active } = req.body || {};
  if (role && !(await isValidRole(role))) return res.status(400).json({ error: "Invalid role" });
  if (group_name !== undefined && !(await isValidGroup(group_name))) return res.status(400).json({ error: "Invalid group" });
  try {
    const [rows] = await pool.execute("SELECT * FROM users WHERE id=?", [id]);
    if (!rows.length) return res.status(404).json({ error: "User not found" });
    const u = rows[0];

    // Guard against locking out the last super admin
    const losingSuper = u.role === "super_admin" && ((role && role !== "super_admin") || is_active === false);
    if (losingSuper && (await countSuperAdmins()) <= 1)
      return res.status(400).json({ error: "Cannot change the last active Super Admin" });

    const newRole = role || u.role;
    const roleIsAdmin = await isAdminRole(newRole);
    const grp = roleIsAdmin ? null : (group_name !== undefined ? group_name : u.group_name);

    await pool.execute(
      `UPDATE users SET full_name=?, email=?, username=?, role=?, group_name=?, is_active=? WHERE id=?`,
      [
        full_name ?? u.full_name,
        email ?? u.email,
        (username ?? u.username).trim(),
        newRole,
        grp,
        is_active === undefined ? u.is_active : (is_active ? 1 : 0),
        id,
      ]
    );
    res.json({ success: true });
  } catch (e) {
    if (e.code === "ER_DUP_ENTRY") return res.status(409).json({ error: "Username already exists" });
    console.error("updateUser:", e.message); res.status(500).json({ error: "Failed to update user" });
  }
}

async function resetPassword(req, res) {
  const { id } = req.params;
  const { password } = req.body || {};
  const pwError = validatePassword(password);
  if (pwError) return res.status(400).json({ error: pwError });
  try {
    const hash = await bcrypt.hash(password, 10);
    const [r] = await pool.execute("UPDATE users SET password_hash=? WHERE id=?", [hash, id]);
    if (!r.affectedRows) return res.status(404).json({ error: "User not found" });
    res.json({ success: true });
  } catch (e) { console.error("resetPassword:", e.message); res.status(500).json({ error: "Failed to reset password" }); }
}

async function deleteUser(req, res) {
  const { id } = req.params;
  try {
    const [rows] = await pool.execute("SELECT * FROM users WHERE id=?", [id]);
    if (!rows.length) return res.status(404).json({ error: "User not found" });
    const u = rows[0];
    if (u.username === req.user.username)
      return res.status(400).json({ error: "You cannot delete your own account" });
    if (u.role === "super_admin" && (await countSuperAdmins()) <= 1)
      return res.status(400).json({ error: "Cannot delete the last active Super Admin" });
    await pool.execute("DELETE FROM users WHERE id=?", [id]);
    res.json({ success: true });
  } catch (e) { console.error("deleteUser:", e.message); res.status(500).json({ error: "Failed to delete user" }); }
}

module.exports = { listUsers, createUser, updateUser, resetPassword, deleteUser };
