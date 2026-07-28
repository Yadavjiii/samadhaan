// ExcelJS helpers shared by the report controller. Brand colours match the
// app (brown #4A2C0A header, gold accent). No DB access here.

const ExcelJS = require("exceljs");

const BROWN = "FF4A2C0A";
const GOLD  = "FFF5C518";
const CREAM = "FFF5F0E8";

// Full column map for a ticket export. `k` is the DB column name.
const TICKET_COLUMNS = [
  { h: "Ticket No",        k: "ticket_number",        w: 16 },
  { h: "Submitted On",     k: "submitted_at",         w: 18 },
  { h: "Status",           k: "status",               w: 18 },
  { h: "Group",            k: "group_name",           w: 12 },
  { h: "Assigned To",      k: "assigned_to",          w: 20 },
  { h: "Group / Category",  k: "ind_as",               w: 14 },
  { h: "Name",             k: "name",                 w: 20 },
  { h: "Designation",      k: "designation",          w: 18 },
  { h: "Office",           k: "office_name",          w: 26 },
  { h: "Company",          k: "company_name",         w: 24 },
  { h: "Year",             k: "year_of_accounts",     w: 10 },
  { h: "Mobile",           k: "mobile_number",        w: 14 },
  { h: "Alt Mobile",       k: "alternate_mobile",     w: 14 },
  { h: "Email",            k: "email",                w: 26 },
  { h: "Wing",             k: "select_wing",          w: 18 },
  { h: "Query",            k: "query_text",           w: 45, wrap: true },
  { h: "Additional Points",k: "additional_points",    w: 30, wrap: true },
  { h: "Mode",             k: "mode_of_solution",     w: 14 },
  { h: "Remarks",          k: "remarks",              w: 30, wrap: true },
  { h: "Consultation Date",k: "consultation_date",    w: 16 },
  { h: "Slot",             k: "slot",                 w: 14 },
  { h: "Meeting Date",     k: "meeting_date",         w: 14 },
  { h: "Meeting Slot",     k: "meeting_time_slot",    w: 22 },
  { h: "Discussion",       k: "discussion_box",       w: 30, wrap: true },
  { h: "Final Solution",   k: "final_solution",       w: 45, wrap: true },
  { h: "Resolved On",      k: "resolved_on",          w: 14 },
  { h: "Resolution Days",  k: "resolution_days",      w: 14 },
  { h: "Last Updated On",  k: "last_updated_on",      w: 18 },
  { h: "Last Updated By",  k: "last_updated_by",      w: 18 },
];

function styleHeaderRow(row) {
  row.eachCell(cell => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BROWN } };
    cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    cell.border = { bottom: { style: "thin", color: { argb: GOLD } } };
  });
  row.height = 22;
}

function titleBlock(ws, lines) {
  // lines: array of [label, value] or single strings for headings
  const titleRow = ws.addRow([lines[0]]);
  titleRow.font = { bold: true, size: 14, color: { argb: BROWN } };
  ws.addRow([]);
}

// Build a worksheet of ticket rows from raw DB rows.
function addTicketSheet(wb, name, rows) {
  const ws = wb.addWorksheet(name, { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = TICKET_COLUMNS.map(c => ({ header: c.h, key: c.k, width: c.w }));
  styleHeaderRow(ws.getRow(1));
  rows.forEach(r => {
    const obj = {};
    TICKET_COLUMNS.forEach(c => { obj[c.k] = r[c.k] == null ? "" : r[c.k]; });
    const added = ws.addRow(obj);
    added.alignment = { vertical: "top", wrapText: true };
    added.font = { size: 10 };
  });
  if (rows.length) ws.autoFilter = { from: "A1", to: { row: 1, column: TICKET_COLUMNS.length } };
  return ws;
}

// A vertical "label : value" summary block.
function addSummarySheet(wb, name, title, subtitle, pairs) {
  const ws = wb.addWorksheet(name);
  ws.columns = [{ width: 32 }, { width: 28 }];
  const t = ws.addRow([title]);
  t.font = { bold: true, size: 15, color: { argb: BROWN } };
  if (subtitle) {
    const s = ws.addRow([subtitle]);
    s.font = { italic: true, size: 10, color: { argb: "FF7A5C3A" } };
  }
  ws.addRow([]);
  pairs.forEach(([label, value]) => {
    const row = ws.addRow([label, value]);
    row.getCell(1).font = { bold: true, size: 11, color: { argb: "FF3A2010" } };
    row.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: CREAM } };
    row.getCell(2).font = { size: 11 };
  });
  return ws;
}

// A generic table sheet from {columns:[{h,k,w}], rows:[obj]}.
function addTableSheet(wb, name, columns, rows) {
  const ws = wb.addWorksheet(name, { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = columns.map(c => ({ header: c.h, key: c.k, width: c.w || 16 }));
  styleHeaderRow(ws.getRow(1));
  rows.forEach(r => {
    const added = ws.addRow(r);
    added.font = { size: 10 };
    added.alignment = { vertical: "top", wrapText: true };
  });
  if (rows.length) ws.autoFilter = { from: "A1", to: { row: 1, column: columns.length } };
  return ws;
}

async function sendWorkbook(res, wb, filename) {
  res.setHeader("Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.setHeader("Access-Control-Expose-Headers", "Content-Disposition");
  await wb.xlsx.write(res);
  res.end();
}

module.exports = {
  ExcelJS, TICKET_COLUMNS,
  addTicketSheet, addSummarySheet, addTableSheet, sendWorkbook,
};
