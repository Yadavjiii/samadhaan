// Pure aggregation helpers for performance reports. No DB / no I/O so they
// can be unit tested directly. A ticket "belongs" to a member when its
// assigned_to equals that member's full_name.

const STATUSES = ["Pending", "Meeting Scheduled", "Escalated to Admin", "Escalated to CoEFA", "Escalated to Higher Officials", "Resolved"];

function monthKey(val) {
  if (!val) return "";
  const d = new Date(val);
  if (isNaN(d)) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

// Stats for ONE handler (by exact assigned_to name match).
function computeMemberStats(tickets, fullName) {
  const mine = tickets.filter(t => (t.assigned_to || "") === fullName);
  const out = {
    name: fullName,
    handled: mine.length,
    pending: 0,
    meeting: 0,
    escalated: 0,
    resolved: 0,
    avgResolutionDays: 0,
    resolutionRate: 0,
    byMonth: {},
  };
  let totalDays = 0, daysCount = 0;
  mine.forEach(t => {
    const s = t.status || "Pending";
    if (s === "Pending") out.pending++;
    else if (s === "Meeting Scheduled") out.meeting++;
    else if (s.startsWith("Escalated")) out.escalated++;
    else if (s === "Resolved") out.resolved++;
    const days = parseInt(t.resolution_days);
    if (s === "Resolved" && !isNaN(days) && days > 0) { totalDays += days; daysCount++; }
    const mk = monthKey(t.submitted_at);
    if (mk) out.byMonth[mk] = (out.byMonth[mk] || 0) + 1;
  });
  out.avgResolutionDays = daysCount ? Math.round((totalDays / daysCount) * 10) / 10 : 0;
  out.resolutionRate = out.handled ? Math.round((out.resolved / out.handled) * 1000) / 10 : 0; // %
  return out;
}

// Tickets a member resolved (for the detail sheet).
function resolvedByMember(tickets, fullName) {
  return tickets
    .filter(t => (t.assigned_to || "") === fullName && (t.status || "") === "Resolved");
}

// Ranked stats for a list of members [{full_name, group_name, role}].
function computeAllMembersStats(tickets, members) {
  const rows = members.map(m => ({
    group: m.group_name || "",
    role: m.role || "member",
    ...computeMemberStats(tickets, m.full_name),
  }));
  rows.sort((a, b) =>
    b.resolved - a.resolved || b.handled - a.handled || a.name.localeCompare(b.name)
  );
  return rows;
}

// Stats from timeline events (captures coefa/hq who act on tickets via discussion/assignment/status)
function computeActorStats(tickets, timelineRows, actorName) {
  // Timeline events where this person was the actor
  const myEvents = timelineRows.filter(e => (e.actor_name||"") === actorName);
  const myTicketIds = [...new Set(myEvents.map(e=>e.ticket_id))];
  const myTickets = tickets.filter(t => myTicketIds.includes(t.id) || (t.assigned_to||""===actorName));
  const handled = myTickets.length;
  const resolved = myTickets.filter(t=>t.status==="Resolved").length;
  const pending  = myTickets.filter(t=>t.status==="Pending").length;
  const escalated= myTickets.filter(t=>(t.status||"").startsWith("Escalated")).length;
  const meeting  = myTickets.filter(t=>t.status==="Meeting Scheduled").length;
  let totalDays=0, daysCount=0;
  myTickets.forEach(t=>{ const d=parseInt(t.resolution_days); if(!isNaN(d)&&d>0){totalDays+=d;daysCount++;} });
  return {
    name: actorName, handled, pending, meeting, escalated, resolved,
    avgResolutionDays: daysCount?Math.round((totalDays/daysCount)*10)/10:0,
    resolutionRate: handled?Math.round((resolved/handled)*1000)/10:0,
  };
}

module.exports = { STATUSES, monthKey, computeMemberStats, resolvedByMember, computeAllMembersStats, computeActorStats };
