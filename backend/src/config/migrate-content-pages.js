// Run: node src/config/migrate-content-pages.js
// Adds `content_pages`: no-code informational pages (Announcements, FAQ,
// Guidelines, etc.) that Super Admin creates from Manage -> Content Pages.
// They automatically appear in the sidebar for whichever roles are chosen,
// no code changes needed. Body text uses a small safe markdown subset
// (# / ## headings, **bold**, *italic*, - bullets, 1. numbered lists, links),
// rendered client-side without raw HTML injection.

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
    CREATE TABLE IF NOT EXISTS content_pages (
      id          INT AUTO_INCREMENT PRIMARY KEY,
      slug        VARCHAR(60)  NOT NULL UNIQUE,
      title       VARCHAR(150) NOT NULL,
      icon        VARCHAR(60)  NOT NULL DEFAULT 'file-text',
      body        MEDIUMTEXT,
      visible_to  TEXT,
      sort_order  INT          NOT NULL DEFAULT 50,
      is_active   TINYINT(1)   NOT NULL DEFAULT 1,
      created_at  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
      updated_at  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  console.log("✅ Table 'content_pages' ready");

  await conn.end();
  console.log("\n🎉 Content Pages migration complete. Manage -> Content Pages is now live.");
  process.exit(0);
}

migrate().catch(err => { console.error("❌ Migration failed:", err.message); process.exit(1); });
