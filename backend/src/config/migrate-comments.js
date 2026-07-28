// Run: node src/config/migrate-comments.js
// Adds `ticket_comments`: multi-author comment thread per ticket, separate from
// the existing single shared "Discussion Box" field. Any user who can view a
// ticket can add a comment; only the original author can edit their own comment.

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
    CREATE TABLE IF NOT EXISTS ticket_comments (
      id              INT AUTO_INCREMENT PRIMARY KEY,
      ticket_id       INT NOT NULL,
      author_username VARCHAR(100) NOT NULL,
      author_name     VARCHAR(150) NOT NULL,
      author_group    VARCHAR(50),
      comment_text    TEXT NOT NULL,
      created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      edited          TINYINT(1) NOT NULL DEFAULT 0,
      INDEX idx_ticket (ticket_id)
    )
  `);
  console.log("✅ Table 'ticket_comments' ready");

  await conn.end();
  console.log("\n🎉 Comments migration complete.");
  process.exit(0);
}

migrate().catch(err => { console.error("❌ Migration failed:", err.message); process.exit(1); });
