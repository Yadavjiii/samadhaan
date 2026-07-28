// Short-lived cache over the `groups` table, replacing the old hardcoded
// ALL_GROUPS / TEAMS_LINKS config so new groups created in Manage work
// immediately in ticket validation, analytics breakdowns, and meeting emails.

const { pool } = require("../config/db");

const TTL_MS = 5000;
let cache = null;
let cachedAt = 0;

async function getGroupsRaw(force = false) {
  if (!force && cache && Date.now() - cachedAt < TTL_MS) return cache;
  const [rows] = await pool.execute("SELECT * FROM `groups` WHERE is_active=1 ORDER BY sort_order, id");
  cache = rows;
  cachedAt = Date.now();
  return cache;
}

async function getGroupNames() {
  const rows = await getGroupsRaw();
  return rows.map(r => r.name);
}

async function getTeamsLink(name) {
  const rows = await getGroupsRaw();
  return rows.find(r => r.name === name)?.teams_link || "";
}

function invalidate() { cache = null; }

module.exports = { getGroupsRaw, getGroupNames, getTeamsLink, invalidate };
