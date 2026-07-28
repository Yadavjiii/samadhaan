// Run: node src/config/migrate-lms-links.js
// Extends Knowledge Corner so an entry can be EITHER an uploaded PDF (doc_type='file')
// OR an external web link (doc_type='link'). Adds:
//   - doc_type ENUM('file','link')   -- what kind of resource this row is
//   - link_url VARCHAR(1000)         -- the external URL (only for doc_type='link')
// and relaxes `filename` to be nullable (link rows have no local file).
//
// Safe to re-run: every ALTER is guarded so existing rows and files are untouched.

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

async function migrate() {
  const conn = await mysql.createConnection({
    host:     process.env.DB_HOST     || "localhost",
    port:     parseInt(process.env.DB_PORT) || 3306,
    user:     process.env.DB_USER     || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME     || "samadhanam_db",
  });
  console.log("✅ Connected to MySQL");

  // The table may not exist yet if migrate-lms.js has not run; create a minimal
  // version so this migration is self-sufficient (migrate-lms.js also creates it).
  await conn.query(`
    CREATE TABLE IF NOT EXISTS lms_documents (
      id          INT AUTO_INCREMENT PRIMARY KEY,
      title       VARCHAR(200) NOT NULL,
      category    VARCHAR(80)  NOT NULL DEFAULT 'General',
      filename    VARCHAR(255),
      size_kb     INT          NOT NULL DEFAULT 0,
      sort_order  INT          NOT NULL DEFAULT 0,
      is_active   TINYINT(1)   NOT NULL DEFAULT 1,
      created_at  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
    )
  `);

  if (!(await columnExists(conn, "lms_documents", "doc_type"))) {
    await conn.query(
      `ALTER TABLE lms_documents ADD COLUMN doc_type ENUM('file','link') NOT NULL DEFAULT 'file' AFTER category`
    );
    console.log("✅ Added column 'doc_type'");
  } else {
    console.log("• Column 'doc_type' already present");
  }

  if (!(await columnExists(conn, "lms_documents", "link_url"))) {
    await conn.query(
      `ALTER TABLE lms_documents ADD COLUMN link_url VARCHAR(1000) AFTER filename`
    );
    console.log("✅ Added column 'link_url'");
  } else {
    console.log("• Column 'link_url' already present");
  }

  // Relax filename so link rows can leave it empty. (No-op if already nullable.)
  try {
    await conn.query(`ALTER TABLE lms_documents MODIFY COLUMN filename VARCHAR(255) NULL`);
    console.log("✅ 'filename' is now nullable (needed for link entries)");
  } catch (e) {
    console.log("filename already nullable or error:", e.message);
  }

  // Backfill: anything created before this migration is a file entry.
  await conn.query(`UPDATE lms_documents SET doc_type='file' WHERE doc_type IS NULL OR doc_type=''`);

  await conn.end();
  console.log("\n🎉 Knowledge Corner link support migration complete.");
  process.exit(0);
}

migrate().catch(err => { console.error("❌ Migration failed:", err.message); process.exit(1); });
