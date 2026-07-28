// Run: node src/config/update-office-list.js
// Pushes the office master list (from formFields.js -> OFFICE_OPTS on the "office"
// field) into the LIVE form, i.e. updates form_fields.options for field_key='office'.
//
// The public query form's Office / Department dropdown reads its options from that
// row, so running this makes the new office list appear immediately on the form.
// Office Analytics is computed live from ticket office_name values, so it needs no
// change here; it will reflect the new offices as tickets carry those names.
//
// Safe to re-run (it just overwrites the office options with the canonical list).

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
  console.log("Connected to:", process.env.DB_NAME || "samadhanam_db");

  const officeField = CORE.find(([key]) => key === "office");
  if (!officeField) { console.error("No 'office' field found in formFields.js CORE."); process.exit(1); }
  const options = officeField[5];               // newline-joined office list + "Other"
  const count = options.split("\n").length;

  const [res] = await conn.execute(
    "UPDATE form_fields SET field_type='office-select', options=?, is_required=1 WHERE field_key='office'",
    [options]
  );

  if (res.affectedRows === 0) {
    // The office field row does not exist yet (form not seeded). Tell the user what to run.
    console.log("No 'office' form field row found. Run `npm run seed` (form seed) or `npm run migrate` first, then re-run this.");
  } else {
    console.log(`Office list updated on the live form: ${count} options (incl. \"Other\").`);
  }

  await conn.end();
  console.log("Done.");
  process.exit(0);
}

run().catch(err => { console.error("update-office-list failed:", err.message); process.exit(1); });
