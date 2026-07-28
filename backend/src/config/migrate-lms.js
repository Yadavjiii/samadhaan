// Run: node src/config/migrate-lms.js
// Converts Knowledge Corner from "files sitting in a folder" into a real,
// admin-manageable table (Manage -> Knowledge Corner): add/edit/delete/reorder,
// custom categories, no code or manual file-copying required going forward.
//
// Safe to re-run. Any PDF already sitting in backend/uploads/lms/ that isn't yet
// tracked in the table gets imported automatically, so nothing already deployed
// is lost.

require("dotenv").config();
const mysql = require("mysql2/promise");
const fs    = require("fs");
const path  = require("path");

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
    CREATE TABLE IF NOT EXISTS lms_documents (
      id          INT AUTO_INCREMENT PRIMARY KEY,
      title       VARCHAR(200) NOT NULL,
      category    VARCHAR(80)  NOT NULL DEFAULT 'General',
      doc_type    ENUM('file','link') NOT NULL DEFAULT 'file',
      filename    VARCHAR(255),
      link_url    VARCHAR(1000),
      size_kb     INT          NOT NULL DEFAULT 0,
      sort_order  INT          NOT NULL DEFAULT 0,
      is_active   TINYINT(1)   NOT NULL DEFAULT 1,
      created_at  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
    )
  `);
  console.log("✅ Table 'lms_documents' ready");

  const LMS_DIR = path.join(__dirname, "..", "..", "uploads", "lms");
  fs.mkdirSync(LMS_DIR, { recursive: true });

  const [existing] = await conn.execute("SELECT filename FROM lms_documents");
  const known = new Set(existing.map(r => r.filename));

  const files = fs.readdirSync(LMS_DIR).filter(f => f.toLowerCase().endsWith(".pdf"));
  let imported = 0;
  for (const filename of files) {
    if (known.has(filename)) continue;
    const stat = fs.statSync(path.join(LMS_DIR, filename));
    const title = filename.replace(/^[\d]+_?/g, "").replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").trim();
    const category = "General";
    const numMatch = filename.match(/(\d+)/);
    const sortOrder = numMatch ? parseInt(numMatch[1]) : 999;
    await conn.execute(
      `INSERT INTO lms_documents (title, category, filename, size_kb, sort_order, is_active)
       VALUES (?,?,?,?,?,1)`,
      [title || filename, category, filename, Math.round(stat.size / 1024), sortOrder]
    );
    imported++;
  }
  console.log(`✅ Imported ${imported} existing PDF(s) from uploads/lms/ (${files.length - imported} already tracked)`);

  await conn.end();
  console.log("\n🎉 Knowledge Corner migration complete. Manage -> Knowledge Corner is now live.");
  process.exit(0);
}

migrate().catch(err => { console.error("❌ Migration failed:", err.message); process.exit(1); });
