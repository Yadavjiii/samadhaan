// Public query submission, driven by the admin-configurable form_fields table.

const jwt = require("jsonwebtoken");
const fs = require("fs");
const { pool } = require("../config/db");
const { nextTicketNumber, resolveGroup } = require("../utils/ticketNumber");
const { sendQueryAck, sendNewQueryAlert, sendFormOtpEmail } = require("../utils/queryMailer");
const { sendReopenRequestEmail } = require("../utils/mailer");
const { logEvent, getTimeline } = require("../utils/timeline");
const { notifyGroup, notifyTarget, notifyRoles } = require("../utils/notify");
const { issueOtp, verifyOtp } = require("../utils/otp");

// Timeline events that are internal-only and must never be shown to a querist.
const PRIVATE_TIMELINE_EVENTS = new Set(["discussion_added"]);
// Finished states a querist is allowed to request a reopen for.
const REOPENABLE_STATUSES = ["Resolved", "Not Relevant"];

// Build a public, querist-safe journey from the raw timeline.
// Shows the status/journey (labels, transitions, who handled it, when) but strips
// internal-only notes (escalation reasons, reopen reasons) and drops discussion events.
// Escalation steps are genericised so internal team routing / officer / reason is not leaked.
function publicTimeline(events) {
  return (events || [])
    .filter(e => !PRIVATE_TIMELINE_EVENTS.has(e.event_type))
    .map(e => {
      if (e.event_type === "escalated") {
        return {
          event_type: "escalated",
          event_label: "Escalated for specialist review",
          from_value: "", to_value: "", actor_name: "", event_at: e.event_at,
        };
      }
      return {
        event_type:  e.event_type,
        event_label: e.event_label || "",
        from_value:  e.from_value || "",
        to_value:    e.to_value || "",
        actor_name:  e.actor_name || "",
        event_at:    e.event_at,
      };
    });
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_RE = /^\d{10}$/;

async function submitQuery(req, res) {
  const b = req.body || {};
  try {
    const [fields] = await pool.execute(
      "SELECT * FROM form_fields WHERE is_active=1 ORDER BY sort_order, id"
    );

    const core = {};   // real tickets column -> value
    const extra = {};  // custom question label -> value
    const missing = [];

    for (const f of fields) {
      if (f.field_type === "heading") continue;          // display only, no answer
      if (f.field_type === "file") {
        if (f.column_name) {
          const docs = (req.files || []).map(x => `/uploads/${x.filename}`).join(", ");
          core[f.column_name] = docs || null;
        }
        continue;
      }
      // office-select: treat same as select but also capture office_other
      const val = (b[f.field_key] ?? "").toString().trim();
      if (f.is_required && !val) missing.push(f.label);
      if (f.column_name) core[f.column_name] = val || null;
      else if (val) extra[f.label] = val;
    }

    // Handle office_other (filled when "Other" is selected for office)
    const officeOther = (b["office_other"] || "").toString().trim();
    if (officeOther) core["office_other"] = officeOther;

    if (missing.length)
      return res.status(400).json({ error: "Please fill all required fields", fields: missing });

    const emailVal  = (core["email"] || "").trim();
    const mobileVal = (core["mobile_number"] || "").trim();

    if (mobileVal && !MOBILE_RE.test(mobileVal))
      return res.status(400).json({ error: "Mobile number must be exactly 10 digits." });

    // Require proof the querist verified this exact email via OTP earlier in the form.
    if (emailVal) {
      const verifiedToken = (b.verifiedToken || "").trim();
      if (!verifiedToken)
        return res.status(400).json({ error: "Please verify your email address before submitting the query." });
      let payload;
      try { payload = jwt.verify(verifiedToken, process.env.JWT_SECRET); }
      catch { return res.status(400).json({ error: "Email verification has expired. Please verify your email again." }); }
      if (payload.purpose !== "email_verified" || (payload.email || "").toLowerCase() !== emailVal.toLowerCase())
        return res.status(400).json({ error: "Email verification does not match. Please verify your email again." });
    }

    const indAS = core["ind_as"] || "";

    const conn = await pool.getConnection();
    let ticket, group;
    try {
      await conn.beginTransaction();
      group  = await resolveGroup(conn, indAS);
      ticket = await nextTicketNumber(conn, group);

      const cols = Object.keys(core);
      const extraJson = Object.keys(extra).length ? JSON.stringify(extra) : null;

      const insertCols   = ["ticket_number", "submitted_at", "group_name", "status", ...cols];
      const placeholders = ["?", "NOW()", "?", "?", ...cols.map(() => "?")];
      const values       = [ticket, group, "Pending", ...cols.map(c => core[c])];
      if (extraJson !== null) { insertCols.push("extra_answers"); placeholders.push("?"); values.push(extraJson); }

      await conn.execute(
        `INSERT INTO tickets (${insertCols.join(",")}) VALUES (${placeholders.join(",")})`,
        values
      );
      await conn.commit();
    } catch (err) {
      await conn.rollback().catch(() => {});
      throw err;
    } finally {
      conn.release();
    }

    const email = core["email"] || "";
    const name  = core["name"]  || "";
    const query = core["query_text"] || "";

    const [members] = await pool.execute(
      "SELECT email FROM users WHERE group_name=? AND role IN ('member','coefa') AND is_active=1 AND email IS NOT NULL",
      [group]
    );
    sendQueryAck({ email, name, ticket, indAS, query }).catch(e => console.error("ack mail:", e.message));
    sendNewQueryAlert({ emails: members.map(m => m.email), ticket, name, group, indAS, query })
      .catch(e => console.error("alert mail:", e.message));

    // Log submission event in timeline
    const [newT] = await pool.execute("SELECT id FROM tickets WHERE ticket_number=?", [ticket]);
    if (newT.length) {
      await logEvent({ ticketId: newT[0].id, ticketNumber: ticket, eventType: "submitted",
        eventLabel: "Query Submitted", toValue: group, actorName: name || "Querist", actorRole: "querist" });
      await logEvent({ ticketId: newT[0].id, ticketNumber: ticket, eventType: "group_assigned",
        eventLabel: `Auto-assigned to ${group}`, toValue: group, actorName: "System", actorRole: "system" });

      // In-app notification to every official of the selected group.
      notifyGroup(group, {
        type: "new_query",
        title: `New query in ${group}`,
        body: `${name || "A querist"} raised ${ticket}: ${(query || "").slice(0, 90)}`,
        ticketId: newT[0].id, ticketNumber: ticket,
      }).catch(e => console.error("notify new_query:", e.message));
    }
    res.json({ success: true, ticketNumber: ticket, group });
  } catch (err) {
    console.error("submitQuery:", err.message);
    res.status(500).json({ error: "Could not submit query. Please try again." });
  }
}

async function trackQuery(req, res) {
  const ticket = (req.query.ticket || "").trim();
  const email  = (req.query.email || "").trim();
  if (!ticket || !email) return res.status(400).json({ error: "Ticket number and email are required" });
  try {
    const [rows] = await pool.execute(
      `SELECT id, ticket_number, status, ind_as, group_name, submitted_at, meeting_date,
              meeting_time_slot, resolved_on, final_solution, solution_documents, escalation_target, email
         FROM tickets WHERE ticket_number=?`,
      [ticket]
    );
    if (!rows.length)
      return res.status(404).json({ error: "No query found with this ticket number. Please check and try again." });

    const row = rows[0];
    if ((row.email || "").toLowerCase() !== email.toLowerCase())
      return res.status(404).json({ error: "This email does not match our records for that ticket number." });

    const ticketId = row.id;
    const isResolved = row.status === "Resolved";

    // Public journey (internal notes stripped, discussion events removed).
    let timeline = [];
    try { timeline = publicTimeline(await getTimeline(ticketId)); }
    catch (e) { console.error("trackQuery timeline:", e.message); }

    // Most recent reopen request raised by THIS querist for THIS ticket, so the
    // tracker can show "under review" / "not accepted (reason)" states.
    let reopenRequest = null;
    try {
      const [rr] = await pool.execute(
        `SELECT status, decision_reason, created_at, decided_at
           FROM ticket_reopen_requests
          WHERE ticket_id=? AND LOWER(requested_by_email)=LOWER(?)
          ORDER BY id DESC LIMIT 1`,
        [ticketId, email]
      );
      if (rr.length) reopenRequest = {
        status: rr[0].status,
        decisionReason: rr[0].decision_reason || "",
        createdAt: rr[0].created_at,
        decidedAt: rr[0].decided_at,
      };
    } catch (e) { /* table may not exist until migration runs; ignore */ }

    const reopenPending = !!(reopenRequest && reopenRequest.status === "pending");
    const canRequestReopen = REOPENABLE_STATUSES.includes(row.status) && !reopenPending;

    res.json({
      ticket_number:     row.ticket_number,
      status:            row.status,
      ind_as:            row.ind_as,
      group_name:        row.group_name,
      submitted_at:      row.submitted_at,
      meeting_date:      row.meeting_date,
      meeting_time_slot: row.meeting_time_slot,
      resolved_on:       row.resolved_on,
      final_solution:    isResolved ? (row.final_solution || "") : "",
      solution_documents: isResolved ? (() => {
        try { const a = JSON.parse(row.solution_documents || "[]"); return Array.isArray(a) ? a : []; }
        catch { return []; }
      })() : [],
      timeline,
      reopen_request:    reopenRequest,
      reopen_pending:    reopenPending,
      can_request_reopen: canRequestReopen,
    });
  } catch (err) { console.error("trackQuery:", err.message); res.status(500).json({ error: "Lookup failed" }); }
}

// POST /api/queries/:ticketNumber/reopen  (public, ticket+email gated, rate-limited)
// A querist asks to reopen a finished query. The ticket STAYS in its resolved state;
// a request row is logged and the resolving group is notified to Accept or Reject.
async function submitReopenRequest(req, res) {
  const ticketNumber = (req.params.ticketNumber || "").trim();
  const email  = (req.body.email  || "").trim();
  const reason = (req.body.reason || "").trim();

  // Files already saved to disk by multer at this point; helper to clean up on any failure.
  const savedFiles = req.files || [];
  const cleanup = () => savedFiles.forEach(f => { try { fs.unlinkSync(f.path); } catch {} });

  if (!ticketNumber || !email) { cleanup(); return res.status(400).json({ error: "Ticket number and email are required." }); }
  if (!reason) { cleanup(); return res.status(400).json({ error: "Please enter a reason for reopening." }); }

  try {
    const [rows] = await pool.execute(
      "SELECT id, ticket_number, name, email, status, group_name, escalation_target FROM tickets WHERE ticket_number=?",
      [ticketNumber]
    );
    if (!rows.length) { cleanup(); return res.status(404).json({ error: "No query found with this ticket number." }); }
    const t = rows[0];

    if ((t.email || "").toLowerCase() !== email.toLowerCase()) {
      cleanup(); return res.status(404).json({ error: "This email does not match our records for that ticket number." });
    }
    if (!REOPENABLE_STATUSES.includes(t.status)) {
      cleanup(); return res.status(400).json({ error: "Only resolved queries can be reopened." });
    }

    // Block duplicates: one pending request at a time.
    const [pend] = await pool.execute(
      "SELECT id FROM ticket_reopen_requests WHERE ticket_id=? AND status='pending' LIMIT 1",
      [t.id]
    );
    if (pend.length) {
      cleanup();
      return res.status(409).json({ error: "A reopen request for this query is already under review." });
    }

    const docs = savedFiles.map(f => `/uploads/reopen/${f.filename}`).join(", ");
    // "Who resolved it": the escalation target if it was escalated, else the base group.
    const resolver = t.escalation_target || t.group_name || "";

    await pool.execute(
      `INSERT INTO ticket_reopen_requests
        (ticket_id, ticket_number, requested_by_email, requested_by_name, reason, documents, resolver_group, status)
       VALUES (?,?,?,?,?,?,?,'pending')`,
      [t.id, t.ticket_number, email, t.name || "Querist", reason, docs || null, resolver || null]
    );
    await pool.execute("UPDATE tickets SET reopen_requested=1 WHERE id=?", [t.id]);

    await logEvent({
      ticketId: t.id, ticketNumber: t.ticket_number, eventType: "reopen_requested",
      eventLabel: "Reopen requested by querist", actorName: t.name || "Querist",
      actorRole: "querist", notes: reason,
    });

    // Notify the resolving group (same recipient logic as escalation routing).
    let recipientEmails = [];
    try {
      if (resolver === "Admin") {
        const [recs] = await pool.execute(
          "SELECT email FROM users WHERE role IN ('admin','super_admin') AND is_active=1 AND email IS NOT NULL"
        );
        recipientEmails = recs.map(r => r.email).filter(Boolean);
      } else if (resolver) {
        const [recs] = await pool.execute(
          "SELECT email FROM users WHERE group_name=? AND is_active=1 AND email IS NOT NULL", [resolver]
        );
        recipientEmails = recs.map(r => r.email).filter(Boolean);
      }
    } catch (e) { console.error("reopen recipients:", e.message); }

    console.log(`[SAMADHANAM reopen] request on ${t.ticket_number}, resolver=${resolver}, recipients=${recipientEmails.join(",") || "none"}`);
    await sendReopenRequestEmail({
      recipientEmails, ticket: t.ticket_number, name: t.name || "Querist",
      group: resolver, reason, docCount: savedFiles.length,
    }).catch(e => console.error("reopenRequestMail:", e.message));

    // In-app notification to whoever resolves reopen requests for this group.
    notifyTarget(resolver, {
      type: "reopen_request",
      title: `Reopen requested: ${t.ticket_number}`,
      body: `${t.name || "Querist"} asked to reopen this query. Reason: ${(reason || "").slice(0, 90)}`,
      ticketId: t.id, ticketNumber: t.ticket_number,
    }).catch(e => console.error("notify reopen_request:", e.message));

    res.json({ success: true });
  } catch (err) {
    cleanup();
    console.error("submitReopenRequest:", err.message);
    res.status(500).json({ error: "Could not submit your reopen request. Please try again." });
  }
}

// --- Query-form email verification (any email domain accepted, no login involved) ---

async function sendFormEmailOtp(req, res) {
  const email = (req.body.email || "").trim().toLowerCase();
  if (!email || !EMAIL_RE.test(email))
    return res.status(400).json({ error: "Please enter a valid email address." });
  try {
    const otp = await issueOtp("form_email", email);
    await sendFormOtpEmail({ email, otp });
    res.json({ success: true });
  } catch (err) {
    if (err.code === "COOLDOWN") return res.status(429).json({ error: err.message });
    console.error("sendFormEmailOtp:", err.message);
    res.status(500).json({ error: "Could not send OTP. Please try again." });
  }
}

// Resend is the same as send; the cooldown check inside issueOtp() prevents spam.
async function resendFormEmailOtp(req, res) {
  return sendFormEmailOtp(req, res);
}

async function verifyFormEmailOtp(req, res) {
  const email = (req.body.email || "").trim().toLowerCase();
  const otp   = (req.body.otp   || "").trim();
  if (!email || !otp) return res.status(400).json({ error: "Email and OTP are required." });

  const result = await verifyOtp("form_email", email, otp);
  if (!result.ok) return res.status(400).json({ error: result.error });

  // Short-lived proof of verification the frontend attaches at final submit time.
  const verifiedToken = jwt.sign(
    { email, purpose: "email_verified" },
    process.env.JWT_SECRET,
    { expiresIn: "90m" }
  );
  res.json({ success: true, verifiedToken });
}

module.exports = { submitQuery, trackQuery, sendFormEmailOtp, verifyFormEmailOtp, resendFormEmailOtp, submitReopenRequest };
