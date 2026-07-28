// notify.js — create in-app notifications, targeted by group / role / person.
// All functions are fire-and-forget friendly (callers use .catch). A failure here
// must never break the underlying ticket action, so everything is wrapped safely.

const { pool } = require("../config/db");

async function insertMany(recipients, n) {
  const uniq = [...new Set((recipients || []).filter(Boolean))];
  if (!uniq.length) return;
  const rows = uniq.map(u => [u, n.type, n.title, n.body || null, n.ticketId || null, n.ticketNumber || null]);
  try {
    await pool.query(
      "INSERT INTO notifications (recipient, type, title, body, ticket_id, ticket_number) VALUES ?",
      [rows]
    );
  } catch (e) { console.error("[notify] insert failed:", e.message); }
}

async function usernamesInGroup(group) {
  if (!group) return [];
  const [r] = await pool.execute(
    "SELECT username FROM users WHERE group_name=? AND is_active=1", [group]
  );
  return r.map(x => x.username);
}
async function usernamesByRole(roles) {
  if (!roles || !roles.length) return [];
  const [r] = await pool.execute(
    `SELECT username FROM users WHERE role IN (${roles.map(() => "?").join(",")}) AND is_active=1`, roles
  );
  return r.map(x => x.username);
}
async function usernameByFullName(fullName) {
  if (!fullName) return null;
  const [r] = await pool.execute(
    "SELECT username FROM users WHERE full_name=? AND is_active=1 LIMIT 1", [fullName]
  );
  return r.length ? r[0].username : null;
}

// Route an escalation/reopen target to the right recipients: "Admin" -> admin roles,
// anything else is treated as a group name (so custom targets from Manage -> Roles work).
async function usernamesForTarget(target) {
  if (!target) return [];
  if (target === "Admin") return usernamesByRole(["admin", "super_admin"]);
  return usernamesInGroup(target);
}

async function notifyGroup(group, n, exclude) {
  let us = await usernamesInGroup(group);
  if (exclude) us = us.filter(u => u !== exclude);
  await insertMany(us, n);
}
async function notifyRoles(roles, n, exclude) {
  let us = await usernamesByRole(roles);
  if (exclude) us = us.filter(u => u !== exclude);
  await insertMany(us, n);
}
async function notifyTarget(target, n, exclude) {
  let us = await usernamesForTarget(target);
  if (exclude) us = us.filter(u => u !== exclude);
  await insertMany(us, n);
}
async function notifyFullName(fullName, n) {
  const u = await usernameByFullName(fullName);
  if (u) await insertMany([u], n);
}

module.exports = {
  insertMany, notifyGroup, notifyRoles, notifyTarget, notifyFullName,
  usernamesInGroup, usernamesByRole, usernamesForTarget, usernameByFullName,
};
