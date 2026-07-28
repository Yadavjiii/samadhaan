// Run: node src/config/migrate-site-settings.js
// Adds `site_settings` (simple key/value store) and seeds it with the exact
// values currently hardcoded in code, so nothing changes in behavior until you
// edit them from Manage -> Site Settings.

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

  await conn.query(`
    CREATE TABLE IF NOT EXISTS site_settings (
      \`key\`      VARCHAR(60) PRIMARY KEY,
      value       TEXT,
      updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  console.log("✅ Table 'site_settings' ready");

  const defaults = [
    ["admin_email",          "coefa.cag@gmail.com"],
    ["test_staff_email",     "coefa.cag@gmail.com"],
    ["idle_timeout_minutes", "30"],
  ];
  for (const [key, value] of defaults) {
    await conn.execute(
      `INSERT INTO site_settings (\`key\`, value) VALUES (?,?) ON DUPLICATE KEY UPDATE \`key\`=\`key\``,
      [key, value]
    );
  }
  console.log(`✅ Seeded ${defaults.length} default settings (existing hardcoded values preserved)`);

  await conn.end();
  console.log("\n🎉 Site Settings migration complete. Manage -> Site Settings is now live.");
  process.exit(0);
}

migrate().catch(err => { console.error("❌ Migration failed:", err.message); process.exit(1); });
