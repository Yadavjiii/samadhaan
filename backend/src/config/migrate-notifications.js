// Run: node src/config/migrate-notifications.js
// In-app notifications: one row per recipient per event. Each logged-in user sees
// their own feed (bell icon) filtered by username. Role-appropriate targeting is
// decided when the notification is created (see utils/notify.js), e.g. a new query
// notifies that group's officials, an escalation notifies Higher Officials or Admin.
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

  await conn.query(`
    CREATE TABLE IF NOT EXISTS notifications (
      id             INT AUTO_INCREMENT PRIMARY KEY,
      recipient      VARCHAR(100) NOT NULL,          -- users.username of the person who should see it
      type           VARCHAR(40)  NOT NULL,          -- new_query|assigned|escalated|resolved|meeting|not_relevant|reopen_request|reopen_decision|comment
      title          VARCHAR(200) NOT NULL,
      body           VARCHAR(500),
      ticket_id      INT,
      ticket_number  VARCHAR(30),
      is_read        TINYINT(1)   NOT NULL DEFAULT 0,
      created_at     TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_recipient_read (recipient, is_read),
      INDEX idx_recipient_time (recipient, created_at)
    )
  `);
  console.log("✅ Table 'notifications' ready");

  await conn.end();
  console.log("\n🎉 Notifications migration complete.");
  process.exit(0);
}

migrate().catch(err => { console.error("❌ Migration failed:", err.message); process.exit(1); });
