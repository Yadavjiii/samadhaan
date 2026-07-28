// Run: node src/config/migrate-rbac-v2.js
// Adds `home_label` to `roles`: the queue/group label a role "owns" for purposes of
// canActOnTicket and the Escalated Queries view (e.g. CoEFA -> "CoEFA",
// HQ -> "Headquarters", PD-MSME -> "PD-MSME"). Member/Admin roles have no home_label
// (member acts on its own group via req.user.group; admin bypasses scoping entirely).
//
// Safe to re-run.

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
    await conn.query(`ALTER TABLE roles ADD COLUMN home_label VARCHAR(50) DEFAULT NULL AFTER escalation_targets`);
    console.log("✅ roles.home_label column added");
  } catch (e) {
    if (e.code === "ER_DUP_FIELDNAME") console.log("roles.home_label already exists");
    else throw e;
  }

  const backfill = [
    ["hq", "Higher Officials"],
  ];
  for (const [role_key, home_label] of backfill) {
    await conn.execute(`UPDATE roles SET home_label=? WHERE role_key=?`, [home_label, role_key]);
  }
  console.log("✅ Backfilled home_label for hq (Higher Officials)");

  await conn.end();
  console.log("\n🎉 home_label migration complete.");
  process.exit(0);
}

migrate().catch(err => { console.error("❌ Migration failed:", err.message); process.exit(1); });
