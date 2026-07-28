// Run: node src/config/migrate-rbac-v3.js
// Adds `analytics_tabs` to `roles`: which Analytics Hub tabs (overview, journey,
// indas, groups, offices) a role can see. Empty/null = all tabs (preserves current
// behavior for existing escalation-team roles).

require("dotenv").config();
const mysql = require("mysql2/promise");

async function migrate() {
  const conn = await mysql.createConnection({
    host:     process.env.DB_HOST     || "localhost",
    port:     parseInt(process.env.DB_PORT) || 3306,
    user:     process.env.DB_USER     || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME     || "samadhanam_db",
  });
  console.log("✅ Connected to MySQL");

  try {
    await conn.query(`ALTER TABLE roles ADD COLUMN analytics_tabs TEXT DEFAULT NULL AFTER home_label`);
    console.log("✅ roles.analytics_tabs column added");
  } catch (e) {
    if (e.code === "ER_DUP_FIELDNAME") console.log("roles.analytics_tabs already exists");
    else throw e;
  }

  // Leaving analytics_tabs NULL/empty for all roles means "show all tabs", which
  // matches current behavior exactly, no backfill needed.

  await conn.end();
  console.log("\n🎉 Analytics tab visibility migration complete.");
  process.exit(0);
}

migrate().catch(err => { console.error("❌ Migration failed:", err.message); process.exit(1); });
