// Run: node src/config/migrate-timeline.js
// Adds: ticket_timeline table + escalation_target + escalation_reason columns to tickets.
// Safe to re-run (idempotent).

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

  // ticket_timeline: one row per event on a ticket
  await conn.query(`
    CREATE TABLE IF NOT EXISTS ticket_timeline (
      id              INT AUTO_INCREMENT PRIMARY KEY,
      ticket_id       INT NOT NULL,
      ticket_number   VARCHAR(30),
      event_type      ENUM(
        'submitted','viewed','group_assigned','member_assigned',
        'status_changed','escalated','discussion_added','solution_added','resolved'
      ) NOT NULL,
      event_label     VARCHAR(200),
      from_value      VARCHAR(200),
      to_value        VARCHAR(200),
      actor_name      VARCHAR(150),
      actor_role      VARCHAR(50),
      notes           TEXT,
      event_at        DATETIME DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_ticket (ticket_id),
      INDEX idx_event_at (event_at)
    )
  `);
  console.log("Table 'ticket_timeline' ready");

  // Add escalation_target and escalation_reason to tickets if missing
  const [cols] = await conn.query(
    "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='tickets'",
    [process.env.DB_NAME || "samadhanam_db"]
  );
  const existing = cols.map(c => c.COLUMN_NAME);

  if (!existing.includes("escalation_target")) {
    await conn.query("ALTER TABLE tickets ADD COLUMN escalation_target VARCHAR(50) AFTER status");
    console.log("Added column: escalation_target");
  }
  if (!existing.includes("escalation_reason")) {
    await conn.query("ALTER TABLE tickets ADD COLUMN escalation_reason TEXT AFTER escalation_target");
    console.log("Added column: escalation_reason");
  }
  if (!existing.includes("first_viewed_at")) {
    await conn.query("ALTER TABLE tickets ADD COLUMN first_viewed_at DATETIME AFTER submitted_at");
    console.log("Added column: first_viewed_at");
  }
  if (!existing.includes("first_viewed_by")) {
    await conn.query("ALTER TABLE tickets ADD COLUMN first_viewed_by VARCHAR(100) AFTER first_viewed_at");
    console.log("Added column: first_viewed_by");
  }

  await conn.end();
  console.log("\nMigration complete. Run: node src/config/migrate-form.js and node src/config/migrate-help.js if not done yet.");
  process.exit(0);
}

migrate().catch(err => { console.error("Migration failed:", err.message); process.exit(1); });
