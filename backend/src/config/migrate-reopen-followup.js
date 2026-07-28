/*
 * SAMADHANAM Desk -- migration: reopened-ticket marker.
 * Run: node src/config/migrate-reopen-followup.js
 * Safe to re-run (idempotent).
 *
 * Adds tickets.reopened_at -- set when a querist reopen request is ACCEPTED.
 * Used to (a) sort reopened tickets to the top of My Tickets and
 * (b) show them in a distinct colour on the list.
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

  const [cols] = await conn.query(
    "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='tickets'",
    [process.env.DB_NAME || "samadhanam_db"]
  );
  if (!cols.map(c => c.COLUMN_NAME).includes("reopened_at")) {
    await conn.query("ALTER TABLE tickets ADD COLUMN reopened_at DATETIME NULL AFTER reopen_requested");
    console.log("Added column: tickets.reopened_at");
  } else {
    console.log("Column tickets.reopened_at already present");
  }

  await conn.end();
  console.log("\nMigration complete.");
  process.exit(0);
}

migrate().catch(err => { console.error("Migration failed:", err.message); process.exit(1); });
