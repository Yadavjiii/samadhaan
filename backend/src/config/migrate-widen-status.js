// Run from the backend folder:  node src/config/migrate-widen-status.js
// The escalation status now embeds the target's name (e.g. "Escalated to DG (Director
// General)"), which overflows the original VARCHAR(30) status column. This widens
// tickets.status and tickets.escalation_target. Idempotent and safe to re-run.

require("dotenv").config();
const mysql = require("mysql2/promise");

async function run() {
  const conn = await mysql.createConnection({
    host:     process.env.DB_HOST     || "localhost",
    port:     parseInt(process.env.DB_PORT) || 3306,
    user:     process.env.DB_USER     || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME     || "samadhanam_db",
  });
  console.log(`Connected to DB '${process.env.DB_NAME || "samadhanam_db"}'`);

  await conn.query("ALTER TABLE tickets MODIFY COLUMN status VARCHAR(120) DEFAULT 'Pending'");
  console.log("  tickets.status            -> VARCHAR(120)");

  await conn.query("ALTER TABLE tickets MODIFY COLUMN escalation_target VARCHAR(120)");
  console.log("  tickets.escalation_target -> VARCHAR(120)");

  await conn.end();
  console.log("Done.");
  process.exit(0);
}

run().catch(err => { console.error("Failed:", err.message); process.exit(1); });
