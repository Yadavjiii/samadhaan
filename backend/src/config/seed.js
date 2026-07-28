// Run: npm run seed   (after npm run setup + migrations, e.g. via `npm run setup-all`)
// Seeds SAMADHANAM starting data: the Super Admin, the DG, a placeholder set of
// "Higher Officials", and the public query form fields.
//
// The 10 querist-selectable groups + the "Higher Officials" escalation group and all
// role definitions are created by the RBAC migration (migrate-rbac.js). Group Officials
// (SAOs/AAOs) are intentionally NOT seeded here: add them from Super Admin -> User
// Management once the real members are known. Adding/removing a group in Group
// Management is reflected on the query form automatically.
//
// TEMP PASSWORDS (change after first login):
//   superadmin / SuperAdmin@2026        (Super Admin, no OTP)
//   dg         / DG@2026                 (DG / Director General, no OTP)
//   Higher Officials (ho1..ho2)          username = email, password below, OTP on login
//
// NOTE: staff with OTP enabled (Higher Officials, Group Officials) receive their login
// OTP at coefa.cag@gmail.com while the global mail override is on (see utils/mailer.js).

require("dotenv").config();
const mysql  = require("mysql2/promise");
const bcrypt = require("bcryptjs");
const { CORE } = require("./formFields");

const TEMP_MEMBER_PW = "Samadhanam@2026";

const ADMINS = [
  { full_name: "Super Admin",           username: "superadmin", password: "SuperAdmin@2026", role: "super_admin", group_name: null, email: "coefa.cag@gmail.com" },
  { full_name: "DG (Director General)", username: "dg",         password: "DG@2026",         role: "admin",       group_name: null, email: "coefa.cag@gmail.com" },
];

// Placeholder Higher Officials (escalation tier). Replace / extend from User Management.
const HIGHER_OFFICIALS = [
  ["Higher Official 1", "ho1@cag.gov.in"],
  ["Higher Official 2", "ho2@cag.gov.in"],
];

async function upsertUser(pool, { full_name, email, username, password, role, group_name }) {
  const hash = await bcrypt.hash(password, 10);
  await pool.execute(
    `INSERT INTO users (full_name, email, username, password_hash, role, group_name, is_active)
     VALUES (?,?,?,?,?,?,1)
     ON DUPLICATE KEY UPDATE
       full_name=VALUES(full_name), email=VALUES(email),
       role=VALUES(role), group_name=VALUES(group_name)`,
    [full_name, email, username, hash, role, group_name]
  );
}

async function seed() {
  const pool = await mysql.createPool({
    host:     process.env.DB_HOST     || "localhost",
    port:     parseInt(process.env.DB_PORT) || 3306,
    user:     process.env.DB_USER     || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME     || "samadhanam_db",
  });
  console.log("MySQL connected");

  for (const a of ADMINS) await upsertUser(pool, a);
  for (const [name, email] of HIGHER_OFFICIALS)
    await upsertUser(pool, { full_name: name, email, username: email, password: TEMP_MEMBER_PW, role: "hq", group_name: "Higher Officials" });

  const [u] = await pool.execute("SELECT role, COUNT(*) c FROM users GROUP BY role");
  console.log("Users seeded:", u.map(r => `${r.role}=${r.c}`).join(", "));

  let fi = 0;
  for (const [key, colName, label, type, req, opts] of CORE) {
    await pool.execute(
      `INSERT INTO form_fields
        (field_key, column_name, label, field_type, options, is_required, is_active, is_core, sort_order)
       VALUES (?,?,?,?,?,?,1,1,?)
       ON DUPLICATE KEY UPDATE
         column_name=VALUES(column_name), label=VALUES(label), field_type=VALUES(field_type),
         options=VALUES(options), is_required=VALUES(is_required)`,
      [key, colName, label, type, opts, req, fi * 10]
    );
    fi++;
  }
  console.log(`Form fields seeded: ${CORE.length}`);

  await pool.end();
  console.log("\nSeed complete.");
  console.log("   Super Admin: superadmin / SuperAdmin@2026");
  console.log("   DG:          dg / DG@2026");
  console.log("   Higher Officials (ho1@cag.gov.in / ho2@cag.gov.in): password = " + TEMP_MEMBER_PW + " (OTP to coefa.cag@gmail.com)");
  console.log("   Add Group Officials (SAOs/AAOs) from Super Admin -> User Management.");
  process.exit(0);
}

seed().catch(err => { console.error("Seed failed:", err.message); process.exit(1); });
