// Short-lived in-memory cache over the `roles` table, so a Super Admin edit in
// Manage shows up everywhere within a few seconds, without a DB round-trip on
// every single request.

const { pool } = require("../config/db");

const TTL_MS = 5000;
let cache = null;
let cachedAt = 0;

function safeParseArray(s) {
  try { const v = JSON.parse(s || "[]"); return Array.isArray(v) ? v : []; }
  catch { return []; }
}

async function getRolesMap(force = false) {
  if (!force && cache && Date.now() - cachedAt < TTL_MS) return cache;
  const [rows] = await pool.execute("SELECT * FROM roles");
  const map = {};
  rows.forEach(r => {
    map[r.role_key] = {
      ...r,
      escalation_targets: safeParseArray(r.escalation_targets),
      analytics_tabs: safeParseArray(r.analytics_tabs),
    };
  });
  cache = map;
  cachedAt = Date.now();
  return map;
}

async function getRole(roleKey) {
  const map = await getRolesMap();
  return map[roleKey] || null;
}

function invalidate() { cache = null; }

module.exports = { getRolesMap, getRole, invalidate };
