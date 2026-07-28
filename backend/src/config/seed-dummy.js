// Run: npm run seed-dummy   (after `npm run setup-all`, so roles + groups exist)
//
// Seeds a full set of DUMMY test logins for every role and every group, so the
// whole escalation chain can be exercised end to end without entering real staff:
//
//   Super Admins (2)  ->  DG / Admin (2)  ->  Higher Officials (3)  ->  Group Officials
//   (1 SAO + 1 AAO per querist-selectable group, i.e. 2 x 10 = 20 members)
//
// It reads the live `groups` table (created by migrate-rbac.js) so member group
// names and the G-codes in usernames always match the current configuration. The
// internal "Higher Officials" group is skipped for members (it is the escalation
// tier, populated by the hq accounts below).
//
// Idempotent: re-running updates the same rows (matched on username) instead of
// creating duplicates. Passwords are (re)set on every run.
//
// -------------------------------------------------------------------------------
//  LOGIN SHEET (all dummy, change before any real use)
// -------------------------------------------------------------------------------
//   Super Admin : superadmin  / SuperAdmin@2026     (no OTP)
//                 superadmin2 / SuperAdmin@2026     (no OTP)
//   DG (Admin)  : dg          / DG@2026             (no OTP)
//                 dg2         / DG@2026             (no OTP)
//   Higher Off. : ho1@cag.gov.in .. ho3@cag.gov.in  / Samadhanam@2026   (OTP)
//   Group Off.  : g1sao / g1aao ... g10sao / g10aao / Samadhanam@2026   (OTP)
//                 (the number is the group's sort_order = the SMD-G<n> ticket code)
//
//  NOTE: hq and member roles require an OTP at login. While the global mail
//  override is on, that OTP is delivered to coefa.cag@gmail.com (see utils/mailer.js),
//  so dummy OTP logins can be completed by reading that inbox. Super Admin and DG
//  do not require OTP and can be used directly.
// -------------------------------------------------------------------------------

require("dotenv").config();
const mysql  = require("mysql2/promise");
const bcrypt = require("bcryptjs");

const MEMBER_PW = "Samadhanam@2026"; // shared dummy password for OTP roles

const SUPER_ADMINS = [
  { full_name: "Super Admin",          username: "superadmin",  password: "SuperAdmin@2026", email: "coefa.cag@gmail.com" },
  { full_name: "Super Admin (Backup)", username: "superadmin2", password: "SuperAdmin@2026", email: "coefa.cag@gmail.com" },
];

const DGS = [
  { full_name: "DG (Director General)",     username: "dg",  password: "DG@2026", email: "coefa.cag@gmail.com" },
  { full_name: "Addl. DG (Director General)", username: "dg2", password: "DG@2026", email: "coefa.cag@gmail.com" },
];

const HIGHER_OFFICIALS = [
  { full_name: "Higher Official 1", username: "ho1@cag.gov.in", email: "ho1@cag.gov.in" },
  { full_name: "Higher Official 2", username: "ho2@cag.gov.in", email: "ho2@cag.gov.in" },
  { full_name: "Higher Official 3", username: "ho3@cag.gov.in", email: "ho3@cag.gov.in" },
];

async function upsertUser(pool, { full_name, email, username, password, role, group_name }) {
  const hash = await bcrypt.hash(password, 10);
  await pool.execute(
    `INSERT INTO users (full_name, email, username, password_hash, role, group_name, is_active)
     VALUES (?,?,?,?,?,?,1)
     ON DUPLICATE KEY UPDATE
       full_name=VALUES(full_name), email=VALUES(email),
       password_hash=VALUES(password_hash), role=VALUES(role),
       group_name=VALUES(group_name), is_active=1`,
    [full_name, email || null, username, hash, role, group_name]
  );
}

// A short label for a group, used in member full names, e.g.
// "Recruitment, Promotion, Postings & Transfers" -> "Recruitment"
function shortLabel(name) {
  return name.split(/[,/]/)[0].trim();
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

  // Admin tier
  for (const a of SUPER_ADMINS) await upsertUser(pool, { ...a, role: "super_admin", group_name: null });
  for (const d of DGS)          await upsertUser(pool, { ...d, role: "admin",       group_name: null });
  for (const h of HIGHER_OFFICIALS)
    await upsertUser(pool, { ...h, password: MEMBER_PW, role: "hq", group_name: "Higher Officials" });

  // Group Officials (SAO + AAO) for every querist-selectable group.
  const [groups] = await pool.execute(
    "SELECT name, sort_order FROM `groups` WHERE is_active=1 AND name <> 'Higher Officials' ORDER BY sort_order, id"
  );
  if (!groups.length) {
    console.warn("⚠ No querist groups found. Run `npm run migrate` (migrate-rbac.js) first.");
  }

  let memberCount = 0;
  for (const g of groups) {
    const n = g.sort_order; // 1..10, matches SMD-G<n> ticket codes
    const label = shortLabel(g.name);
    const roster = [
      { rank: "SAO", suffix: "sao", title: "Senior Audit Officer" },
      { rank: "AAO", suffix: "aao", title: "Assistant Audit Officer" },
    ];
    for (const r of roster) {
      const username = `g${n}${r.suffix}`;
      await upsertUser(pool, {
        full_name: `${r.title} - ${label} (G${n})`,
        email:     `${username}@cag.gov.in`,
        username,
        password:  MEMBER_PW,
        role:      "member",
        group_name: g.name,
      });
      memberCount++;
    }
  }

  const [counts] = await pool.execute("SELECT role, COUNT(*) c FROM users GROUP BY role ORDER BY role");
  console.log("\nUsers now in DB:", counts.map(r => `${r.role}=${r.c}`).join(", "));
  console.log(`Dummy seed added/updated: ${SUPER_ADMINS.length} super_admin, ${DGS.length} admin, ${HIGHER_OFFICIALS.length} hq, ${memberCount} member (2 per group x ${groups.length} groups).`);

  console.log("\nLOGIN SHEET (all dummy - change before real use)");
  console.log("  Super Admin : superadmin / SuperAdmin@2026   |  superadmin2 / SuperAdmin@2026   (no OTP)");
  console.log("  DG (Admin)  : dg / DG@2026                    |  dg2 / DG@2026                   (no OTP)");
  console.log("  Higher Off. : ho1@cag.gov.in .. ho3@cag.gov.in / " + MEMBER_PW + "   (OTP -> coefa.cag@gmail.com)");
  console.log("  Group Off.  : g<n>sao / g<n>aao  (n = 1..10)  / " + MEMBER_PW + "   (OTP -> coefa.cag@gmail.com)");
  for (const g of groups) console.log(`                G${g.sort_order}: g${g.sort_order}sao , g${g.sort_order}aao   -> ${g.name}`);

  await pool.end();
  console.log("\nDummy seed complete.");
  process.exit(0);
}

seed().catch(err => { console.error("Dummy seed failed:", err.message); process.exit(1); });
