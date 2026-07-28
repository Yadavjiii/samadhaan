// Run: node src/config/migrate-not-relevant-status.js
// Renames the old "Out of Scope" ticket status to "Not Relevant" everywhere in the DB.
// Safe to re-run (idempotent -- second run just finds 0 rows).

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
  console.log("Connected to MySQL");

  const [r1] = await conn.query(
    `UPDATE tickets SET status='Not Relevant' WHERE status='Out of Scope'`
  );
  console.log(`Updated ${r1.affectedRows} ticket(s): status 'Out of Scope' -> 'Not Relevant'`);

  const [r2] = await conn.query(
    `UPDATE tickets SET escalation_target='Not Relevant' WHERE escalation_target='Out of Scope'`
  );
  console.log(`Updated ${r2.affectedRows} ticket(s): escalation_target field (if any)`);

  await conn.end();
  console.log("\nStatus rename migration complete.");
  process.exit(0);
}

migrate().catch(err => { console.error("Migration failed:", err.message); process.exit(1); });
