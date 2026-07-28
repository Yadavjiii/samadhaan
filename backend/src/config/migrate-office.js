// node src/config/migrate-office.js
// 1. Adds office-select to field_type ENUM in form_fields
// 2. Changes office_name field type to office-select
// 3. Adds office_other column to tickets
// Safe to re-run.

require("dotenv").config();
const mysql = require("mysql2/promise");
const { CORE } = require("./formFields");

async function run() {
  const conn = await mysql.createConnection({
    host:     process.env.DB_HOST     || "localhost",
    port:     parseInt(process.env.DB_PORT) || 3306,
    user:     process.env.DB_USER     || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME     || "samadhanam_db",
  });
  console.log("Connected to:", process.env.DB_NAME || "samadhanam_db", "\n");

  // 1. Alter ENUM to include office-select
  try {
    await conn.query(`
      ALTER TABLE form_fields
      MODIFY COLUMN field_type
        ENUM('text','textarea','email','tel','number','date','time',
             'select','radio','checkbox','file','heading','office-select','group-select')
        NOT NULL DEFAULT 'text'
    `);
    console.log("✅ field_type ENUM updated to include office-select");
  } catch (e) {
    console.log("field_type ENUM already updated or error:", e.message);
  }

  // 2. Update the office row to use office-select
  const officeField = CORE.find(([key]) => key === "office");
  if (officeField) {
    const [, , , , , options] = officeField;
    const [res] = await conn.query(
      "UPDATE form_fields SET field_type='office-select', options=?, is_required=1 WHERE field_key='office'",
      [options]
    );
    console.log(`✅ office field updated: ${res.affectedRows} row(s) changed`);
  }

  // 3. Add office_other column to tickets if not exists
  try {
    await conn.query(
      "ALTER TABLE tickets ADD COLUMN office_other VARCHAR(300) NULL AFTER office_name"
    );
    console.log("✅ office_other column added to tickets");
  } catch (e) {
    if (e.code === "ER_DUP_FIELDNAME") console.log("office_other column already exists, skipping");
    else throw e;
  }

  await conn.end();
  console.log("\n✅ Office migration complete.");
}

run().catch(err => { console.error("Fatal:", err.message); process.exit(1); });
