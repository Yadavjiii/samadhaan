// Short-lived cache over the `site_settings` table.

const { pool } = require("../config/db");

const TTL_MS = 5000;
let cache = null;
let cachedAt = 0;

async function getAllSettings(force = false) {
  if (!force && cache && Date.now() - cachedAt < TTL_MS) return cache;
  const [rows] = await pool.execute("SELECT `key`, value FROM site_settings");
  const map = {};
  rows.forEach(r => { map[r.key] = r.value; });
  cache = map;
  cachedAt = Date.now();
  return map;
}

async function getSetting(key, fallback = "") {
  const map = await getAllSettings();
  return map[key] !== undefined ? map[key] : fallback;
}

async function setSetting(key, value) {
  await pool.execute(
    "INSERT INTO site_settings (`key`, value) VALUES (?,?) ON DUPLICATE KEY UPDATE value=VALUES(value)",
    [key, value]
  );
  invalidate();
}

function invalidate() { cache = null; }

module.exports = { getAllSettings, getSetting, setSetting, invalidate };
