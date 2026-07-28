// Run from the backend folder:  node src/config/fix-hq-desks.js
// Ensures the 10 Higher Official desk logins exist and resets their password to a
// known value. Safe to run any time. Creates missing desks; for existing desks it
// resets the password, sets role='hq' and is_active=1 (fixes partial earlier runs).

require("dotenv").config();
const mysql  = require("mysql2/promise");
const bcrypt = require("bcryptjs");

const HQ_DESKS = [
  ["ACN 1",             "acn1"],
  ["ACN 2",             "acn2"],
  ["Higher Legal",      "higher_legal"],
  ["Exam",              "exam"],
  ["Personal",          "personal"],
  ["Capacity Building", "capacity_building"],
  ["CPIO",              "cpio"],
  ["IS Wing",           "is_wing"],
  ["Commercial",        "commercial"],
  ["Vigilance",         "vigilance"],
];
const PW    = "HigherOfficial@2026";     // the password you will log in with
const EMAIL = "coefa.cag@gmail.com";     // OTP delivery address (edit later in Manage)
const GROUP = "Higher Officials";

async function run() {
  const conn = await mysql.createConnection({
    host:     process.env.DB_HOST     || "localhost",
    port:     parseInt(process.env.DB_PORT) || 3306,
    user:     process.env.DB_USER     || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME     || "samadhanam_db",
  });
  console.log(`Connected to DB '${process.env.DB_NAME || "samadhanam_db"}'`);

  const hash = await bcrypt.hash(PW, 10);
  let created = 0, reset = 0;

  for (const [fullName, username] of HQ_DESKS) {
    const [rows] = await conn.execute("SELECT id, email FROM users WHERE username=?", [username]);
    if (rows.length) {
      await conn.execute(
        "UPDATE users SET password_hash=?, role='hq', is_active=1, group_name=?, email=COALESCE(NULLIF(email,''), ?) WHERE username=?",
        [hash, GROUP, EMAIL, username]
      );
      reset++;
    } else {
      await conn.execute(
        `INSERT INTO users (full_name, email, username, password_hash, role, group_name, is_active)
         VALUES (?,?,?,?, 'hq', ?, 1)`,
        [fullName, EMAIL, username, hash, GROUP]
      );
      created++;
    }
  }

  console.log(`Done. Created ${created}, reset ${reset}.`);
  console.log(`\nLogins (password = ${PW} for all):`);
  const [all] = await conn.execute(
    "SELECT username, full_name, email, is_active FROM users WHERE role='hq' ORDER BY full_name"
  );
  all.forEach(u => console.log(`  ${u.username.padEnd(20)} ${u.full_name.padEnd(18)} email=${u.email} active=${u.is_active}`));

  await conn.end();
  process.exit(0);
}

run().catch(err => { console.error("Failed:", err.message); process.exit(1); });
