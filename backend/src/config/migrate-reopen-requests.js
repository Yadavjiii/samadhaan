/*
 * SAMADHANAM Desk -- migration: querist-initiated Reopen Requests.
 * Run: node src/config/migrate-reopen-requests.js
 * Safe to re-run (idempotent).
 *
 * Adds:
 *   - ticket_reopen_requests table (one row per querist reopen request)
 *   - tickets.reopen_requested flag (1 while a request is pending, for cheap list badges)
 *   - three new event_type values on ticket_timeline
 *       (reopen_requested / reopen_accepted / reopen_rejected)
 */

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

  // 1. Reopen requests table
  await conn.query(`
    CREATE TABLE IF NOT EXISTS ticket_reopen_requests (
      id                INT AUTO_INCREMENT PRIMARY KEY,
      ticket_id         INT NOT NULL,
      ticket_number     VARCHAR(30),
      requested_by_email VARCHAR(150),
      requested_by_name  VARCHAR(150),
      reason            TEXT,
      documents         TEXT,
      resolver_group    VARCHAR(60),
      status            ENUM('pending','accepted','rejected') NOT NULL DEFAULT 'pending',
      decided_by        VARCHAR(150),
      decided_at        DATETIME,
      decision_reason   TEXT,
      created_at        DATETIME DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_ticket (ticket_id),
      INDEX idx_status (status)
    )
  `);
  console.log("Table 'ticket_reopen_requests' ready");

  // 2. tickets.reopen_requested flag
  const [cols] = await conn.query(
    "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='tickets'",
    [process.env.DB_NAME || "samadhanam_db"]
  );
  if (!cols.map(c => c.COLUMN_NAME).includes("reopen_requested")) {
    await conn.query("ALTER TABLE tickets ADD COLUMN reopen_requested TINYINT(1) DEFAULT 0 AFTER status");
    console.log("Added column: tickets.reopen_requested");
  } else {
    console.log("Column tickets.reopen_requested already present");
  }

  // 3. Extend ticket_timeline.event_type ENUM (MODIFY is safe to re-run).
  //    We only do this if the ticket_timeline table exists.
  const [tl] = await conn.query(
    "SELECT COUNT(*) AS c FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA=? AND TABLE_NAME='ticket_timeline'",
    [process.env.DB_NAME || "samadhanam_db"]
  );
  if (tl[0].c > 0) {
    await conn.query(`
      ALTER TABLE ticket_timeline MODIFY event_type ENUM(
        'submitted','viewed','group_assigned','member_assigned',
        'status_changed','escalated','discussion_added','solution_added','resolved',
        'reopen_requested','reopen_accepted','reopen_rejected'
      ) NOT NULL
    `);
    console.log("ticket_timeline.event_type ENUM extended");
  } else {
    console.log("ticket_timeline not found -- run migrate-timeline.js first");
  }

  await conn.end();
  console.log("\nMigration complete.");
  process.exit(0);
}

migrate().catch(err => { console.error("Migration failed:", err.message); process.exit(1); });
