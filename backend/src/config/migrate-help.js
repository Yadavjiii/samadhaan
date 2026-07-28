// Run once on an existing database:  node src/config/migrate-help.js
// Creates the help_contacts table (if missing) and seeds two default rows the
// first time only. Safe to re-run. Does not touch any other data.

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
    CREATE TABLE IF NOT EXISTS help_contacts (
      id          INT AUTO_INCREMENT PRIMARY KEY,
      category    VARCHAR(120) NOT NULL DEFAULT 'General',
      name        VARCHAR(150),
      designation VARCHAR(150),
      email       VARCHAR(150),
      phone       VARCHAR(60),
      notes       TEXT,
      sort_order  INT NOT NULL DEFAULT 0,
      is_active   TINYINT(1) NOT NULL DEFAULT 1,
      created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
  console.log("✅ Table 'help_contacts' ready");

  const [[{ c }]] = await conn.query("SELECT COUNT(*) c FROM help_contacts");
  if (c === 0) {
    await conn.query(
      `INSERT INTO help_contacts (category, name, designation, email, phone, notes, sort_order) VALUES
       ('Technical Support', 'SAMADHANAM Desk', 'Portal Support', 'coefa.cag@gmail.com', '', 'For login, access or portal issues.', 1),
       ('Query Support', 'CoEFA Team', 'Centre of Excellence for Financial Audit', 'coefa.cag@gmail.com', '', 'For help with raising or tracking a query.', 2)`
    );
    console.log("✅ Seeded 2 default help contacts");
  } else {
    console.log(`ℹ️  help_contacts already has ${c} row(s); no seed needed`);
  }

  await conn.end();
  console.log("\n🎉 Help migration complete.");
  process.exit(0);
}

migrate().catch(err => { console.error("❌ Help migration failed:", err.message); process.exit(1); });
