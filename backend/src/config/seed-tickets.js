// Run:  npm run seed-tickets          -> clear old demo tickets, then insert 100 fresh demo tickets
//       npm run seed-tickets:clear    -> remove ONLY the demo data created by this script
//
// This seeder is aligned to the CURRENT (RBAC v5) workflow. Every demo ticket is
// tagged (tickets.email ends with DEMO_DOMAIN) so it can be removed cleanly and so
// real querist tickets are never touched.
//
// What the 100 tickets exercise, end to end:
//   - all 10 querist-selectable groups (even spread, correct SMD-G{n}-#### codes)
//   - every status: Pending, Meeting Scheduled, Resolved, Not Relevant,
//     Escalated to Higher Officials, Escalated to Admin, and Reopened (Pending + reopened_at)
//   - PROPER v5 escalation routing: escalated_to_group / escalated_to_label /
//     escalated_to / escalated_by are all set, so escalated tickets appear in the
//     Higher Officials "My Tickets" queue and the DG "Escalated" oversight page
//   - meetings (date + slot), discussions & final solutions on resolved tickets
//   - the full Journey/timeline for each ticket (submitted -> viewed -> assigned ->
//     status change / escalation / resolution / reopen events)
//   - comments on a share of tickets (feeds "My Actions")
//   - reopen requests in all three states: pending (lights the Reopen queue + badge),
//     accepted (drives the Reopened tickets), and rejected
//
// Prerequisites (run once, in order):
//   npm run setup-all   (schema + migrations, incl. RBAC v4/v5, timeline, reopen)
//   npm run seed-dummy  (Super Admins, DGs, Higher Officials, Group Officials)
// Then:
//   npm run seed-tickets

require("dotenv").config();
const mysql = require("mysql2/promise");

const DEMO_DOMAIN  = "@demo.samadhanam.test";   // deletion marker (matches the old seeder too)
const TARGET_COUNT = 100;

// ---- helper data pools -------------------------------------------------------
const OFFICES = [
  "DG/PD OF AUDIT, AIR FORCE, NEW DELHI AT BENGALURU [BRANCH OFFICE]",
  "DG/PD OF AUDIT CENTRAL EXPENDITURE(ENVIRONMENT & SCIENTIFIC DEPARTMENTS), NEW DELHI AT BENGALURU [BRANCH OFFICE]",
  "DG/PD OF AUDIT (DEFENCE SERVICES), MEERUT [BRANCH OFFICE]",
  "DG/PD OF AUDIT, FINANCE & COMMUNICATION, DELHI AT BENGALURU [BRANCH OFFICE]",
  "DG/PD OF AUDIT, FINANCE & COMMUNICATION, DELHI AT NAGPUR [BRANCH OFFICE]",
  "DG/PD OF AUDIT, ORDNANCE FACTORY, KOLKATA AT JABALPUR [BRANCH OFFICE]",
  "DG/PD OF AUDIT (CENTRAL), AHMEDABAD AT JAIPUR [BRANCH OFFICE]",
  "PAG/AG (AUDIT-I), MAHARASHTRA AT NAGPUR (BRANCH OFFICE)",
  "Centre of Excellence in Digital Audit of Revenue",
  "DG/PD OF AUDIT (CENTRAL EXPENDITURE), NEW DELHI",
  "DG/PD OF AUDIT (FINANCIAL SERVICES), MUMBAI",
  "DG/PD OF AUDIT (OIL & GAS), MUMBAI",
  "DG/PD OF AUDIT (CENTRAL), AHMEDABAD",
  "DG/PD OF AUDIT (CENTRAL), MUMBAI",
  "PAG/AG, (AUDIT), GOA",
  "PAG/AG, (AUDIT), MIZORAM",
  "PAG/AG (AUDIT-I), GUJARAT",
  "PAG/AG (AUDIT-I), RAJASTHAN",
  "PAG/AG (AUDIT-II), MAHARASHTRA",
  "PAG/AG (AUDIT-II), WEST BENGAL",
];
const COMPANIES = [
  "NTPC Limited","Oil and Natural Gas Corporation","Steel Authority of India","BHEL","GAIL (India) Limited",
  "Coal India Limited","NHPC Limited","Indian Oil Corporation","Power Grid Corporation","Hindustan Aeronautics",
  "MOIL Limited","NMDC Limited","Bharat Electronics","Container Corporation","Rail Vikas Nigam",
];
const FIRST = ["Deepak","Anita","Rajesh","Priya","Suresh","Kavita","Manoj","Sunita","Vikram","Neha",
  "Arun","Meena","Ramesh","Pooja","Sanjay","Lakshmi","Vijay","Anjali","Prakash","Divya"];
const LAST  = ["Sharma","Reddy","Kumar","Rao","Iyer","Nair","Patel","Gupta","Verma","Menon",
  "Naidu","Das","Singh","Chowdary","Mishra"];
const DESIGS = ["Senior Audit Officer","Assistant Audit Officer","Audit Officer","Senior Auditor","Auditor","Section Officer","Supervisor"];
const YEARS  = ["2022-23","2023-24","2024-25"];
const SLOTS  = ["Forenoon","Afternoon"];
const MEETING_SLOTS = ["10:00 AM – 10:30 AM","11:30 AM – 12:00 PM","12:00 PM – 12:30 PM","03:00 PM – 03:30 PM","04:00 PM – 04:30 PM"];

// Realistic query text keyed by the leading word of the current group names.
const QUERY_BY_KEY = {
  "Recruitment": ["Clarification on seniority fixation after inter-cadre transfer.","Query regarding promotion eligibility under the revised RRs.","Doubt on reservation roster point application for a fresh recruitment.","Request for guidance on posting/transfer under the rotational transfer policy."],
  "Pay":         ["Pay fixation on MACP after regular promotion in the same cadre.","GPF final withdrawal calculation and interest for a retiring official.","NPS employer contribution arrear adjustment for a transferred employee.","Admissibility of HBA and its recovery schedule for a serving officer."],
  "Leave":       ["Encashment of earned leave along with LTC entitlement query.","Ex-India leave sanction procedure for a personal visit abroad.","Child care leave admissibility for a female officer with two children.","Passport NOC issuance timeline and required documents."],
  "Training":    ["Nomination criteria for the mid-career training programme.","Reimbursement of course fee for an approved certification.","Query on training bond obligation after resignation.","Study leave admissibility and eligibility conditions."],
  "Medical":     ["CGHS reimbursement rejected for an emergency hospitalisation, seeking review.","Admissibility of medical advance for a planned surgery.","Dependent parents medical claim documentation requirement.","Empanelled hospital referral procedure clarification."],
  "Disciplinary":["Procedure for minor penalty proceedings under CCS (CCA) Rules.","Sealed cover procedure applicability during pending inquiry.","Query on suspension period regularisation after exoneration.","Vigilance clearance requirement for promotion."],
  "Legal":       ["Interpretation of a recent tribunal order on cadre restructuring.","Vetting requirement for a draft reply to a legal notice.","Query on limitation period for filing a departmental appeal.","Applicability of an arbitration clause in a service contract."],
  "Works":       ["GFR compliance for an estate maintenance work awarded departmentally.","Staff car condemnation and replacement procedure.","Office accommodation hiring approval and rent reasonableness.","POL entitlement and log-book maintenance clarification."],
  "Procurement": ["GeM vs limited tender applicability for an IT procurement.","Query on splitting of purchase to avoid tender, GFR Rule reference needed.","Advance/EMD treatment in a cancelled procurement.","DFPR delegation limits for sanction of expenditure."],
  "Miscellaneous":["General query not covered by other categories, seeking guidance.","Clarification on a circular applicability across offices.","Doubt regarding record retention and weeding schedule.","Official Language compliance requirement for a notice."],
};

function pick(arr){ return arr[Math.floor(Math.random()*arr.length)]; }
function keyOf(groupName){ return groupName.split(/[ ,/]/)[0]; }
function pad(n){ return String(n).padStart(2,"0"); }
function fmtDateTime(d){ return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; }
function fmtDate(d){ return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; }
function addDays(d,n){ const x=new Date(d); x.setDate(x.getDate()+n); return x; }
function daysAgo(n){ return addDays(new Date(), -n); }

// Status mix for TARGET_COUNT tickets (sums to 100).
const STATUS_MIX = [
  ["Resolved", 40],
  ["Pending", 18],
  ["Meeting Scheduled", 12],
  ["Escalated to Higher Officials", 14],
  ["Escalated to Admin", 6],
  ["Not Relevant", 5],
  ["Reopened", 5],   // becomes status='Pending' with reopened_at + an accepted reopen request
];

async function pool() {
  return mysql.createPool({
    host: process.env.DB_HOST||"localhost", port: parseInt(process.env.DB_PORT)||3306,
    user: process.env.DB_USER||"root", password: process.env.DB_PASSWORD||"",
    database: process.env.DB_NAME||"samadhanam_db",
  });
}

// Only insert columns that actually exist in this DB (keeps the seeder resilient
// across deployments that may be a migration behind).
async function ticketColumns(db) {
  const [cols] = await db.execute(
    "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='tickets'"
  );
  return new Set(cols.map(c => c.COLUMN_NAME));
}

async function clear() {
  const db = await pool();
  const [tk] = await db.execute("SELECT id FROM tickets WHERE email LIKE ?", ["%"+DEMO_DOMAIN]);
  const ids = tk.map(r=>r.id);
  if (!ids.length) { console.log("No demo tickets found (nothing to clear)."); await db.end(); process.exit(0); }
  const inList = ids.join(",");
  for (const t of ["ticket_timeline","ticket_comments","ticket_reopen_requests"]) {
    try { await db.query(`DELETE FROM ${t} WHERE ticket_id IN (${inList})`); } catch(e){ /* table may not exist */ }
  }
  await db.query(`DELETE FROM tickets WHERE id IN (${inList})`);
  console.log(`Cleared ${ids.length} demo tickets and their timeline/comments/reopen rows.`);
  await db.end(); process.exit(0);
}

async function addTimeline(db, tid, tnum, ev) {
  // ev = [event_type, event_label, from_value, to_value, actor_name, actor_role, event_at]
  await db.execute(
    `INSERT INTO ticket_timeline (ticket_id,ticket_number,event_type,event_label,from_value,to_value,actor_name,actor_role,event_at)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [tid, tnum, ...ev]
  );
}

async function seed() {
  const db = await pool();

  // Wipe any previous demo tickets first, so re-running gives a clean 100.
  const [old] = await db.execute("SELECT id FROM tickets WHERE email LIKE ?", ["%"+DEMO_DOMAIN]);
  if (old.length) {
    const inList = old.map(r=>r.id).join(",");
    for (const t of ["ticket_timeline","ticket_comments","ticket_reopen_requests"]) {
      try { await db.query(`DELETE FROM ${t} WHERE ticket_id IN (${inList})`); } catch(e){}
    }
    await db.query(`DELETE FROM tickets WHERE id IN (${inList})`);
    console.log(`Removed ${old.length} previous demo tickets before reseeding.`);
  }

  const COLS = await ticketColumns(db);
  const has = (c) => COLS.has(c);

  // Live querist groups (exclude the internal escalation group).
  const [groups] = await db.execute(
    "SELECT name, sort_order FROM `groups` WHERE is_active=1 AND name<>'Higher Officials' ORDER BY sort_order"
  );
  if (!groups.length) { console.error("No querist groups found. Run `npm run migrate` first."); process.exit(1); }

  // Group Officials (assigned_to stores the member's full_name).
  const [memRows] = await db.execute("SELECT full_name, username, group_name FROM users WHERE role='member'");
  const membersByGroup = {};
  for (const m of memRows) (membersByGroup[m.group_name] ||= []).push(m);

  // Higher Officials (escalation tier) and DG/Admin (top tier) as escalation recipients.
  const [hoRows]  = await db.execute("SELECT full_name, username FROM users WHERE role='hq'");
  const [adminRows] = await db.execute("SELECT full_name, username FROM users WHERE role='admin' ORDER BY id LIMIT 1");
  const HO_GROUP  = "Higher Officials";
  const dg = adminRows[0] || { full_name: "DG (Director General)", username: "dg" };

  // Per-group running ticket counter seeded from the current DB max.
  const counter = {};
  for (const g of groups) {
    const prefix = `SMD-G${g.sort_order}-`;
    const [rows] = await db.execute("SELECT ticket_number FROM tickets WHERE ticket_number LIKE ?", [prefix+"%"]);
    let max=0; for (const r of rows){ const n=parseInt(r.ticket_number.slice(prefix.length),10); if(!isNaN(n)&&n>max)max=n; }
    counter[g.name] = { prefix, next: max+1 };
  }
  const nextNumber = (groupName) => { const c=counter[groupName]; const num=c.prefix+String(c.next).padStart(4,"0"); c.next++; return num; };

  // Flatten the status list to exactly TARGET_COUNT.
  const statusList = [];
  for (const [st,n] of STATUS_MIX) for (let i=0;i<n;i++) statusList.push(st);
  while (statusList.length < TARGET_COUNT) statusList.push("Pending");
  statusList.length = TARGET_COUNT;

  let inserted = 0;
  const resolvedForReopen = [];   // {id, number, group, name, email} for pending/rejected reopen demo

  for (let i=0;i<TARGET_COUNT;i++) {
    const g = groups[i % groups.length];               // even spread across groups
    const wanted = statusList[i];
    const isReopened = wanted === "Reopened";
    const status = isReopened ? "Pending" : wanted;    // reopened tickets sit back in Pending
    const members = membersByGroup[g.name] || [];
    const assignee = members.length ? pick(members) : null;   // {full_name, username}
    const assigneeName = assignee ? assignee.full_name : null;

    const submitted = daysAgo(2 + Math.floor(Math.random()*210));  // last ~7 months
    const name  = `${pick(FIRST)} ${pick(LAST)}`;
    const email = name.toLowerCase().replace(/[^a-z]/g,".") + DEMO_DOMAIN;
    const ticketNumber = nextNumber(g.name);
    const actor = assigneeName || dg.full_name;

    // Build a row using only existing columns.
    const row = {};
    const put = (col,val) => { if (has(col)) row[col] = val; };
    put("ticket_number", ticketNumber);
    put("submitted_at", fmtDateTime(submitted));
    put("name", name);
    put("office_name", pick(OFFICES));
    put("designation", pick(DESIGS));
    put("mobile_number", "9" + String(100000000 + Math.floor(Math.random()*899999999)));
    put("email", email);
    put("ind_as", g.name);                 // category = group (column reused as category)
    put("company_name", pick(COMPANIES));
    put("year_of_accounts", pick(YEARS));
    put("query_text", pick(QUERY_BY_KEY[keyOf(g.name)] || QUERY_BY_KEY["Miscellaneous"]));
    put("additional_points", Math.random()<0.4 ? "Supporting file references available on request." : null);
    put("group_name", g.name);
    put("status", status);
    put("assigned_to", null);

    // First-viewed for anything past Pending, or reopened.
    let firstViewed = null;
    if (status !== "Pending" || isReopened) {
      firstViewed = addDays(submitted, 1);
      put("first_viewed_at", fmtDateTime(firstViewed));
      put("first_viewed_by", actor);
    }

    // ---- status-specific enrichment ----
    if (status === "Pending" && !isReopened) {
      if (Math.random()<0.5 && assigneeName) put("assigned_to", assigneeName);   // some pending are triaged

    } else if (status === "Meeting Scheduled") {
      put("assigned_to", assigneeName);
      const md = addDays(submitted, 3 + Math.floor(Math.random()*20));
      put("meeting_date", fmtDate(md));
      put("meeting_time_slot", pick(MEETING_SLOTS));
      put("slot", pick(SLOTS));
      put("consultation_date", fmtDate(md));
      put("last_updated_on", fmtDateTime(addDays(submitted,2)));
      put("last_updated_by", actor);

    } else if (status === "Escalated to Higher Officials") {
      // Group Official -> Higher Officials (v5 routing so it lands in the HO queue).
      put("assigned_to", assigneeName);
      const ho = hoRows.length ? pick(hoRows) : null;
      put("escalation_target", HO_GROUP);
      put("escalation_reason", "Requires guidance beyond the group's mandate; escalating with full context for a considered view.");
      put("escalated_to_group", HO_GROUP);
      put("escalated_to_label", HO_GROUP);
      put("escalated_to", ho ? ho.username : null);
      put("escalated_by", assigneeName || dg.full_name);
      put("last_updated_on", fmtDateTime(addDays(submitted, 2 + Math.floor(Math.random()*6))));
      put("last_updated_by", assigneeName || dg.full_name);

    } else if (status === "Escalated to Admin") {
      // Higher Officials -> DG/Admin. escalated_to_group is left null (DGs have no group;
      // they see it via All Tickets + the Escalated oversight page).
      put("assigned_to", assigneeName);
      const ho = hoRows.length ? pick(hoRows) : null;
      put("escalation_target", "Admin");
      put("escalation_reason", "Beyond the escalation tier's remit; placing before the DG for a final view.");
      put("escalated_to_label", "Admin");
      put("escalated_to", dg.username);
      put("escalated_by", ho ? ho.full_name : (assigneeName || dg.full_name));
      put("last_updated_on", fmtDateTime(addDays(submitted, 3 + Math.floor(Math.random()*7))));
      put("last_updated_by", ho ? ho.full_name : dg.full_name);

    } else if (status === "Resolved") {
      put("assigned_to", assigneeName);
      const rdays = 2 + Math.floor(Math.random()*25);
      const rOn = addDays(submitted, rdays);
      put("resolved_on", fmtDate(rOn));
      put("resolution_days", rdays);
      put("discussion_box", "Discussed the querist's facts against the applicable rules and precedents.");
      put("final_solution", "Advised the correct interpretation with the relevant rule/circular reference; querist to act accordingly.");
      put("last_updated_on", fmtDateTime(rOn));
      put("last_updated_by", actor);

    } else if (status === "Not Relevant") {
      put("assigned_to", assigneeName);
      put("remarks", "Query pertains to a matter outside the mandate of the Samadhanam Desk; querist guided to the appropriate forum.");
      put("last_updated_on", fmtDateTime(addDays(submitted,2)));
      put("last_updated_by", actor);
    }

    // Reopened tickets: previously resolved, an accepted reopen brought them back to Pending.
    let reopenedAt = null;
    if (isReopened) {
      put("assigned_to", assigneeName);
      reopenedAt = addDays(submitted, 20 + Math.floor(Math.random()*15));
      if (has("reopened_at")) put("reopened_at", fmtDateTime(reopenedAt));
      if (has("reopen_requested")) put("reopen_requested", 0);   // request already decided (accepted)
      put("last_updated_on", fmtDateTime(reopenedAt));
      put("last_updated_by", actor);
    }

    // ---- INSERT ticket ----
    const cols = Object.keys(row);
    const [res] = await db.execute(
      `INSERT INTO tickets (${cols.join(",")}) VALUES (${cols.map(()=>"?").join(",")})`,
      cols.map(c=>row[c])
    );
    const tid = res.insertId;
    inserted++;

    // ---- timeline (Journey of Query) ----
    await addTimeline(db, tid, ticketNumber, ["submitted","Query Submitted",null,"Pending",name,"querist",fmtDateTime(submitted)]);
    if (firstViewed) await addTimeline(db, tid, ticketNumber, ["viewed","First Viewed",null,null,actor,"member",fmtDateTime(firstViewed)]);
    if (row.assigned_to) await addTimeline(db, tid, ticketNumber, ["member_assigned",`Assigned to ${row.assigned_to}`,"Unassigned",row.assigned_to,actor,"member",fmtDateTime(addDays(submitted,1))]);

    if (status === "Meeting Scheduled") {
      await addTimeline(db, tid, ticketNumber, ["status_changed","Meeting Scheduled","Pending","Meeting Scheduled",actor,"member",row.last_updated_on]);
    } else if (status === "Escalated to Higher Officials") {
      await addTimeline(db, tid, ticketNumber, ["escalated","Escalated to Higher Officials","Pending","Escalated to Higher Officials",row.escalated_by||actor,"member",row.last_updated_on]);
      // A Higher Official picking it up -> lights the HO "My Actions".
      if (hoRows.length) {
        const ho = hoRows.find(h => h.username === row.escalated_to) || hoRows[0];
        await addTimeline(db, tid, ticketNumber, ["viewed","Viewed by Higher Official",null,null,ho.full_name,"hq",fmtDateTime(addDays(submitted,3+Math.floor(Math.random()*4)))]);
      }
    } else if (status === "Escalated to Admin") {
      await addTimeline(db, tid, ticketNumber, ["escalated","Escalated to Admin","Pending","Escalated to Admin",row.escalated_by||actor,"hq",row.last_updated_on]);
      await addTimeline(db, tid, ticketNumber, ["viewed","Viewed by DG",null,null,dg.full_name,"admin",fmtDateTime(addDays(submitted,4+Math.floor(Math.random()*4)))]);
    } else if (status === "Resolved") {
      await addTimeline(db, tid, ticketNumber, ["resolved","Query Resolved","Pending","Resolved",actor,"member",row.last_updated_on]);
    } else if (status === "Not Relevant") {
      await addTimeline(db, tid, ticketNumber, ["status_changed","Marked Not Relevant","Pending","Not Relevant",actor,"member",row.last_updated_on]);
    }

    // ---- Reopened flow: resolved -> reopen requested -> accepted -> back to Pending ----
    if (isReopened) {
      const resolvedOn = addDays(submitted, 8 + Math.floor(Math.random()*8));
      const reqAt = addDays(resolvedOn, 3 + Math.floor(Math.random()*6));
      await addTimeline(db, tid, ticketNumber, ["resolved","Query Resolved (earlier)","Pending","Resolved",actor,"member",fmtDateTime(resolvedOn)]);
      await addTimeline(db, tid, ticketNumber, ["reopen_requested","Reopen requested by querist","Resolved","Resolved",name,"querist",fmtDateTime(reqAt)]);
      await addTimeline(db, tid, ticketNumber, ["reopen_accepted","Reopen accepted","Resolved","Pending",dg.full_name,"admin",fmtDateTime(reopenedAt)]);
      await db.execute(
        `INSERT INTO ticket_reopen_requests
           (ticket_id,ticket_number,requested_by_email,requested_by_name,reason,resolver_group,status,decided_by,decided_at,decision_reason)
         VALUES (?,?,?,?,?,?,?,?,?,?)`,
        [tid, ticketNumber, email, name,
         "New document available that materially affects the earlier advice; requesting a fresh look.",
         g.name, "accepted", dg.full_name, fmtDateTime(reopenedAt),
         "Reopened for a fresh look with the new document."]
      );
    }

    // Collect resolved tickets for the pending/rejected reopen demo below.
    if (status === "Resolved") resolvedForReopen.push({ id: tid, number: ticketNumber, group: g.name, name, email });

    // ---- comments on ~1 in 6 tickets (feeds "My Actions") ----
    if (assignee && i % 6 === 0) {
      await db.execute(
        `INSERT INTO ticket_comments (ticket_id,author_username,author_name,author_group,comment_text) VALUES (?,?,?,?,?)`,
        [tid, assignee.username, assignee.full_name, g.name, "Reviewed the query; seeking the relevant office order before finalising the reply."]
      );
    }
  }

  // ---- extra reopen requests on Resolved tickets: pending (lights the Reopen queue) + rejected ----
  let pendingReopens = 0, rejectedReopens = 0;
  const poolR = resolvedForReopen.slice(0, 8);
  for (let k=0;k<poolR.length;k++) {
    const t = poolR[k];
    const decision = k < 5 ? "pending" : "rejected";   // 5 pending, up to 3 rejected
    const decidedAt = decision === "pending" ? null : fmtDateTime(daysAgo(1+Math.floor(Math.random()*8)));
    await db.execute(
      `INSERT INTO ticket_reopen_requests
         (ticket_id,ticket_number,requested_by_email,requested_by_name,reason,resolver_group,status,decided_by,decided_at,decision_reason)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [t.id, t.number, t.email, t.name,
       "The advice given needs revisiting in light of an additional document not placed earlier.",
       t.group, decision,
       decision==="pending"?null:dg.full_name, decidedAt,
       decision==="rejected"?"No new material change; original advice stands.":null]
    );
    if (decision === "pending") {
      if (COLS.has("reopen_requested")) await db.execute("UPDATE tickets SET reopen_requested=1 WHERE id=?", [t.id]);
      await addTimeline(db, t.id, t.number, ["reopen_requested","Reopen requested by querist","Resolved","Resolved",t.name,"querist",fmtDateTime(daysAgo(1+Math.floor(Math.random()*5)))]);
      pendingReopens++;
    } else {
      await addTimeline(db, t.id, t.number, ["reopen_rejected","Reopen rejected","Resolved","Resolved",dg.full_name,"admin",decidedAt]);
      rejectedReopens++;
    }
  }

  // ---- summary ----
  const [byStatus] = await db.execute(
    "SELECT status, COUNT(*) c FROM tickets WHERE email LIKE ? GROUP BY status ORDER BY c DESC", ["%"+DEMO_DOMAIN]);
  console.log(`\nSeeded ${inserted} demo tickets across ${groups.length} groups.`);
  console.log("By status:", byStatus.map(r=>`${r.status}=${r.c}`).join(", "));
  console.log(`Reopen requests: 5 accepted (Reopened tickets), ${pendingReopens} pending (Reopen queue), ${rejectedReopens} rejected.`);
  console.log(`Escalations carry v5 routing (escalated_to_group) so they show in the Higher Officials queue and DG oversight.`);
  console.log(`\nAll demo rows are tagged by email domain "${DEMO_DOMAIN}".`);
  console.log(`To remove everything, run:  npm run seed-tickets:clear`);

  await db.end();
  process.exit(0);
}

const mode = process.argv[2];
(mode === "clear" ? clear() : seed()).catch(e => { console.error("seed-tickets failed:", e.message); process.exit(1); });
