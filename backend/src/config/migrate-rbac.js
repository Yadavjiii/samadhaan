// Run: node src/config/migrate-rbac.js
// Foundation for Manage → Roles & Groups (no-code permission management).
//
// Creates `roles` and `groups` tables and seeds them with the exact permissions
// the 6 built-in roles already have in code today, so nothing changes in behavior
// on day one, it just becomes editable going forward from Manage.
//
// Built-in roles are marked is_system=1: they can't be deleted and 'super_admin'
// can't have is_admin revoked (safety valve against total lockout), but their other
// permission flags (OTP requirement, form access, escalation targets, etc.) CAN be
// edited from Manage like any custom role.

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
    CREATE TABLE IF NOT EXISTS roles (
      id                    INT AUTO_INCREMENT PRIMARY KEY,
      role_key              VARCHAR(40)  NOT NULL UNIQUE,
      label                 VARCHAR(100) NOT NULL,
      is_system             TINYINT(1)   NOT NULL DEFAULT 0,
      is_admin              TINYINT(1)   NOT NULL DEFAULT 0,
      requires_otp          TINYINT(1)   NOT NULL DEFAULT 0,
      view_all_tickets      TINYINT(1)   NOT NULL DEFAULT 0,
      can_edit_form         TINYINT(1)   NOT NULL DEFAULT 0,
      is_escalation_team    TINYINT(1)   NOT NULL DEFAULT 0,
      escalation_targets    TEXT,
      sort_order            INT          NOT NULL DEFAULT 0,
      created_at            TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
      updated_at            TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  console.log("✅ Table 'roles' ready");

  await conn.query(`
    CREATE TABLE IF NOT EXISTS \`groups\` (
      id          INT AUTO_INCREMENT PRIMARY KEY,
      name        VARCHAR(50) NOT NULL UNIQUE,
      teams_link  VARCHAR(500),
      is_system   TINYINT(1)  NOT NULL DEFAULT 0,
      is_active   TINYINT(1)  NOT NULL DEFAULT 1,
      sort_order  INT         NOT NULL DEFAULT 0,
      created_at  TIMESTAMP   DEFAULT CURRENT_TIMESTAMP
    )
  `);
  console.log("✅ Table 'groups' ready");

  // Widen users.role from a fixed ENUM to VARCHAR so brand-new custom roles
  // (created later from Manage) can be assigned to users without another migration.
  try {
    await conn.query(`ALTER TABLE users MODIFY COLUMN role VARCHAR(40) NOT NULL DEFAULT 'member'`);
    console.log("✅ users.role widened to VARCHAR(40)");
  } catch (e) {
    console.log("users.role already VARCHAR or error:", e.message);
  }

  // --- Seed built-in roles with their EXACT current behavior ---
  // SAMADHANAM escalation hierarchy:
  //   Group Official (SAO/AAO)  ->  Higher Officials  ->  DG (Admin / Super Admin)
  const roles = [
    { role_key:"super_admin", label:"Super Admin",              is_system:1, is_admin:1, requires_otp:0, view_all_tickets:1, can_edit_form:1, is_escalation_team:1, escalation_targets:["Higher Officials"], sort_order:0 },
    { role_key:"admin",       label:"DG (Director General)",    is_system:1, is_admin:1, requires_otp:0, view_all_tickets:1, can_edit_form:1, is_escalation_team:1, escalation_targets:["Higher Officials"], sort_order:1 },
    { role_key:"hq",          label:"Higher Officials",         is_system:1, is_admin:0, requires_otp:1, view_all_tickets:1, can_edit_form:0, is_escalation_team:1, escalation_targets:["Admin"], sort_order:2 },
    { role_key:"member",      label:"Group Official (SAO/AAO)", is_system:1, is_admin:0, requires_otp:1, view_all_tickets:0, can_edit_form:0, is_escalation_team:0, escalation_targets:["Higher Officials"], sort_order:3 },
  ];
  for (const r of roles) {
    await conn.execute(
      `INSERT INTO roles (role_key, label, is_system, is_admin, requires_otp, view_all_tickets, can_edit_form, is_escalation_team, escalation_targets, sort_order)
       VALUES (?,?,?,?,?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE label=VALUES(label)`,
      [r.role_key, r.label, r.is_system, r.is_admin, r.requires_otp, r.view_all_tickets, r.can_edit_form,
       r.is_escalation_team, JSON.stringify(r.escalation_targets), r.sort_order]
    );
  }
  console.log(`✅ Seeded ${roles.length} built-in roles (existing behavior preserved)`);

  // --- Seed built-in groups with their current Teams links ---
  // The 10 querist-selectable groups (sort_order 1..10 drives ticket codes SMD-G1..G10),
  // plus the internal "Higher Officials" escalation group (hidden from the query form).
  // Teams links are left null; Super Admin can add them later in Group Management.
  const groups = [
    ["Recruitment, Promotion, Postings & Transfers", null],
    ["Pay, Pension, GPF, NPS & Advances",            null],
    ["Leave, Ex India Travel & Passport",            null],
    ["Training & Capacity Building",                 null],
    ["Medical & CGHS",                               null],
    ["Disciplinary & Vigilance",                     null],
    ["Legal",                                        null],
    ["Works, Estate & Transport",                    null],
    ["Procurement, GFR & Budget",                    null],
    ["Miscellaneous / Others",                       null],
    ["Higher Officials",                             null],
  ];
  for (let i = 0; i < groups.length; i++) {
    const [name, link] = groups[i];
    await conn.execute(
      `INSERT INTO \`groups\` (name, teams_link, is_system, is_active, sort_order)
       VALUES (?,?,1,1,?)
       ON DUPLICATE KEY UPDATE teams_link=VALUES(teams_link)`,
      [name, link, i + 1]
    );
  }
  console.log(`✅ Seeded ${groups.length} built-in groups`);

  await conn.end();
  console.log("\n🎉 RBAC foundation migration complete. Manage → Roles & Groups is now live.");
  process.exit(0);
}

migrate().catch(err => { console.error("❌ Migration failed:", err.message); process.exit(1); });
