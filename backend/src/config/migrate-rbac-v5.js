// Run from backend:  node src/config/migrate-rbac-v5.js
// Phase A of the group-model rework. Idempotent / safe to re-run.
//
//  - groups.kind             : querist | higher_official | dg | internal
//  - groups.escalation_targets: JSON list of group names this group may escalate to (Super Admin editable)
//  - Higher Official is a ROLE ('hq'); each desk (Higher Legal, ACN 1, ...) becomes a GROUP
//    of kind 'higher_official' that can hold many hq logins. Each DG becomes its own 'dg' group.
//  - Existing desk / DG accounts are moved into a group named after themselves.
//  - roles.edit_all_tickets  : edit ANY viewable ticket (default: edit only your own)
//  - roles.see_all_meetings  : see every scheduled meeting (default: only yours)
//  - roles.view_all_reports  : access the "All Performance" reports (default: no)
//  - tickets.escalated_to_group : the group a ticket is escalated to (shown to all its members)

require("dotenv").config();
const mysql = require("mysql2/promise");

const CANONICAL_HQ_DESKS = ["ACN 1","ACN 2","Higher Legal","Exam","Personal",
  "Capacity Building","CPIO","IS Wing","Commercial","Vigilance"];

async function addCol(conn, table, ddl, name) {
  try { await conn.query(`ALTER TABLE \`${table}\` ADD COLUMN ${ddl}`); console.log(`  + ${table}.${name}`); }
  catch (e) { if (e.code === "ER_DUP_FIELDNAME") console.log(`  = ${table}.${name} exists`); else throw e; }
}
async function ensureGroup(conn, name, kind, sort) {
  await conn.execute(
    "INSERT INTO `groups` (name, kind, is_system, is_active, sort_order) VALUES (?,?,0,1,?) " +
    "ON DUPLICATE KEY UPDATE kind=VALUES(kind), is_active=1",
    [name, kind, sort]
  );
}

async function run() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST||"localhost", port: parseInt(process.env.DB_PORT)||3306,
    user: process.env.DB_USER||"root", password: process.env.DB_PASSWORD||"",
    database: process.env.DB_NAME||"samadhanam_db",
  });
  console.log(`Connected to '${process.env.DB_NAME||"samadhanam_db"}'`);

  // --- columns ---
  console.log("Columns:");
  await addCol(conn, "groups", "kind VARCHAR(20) NOT NULL DEFAULT 'querist' AFTER name", "kind");
  await addCol(conn, "groups", "escalation_targets TEXT DEFAULT NULL AFTER kind", "escalation_targets");
  await addCol(conn, "roles",  "edit_all_tickets TINYINT(1) NOT NULL DEFAULT 0 AFTER can_edit_tickets", "edit_all_tickets");
  await addCol(conn, "roles",  "see_all_meetings TINYINT(1) NOT NULL DEFAULT 0 AFTER edit_all_tickets", "see_all_meetings");
  await addCol(conn, "roles",  "view_all_reports TINYINT(1) NOT NULL DEFAULT 0 AFTER see_all_meetings", "view_all_reports");
  await addCol(conn, "tickets","escalated_to_group VARCHAR(120) DEFAULT NULL AFTER escalated_to_label", "escalated_to_group");
  try { await conn.query("CREATE INDEX idx_esc_group ON tickets (escalated_to_group)"); console.log("  + idx_esc_group"); }
  catch (e) { if (e.code !== "ER_DUP_KEYNAME") throw e; else console.log("  = idx_esc_group exists"); }

  // --- classify existing groups ---
  console.log("Groups:");
  await conn.query("UPDATE `groups` SET kind='querist' WHERE (kind IS NULL OR kind='') AND name<>'Higher Officials'");
  // Retire the old catch-all escalation group; desks replace it.
  await conn.query("UPDATE `groups` SET kind='internal', is_active=0 WHERE name='Higher Officials'");

  // --- higher-official groups: canonical desks + one per existing hq account ---
  let s = 20;
  for (const d of CANONICAL_HQ_DESKS) await ensureGroup(conn, d, "higher_official", s++);
  const [hqUsers] = await conn.execute("SELECT id, full_name, group_name FROM users WHERE role='hq'");
  for (const u of hqUsers) {
    const gname = (u.full_name || "").trim();
    if (!gname) continue;
    await ensureGroup(conn, gname, "higher_official", s++);
    await conn.execute("UPDATE users SET group_name=? WHERE id=?", [gname, u.id]);
  }
  console.log(`  higher_official groups ready; moved ${hqUsers.length} hq account(s) into their own group`);

  // --- dg groups: one per existing DG (admin, non-super) account ---
  const [dgUsers] = await conn.execute("SELECT id, full_name, group_name FROM users WHERE role='admin'");
  let sd = 60;
  for (const u of dgUsers) {
    const gname = (u.full_name || "").trim();
    if (!gname) continue;
    await ensureGroup(conn, gname, "dg", sd++);
    await conn.execute("UPDATE users SET group_name=? WHERE id=?", [gname, u.id]);
  }
  console.log(`  dg groups ready; moved ${dgUsers.length} DG account(s) into their own group`);

  // --- default escalation routing per group (only where not already set) ---
  const [groups] = await conn.execute("SELECT id, name, kind, escalation_targets FROM `groups` WHERE is_active=1");
  const hqNames = groups.filter(g => g.kind === "higher_official").map(g => g.name);
  const dgNames = groups.filter(g => g.kind === "dg").map(g => g.name);
  for (const g of groups) {
    if (g.escalation_targets) continue; // respect Super Admin's existing config
    let targets = [];
    if (g.kind === "querist")          targets = hqNames;
    else if (g.kind === "higher_official") targets = [...hqNames.filter(n => n !== g.name), ...dgNames];
    else if (g.kind === "dg")          targets = dgNames.filter(n => n !== g.name);
    await conn.execute("UPDATE `groups` SET escalation_targets=? WHERE id=?", [JSON.stringify(targets), g.id]);
  }
  console.log(`  default escalation routing set (${hqNames.length} HQ groups, ${dgNames.length} DG groups)`);

  // --- role flag defaults ---
  console.log("Roles:");
  await conn.query("UPDATE roles SET edit_all_tickets=1, see_all_meetings=1, view_all_reports=1 WHERE role_key='super_admin'");
  // DG/admin, hq, member keep the safe defaults (0) -- Super Admin can enable per role in Manage.
  console.log("  super_admin -> edit_all/see_all_meetings/view_all_reports = 1; others default 0");

  // --- backfill escalated_to_group from any per-account escalations created earlier ---
  const [esc] = await conn.execute(
    "SELECT t.id, u.group_name FROM tickets t JOIN users u ON u.username=t.escalated_to " +
    "WHERE t.escalated_to IS NOT NULL AND (t.escalated_to_group IS NULL OR t.escalated_to_group='')"
  );
  for (const r of esc) if (r.group_name) await conn.execute("UPDATE tickets SET escalated_to_group=? WHERE id=?", [r.group_name, r.id]);
  if (esc.length) console.log(`  backfilled escalated_to_group on ${esc.length} ticket(s)`);

  await conn.end();
  console.log("\nv5 migration complete.");
  process.exit(0);
}
run().catch(e => { console.error("Failed:", e.message); process.exit(1); });
