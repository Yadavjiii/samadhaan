// Run: node src/config/migrate-attachments.js
// Adds document-attachment support to:
//   1. ticket_comments.attachments  -- JSON array of {name, path} for files attached to a comment
//   2. tickets.solution_documents   -- JSON array of {name, path} for files attached to the Final Solution
//
// Both columns are nullable TEXT holding a JSON string, so nothing existing is
// affected and the migration is safe to re-run.

require("dotenv").config();
const mysql = require("mysql2/promise");

async function columnExists(conn, table, column) {
  const [rows] = await conn.execute(
    `SELECT 1 FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [table, column]
  );
  return rows.length > 0;
}

async function run() {
  const conn = await mysql.createConnection({
    host:     process.env.DB_HOST     || "localhost",
    port:     parseInt(process.env.DB_PORT) || 3306,
    user:     process.env.DB_USER     || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME     || "samadhanam_db",
  });
  console.log("Connected to:", process.env.DB_NAME || "samadhanam_db");

  if (!(await columnExists(conn, "ticket_comments", "attachments"))) {
    await conn.query("ALTER TABLE ticket_comments ADD COLUMN attachments TEXT NULL AFTER comment_text");
    console.log("  + ticket_comments.attachments added");
  } else {
    console.log("  = ticket_comments.attachments already present");
  }

  if (!(await columnExists(conn, "tickets", "solution_documents"))) {
    await conn.query("ALTER TABLE tickets ADD COLUMN solution_documents TEXT NULL AFTER final_solution");
    console.log("  + tickets.solution_documents added");
  } else {
    console.log("  = tickets.solution_documents already present");
  }

  await conn.end();
  console.log("\nAttachment migration complete.");
  process.exit(0);
}

run().catch(err => { console.error("migrate-attachments failed:", err.message); process.exit(1); });
