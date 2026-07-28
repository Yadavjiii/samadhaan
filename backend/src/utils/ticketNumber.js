// Generates the next ticket number per group, e.g. SMD-G3-0011.
// The group code is derived from the group's position (sort_order) in the `groups`
// table, so it stays short and stable even though group names are long descriptive
// titles ("Recruitment, Promotion, Postings & Transfers", etc.).

const PREFIX = "SMD";

async function groupCode(conn, group) {
  try {
    const [rows] = await conn.execute(
      "SELECT sort_order FROM `groups` WHERE name = ? LIMIT 1", [group || ""]
    );
    if (rows.length && rows[0].sort_order) return "G" + rows[0].sort_order;
  } catch (_) { /* fall through */ }
  return "GEN";
}

async function nextTicketNumber(conn, group) {
  const code   = await groupCode(conn, group);
  const prefix = `${PREFIX}-${code}-`;
  const [rows] = await conn.execute(
    "SELECT ticket_number FROM tickets WHERE ticket_number LIKE ?",
    [prefix + "%"]
  );
  let max = 0;
  for (const r of rows) {
    const n = parseInt(r.ticket_number.slice(prefix.length), 10);
    if (!isNaN(n) && n > max) max = n;
  }
  return prefix + String(max + 1).padStart(4, "0");
}

// The querist now picks the destination group directly on the form, so the selected
// value IS the group, as long as it matches a live, active group. If it somehow does
// not match (blank, stale, or an escalation-only group), fall back to the last active
// group, which is the "Miscellaneous / Others" catch-all.
async function resolveGroup(conn, selected) {
  const value = (selected || "").trim();
  if (value) {
    const [m] = await conn.execute(
      "SELECT name FROM `groups` WHERE name = ? AND is_active = 1 AND name <> 'Higher Officials' LIMIT 1",
      [value]
    );
    if (m.length) return m[0].name;
  }
  const [fallback] = await conn.execute(
    "SELECT name FROM `groups` WHERE is_active = 1 AND name <> 'Higher Officials' ORDER BY sort_order DESC, id DESC LIMIT 1"
  );
  return fallback.length ? fallback[0].name : "Miscellaneous / Others";
}

module.exports = { nextTicketNumber, resolveGroup };
