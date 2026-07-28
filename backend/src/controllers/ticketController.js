const path        = require("path");
const { pool }    = require("../config/db");
const { getRole } = require("../utils/permissions");
const { getGroupNames, getTeamsLink } = require("../utils/groupCache");
const { sendMeetingEmail, sendResolutionEmail, sendEscalationEmail, sendGroupAssignmentEmail,
  sendMemberAssignmentEmail, sendNotRelevantEmail, sendReopenDecisionEmail } = require("../utils/mailer");
const { logEvent, getTimeline, hoursBetween } = require("../utils/timeline");
const { notifyGroup, notifyTarget, notifyFullName } = require("../utils/notify");

const SOLUTIONS_DIR = path.join(__dirname, "..", "..", "uploads", "solutions");

// Final-solution / comment attachments are stored as a JSON string [{name, path}].
function parseFiles(val) {
  if (!val) return [];
  try { const a = JSON.parse(val); return Array.isArray(a) ? a : []; }
  catch { return []; }
}
function newFilesToObjects(files, urlPrefix) {
  return (files || []).map(f => ({ name: f.originalname, path: `${urlPrefix}/${f.filename}` }));
}

// CoEFA/HQ/PD-MSME (and any custom escalation-team role with a home_label) can VIEW
// every ticket (the "All Tickets" oversight page), but per the Samadhanam workflow
// decision they may only ACT (update/assign/escalate/reopen) on a ticket that is
// actually theirs: their home queue, or a ticket currently/previously escalated to
// them. Admin and plain group members are unaffected -- their existing access is
// unchanged. Role permissions (home_label, view_all_tickets, etc.) come from the
// `roles` table, editable in Manage -> Roles & Permissions.
async function canActOnTicket(user, ticket) {
  const { role, username, group } = user;
  const roleDef = await getRole(role);
  // "Edit all tickets" lets a role act on any ticket it can view (oversight editing).
  if (roleDef && roleDef.edit_all_tickets) return true;
  // Everyone else may edit only tickets that are theirs:
  if (role === "member") return (ticket.group_name || "") === (group || "");
  // Higher Officials / DGs act on tickets escalated to THEIR group (shared by all members).
  if (ticket.escalated_to_group && group) return ticket.escalated_to_group === group;
  // Legacy fallbacks (pre-v5 data): per-account target, then role home_label.
  if (ticket.escalated_to && ticket.escalated_to === username) return true;
  const home = roleDef && roleDef.home_label;
  if (home) {
    const g  = ticket.group_name        || "";
    const st = ticket.status            || "";
    const et = ticket.escalation_target || "";
    return g === home || st === `Escalated to ${home}` || et === home;
  }
  return false;
}

// The group/label the current user represents for REOPEN scoping:
// escalation teams (CoEFA/HQ/PD-MSME/custom) -> their home_label; everyone else -> their group.
// A reopen request is only visible/actionable by the group that RESOLVED the query
// (request.resolver_group), plus Admin/Super Admin (oversight).
async function reopenResolverKey(user) {
  const roleDef = await getRole(user.role);
  if (roleDef?.is_escalation_team && roleDef.home_label) return roleDef.home_label;
  return user.group || "";
}
function canActOnReopen(user, resolverGroup, key) {
  if (user.isAdmin) return true;                       // Admin oversight: sees/acts on all
  return !!resolverGroup && key === resolverGroup;     // else only the resolving group
}

function fmtDate(val) {
  if (!val) return "";
  const dt = new Date(val);
  if (isNaN(dt)) return String(val);
  return `${String(dt.getDate()).padStart(2,"0")}-${String(dt.getMonth()+1).padStart(2,"0")}-${dt.getFullYear()}`;
}

function calcWorkingDays(submittedAt) {
  if (!submittedAt) return 1;
  const start = new Date(submittedAt); start.setHours(0,0,0,0);
  const end = new Date(); end.setHours(0,0,0,0);
  let days=0, cur=new Date(start);
  cur.setDate(cur.getDate()+1);
  while (cur<=end) { const d=cur.getDay(); if(d!==0&&d!==6) days++; cur.setDate(cur.getDate()+1); }
  return Math.max(1,days);
}

function rowToTicket(r) {
  let docs=[];
  try { docs=(r.supporting_documents||"").split(/,|\n/).map(d=>d.trim()).filter(Boolean); } catch{}
  let extraAnswers={};
  try { extraAnswers = r.extra_answers ? JSON.parse(r.extra_answers) : {}; } catch{}
  return {
    id: r.id, row: r.id,
    ticket:           r.ticket_number     ||"",
    raisedDate:       r.submitted_at      ? fmtDate(r.submitted_at) : "",
    submittedAt:      r.submitted_at      || null,
    firstViewedAt:    r.first_viewed_at   || null,
    firstViewedBy:    r.first_viewed_by   ||"",
    name:             r.name              ||"",
    office:           r.office_name       ||"",
    officeOther:      r.office_other      ||"",
    designation:      r.designation       ||"",
    mobile:           r.mobile_number     ||"",
    altMobile:        r.alternate_mobile  ||"",
    email:            r.email             ||"",
    indAS:            r.ind_as            ||"",
    company:          r.company_name      ||"",
    year:             r.year_of_accounts  ||"",
    query:            r.query_text        ||"",
    additional:       r.additional_points ||"",
    docs,
    wing:             r.select_wing       ||"",
    modeOfSolution:   r.mode_of_solution  ||"",
    remarks:          r.remarks           ||"",
    lastUpdatedOn:    r.last_updated_on   ? fmtDate(r.last_updated_on) : "",
    lastUpdatedAt:    r.last_updated_on   || null,
    lastUpdatedBy:    r.last_updated_by   ||"",
    group:            r.group_name        ||"",
    consultDate:      r.consultation_date ? fmtDate(r.consultation_date) : "",
    slot:             r.slot              ||"",
    status:           r.status            ||"Pending",
    escalationTarget: r.escalation_target ||"",
    escalationReason: r.escalation_reason ||"",
    escalatedTo:      r.escalated_to       ||"",
    escalatedToLabel: r.escalated_to_label ||"",
    escalatedToGroup: r.escalated_to_group ||"",
    escalatedBy:      r.escalated_by       ||"",
    assignedTo:       r.assigned_to       ||"",
    resolvedOn:       r.resolved_on       ? fmtDate(r.resolved_on) : "",
    resolutionDays:   r.resolution_days   ? String(r.resolution_days) : "",
    meetingSlot:      r.meeting_time_slot ||"",
    meetingDate:      r.meeting_date      ? fmtDate(r.meeting_date) : "",
    discussionBox:    r.discussion_box    ||"",
    finalSolution:    r.final_solution    ||"",
    solutionDocuments: parseFiles(r.solution_documents),
    reopenRequested:  !!r.reopen_requested,
    reopened:         !!r.reopened_at,
    reopenedAt:       r.reopened_at       || null,
    extraAnswers,
  };
}

// GET /api/tickets -- "My Tickets" queue, scoped per role:
//   member                 : own querist group (querist assigns directly to the group)
//   Higher Official / DG    : tickets escalated to THEIR group (shared by all members)
//   ?all=1                  : "All Tickets" oversight -- every ticket (needs view_all_tickets)
async function getTickets(req,res) {
  const { group, isAdmin, role } = req.user;
  const wantsAll = req.query.all === "1" || req.query.all === "true";
  try {
    const roleDef = await getRole(role);
    let q="SELECT * FROM tickets", p=[];
    if (wantsAll && (isAdmin || roleDef?.view_all_tickets)) {
      // "All Tickets" oversight view -- every group, view unless edit_all_tickets
    } else if (role === "member") {
      q += " WHERE group_name = ?"; p = [group];
    } else if (group) {
      // Higher Official / DG: their queue is everything escalated to their group.
      q += " WHERE escalated_to_group = ?"; p = [group];
    } else {
      // No group (e.g. Super Admin) -- use All Tickets / Escalated instead.
      return res.json([]);
    }
    q += " ORDER BY COALESCE(reopened_at, submitted_at) DESC";
    const [rows] = await pool.execute(q,p);
    res.json(rows.map(rowToTicket));
  } catch(err) { console.error("getTickets:",err.message); res.status(500).json({error:"Failed"}); }
}

// GET /api/tickets/my-actions -- every ticket the current user has taken any action on
// (viewed / assigned / escalated / commented / resolved / etc.), de-duplicated. Driven by
// the ticket_timeline actor. Matches on the user's full name (how the timeline records actors).
async function getMyActions(req,res) {
  const { name, username } = req.user;
  try {
    const [rows] = await pool.execute(
      `SELECT t.* FROM tickets t
       WHERE t.id IN (
         SELECT DISTINCT ticket_id FROM ticket_timeline WHERE actor_name = ? OR actor_name = ?
       )
       ORDER BY COALESCE(t.reopened_at, t.last_updated_on, t.submitted_at) DESC`,
      [name || username, username]
    );
    res.json(rows.map(rowToTicket));
  } catch(err) { console.error("getMyActions:",err.message); res.status(500).json({error:"Failed"}); }
}

// GET /api/tickets/escalation-targets -- the groups the caller may escalate to, taken from
// their own group's `escalation_targets` routing (configured by Super Admin in Manage -> Groups).
// Returns groups, split into Higher Officials and DGs for display.
async function getEscalationTargets(req,res) {
  const { group } = req.user;
  try {
    if (!group) return res.json({ officials: [], dgs: [] });
    const [gr] = await pool.execute("SELECT escalation_targets FROM `groups` WHERE name=? LIMIT 1", [group]);
    let targetNames = [];
    if (gr.length && gr[0].escalation_targets) {
      try { targetNames = JSON.parse(gr[0].escalation_targets) || []; } catch { targetNames = []; }
    }
    if (!targetNames.length) return res.json({ officials: [], dgs: [] });

    const placeholders = targetNames.map(()=>"?").join(",");
    const [rows] = await pool.execute(
      `SELECT name, kind FROM \`groups\` WHERE is_active=1 AND name IN (${placeholders}) ORDER BY sort_order, name`,
      targetNames
    );
    const officials = rows.filter(r => r.kind === "higher_official")
      .map(r => ({ group: r.name, label: r.name, kind: "hq" }));
    const dgs = rows.filter(r => r.kind === "dg")
      .map(r => ({ group: r.name, label: `DG (Staff): ${r.name}`, kind: "dg" }));
    res.json({ officials, dgs });
  } catch(err) { console.error("getEscalationTargets:",err.message); res.status(500).json({error:"Failed"}); }
}

// GET /api/tickets/escalated -- Super Admin oversight of every escalated ticket
// system-wide. (The dedicated Escalated navbar item is Super-Admin-only now; Higher
// Officials see the tickets escalated to them inside My Tickets instead.)
async function getEscalatedTickets(req,res) {
  const { role, isAdmin } = req.user;
  try {
    if (!(role === "super_admin" || isAdmin))
      return res.status(403).json({ error: "Access restricted" });
    const q = "SELECT * FROM tickets WHERE status LIKE 'Escalated to %' OR escalated_to IS NOT NULL OR status = 'Not Relevant' ORDER BY last_updated_on DESC";
    const [rows] = await pool.execute(q);
    res.json(rows.map(rowToTicket));
  } catch(err) { console.error("getEscalatedTickets:",err.message); res.status(500).json({error:"Failed"}); }
}

// POST /api/tickets/:id/viewed
async function markViewed(req,res) {
  const {id}=req.params;
  const {username,name,role}=req.user;
  try {
    const [rows]=await pool.execute("SELECT id,ticket_number,first_viewed_at FROM tickets WHERE id=?",[id]);
    if (!rows.length) return res.status(404).json({error:"Not found"});
    const t=rows[0];
    if (!t.first_viewed_at) {
      await pool.execute("UPDATE tickets SET first_viewed_at=NOW(), first_viewed_by=? WHERE id=?",[name||username,id]);
      await logEvent({ ticketId:id, ticketNumber:t.ticket_number, eventType:"viewed",
        eventLabel:"First Viewed", actorName:name||username, actorRole:role });
    }
    res.json({success:true});
  } catch(err) { console.error("markViewed:",err.message); res.status(500).json({error:"Failed"}); }
}

// GET /api/tickets/:id/timeline
async function getTicketTimeline(req,res) {
  const {id}=req.params;
  const {isAdmin,group,role}=req.user;
  try {
    const [rows]=await pool.execute("SELECT group_name,status FROM tickets WHERE id=?",[id]);
    if (!rows.length) return res.status(404).json({error:"Not found"});
    const roleDef = isAdmin ? null : await getRole(role);
    const canView = isAdmin || roleDef?.view_all_tickets || rows[0].group_name === group;
    if (!canView) return res.status(403).json({error:"Forbidden"});
    const events = await getTimeline(id);
    res.json(events);
  } catch(err) { console.error("getTicketTimeline:",err.message); res.status(500).json({error:"Failed"}); }
}

// PUT /api/tickets/:id -- update status, assignedTo, discussion, solution, escalate
async function updateTicket(req,res) {
  const {id}=req.params;
  const {remarks,assignedTo,meetingSlot,meetingDate,discussionBox,finalSolution,escalationTarget,escalationReason,escalateToGroup,assignReason}=req.body;
  let status = req.body.status;
  const {username,role,isAdmin,name}=req.user;
  try {
    const [rows]=await pool.execute("SELECT * FROM tickets WHERE id=?",[id]);
    if (!rows.length) return res.status(404).json({error:"Not found"});
    const t=rows[0];
    if (!(await canActOnTicket(req.user, t)))
      return res.status(403).json({ error:"You can only act on tickets assigned or escalated to you." });
    const prevStatus=t.status||"";
    const prevMode=t.mode_of_solution||"";
    const prevMDate=t.meeting_date||"", prevMSlot=t.meeting_time_slot||"";
    const prevAssigned=t.assigned_to||"";
    const prevDiscussion=t.discussion_box||"";

    // Resolve escalation target. Two accepted shapes:
    //   new    : { escalateTo: "<username>", escalationReason }  -> a specific account
    //   legacy : status = "Escalated to <label>"                 -> resolve label -> account
    // Escalation now targets a GROUP (Higher Official / DG). The ticket becomes visible to
    // every member of that group. Accepts new { escalateToGroup } or legacy "Escalated to <name>".
    let escTargetGroup=null, escTargetLabel=null;
    const wantsEscalate = !!escalateToGroup || (!!status && status.startsWith("Escalated to "));
    if (wantsEscalate) {
      if (!(escalationReason||"").trim())
        return res.status(400).json({ error:"A reason is required to escalate this query." });
      const wantName = escalateToGroup || status.replace("Escalated to ","");
      const [g]=await pool.execute("SELECT name FROM `groups` WHERE name=? AND is_active=1 LIMIT 1",[wantName]);
      if (!g.length) return res.status(400).json({ error:"Escalation target group not found." });
      escTargetGroup=g[0].name; escTargetLabel=g[0].name;
      status = `Escalated to ${escTargetLabel}`;   // normalise the status string
    }

    const fields=[], params=[];
    if (remarks!=null && !isAdmin) { fields.push("remarks=?"); params.push(remarks); }
    if (discussionBox!=null) { fields.push("discussion_box=?"); params.push(discussionBox); }
    if (finalSolution!=null) { fields.push("final_solution=?"); params.push(finalSolution); }

    // Final Solution attachments: newly uploaded files are appended to any already
    // stored on the ticket (existing docs are never silently dropped).
    let solutionDocs = parseFiles(t.solution_documents);
    const addedDocs = newFilesToObjects(req.files, "/uploads/solutions");
    if (addedDocs.length) {
      solutionDocs = [...solutionDocs, ...addedDocs];
      fields.push("solution_documents=?"); params.push(JSON.stringify(solutionDocs));
    }
    if (meetingSlot)         { fields.push("meeting_time_slot=?"); params.push(meetingSlot); }
    if (meetingDate)         { fields.push("meeting_date=?"); params.push(meetingDate); }

    let newMode=prevMode;
    if (status==="Meeting Scheduled"&&prevStatus!=="Meeting Scheduled") {
      newMode="Over Meeting"; fields.push("mode_of_solution=?"); params.push("Over Meeting");
    }
    if (status==="Resolved"&&prevStatus!=="Resolved") {
      if (!prevMode) { newMode="Over Phone"; fields.push("mode_of_solution=?"); params.push("Over Phone"); }
      fields.push("resolved_on=?"); params.push(new Date().toISOString().slice(0,10));
      fields.push("resolution_days=?"); params.push(calcWorkingDays(t.submitted_at));
    }

    // Escalation now targets a SPECIFIC account (Higher Official / DG). escalated_to holds
    // the target username so "My Tickets" resolves precisely; escalated_by holds the actor.
    const isEscalation = wantsEscalate;
    const isNotRelevant = status === "Not Relevant";
    if (isEscalation && prevStatus !== status) {
      fields.push("escalation_target=?"); params.push(escTargetLabel);
      fields.push("escalation_reason=?"); params.push(escalationReason||"");
      fields.push("assigned_to=?"); params.push(escTargetLabel);
      fields.push("escalated_to_group=?"); params.push(escTargetGroup);
      fields.push("escalated_to=?"); params.push(null);
      fields.push("escalated_to_label=?"); params.push(escTargetLabel);
      fields.push("escalated_by=?"); params.push(username);
    } else if (isNotRelevant && prevStatus !== status) {
      fields.push("escalation_reason=?"); params.push(escalationReason||"");
    } else if (!isEscalation && assignedTo!=null) {
      fields.push("assigned_to=?"); params.push(assignedTo);
    }

    if (status) { fields.push("status=?"); params.push(status); }
    fields.push("last_updated_on=NOW()");
    fields.push("last_updated_by=?"); params.push(name||username);
    params.push(id);
    await pool.execute(`UPDATE tickets SET ${fields.join(",")} WHERE id=?`,params);

    // Timeline logging
    const actor = name||username;
    if (status && status !== prevStatus) {
      if (isEscalation) {
        const target = status.replace("Escalated to ","");
        await logEvent({ ticketId:id, ticketNumber:t.ticket_number, eventType:"escalated",
          eventLabel:`Escalated to ${target}`, fromValue:prevStatus, toValue:status,
          actorName:actor, actorRole:role, notes:escalationReason||null });
      } else if (status==="Resolved") {
        await logEvent({ ticketId:id, ticketNumber:t.ticket_number, eventType:"resolved",
          eventLabel:"Query Resolved", fromValue:prevStatus, toValue:"Resolved",
          actorName:actor, actorRole:role });
      } else if (isNotRelevant) {
        await logEvent({ ticketId:id, ticketNumber:t.ticket_number, eventType:"status_changed",
          eventLabel:"Marked Not Relevant", fromValue:prevStatus, toValue:status,
          actorName:actor, actorRole:role, notes:escalationReason||null });
      } else {
        await logEvent({ ticketId:id, ticketNumber:t.ticket_number, eventType:"status_changed",
          eventLabel:`Status: ${prevStatus} → ${status}`, fromValue:prevStatus, toValue:status,
          actorName:actor, actorRole:role });
      }
    }
    if (assignedTo && assignedTo !== prevAssigned && !isEscalation) {
      await logEvent({ ticketId:id, ticketNumber:t.ticket_number, eventType:"member_assigned",
        eventLabel:`Assigned to ${assignedTo}`, fromValue:prevAssigned||"Unassigned", toValue:assignedTo,
        actorName:actor, actorRole:role });
    }
    if (discussionBox && discussionBox !== prevDiscussion) {
      await logEvent({ ticketId:id, ticketNumber:t.ticket_number, eventType:"discussion_added",
        eventLabel:"Discussion updated", actorName:actor, actorRole:role });
    }
    if (finalSolution && finalSolution !== (t.final_solution||"")) {
      await logEvent({ ticketId:id, ticketNumber:t.ticket_number, eventType:"solution_added",
        eventLabel:"Final solution recorded", actorName:actor, actorRole:role });
    }

    // Emails
    const email=t.email||"", tname=t.name||"", tkt=t.ticket_number||"", grp=t.group_name||"", query=t.query_text||"";
    if (status==="Meeting Scheduled") {
      const isNew=prevStatus!=="Meeting Scheduled";
      const isRe=prevStatus==="Meeting Scheduled"&&(meetingDate!==prevMDate||meetingSlot!==prevMSlot);
      if (isNew||isRe) await sendMeetingEmail({email,name:tname,ticket:tkt,teamsLink:await getTeamsLink(grp),group:grp,meetingSlot:meetingSlot||prevMSlot,meetingDate:meetingDate||prevMDate}).catch(e=>console.error(e.message));
      if (isNew||isRe) notifyGroup(grp, { type:"meeting", title:`Meeting scheduled: ${tkt}`,
        body:`A consultation was scheduled for ${tkt} (${grp}).`, ticketId:id, ticketNumber:tkt }, username)
        .catch(e=>console.error("notify meeting:",e.message));
    }
    if (status==="Resolved"&&prevStatus!=="Resolved") {
      const [upd]=await pool.execute("SELECT * FROM tickets WHERE id=?",[id]);
      const docs = parseFiles(upd[0].solution_documents);
      // nodemailer attachments: read each stored file straight off disk.
      const mailAttachments = docs.map(d => ({
        filename: d.name,
        path: path.join(SOLUTIONS_DIR, path.basename(d.path)),
      }));
      await sendResolutionEmail({email,name:tname,ticket:tkt,query,modeOfSolution:upd[0].mode_of_solution||newMode,finalSolution:upd[0].final_solution||finalSolution||"",attachments:mailAttachments}).catch(e=>console.error(e.message));
      notifyGroup(grp, { type:"resolved", title:`Query resolved: ${tkt}`,
        body:`${tkt} in ${grp} was marked Resolved by ${actor}.`, ticketId:id, ticketNumber:tkt }, username)
        .catch(e=>console.error("notify resolved:",e.message));
    }
    if (isNotRelevant && prevStatus !== status) {
      await sendNotRelevantEmail({ email, name:tname, ticket:tkt, query, reason:escalationReason||"" })
        .catch(e=>console.error("notRelevantMail:",e.message));
      notifyGroup(grp, { type:"not_relevant", title:`Marked Not Relevant: ${tkt}`,
        body:`${tkt} in ${grp} was marked Not Relevant by ${actor}.`, ticketId:id, ticketNumber:tkt }, username)
        .catch(e=>console.error("notify not_relevant:",e.message));
    }
    if (assignedTo && assignedTo !== prevAssigned && !isEscalation) {
      const [mem] = await pool.execute(
        "SELECT email FROM users WHERE full_name=? AND is_active=1 AND email IS NOT NULL LIMIT 1", [assignedTo]
      );
      if (mem.length && mem[0].email) {
        await sendMemberAssignmentEmail({ email:mem[0].email, name:assignedTo, ticket:tkt, assignedBy:actor,
          indAS:t.ind_as||"", query, group:grp }).catch(e=>console.error("memberAssignMail:",e.message));
      }
      notifyFullName(assignedTo, { type:"assigned", title:`Assigned to you: ${tkt}`,
        body:`${actor} assigned ${tkt} (${grp}) to you.`, ticketId:id, ticketNumber:tkt })
        .catch(e=>console.error("notify assigned:",e.message));
    }
    if (isEscalation && prevStatus !== status) {
      const target = escTargetLabel;
      // Escalation targets a GROUP; email + notify every active member of that group.
      const [recs]=await pool.execute(
        "SELECT email FROM users WHERE group_name=? AND is_active=1 AND email IS NOT NULL", [escTargetGroup]
      );
      const recipientEmails = recs.map(r=>r.email).filter(Boolean);
      console.log(`[SAMADHANAM escalation] target group=${escTargetGroup}, recipients=${recipientEmails.join(",") || "none"}, ticket=${tkt}`);
      await sendEscalationEmail({ ticket:tkt, name:tname, group:grp, query,
        escalationTarget:target, escalationReason:escalationReason||"", recipientEmails }).catch(e=>console.error("escalationMail:",e.message));
      notifyGroup(escTargetGroup, { type:"escalated", title:`Escalated to your group: ${tkt}`,
        body:`${actor} escalated ${tkt} (${grp}) to ${target}. Reason: ${(escalationReason||"").slice(0,80)}`,
        ticketId:id, ticketNumber:tkt }, username)
        .catch(e=>console.error("notify escalated:",e.message));
    }
    res.json({success:true});
  } catch(err) { console.error("updateTicket:",err.message); res.status(500).json({error:"Failed"}); }
}

// PUT /api/tickets/:id/reassign-group
// Only CoEFA/HQ/PD-MSME/Admin can assign a query to any group.
// Group members can no longer transfer directly -- they must escalate to CoEFA with a reason,
// and CoEFA will reassign it to the correct group.
async function reassignGroup(req,res) {
  const { id } = req.params;
  const { group, assignmentReason } = req.body || {};
  const { role, isAdmin, name } = req.user;
  const roleDef = isAdmin ? null : await getRole(role);
  const isElevated = isAdmin || !!roleDef?.view_all_tickets;

  if (!isElevated)
    return res.status(403).json({ error: "Access denied. Group members should escalate this query to a Higher Official instead." });
  const validGroups = await getGroupNames();
  if (!group || !validGroups.includes(group))
    return res.status(400).json({ error: "A valid target group is required" });
  if (!(assignmentReason||"").trim())
    return res.status(400).json({ error: "A reason is required when assigning this query to a group." });

  try {
    const [rows]=await pool.execute("SELECT * FROM tickets WHERE id=?",[id]);
    if (!rows.length) return res.status(404).json({ error:"Not found" });
    const t=rows[0];
    if (!(await canActOnTicket(req.user, t)))
      return res.status(403).json({ error:"You can only act on tickets assigned or escalated to you." });
    const fromGroup=t.group_name||"Unknown";

    const reasonNote = assignmentReason ? `\nReason: ${assignmentReason}` : "";
    const note=`Transferred from ${fromGroup} to ${group} by ${name} on ${new Date().toLocaleDateString("en-IN")}${reasonNote}`;
    const newDiscussion = t.discussion_box ? `${note}\n---\n${t.discussion_box}` : note;

    await pool.execute(
      `UPDATE tickets SET group_name=?, assigned_to=NULL, status='Pending',
         escalation_target=NULL, escalation_reason=NULL,
         escalated_to=NULL, escalated_to_label=NULL, escalated_to_group=NULL,
         discussion_box=?, last_updated_on=NOW(), last_updated_by=? WHERE id=?`,
      [group, newDiscussion, name, id]
    );

    await logEvent({ ticketId:id, ticketNumber:t.ticket_number, eventType:"group_assigned",
      eventLabel:`Transferred to ${group}`, fromValue:fromGroup, toValue:group,
      actorName:name, actorRole:role, notes:assignmentReason||null });

    const [recips]=await pool.execute(
      "SELECT email FROM users WHERE group_name=? AND role IN ('member','coefa','hq','msme') AND is_active=1 AND email IS NOT NULL",
      [group]
    );
    sendGroupAssignmentEmail({
      emails: recips.map(r=>r.email),
      ticket: t.ticket_number||"",
      assignedBy: name,
      toGroup: group,
      queristName: t.name||"",
      indAS: t.ind_as||"",
      query: t.query_text||"",
      assignmentReason: assignmentReason||"",
    }).catch(e=>console.error("groupAssign mail:",e.message));

    res.json({ success:true });
  } catch(err) { console.error("reassignGroup:",err.message); res.status(500).json({error:"Reassign failed"}); }
}

// PUT /api/tickets/:id/reopen -- Issue 7: reopen a resolved ticket
// Restores the ticket to Pending status in the same group, preserving all history.
// Only the original group members or elevated users can reopen.
async function reopenTicket(req,res) {
  const { id } = req.params;
  const { reopenReason } = req.body || {};
  const { role, name } = req.user;
  try {
    const [rows]=await pool.execute("SELECT * FROM tickets WHERE id=?",[id]);
    if (!rows.length) return res.status(404).json({ error:"Not found" });
    const t=rows[0];

    if (!["Resolved","Not Relevant"].includes(t.status))
      return res.status(400).json({ error:"Only Resolved or Not Relevant tickets can be reopened" });

    if (!(await canActOnTicket(req.user, t)))
      return res.status(403).json({ error:"You can only act on tickets assigned or escalated to you." });

    const note = `Reopened by ${name} on ${new Date().toLocaleDateString("en-IN")}` +
                 (reopenReason ? `\nReason: ${reopenReason}` : "");
    const newDiscussion = t.discussion_box ? `${note}\n---\n${t.discussion_box}` : note;

    await pool.execute(
      `UPDATE tickets SET status='Pending', resolved_on=NULL,
         escalation_target=NULL, escalation_reason=NULL,
         escalated_to=NULL, escalated_to_label=NULL, escalated_to_group=NULL,
         discussion_box=?, last_updated_on=NOW(), last_updated_by=? WHERE id=?`,
      [newDiscussion, name, id]
    );

    await logEvent({ ticketId:id, ticketNumber:t.ticket_number, eventType:"status_changed",
      eventLabel:"Ticket Reopened", fromValue:t.status, toValue:"Pending",
      actorName:name, actorRole:role, notes:reopenReason||null });

    res.json({ success:true });
  } catch(err) { console.error("reopenTicket:",err.message); res.status(500).json({error:"Reopen failed"}); }
}

// ---- Querist-initiated reopen requests (Accept / Reject by the resolving group) ----

// GET /api/tickets/reopen-requests
// Pending reopen requests that the CURRENT user is entitled to action
// (i.e. the group that resolved the query -- reuses canActOnTicket). Used by
// the "Reopen Requests" sidebar page.
async function listActionableReopenRequests(req,res) {
  try {
    const key = await reopenResolverKey(req.user);
    const [reqs]=await pool.execute(
      "SELECT * FROM ticket_reopen_requests WHERE status='pending' ORDER BY id DESC"
    );
    const out = [];
    for (const r of reqs) {
      if (!canActOnReopen(req.user, r.resolver_group, key)) continue;
      const [trows]=await pool.execute("SELECT * FROM tickets WHERE id=?",[r.ticket_id]);
      if (!trows.length) continue;
      out.push({
        id: r.id,
        reason: r.reason || "",
        requestedByName: r.requested_by_name || "",
        requestedByEmail: r.requested_by_email || "",
        documents: (r.documents||"").split(/,|\n/).map(d=>d.trim()).filter(Boolean),
        resolverGroup: r.resolver_group || "",
        createdAt: r.created_at,
        ticket: rowToTicket(trows[0]),
      });
    }
    res.json(out);
  } catch(err) { console.error("listActionableReopenRequests:",err.message); res.status(500).json({error:"Failed"}); }
}

// GET /api/tickets/:id/reopen-requests
// Anyone who can VIEW the ticket can see its reopen requests; canAct decides Accept/Reject.
async function listReopenRequests(req,res) {
  const { id } = req.params;
  const { isAdmin, group, role } = req.user;
  try {
    const [rows]=await pool.execute("SELECT * FROM tickets WHERE id=?",[id]);
    if (!rows.length) return res.status(404).json({ error:"Not found" });
    const t = rows[0];
    const roleDef = isAdmin ? null : await getRole(role);
    const canView = isAdmin || roleDef?.view_all_tickets || t.group_name === group;
    if (!canView) return res.status(403).json({ error:"Forbidden" });

    const key = await reopenResolverKey(req.user);
    const [reqs]=await pool.execute(
      "SELECT * FROM ticket_reopen_requests WHERE ticket_id=? ORDER BY id DESC",[id]
    );
    res.json(reqs.map(r=>({
      id: r.id,
      status: r.status,
      reason: r.reason || "",
      requestedByName: r.requested_by_name || "",
      requestedByEmail: r.requested_by_email || "",
      documents: (r.documents||"").split(/,|\n/).map(d=>d.trim()).filter(Boolean),
      resolverGroup: r.resolver_group || "",
      decidedBy: r.decided_by || "",
      decidedAt: r.decided_at || null,
      decisionReason: r.decision_reason || "",
      createdAt: r.created_at,
      canAct: canActOnReopen(req.user, r.resolver_group, key),
    })));
  } catch(err) { console.error("listReopenRequests:",err.message); res.status(500).json({error:"Failed"}); }
}

// PUT /api/tickets/:id/reopen-requests/:reqId/accept
// Accepts the request and reopens the ticket to Pending (same as staff reopen).
async function acceptReopenRequest(req,res) {
  const { id, reqId } = req.params;
  const { role, name } = req.user;
  try {
    const [rows]=await pool.execute("SELECT * FROM tickets WHERE id=?",[id]);
    if (!rows.length) return res.status(404).json({ error:"Not found" });
    const t = rows[0];

    const [rr]=await pool.execute(
      "SELECT * FROM ticket_reopen_requests WHERE id=? AND ticket_id=?",[reqId,id]
    );
    if (!rr.length) return res.status(404).json({ error:"Reopen request not found" });
    if (rr[0].status !== "pending") return res.status(400).json({ error:"This request has already been decided." });

    const key = await reopenResolverKey(req.user);
    if (!canActOnReopen(req.user, rr[0].resolver_group, key))
      return res.status(403).json({ error:"Only the group that resolved this query can act on its reopen request." });

    await pool.execute(
      "UPDATE ticket_reopen_requests SET status='accepted', decided_by=?, decided_at=NOW() WHERE id=?",
      [name, reqId]
    );
    // Reopen the ticket to Pending, clearing escalation + resolution (mirrors reopenTicket).
    // reopened_at marks it so it sorts to the top of My Tickets and shows in a distinct colour.
    await pool.execute(
      `UPDATE tickets SET status='Pending', resolved_on=NULL, reopen_requested=0, reopened_at=NOW(),
         escalation_target=NULL, escalation_reason=NULL,
         escalated_to=NULL, escalated_to_label=NULL, escalated_to_group=NULL,
         last_updated_on=NOW(), last_updated_by=? WHERE id=?`,
      [name, id]
    );
    await logEvent({ ticketId:id, ticketNumber:t.ticket_number, eventType:"reopen_accepted",
      eventLabel:"Reopen request accepted — query reopened", fromValue:t.status, toValue:"Pending",
      actorName:name, actorRole:role });

    await sendReopenDecisionEmail({ email:t.email, name:t.name, ticket:t.ticket_number, decision:"accepted" })
      .catch(e=>console.error("reopenDecisionMail:",e.message));

    res.json({ success:true });
  } catch(err) { console.error("acceptReopenRequest:",err.message); res.status(500).json({error:"Accept failed"}); }
}

// PUT /api/tickets/:id/reopen-requests/:reqId/reject
// Rejects the request (reason required). Ticket stays in its resolved state.
async function rejectReopenRequest(req,res) {
  const { id, reqId } = req.params;
  const { role, name } = req.user;
  const reason = (req.body?.reason || "").trim();
  try {
    if (!reason) return res.status(400).json({ error:"A reason is required to reject a reopen request." });

    const [rows]=await pool.execute("SELECT * FROM tickets WHERE id=?",[id]);
    if (!rows.length) return res.status(404).json({ error:"Not found" });
    const t = rows[0];

    const [rr]=await pool.execute(
      "SELECT * FROM ticket_reopen_requests WHERE id=? AND ticket_id=?",[reqId,id]
    );
    if (!rr.length) return res.status(404).json({ error:"Reopen request not found" });
    if (rr[0].status !== "pending") return res.status(400).json({ error:"This request has already been decided." });

    const key = await reopenResolverKey(req.user);
    if (!canActOnReopen(req.user, rr[0].resolver_group, key))
      return res.status(403).json({ error:"Only the group that resolved this query can act on its reopen request." });

    await pool.execute(
      "UPDATE ticket_reopen_requests SET status='rejected', decided_by=?, decided_at=NOW(), decision_reason=? WHERE id=?",
      [name, reason, reqId]
    );
    await pool.execute("UPDATE tickets SET reopen_requested=0 WHERE id=?", [id]);

    await logEvent({ ticketId:id, ticketNumber:t.ticket_number, eventType:"reopen_rejected",
      eventLabel:"Reopen request rejected", actorName:name, actorRole:role, notes:reason });

    await sendReopenDecisionEmail({ email:t.email, name:t.name, ticket:t.ticket_number, decision:"rejected", reason })
      .catch(e=>console.error("reopenDecisionMail:",e.message));

    res.json({ success:true });
  } catch(err) { console.error("rejectReopenRequest:",err.message); res.status(500).json({error:"Reject failed"}); }
}

// All six statuses the app can show. Kept in one place so every dashboard
// (Overview, Category, Group & Member) draws from the same taxonomy and none
// of them silently drop CoEFA / Headquarters escalations.
const ALL_STATUSES = ["Pending","Meeting Scheduled","Escalated to Higher Officials","Escalated to Admin","Not Relevant","Resolved"];
function emptyStatusMap() { const m={}; ALL_STATUSES.forEach(s=>m[s]=0); return m; }

// GET /api/tickets/admin/stats
async function getAdminStats(req,res) {
  try {
    const { from, to, group } = req.query;
    const where=[], params=[];
    if (group) { where.push("group_name=?"); params.push(group); }
    if (from)  { where.push("DATE(submitted_at)>=?"); params.push(from); }
    if (to)    { where.push("DATE(submitted_at)<=?"); params.push(to); }
    const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const [rows]=await pool.execute(
      `SELECT status,group_name,resolution_days,submitted_at,resolved_on,ind_as,assigned_to,escalation_target FROM tickets ${clause}`, params
    );

    const byStatus=emptyStatusMap();
    const byGroup={}, resGrp={};
    (await getGroupNames()).forEach(g=>{ byGroup[g]=emptyStatusMap(); resGrp[g]={totalDays:0,count:0}; });
    const byMonth={}, indAsMap={}, leader={};
    let total=0, allDays=0, allDaysCount=0;

    rows.forEach(r=>{
      total++;
      const s = ALL_STATUSES.includes(r.status) ? r.status : "Pending";
      const g = r.group_name||"Unknown";
      if (!byGroup[g]) byGroup[g]=emptyStatusMap();
      byGroup[g][s]=(byGroup[g][s]||0)+1; byStatus[s]=(byStatus[s]||0)+1;
      const days=parseInt(r.resolution_days);
      const hasDays = !isNaN(days)&&days>0;
      // Fall back to computing hours directly from timestamps when resolution_days is null.
      // This ensures By Avg Time always has real data even if resolution_days was never set.
      let resHours = null;
      if (hasDays) {
        resHours = days * 24;
      } else if (r.status==="Resolved" && r.resolved_on && r.submitted_at) {
        const h = hoursBetween(r.submitted_at, r.resolved_on);
        if (h!=null && h>0) resHours = h;
      }
      if (hasDays) { if (!resGrp[g]) resGrp[g]={totalDays:0,count:0}; resGrp[g].totalDays+=days; resGrp[g].count++; allDays+=days; allDaysCount++; }
      if (r.submitted_at) { const d=new Date(r.submitted_at); if (!isNaN(d)) { const mk=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`; byMonth[mk]=(byMonth[mk]||0)+1; } }
      if (r.ind_as) {
        if (!indAsMap[r.ind_as]) indAsMap[r.ind_as]={ indAs:r.ind_as, count:0, statusCounts:emptyStatusMap(), totalDays:0, daysCount:0 };
        indAsMap[r.ind_as].count++;
        indAsMap[r.ind_as].statusCounts[s]=(indAsMap[r.ind_as].statusCounts[s]||0)+1;
        if (hasDays) { indAsMap[r.ind_as].totalDays+=days; indAsMap[r.ind_as].daysCount++; }
      }
      const a=(r.assigned_to||"").trim();
      if (a&&!["Admin","CoEFA","PD-MSME","Headquarters"].includes(a)) {
        if (!leader[a]) leader[a]={name:a,group:g,handled:0,resolved:0,totalDays:0,daysCount:0};
        leader[a].handled++;
        if (s==="Resolved") { leader[a].resolved++; if (resHours!=null) { leader[a].totalDays+=resHours; leader[a].daysCount++; } }
      }
    });

    const avgByGroup={};
    Object.keys(resGrp).forEach(g=>{ avgByGroup[g]=resGrp[g].count>0?Math.round((resGrp[g].totalDays/resGrp[g].count)*10)/10:0; });
    const avgOverall = allDaysCount>0?Math.round((allDays/allDaysCount)*10)/10:0;
    const resolutionRate = total>0?Math.round((byStatus.Resolved/total)*1000)/10:0;
    const byMonthArr = Object.keys(byMonth).sort().slice(-12).map(k=>({month:k,count:byMonth[k]}));
    const topIndAs = Object.values(indAsMap)
      .map(x=>({
        indAs:x.indAs, count:x.count, statusCounts:x.statusCounts,
        avgDays: x.daysCount>0 ? Math.round((x.totalDays/x.daysCount)*10)/10 : null,
      }))
      .sort((a,b)=>b.count-a.count).slice(0,15);
    const leaderboard = Object.values(leader)
      .map(m=>({
        name:m.name, group:m.group, handled:m.handled, resolved:m.resolved,
        avgResolutionHours: m.daysCount>0 ? Math.round(m.totalDays/m.daysCount) : null,
      }))
      .sort((a,b)=>b.resolved-a.resolved||b.handled-a.handled)
      .slice(0,40);
    res.json({ total, byStatus, byGroup, avgByGroup, avgOverall, resolutionRate, byMonth:byMonthArr, topIndAs, leaderboard, statuses:ALL_STATUSES });
  } catch(err) { console.error("getAdminStats:",err.message); res.status(500).json({error:"Failed"}); }
}

// GET /api/tickets/admin/office-analytics
// Queries per office, resolution rate, avg resolution days, breakdown by group and status.
async function getOfficeAnalytics(req,res) {
  const {isAdmin,role}=req.user;
  const roleDef = isAdmin ? null : await getRole(role);
  if (!isAdmin && !roleDef?.view_all_tickets)
    return res.status(403).json({error:"Access restricted"});
  const {from,to,group}=req.query;
  try {
    const where=[], params=[];
    if (group) { where.push("group_name=?"); params.push(group); }
    if (from)  { where.push("DATE(submitted_at)>=?"); params.push(from); }
    if (to)    { where.push("DATE(submitted_at)<=?"); params.push(to); }
    const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const [rows]=await pool.execute(
      `SELECT office_name, office_other, status, group_name, resolution_days FROM tickets ${clause}`, params
    );
    const officeMap={};
    rows.forEach(r=>{
      // Use office_other if office_name is "Other"
      const rawOffice = (r.office_name||"").trim();
      const office = rawOffice === "Other" && r.office_other
        ? `Other: ${r.office_other.trim()}`
        : rawOffice || "Not Specified";
      if (!officeMap[office]) officeMap[office]={
        office, total:0, resolved:0, pending:0, escalated:0, meeting:0,
        statusCounts:emptyStatusMap(), groups:{}, totalDays:0, daysCount:0,
      };
      const o=officeMap[office];
      o.total++;
      const s = ALL_STATUSES.includes(r.status) ? r.status : "Pending";
      o.statusCounts[s]=(o.statusCounts[s]||0)+1;
      if (s==="Resolved") o.resolved++;
      else if (s==="Pending") o.pending++;
      else if (s.startsWith("Escalated")) o.escalated++;
      else if (s==="Meeting Scheduled") o.meeting++;
      const g=r.group_name||"Unknown";
      o.groups[g]=(o.groups[g]||0)+1;
      const d=parseInt(r.resolution_days);
      if (!isNaN(d)&&d>0) { o.totalDays+=d; o.daysCount++; }
    });
    const result = Object.values(officeMap)
      .map(o=>({
        office:o.office, total:o.total, resolved:o.resolved, pending:o.pending,
        escalated:o.escalated, meeting:o.meeting,
        resolutionRate: o.total>0?Math.round(o.resolved/o.total*1000)/10:0,
        avgDays: o.daysCount>0?Math.round(o.totalDays/o.daysCount*10)/10:null,
        statusCounts:o.statusCounts,
        topGroup: Object.entries(o.groups).sort((a,b)=>b[1]-a[1])[0]?.[0]||"",
        groups: o.groups,
      }))
      .sort((a,b)=>b.total-a.total);
    res.json({ offices:result, total:rows.length });
  } catch(err) { console.error("getOfficeAnalytics:",err.message); res.status(500).json({error:"Failed"}); }
}

// GET /api/tickets/admin/journey-funnel
// Stage-by-stage counts and average hours for the Journey of Query graph:
// how many tickets reached each lifecycle stage, and how long each stage took.
async function getJourneyFunnel(req,res) {
  const {isAdmin,group,role}=req.user;
  const {from,to,grp:groupFilter}=req.query;
  try {
    const roleDef = isAdmin ? null : await getRole(role);
    const where=[], params=[];
    if (!isAdmin && !roleDef?.view_all_tickets) { where.push("t.group_name=?"); params.push(group); }
    else if (groupFilter) { where.push("t.group_name=?"); params.push(groupFilter); }
    if (from) { where.push("DATE(t.submitted_at)>=?"); params.push(from); }
    if (to)   { where.push("DATE(t.submitted_at)<=?"); params.push(to); }
    const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const [tickets]=await pool.execute(
      `SELECT t.id, t.submitted_at, t.first_viewed_at, t.resolved_on, t.status
       FROM tickets t ${clause} LIMIT 1000`, params
    );
    const ticketIds = tickets.map(t=>t.id);
    let eventsMap = {};
    if (ticketIds.length) {
      const [evts]=await pool.execute(
        `SELECT * FROM ticket_timeline WHERE ticket_id IN (${ticketIds.map(()=>"?").join(",")}) ORDER BY event_at ASC`, ticketIds
      );
      evts.forEach(e=>{ if (!eventsMap[e.ticket_id]) eventsMap[e.ticket_id]=[]; eventsMap[e.ticket_id].push(e); });
    }

    const stageHours = { toFirstView:[], toGroupAssign:[], toMemberAssign:[], toResolution:[] };
    const stageCounts = { submitted:0, viewed:0, groupAssigned:0, memberAssigned:0, resolved:0 };
    const byMonth = {};

    tickets.forEach(t=>{
      stageCounts.submitted++;
      const events = eventsMap[t.id]||[];
      const firstGroupAssign = events.find(e=>e.event_type==="group_assigned");
      const firstMemberAssign = events.find(e=>e.event_type==="member_assigned");
      const resolvedEvt = events.find(e=>e.event_type==="resolved");
      const submitted = t.submitted_at, firstViewed = t.first_viewed_at;
      const firstGroupAt = firstGroupAssign ? firstGroupAssign.event_at : null;
      const firstMemberAt = firstMemberAssign ? firstMemberAssign.event_at : null;
      const resolvedAt = t.resolved_on ? new Date(t.resolved_on) : (resolvedEvt ? resolvedEvt.event_at : null);

      if (firstViewed) { stageCounts.viewed++; const h=hoursBetween(submitted,firstViewed); if (h!=null) stageHours.toFirstView.push(h); }
      if (firstGroupAt) { stageCounts.groupAssigned++; const h=hoursBetween(submitted,firstGroupAt); if (h!=null) stageHours.toGroupAssign.push(h); }
      if (firstMemberAt) { stageCounts.memberAssigned++; const h=hoursBetween(submitted,firstMemberAt); if (h!=null) stageHours.toMemberAssign.push(h); }
      if (resolvedAt) {
        stageCounts.resolved++;
        const h=hoursBetween(submitted,resolvedAt);
        if (h!=null) {
          stageHours.toResolution.push(h);
          const md = new Date(submitted);
          if (!isNaN(md)) {
            const mk = `${md.getFullYear()}-${String(md.getMonth()+1).padStart(2,"0")}`;
            if (!byMonth[mk]) byMonth[mk]={ totalHours:0, count:0 };
            byMonth[mk].totalHours+=h; byMonth[mk].count++;
          }
        }
      }
    });

    function avg(arr) { return arr.length ? Math.round((arr.reduce((a,b)=>a+b,0)/arr.length)*10)/10 : null; }

    const funnel = [
      { stage:"Submitted",       count:stageCounts.submitted },
      { stage:"First Viewed",    count:stageCounts.viewed },
      { stage:"Group Assigned",  count:stageCounts.groupAssigned },
      { stage:"Member Assigned", count:stageCounts.memberAssigned },
      { stage:"Resolved",        count:stageCounts.resolved },
    ];
    const stageDurations = [
      { stage:"Submit to First View",    avgHours:avg(stageHours.toFirstView) },
      { stage:"Submit to Group Assign",  avgHours:avg(stageHours.toGroupAssign) },
      { stage:"Submit to Member Assign", avgHours:avg(stageHours.toMemberAssign) },
      { stage:"Submit to Resolved",      avgHours:avg(stageHours.toResolution) },
    ];
    const monthlyTrend = Object.keys(byMonth).sort().slice(-12).map(k=>({
      month:k, avgHours: Math.round((byMonth[k].totalHours/byMonth[k].count)*10)/10, count: byMonth[k].count,
    }));
    res.json({ funnel, stageDurations, monthlyTrend, totalTickets:tickets.length });
  } catch(err) { console.error("getJourneyFunnel:",err.message); res.status(500).json({error:"Failed"}); }
}

// GET /api/tickets/admin/timelapse
async function getTimelapse(req,res) {
  const {isAdmin,group,role}=req.user;
  const {from,to,grp:groupFilter}=req.query;
  try {
    const roleDef = isAdmin ? null : await getRole(role);
    const where=[], params=[];
    if (!isAdmin && !roleDef?.view_all_tickets) { where.push("t.group_name=?"); params.push(group); }
    else if (groupFilter) { where.push("t.group_name=?"); params.push(groupFilter); }
    if (from) { where.push("DATE(t.submitted_at)>=?"); params.push(from); }
    if (to)   { where.push("DATE(t.submitted_at)<=?"); params.push(to); }
    const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const [tickets]=await pool.execute(
      `SELECT t.id, t.ticket_number, t.name, t.ind_as, t.group_name, t.status,
              t.submitted_at, t.first_viewed_at, t.first_viewed_by,
              t.last_updated_on, t.assigned_to, t.resolved_on,
              t.escalation_target, t.escalation_reason, t.resolution_days
       FROM tickets t ${clause} ORDER BY t.submitted_at DESC LIMIT 500`, params
    );
    const ticketIds = tickets.map(t=>t.id);
    let eventsMap = {};
    if (ticketIds.length) {
      const [evts]=await pool.execute(
        `SELECT * FROM ticket_timeline WHERE ticket_id IN (${ticketIds.map(()=>"?").join(",")}) ORDER BY event_at ASC`, ticketIds
      );
      evts.forEach(e=>{ if (!eventsMap[e.ticket_id]) eventsMap[e.ticket_id]=[]; eventsMap[e.ticket_id].push(e); });
    }
    const result = tickets.map(t=>{
      const events = eventsMap[t.id]||[];
      const firstGroupAssign = events.find(e=>e.event_type==="group_assigned");
      const firstMemberAssign = events.find(e=>e.event_type==="member_assigned");
      const resolvedEvt = events.find(e=>e.event_type==="resolved");
      const submitted = t.submitted_at, firstViewed = t.first_viewed_at;
      const firstGroupAt = firstGroupAssign ? firstGroupAssign.event_at : null;
      const firstMemberAt = firstMemberAssign ? firstMemberAssign.event_at : null;
      const resolvedAt = t.resolved_on ? new Date(t.resolved_on) : (resolvedEvt ? resolvedEvt.event_at : null);
      return {
        id:t.id, ticketNumber:t.ticket_number, name:t.name, indAS:t.ind_as, group:t.group_name, status:t.status,
        assignedTo:t.assigned_to, escalationTarget:t.escalation_target, escalationReason:t.escalation_reason,
        submittedAt:submitted, firstViewedAt:firstViewed, firstViewedBy:t.first_viewed_by,
        firstGroupAssignedAt:firstGroupAt, firstGroupAssignedBy:firstGroupAssign?firstGroupAssign.actor_name:null,
        firstMemberAssignedAt:firstMemberAt, firstMemberAssignedBy:firstMemberAssign?firstMemberAssign.actor_name:null,
        resolvedAt, resolutionDays:t.resolution_days,
        hoursToFirstView:   hoursBetween(submitted, firstViewed),
        hoursToGroupAssign: hoursBetween(submitted, firstGroupAt),
        hoursToMemberAssign:hoursBetween(submitted, firstMemberAt),
        hoursGroupToMember: hoursBetween(firstGroupAt, firstMemberAt),
        hoursToResolution:  hoursBetween(submitted, resolvedAt),
        events: events.map(e=>({eventType:e.event_type,eventLabel:e.event_label,from:e.from_value,to:e.to_value,actorName:e.actor_name,actorRole:e.actor_role,notes:e.notes,eventAt:e.event_at})),
      };
    });
    res.json(result);
  } catch(err) { console.error("getTimelapse:",err.message); res.status(500).json({error:"Failed"}); }
}

// GET /api/tickets/admin/group-analytics
async function getGroupAnalytics(req,res) {
  const {isAdmin,role}=req.user;
  const roleDef = isAdmin ? null : await getRole(role);
  if (!isAdmin && !roleDef?.view_all_tickets) return res.status(403).json({error:"Access restricted"});
  const {from,to,group:groupFilter}=req.query;
  try {
    const where=[], params=[];
    if (groupFilter) { where.push("t.group_name=?"); params.push(groupFilter); }
    if (from) { where.push("DATE(t.submitted_at)>=?"); params.push(from); }
    if (to)   { where.push("DATE(t.submitted_at)<=?"); params.push(to); }
    const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const [rows]=await pool.execute(
      `SELECT t.group_name, t.status, t.ind_as, t.assigned_to,
              t.submitted_at, t.first_viewed_at, t.resolved_on, t.resolution_days, t.escalation_target
       FROM tickets t ${clause}`, params
    );
    const grpMap={};
    (await getGroupNames()).forEach(g=>{ grpMap[g]={group:g,total:0,pending:0,resolved:0,escalated:0,meeting:0,totalResHours:0,resCount:0,members:{}}; });
    rows.forEach(r=>{
      const g=r.group_name||"Unknown";
      if (!grpMap[g]) grpMap[g]={group:g,total:0,pending:0,resolved:0,escalated:0,meeting:0,totalResHours:0,resCount:0,members:{}};
      grpMap[g].total++;
      if (r.status==="Resolved") grpMap[g].resolved++;
      else if (r.status==="Pending") grpMap[g].pending++;
      else if ((r.status||"").startsWith("Escalated")) grpMap[g].escalated++;
      else if (r.status==="Meeting Scheduled") grpMap[g].meeting++;
      const days=parseInt(r.resolution_days);
      const hasDays = !isNaN(days)&&days>0;
      if (hasDays) { grpMap[g].totalResHours+=days*8; grpMap[g].resCount++; }
      const member=(r.assigned_to||"").trim();
      if (member&&!["Admin","CoEFA","PD-MSME","Headquarters"].includes(member)) {
        if (!grpMap[g].members[member]) grpMap[g].members[member]={
          name:member, handled:0, resolved:0, pending:0, escalated:0, meeting:0, totalHours:0, resolvedCount:0,
        };
        const mm = grpMap[g].members[member];
        mm.handled++;
        if (r.status==="Resolved") { mm.resolved++; if (hasDays) { mm.totalHours+=days*8; mm.resolvedCount++; } }
        else if (r.status==="Pending") mm.pending++;
        else if ((r.status||"").startsWith("Escalated")) mm.escalated++;
        else if (r.status==="Meeting Scheduled") mm.meeting++;
      }
    });
    const result = Object.values(grpMap).map(g=>({
      group:g.group, total:g.total, pending:g.pending, resolved:g.resolved, escalated:g.escalated, meeting:g.meeting,
      avgResolutionHours:g.resCount>0?Math.round(g.totalResHours/g.resCount):null,
      members:Object.values(g.members).map(m=>({
        name:m.name, handled:m.handled, resolved:m.resolved, pending:m.pending, escalated:m.escalated, meeting:m.meeting,
        avgResolutionHours:m.resolvedCount>0?Math.round(m.totalHours/m.resolvedCount):null,
      })).sort((a,b)=>b.resolved-a.resolved),
    }));
    res.json(result);
  } catch(err) { console.error("getGroupAnalytics:",err.message); res.status(500).json({error:"Failed"}); }
}

async function getGroupMembers(req,res) {
  const {group}=req.params;
  try {
    const [rows]=await pool.execute(
      `SELECT u.full_name FROM users u
       JOIN roles r ON r.role_key = u.role
       WHERE u.group_name=? AND r.is_admin=0 AND u.is_active=1
       ORDER BY u.full_name`,[group]
    );
    res.json(rows.map(r=>r.full_name));
  } catch(err) { res.status(500).json({error:"Failed"}); }
}

// GET /api/tickets/meetings -- scheduled meetings for the user's scope
async function getMeetings(req,res) {
  const { group, role } = req.user;
  try {
    const roleDef = await getRole(role);
    let q = "SELECT * FROM tickets WHERE status='Meeting Scheduled'";
    const p = [];
    // See every meeting only if the role is allowed (Super Admin controllable) or can edit all.
    const seeAll = roleDef?.see_all_meetings || roleDef?.edit_all_tickets;
    if (!seeAll) {
      // Own scope: meetings on tickets in my group, or escalated to my group.
      q += " AND (group_name=? OR escalated_to_group=?)"; p.push(group || "", group || "");
    }
    q += " ORDER BY meeting_date ASC, meeting_time_slot ASC";
    const [rows] = await pool.execute(q,p);
    res.json(rows.map(rowToTicket));
  } catch(err) { console.error("getMeetings:",err.message); res.status(500).json({error:"Failed"}); }
}

module.exports = { getTickets, updateTicket, getAdminStats, getGroupMembers, reassignGroup,
  markViewed, getTicketTimeline, getTimelapse, getGroupAnalytics, getEscalatedTickets, getMeetings,
  getJourneyFunnel, reopenTicket, getOfficeAnalytics, getMyActions, getEscalationTargets,
  listReopenRequests, acceptReopenRequest, rejectReopenRequest, listActionableReopenRequests };
