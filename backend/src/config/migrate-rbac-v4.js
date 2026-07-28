// Run: node src/config/migrate-rbac-v4.js
// SAMADHANAM RBAC v4 -- Phase 1 foundation for the role/escalation rework.
//
// This migration is idempotent (safe to re-run) and does five things:
//   1. roles.can_edit_tickets  -- explicit view-only vs editor flag (Super Admin controllable)
//   2. roles.nav_hidden        -- JSON array of navbar item ids a role must NOT see
//   3. OTP: every role except super_admin is forced requires_otp=1 (locked; see roleController)
//   4. tickets.escalated_to / escalated_to_label / escalated_by -- so a ticket can be
//      escalated to a SPECIFIC Higher Official / DG account, and "My Tickets" / "My Actions"
//      can be computed precisely.
//   5. Seeds the 10 Higher Official desk accounts (role 'hq') if absent, so escalation
//      targets exist out of the box. Super Admin can rename / add more in Manage; the
//      escalation dropdowns read the live account list, so new logins appear automatically.

require("dotenv").config();
const mysql  = require("mysql2/promise");
const bcrypt = require("bcryptjs");

// Higher Official desks. "Legal" is namespaced to "Higher Legal" to avoid clashing
// with the querist-facing "Legal" group.
const HQ_DESKS = [
  ["ACN 1",              "acn1"],
  ["ACN 2",              "acn2"],
  ["Higher Legal",       "higher_legal"],
  ["Exam",               "exam"],
  ["Personal",           "personal"],
  ["Capacity Building",  "capacity_building"],
  ["CPIO",               "cpio"],
  ["IS Wing",            "is_wing"],
  ["Commercial",         "commercial"],
  ["Vigilance",          "vigilance"],
];
const HQ_TEMP_PW = "HigherOfficial@2026";   // temp; Super Admin should reset in Manage
const HQ_EMAIL   = "coefa.cag@gmail.com";   // OTP delivery until real emails are set
const HQ_GROUP   = "Higher Officials";       // shared group label (scoping is by account, not group)

async function addColumn(conn, table, ddl, colName) {
  try { await conn.query(`ALTER TABLE ${table} ADD COLUMN ${ddl}`); console.log(`  + ${table}.${colName} added`); }
  catch (e) { if (e.code === "ER_DUP_FIELDNAME") console.log(`  = ${table}.${colName} already exists`); else throw e; }
}

async function migrate() {
  const conn = await mysql.createConnection({
    host:     process.env.DB_HOST     || "localhost",
    port:     parseInt(process.env.DB_PORT) || 3306,
    user:     process.env.DB_USER     || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME     || "samadhanam_db",
  });
  console.log("Connected to MySQL");

  // 1 + 2 -- role columns
  console.log("Roles:");
  await addColumn(conn, "roles", "can_edit_tickets TINYINT(1) NOT NULL DEFAULT 1 AFTER can_edit_form", "can_edit_tickets");
  await addColumn(conn, "roles", "nav_hidden TEXT DEFAULT NULL AFTER analytics_tabs", "nav_hidden");

  // 3 -- OTP enforced for everyone except super_admin
  const [otpRes] = await conn.query("UPDATE roles SET requires_otp=1 WHERE role_key <> 'super_admin'");
  await conn.query("UPDATE roles SET requires_otp=0 WHERE role_key = 'super_admin'");
  console.log(`  OTP forced on for ${otpRes.affectedRows} non-super role(s); super_admin exempt`);

  // Give existing escalation-tier / admin roles edit rights by default (no behaviour change)
  await conn.query("UPDATE roles SET can_edit_tickets=1 WHERE role_key IN ('super_admin','admin','hq','member')");

  // 4 -- ticket escalation actor columns
  console.log("Tickets:");
  await addColumn(conn, "tickets", "escalated_to VARCHAR(60) DEFAULT NULL AFTER escalation_reason", "escalated_to");
  await addColumn(conn, "tickets", "escalated_to_label VARCHAR(120) DEFAULT NULL AFTER escalated_to", "escalated_to_label");
  await addColumn(conn, "tickets", "escalated_by VARCHAR(60) DEFAULT NULL AFTER escalated_to_label", "escalated_by");
  try { await conn.query("CREATE INDEX idx_escalated_to ON tickets (escalated_to)"); console.log("  + idx_escalated_to created"); }
  catch (e) { if (e.code === "ER_DUP_KEYNAME") console.log("  = idx_escalated_to already exists"); else throw e; }

  // Backfill escalated_to for any legacy escalated tickets, best-effort, by matching
  // the old escalation_target label to a Higher Official account's full_name.
  const [legacy] = await conn.query(
    "SELECT id, escalation_target FROM tickets WHERE escalation_target IS NOT NULL AND escalation_target <> '' AND escalated_to IS NULL"
  );
  for (const t of legacy) {
    const [u] = await conn.execute("SELECT username, full_name FROM users WHERE full_name=? LIMIT 1", [t.escalation_target]);
    if (u.length) {
      await conn.execute("UPDATE tickets SET escalated_to=?, escalated_to_label=? WHERE id=?",
        [u[0].username, u[0].full_name, t.id]);
    }
  }
  if (legacy.length) console.log(`  backfilled escalated_to on up to ${legacy.length} legacy ticket(s)`);

  // 5 -- seed the 10 Higher Official desks (role 'hq')
  console.log("Higher Official desks:");
  const hash = await bcrypt.hash(HQ_TEMP_PW, 10);
  let created = 0;
  for (const [fullName, username] of HQ_DESKS) {
    const [exists] = await conn.execute("SELECT id FROM users WHERE username=?", [username]);
    if (exists.length) { continue; }
    await conn.execute(
      `INSERT INTO users (full_name, email, username, password_hash, role, group_name, is_active)
       VALUES (?,?,?,?,?,?,1)`,
      [fullName, HQ_EMAIL, username, hash, "hq", HQ_GROUP]
    );
    created++;
  }
  console.log(`  ${created} new desk account(s) created (${HQ_DESKS.length - created} already existed)`);
  if (created) console.log(`  temp password for new desks: ${HQ_TEMP_PW}  (reset in Manage -> Users)`);

  await conn.end();
  console.log("\nRBAC v4 migration complete.");
  process.exit(0);
}

migrate().catch(err => { console.error("Migration failed:", err.message); process.exit(1); });
