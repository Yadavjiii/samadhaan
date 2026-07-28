// Reporting layer: query-report Excel export (role scoped) and performance
// reports for members (self) and for Admin / Super Admin (all members).
// Mounted at /api/reports with authMiddleware. Per-route role checks here.

const { pool } = require("../config/db");
const { computeMemberStats, resolvedByMember, computeAllMembersStats } = require("../utils/perf");
const { ExcelJS, addTicketSheet, addSummarySheet, addTableSheet, sendWorkbook } = require("../utils/exporter");
const { getRole } = require("../utils/permissions");

const STAMP = () => new Date().toISOString().slice(0, 10);

// Build a role-scoped WHERE clause + params from query filters.
async function buildFilter(req) {
  const { isAdmin, group, role } = req.user;
  const { status, group: gFilter, from, to, q } = req.query;
  const where = [];
  const params = [];

  const roleDef = isAdmin ? null : await getRole(role);
  const isFullScope = isAdmin || !!roleDef?.view_all_tickets || !!roleDef?.view_all_reports;
  if (!isFullScope) {                   // plain group members: locked to own group
    where.push("group_name = ?"); params.push(group);
  } else if (gFilter) {                 // full-scope roles may filter by a group
    where.push("group_name = ?"); params.push(gFilter);
  }
  if (status) { where.push("status = ?"); params.push(status); }
  if (from)   { where.push("DATE(submitted_at) >= ?"); params.push(from); }
  if (to)     { where.push("DATE(submitted_at) <= ?"); params.push(to); }
  if (q) {
    where.push("(ticket_number LIKE ? OR name LIKE ? OR company_name LIKE ? OR ind_as LIKE ? OR query_text LIKE ?)");
    const like = `%${q}%`;
    params.push(like, like, like, like, like);
  }
  return { clause: where.length ? `WHERE ${where.join(" AND ")}` : "", params };
}

// GET /api/reports/tickets.xlsx  — anyone (scoped); filters supported.
async function exportTickets(req, res) {
  try {
    const { clause, params } = await buildFilter(req);
    const [rows] = await pool.execute(
      `SELECT * FROM tickets ${clause} ORDER BY submitted_at DESC`, params
    );
    const wb = new ExcelJS.Workbook();
    wb.creator = "SAMADHANAM";
    addTicketSheet(wb, "Query Report", rows);
    const roleDef = req.user.isAdmin ? null : await getRole(req.user.role);
    const isFullScope = req.user.isAdmin || !!roleDef?.view_all_tickets;
    addSummarySheet(wb, "Summary", "SAMADHANAM Query Report",
      `${isFullScope ? "All groups" : req.user.group} · generated ${STAMP()}`, [
        ["Total queries", rows.length],
        ["Pending",   rows.filter(r => r.status === "Pending").length],
        ["Meeting Scheduled", rows.filter(r => r.status === "Meeting Scheduled").length],
        ["Escalated to Admin", rows.filter(r => r.status === "Escalated to Admin").length],
        ["Resolved",  rows.filter(r => r.status === "Resolved").length],
      ]);
    await sendWorkbook(res, wb, `SAMADHANAM_Query_Report_${STAMP()}.xlsx`);
  } catch (e) { console.error("exportTickets:", e.message); res.status(500).json({ error: "Export failed" }); }
}

// ---- member self performance ----
async function loadMyTickets(req) {
  // tickets in the member's group (so unassigned ones are visible too)
  const [rows] = await pool.execute(
    "SELECT * FROM tickets WHERE group_name = ? ORDER BY submitted_at DESC",
    [req.user.group]
  );
  return rows;
}

// GET /api/reports/my-performance  (json)
async function myPerformance(req, res) {
  try {
    const rows = await loadMyTickets(req);
    const stats = computeMemberStats(rows, req.user.name);
    res.json({ name: req.user.name, group: req.user.group, ...stats });
  } catch (e) { console.error("myPerformance:", e.message); res.status(500).json({ error: "Failed" }); }
}

// GET /api/reports/my-performance.xlsx
async function myPerformanceXlsx(req, res) {
  try {
    const rows = await loadMyTickets(req);
    const name = req.user.name;
    const stats = computeMemberStats(rows, name);
    const resolved = resolvedByMember(rows, name);
    const assigned = rows.filter(r => (r.assigned_to || "") === name);

    const wb = new ExcelJS.Workbook();
    wb.creator = "SAMADHANAM";
    addSummarySheet(wb, "Summary", "My Performance Report",
      `${name} · ${req.user.group} · generated ${STAMP()}`, [
        ["Queries handled (assigned to me)", stats.handled],
        ["Resolved", stats.resolved],
        ["Pending", stats.pending],
        ["Meeting Scheduled", stats.meeting],
        ["Escalated to Admin", stats.escalated],
        ["Resolution rate", `${stats.resolutionRate}%`],
        ["Avg resolution days", stats.avgResolutionDays],
      ]);

    const detailCols = [
      { h: "Ticket No", k: "ticket_number", w: 16 },
      { h: "Group / Category", k: "ind_as", w: 12 },
      { h: "Company", k: "company_name", w: 24 },
      { h: "Submitted On", k: "submitted_at", w: 18 },
      { h: "Resolved On", k: "resolved_on", w: 14 },
      { h: "Resolution Days", k: "resolution_days", w: 14 },
      { h: "Final Solution", k: "final_solution", w: 50 },
    ];
    addTableSheet(wb, "Resolved Queries", detailCols, resolved);
    addTicketSheet(wb, "All My Assigned", assigned);

    const safe = name.replace(/[^a-z0-9]+/gi, "_");
    await sendWorkbook(res, wb, `SAMADHANAM_Performance_${safe}_${STAMP()}.xlsx`);
  } catch (e) { console.error("myPerformanceXlsx:", e.message); res.status(500).json({ error: "Export failed" }); }
}

// ---- all members performance (admin / super admin) ----
async function loadMembersAndTickets(groupFilter) {
  // Everyone except Super Admin can appear in performance reports (members, Higher
  // Officials, DGs) so All Performance can be scoped to any group or person.
  let sql = "SELECT full_name, group_name, role FROM users WHERE role <> 'super_admin' AND is_active=1";
  const p = [];
  if (groupFilter) { sql += " AND group_name = ?"; p.push(groupFilter); }
  const [members] = await pool.execute(sql, p);
  const [tickets] = await pool.execute("SELECT * FROM tickets");
  return { members, tickets };
}

// GET /api/reports/my-group-performance (json) -- anyone: their own group's report
// (aggregate + member breakdown). Group members see their group and their own row.
async function myGroupPerformance(req, res) {
  try {
    const g = req.user.group;
    if (!g) return res.json({ group: "", members: [], totals: { total:0, resolved:0, pending:0 } });
    const [members] = await pool.execute(
      "SELECT full_name, group_name, role FROM users WHERE group_name = ? AND is_active=1", [g]
    );
    const [tickets] = await pool.execute(
      "SELECT * FROM tickets WHERE group_name = ? OR escalated_to_group = ?", [g, g]
    );
    res.json({
      group: g,
      members: computeAllMembersStats(tickets, members),
      totals: {
        total: tickets.length,
        resolved: tickets.filter(t => t.status === "Resolved").length,
        pending: tickets.filter(t => t.status === "Pending").length,
      },
    });
  } catch (e) { console.error("myGroupPerformance:", e.message); res.status(500).json({ error: "Failed" }); }
}

// GET /api/reports/my-group-performance.xlsx -- anyone: their own group as a workbook
async function myGroupPerformanceXlsx(req, res) {
  try {
    const g = req.user.group || "";
    const [members] = await pool.execute(
      "SELECT full_name, group_name, role FROM users WHERE group_name = ? AND is_active=1", [g]
    );
    const [tickets] = await pool.execute(
      "SELECT * FROM tickets WHERE group_name = ? OR escalated_to_group = ?", [g, g]
    );
    const ranked = computeAllMembersStats(tickets, members);
    const wb = new ExcelJS.Workbook(); wb.creator = "SAMADHANAM";
    addSummarySheet(wb, "Summary", "Group Performance", `${g} · generated ${STAMP()}`, [
      ["Group", g],
      ["Members", ranked.length],
      ["Total queries", tickets.length],
      ["Resolved", tickets.filter(t => t.status === "Resolved").length],
      ["Pending", tickets.filter(t => t.status === "Pending").length],
    ]);
    addTableSheet(wb, "Member Ranking", RANK_COLS, ranked);
    const safe = g.replace(/[^a-z0-9]+/gi, "_");
    await sendWorkbook(res, wb, `SAMADHANAM_Group_${safe}_${STAMP()}.xlsx`);
  } catch (e) { console.error("myGroupPerformanceXlsx:", e.message); res.status(500).json({ error: "Export failed" }); }
}

// GET /api/reports/members-performance  (json, all-reports scope) -- optional ?group=
async function membersPerformance(req, res) {
  try {
    const { members, tickets } = await loadMembersAndTickets(req.query.group);
    res.json(computeAllMembersStats(tickets, members));
  } catch (e) { console.error("membersPerformance:", e.message); res.status(500).json({ error: "Failed" }); }
}

const RANK_COLS = [
  { h: "Member", k: "name", w: 22 },
  { h: "Group", k: "group", w: 12 },
  { h: "Handled", k: "handled", w: 10 },
  { h: "Resolved", k: "resolved", w: 10 },
  { h: "Pending", k: "pending", w: 10 },
  { h: "Meeting", k: "meeting", w: 10 },
  { h: "Escalated", k: "escalated", w: 10 },
  { h: "Resolution %", k: "resolutionRate", w: 13 },
  { h: "Avg Days", k: "avgResolutionDays", w: 10 },
];

// GET /api/reports/members-performance.xlsx  (admin)
async function membersPerformanceXlsx(req, res) {
  try {
    const { members, tickets } = await loadMembersAndTickets(req.query.group);
    const ranked = computeAllMembersStats(tickets, members);
    const wb = new ExcelJS.Workbook();
    wb.creator = "SAMADHANAM";
    addSummarySheet(wb, "Summary", "All Members Performance",
      `generated ${STAMP()}`, [
        ["Members reported", ranked.length],
        ["Total queries", tickets.length],
        ["Total resolved", tickets.filter(t => t.status === "Resolved").length],
        ["Total pending", tickets.filter(t => t.status === "Pending").length],
      ]);
    addTableSheet(wb, "Member Ranking", RANK_COLS, ranked);
    await sendWorkbook(res, wb, `SAMADHANAM_All_Members_Performance_${STAMP()}.xlsx`);
  } catch (e) { console.error("membersPerformanceXlsx:", e.message); res.status(500).json({ error: "Export failed" }); }
}

// GET /api/reports/member/:name/performance.xlsx  (admin) — drill into one member
async function memberPerformanceXlsx(req, res) {
  try {
    const name = req.params.name;
    const [tickets] = await pool.execute("SELECT * FROM tickets");
    const stats = computeMemberStats(tickets, name);
    const resolved = resolvedByMember(tickets, name);
    const assigned = tickets.filter(t => (t.assigned_to || "") === name);

    const wb = new ExcelJS.Workbook();
    wb.creator = "SAMADHANAM";
    addSummarySheet(wb, "Summary", "Member Performance Report",
      `${name} · generated ${STAMP()}`, [
        ["Queries handled", stats.handled],
        ["Resolved", stats.resolved],
        ["Pending", stats.pending],
        ["Meeting Scheduled", stats.meeting],
        ["Escalated to Admin", stats.escalated],
        ["Resolution rate", `${stats.resolutionRate}%`],
        ["Avg resolution days", stats.avgResolutionDays],
      ]);
    const detailCols = [
      { h: "Ticket No", k: "ticket_number", w: 16 },
      { h: "Group / Category", k: "ind_as", w: 12 },
      { h: "Company", k: "company_name", w: 24 },
      { h: "Submitted On", k: "submitted_at", w: 18 },
      { h: "Resolved On", k: "resolved_on", w: 14 },
      { h: "Resolution Days", k: "resolution_days", w: 14 },
      { h: "Final Solution", k: "final_solution", w: 50 },
    ];
    addTableSheet(wb, "Resolved Queries", detailCols, resolved);
    addTicketSheet(wb, "All Assigned", assigned);

    const safe = name.replace(/[^a-z0-9]+/gi, "_");
    await sendWorkbook(res, wb, `SAMADHANAM_Performance_${safe}_${STAMP()}.xlsx`);
  } catch (e) { console.error("memberPerformanceXlsx:", e.message); res.status(500).json({ error: "Export failed" }); }
}

// GET /api/reports/dashboard.xlsx  (admin) — full dashboard as a workbook
async function dashboardXlsx(req, res) {
  try {
    const { clause, params } = await buildFilter(req);
    const [rows] = await pool.execute(`SELECT * FROM tickets ${clause}`, params);

    const STK = ["Pending", "Meeting Scheduled", "Escalated to Admin", "Resolved"];
    const byStatus = { Pending: 0, "Meeting Scheduled": 0, "Escalated to Admin": 0, Resolved: 0 };
    const groups = {}, byMonth = {}, indAs = {}, leader = {};
    let allDays = 0, dCount = 0;
    rows.forEach(r => {
      const s = byStatus[r.status] !== undefined ? r.status : "Pending";
      byStatus[s]++;
      const g = r.group_name || "Unknown";
      if (!groups[g]) groups[g] = { group: g, Pending: 0, "Meeting Scheduled": 0, "Escalated to Admin": 0, Resolved: 0, totalDays: 0, resCount: 0 };
      groups[g][s]++;
      const days = parseInt(r.resolution_days);
      if (s === "Resolved" && !isNaN(days) && days > 0) { groups[g].totalDays += days; groups[g].resCount++; allDays += days; dCount++; }
      if (r.submitted_at) { const d = new Date(r.submitted_at); if (!isNaN(d)) { const mk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; byMonth[mk] = (byMonth[mk] || 0) + 1; } }
      if (r.ind_as) indAs[r.ind_as] = (indAs[r.ind_as] || 0) + 1;
      const a = (r.assigned_to || "").trim();
      if (a && a !== "Admin") { if (!leader[a]) leader[a] = { name: a, handled: 0, resolved: 0 }; leader[a].handled++; if (s === "Resolved") leader[a].resolved++; }
    });
    const total = rows.length;
    const resolutionRate = total ? Math.round((byStatus.Resolved / total) * 1000) / 10 : 0;
    const avgOverall = dCount ? Math.round((allDays / dCount) * 10) / 10 : 0;

    const wb = new ExcelJS.Workbook();
    wb.creator = "SAMADHANAM";
    addSummarySheet(wb, "Overview", "SAMADHANAM Dashboard",
      `${req.query.group || "All groups"} · generated ${STAMP()}`, [
        ["Total queries", total],
        ["Pending", byStatus.Pending],
        ["Meeting Scheduled", byStatus["Meeting Scheduled"]],
        ["Escalated to Admin", byStatus["Escalated to Admin"]],
        ["Resolved", byStatus.Resolved],
        ["Resolution rate", `${resolutionRate}%`],
        ["Avg resolution days", avgOverall],
      ]);

    const groupRows = Object.values(groups).map(g => ({
      group: g.group, pending: g.Pending, meeting: g["Meeting Scheduled"],
      escalated: g["Escalated to Admin"], resolved: g.Resolved,
      total: g.Pending + g["Meeting Scheduled"] + g["Escalated to Admin"] + g.Resolved,
      avgDays: g.resCount ? Math.round((g.totalDays / g.resCount) * 10) / 10 : 0,
    })).sort((a, b) => b.total - a.total);
    addTableSheet(wb, "By Group", [
      { h: "Group", k: "group", w: 14 }, { h: "Total", k: "total", w: 10 },
      { h: "Pending", k: "pending", w: 10 }, { h: "Meeting", k: "meeting", w: 10 },
      { h: "Escalated", k: "escalated", w: 10 }, { h: "Resolved", k: "resolved", w: 10 },
      { h: "Avg Days", k: "avgDays", w: 10 },
    ], groupRows);

    addTableSheet(wb, "By Month", [{ h: "Month", k: "month", w: 14 }, { h: "Queries", k: "count", w: 12 }],
      Object.keys(byMonth).sort().map(k => ({ month: k, count: byMonth[k] })));

    addTableSheet(wb, "By Category", [{ h: "Group / Category", k: "indAs", w: 16 }, { h: "Queries", k: "count", w: 12 }],
      Object.entries(indAs).map(([indAs, count]) => ({ indAs, count })).sort((a, b) => b.count - a.count));

    addTableSheet(wb, "Member Leaderboard", [
      { h: "Member", k: "name", w: 24 }, { h: "Handled", k: "handled", w: 10 }, { h: "Resolved", k: "resolved", w: 10 },
    ], Object.values(leader).sort((a, b) => b.resolved - a.resolved || b.handled - a.handled));

    await sendWorkbook(res, wb, `SAMADHANAM_Dashboard_${STAMP()}.xlsx`);
  } catch (e) { console.error("dashboardXlsx:", e.message); res.status(500).json({ error: "Export failed" }); }
}

module.exports = {
  exportTickets,
  myPerformance, myPerformanceXlsx,
  myGroupPerformance, myGroupPerformanceXlsx,
  membersPerformance, membersPerformanceXlsx, memberPerformanceXlsx,
  dashboardXlsx,
};
