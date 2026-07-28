// timeline.js — append events to ticket_timeline table.
// Called from ticketController on every meaningful action.

const { pool } = require("../config/db");

/**
 * logEvent({ ticketId, ticketNumber, eventType, eventLabel, fromValue, toValue, actorName, actorRole, notes })
 * eventType: submitted|viewed|group_assigned|member_assigned|status_changed|escalated|discussion_added|solution_added|resolved
 */
async function logEvent({ ticketId, ticketNumber, eventType, eventLabel, fromValue, toValue, actorName, actorRole, notes }) {
  try {
    await pool.execute(
      `INSERT INTO ticket_timeline
        (ticket_id, ticket_number, event_type, event_label, from_value, to_value, actor_name, actor_role, notes)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [ticketId, ticketNumber || null, eventType, eventLabel || null,
       fromValue || null, toValue || null, actorName || null, actorRole || null, notes || null]
    );
  } catch (err) {
    console.error("[timeline] logEvent failed:", err.message);
  }
}

/**
 * getTimeline(ticketId) — returns all events for a ticket, oldest first.
 */
async function getTimeline(ticketId) {
  const [rows] = await pool.execute(
    "SELECT * FROM ticket_timeline WHERE ticket_id=? ORDER BY event_at ASC",
    [ticketId]
  );
  return rows;
}

/**
 * hoursBetween(a, b) — float hours between two Date-parseable values. Returns null if either is falsy.
 */
function hoursBetween(a, b) {
  if (!a || !b) return null;
  const da = new Date(a), db = new Date(b);
  if (isNaN(da) || isNaN(db)) return null;
  return Math.round(Math.abs(db - da) / 36000) / 100; // rounded to 2dp
}

module.exports = { logEvent, getTimeline, hoursBetween };
