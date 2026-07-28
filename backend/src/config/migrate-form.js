// Run once on an EXISTING database (keeps all your data):  npm run setup:form
// Creates form_fields, adds tickets.extra_answers if missing, seeds the core fields.

require("dotenv").config();
const mysql = require("mysql2/promise");
const { CORE } = require("./formFields");

async function run() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST||"localhost", port: parseInt(process.env.DB_PORT)||3306,
    user: process.env.DB_USER||"root", password: process.env.DB_PASSWORD||"",
    database: process.env.DB_NAME||"samadhanam_db",
  });
  console.log("✅ MySQL connected");

  await conn.query(`
    CREATE TABLE IF NOT EXISTS form_fields (
      id          INT AUTO_INCREMENT PRIMARY KEY,
      field_key   VARCHAR(60)  NOT NULL UNIQUE,
      column_name VARCHAR(60),                 -- maps to a real tickets column; NULL for custom
      label       VARCHAR(200) NOT NULL,
      field_type  ENUM('text','textarea','email','tel','number','date','select','file') NOT NULL DEFAULT 'text',
      options     TEXT,                        -- newline-separated, for select
      is_required TINYINT(1) NOT NULL DEFAULT 0,
      is_active   TINYINT(1) NOT NULL DEFAULT 1,
      is_core     TINYINT(1) NOT NULL DEFAULT 0,
      sort_order  INT NOT NULL DEFAULT 0
    )
  `);
  console.log("✅ Table 'form_fields' ready");

  // Add tickets.extra_answers if it doesn't exist
  const [col] = await conn.execute(
    `SELECT COUNT(*) c FROM information_schema.columns
     WHERE table_schema = ? AND table_name = 'tickets' AND column_name = 'extra_answers'`,
    [process.env.DB_NAME || "samadhanam_db"]
  );
  if (col[0].c === 0) {
    await conn.query("ALTER TABLE tickets ADD COLUMN extra_answers TEXT NULL");
    console.log("✅ Added tickets.extra_answers");
  } else {
    console.log("• tickets.extra_answers already present");
  }

  // Add description (help text) column if missing
  const [dcol] = await conn.execute(
    `SELECT COUNT(*) c FROM information_schema.columns
     WHERE table_schema = ? AND table_name = 'form_fields' AND column_name = 'description'`,
    [process.env.DB_NAME || "samadhanam_db"]
  );
  if (dcol[0].c === 0) {
    await conn.query("ALTER TABLE form_fields ADD COLUMN description VARCHAR(300) NULL AFTER label");
    console.log("✅ Added form_fields.description");
  } else {
    console.log("• form_fields.description already present");
  }

  // Widen the field_type set (Google-Forms-like options). Safe to re-run.
  await conn.query(`
    ALTER TABLE form_fields MODIFY COLUMN field_type
    ENUM('text','textarea','email','tel','number','date','time','select','radio','checkbox','file','heading','office-select','group-select')
    NOT NULL DEFAULT 'text'
  `);
  console.log("✅ Field types widened");

  // Seed core fields (INSERT IGNORE so admin edits are never overwritten on re-run)
  let i = 0;
  for (const [key, colName, label, type, req, opts] of CORE) {
    await conn.execute(
      `INSERT IGNORE INTO form_fields
        (field_key, column_name, label, field_type, options, is_required, is_active, is_core, sort_order)
       VALUES (?,?,?,?,?,?,1,1,?)`,
      [key, colName, label, type, opts, req, i * 10]
    );
    i++;
  }
  console.log(`✅ Core fields ensured (${CORE.length})`);

  await conn.end();
  console.log("\n🎉 Form-builder migration complete.");
  process.exit(0);
}
run().catch(e => { console.error("❌ Migration failed:", e.message); process.exit(1); });
