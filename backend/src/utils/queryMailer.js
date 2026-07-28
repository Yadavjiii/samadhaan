// Emails for the public query flow: acknowledgement to querist + alert to the group.

const nodemailer = require("nodemailer");
require("dotenv").config();
const { getSetting } = require("./settings");
const { escapeHtml: esc } = require("./htmlEscape");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_PASS },
});

// --- SAMADHANAM mail routing ----------------------------------------------
// Querist emails (form verification OTP, acknowledgement, resolution, meeting
// invite, reopen decision) ALWAYS go to the real address the querist entered on
// the form. They are never overridden.
//
// Staff / official emails (group officials, higher officials, DGs) and staff login
// OTPs are not yet officially registered, so during this phase they are all funneled
// to one working inbox: coefadesk@gmail.com. To go live with real official addresses
// later, set STAFF_MAIL_OVERRIDE="" (empty) in .env and staff mail falls back to the
// per-group / per-user real addresses (or the Site Settings test address).
const STAFF_MAIL_OVERRIDE = (process.env.STAFF_MAIL_OVERRIDE ?? "coefadesk@gmail.com").trim();
// ---------------------------------------------------------------------------

// Staff-email test redirect is editable at Manage -> Site Settings
// (default preserved from the original hardcoded value).

const shell = (title, body) => `
  <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #e0e0e0;border-radius:8px;">
    <h2 style="color:#4a2c0a;">SAMADHANAM — CAG Help Desk Portal</h2>
    <p style="color:#666;font-size:13px;">${title}</p>
    <hr style="border:none;border-top:1px solid #eee;margin:16px 0;">
    ${body}
    <p style="color:#888;font-size:12px;margin-top:16px;">SAMADHANAM Support Team · CAG Help Desk Portal</p>
  </div>`;

async function sendQueryAck({ email, name, ticket, indAS, query }) {
  if (!email) return;
  name = esc(name); indAS = esc(indAS); query = esc(query);
  const body = `
    <p>Dear <strong>${name || "Querist"}</strong>,</p>
    <p>Your query has been received and registered. Our team will get back to you.</p>
    <table style="width:100%;border-collapse:collapse;margin:16px 0;">
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;width:40%;">Ticket No</td><td style="padding:10px;border:1px solid #eee;"><strong>${ticket}</strong></td></tr>
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;">Group / Category</td><td style="padding:10px;border:1px solid #eee;">${indAS || "—"}</td></tr>
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;">Your Query</td><td style="padding:10px;border:1px solid #eee;">${(query || "").slice(0, 500)}</td></tr>
    </table>
    <p>Please keep your ticket number safe to track the status.</p>`;
  await transporter.sendMail({
    from: `"SAMADHANAM Support" <${process.env.GMAIL_USER}>`,
    to: email, subject: `SAMADHANAM: Query Registered — ${ticket}`, html: shell("Query Acknowledgement", body),
  });
}

async function sendNewQueryAlert({ emails, ticket, name, group, indAS, query }) {
  name = esc(name); group = esc(group); indAS = esc(indAS); query = esc(query);
  const list = (emails || []).filter(Boolean);
  const recipient = STAFF_MAIL_OVERRIDE || (await getSetting("test_staff_email", "")) || list.join(",");
  if (!recipient) return;
  const body = `
    <p>A new query has been assigned to <strong>${group}</strong>.</p>
    <table style="width:100%;border-collapse:collapse;margin:16px 0;">
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;width:40%;">Ticket No</td><td style="padding:10px;border:1px solid #eee;">${ticket}</td></tr>
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;">Raised By</td><td style="padding:10px;border:1px solid #eee;">${name || "—"}</td></tr>
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;">Group / Category</td><td style="padding:10px;border:1px solid #eee;">${indAS || "—"}</td></tr>
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;">Query</td><td style="padding:10px;border:1px solid #eee;">${(query || "").slice(0, 500)}</td></tr>
    </table>
    <p>Please log in to SAMADHANAM to review and action this query.</p>`;
  console.log(`[SAMADHANAM mail] new-query alert: attempting send to ${recipient} (ticket ${ticket})`);
  await transporter.sendMail({
    from: `"SAMADHANAM Support" <${process.env.GMAIL_USER}>`,
    to: recipient, subject: `SAMADHANAM: New Query Assigned — ${ticket}`, html: shell("New Query Notification", body),
  });
  console.log(`[SAMADHANAM mail] new-query alert: Gmail accepted for ${recipient} (ticket ${ticket})`);
}

// Sent to the querist's own email while filling out the query form, to verify they
// have access to that inbox. Real address, no TEST_STAFF_EMAIL redirect (matches the
// existing querist-facing emails like sendQueryAck).
async function sendFormOtpEmail({ email, otp }) {
  if (!email) return;
  const body = `
    <p>Use the OTP below to verify your email address on the SAMADHANAM query form.</p>
    <div style="text-align:center;margin:20px 0;">
      <span style="display:inline-block;font-size:28px;font-weight:800;letter-spacing:6px;color:#4a2c0a;background:#f5f5f5;padding:12px 24px;border-radius:8px;">${otp}</span>
    </div>
    <p>This OTP is valid for 10 minutes. Do not share it with anyone.</p>`;
  await transporter.sendMail({
    from: `"SAMADHANAM Support" <${process.env.GMAIL_USER}>`,
    to: email, subject: "SAMADHANAM: Email Verification OTP", html: shell("Email Verification", body),
  });
}

module.exports = { sendQueryAck, sendNewQueryAlert, sendFormOtpEmail };
