const nodemailer  = require("nodemailer");
const { getSetting } = require("./settings");
const { escapeHtml: esc } = require("./htmlEscape");
require("dotenv").config();

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_PASS },
});

// --- SAMADHANAM mail routing ----------------------------------------------
// Querist emails (meeting invite, resolution, not-relevant, reopen decision) ALWAYS
// go to the real address the querist entered on the form. They are never overridden.
//
// Staff / official emails (group officials, higher officials, DGs), escalations,
// assignments and staff login OTPs are not yet officially registered, so during this
// phase they are all funneled to one working inbox: coefadesk@gmail.com. To go live
// with real official addresses later, set STAFF_MAIL_OVERRIDE="" (empty) in .env and
// staff mail falls back to the per-group / per-user real addresses (or the Site
// Settings test / admin address).
const STAFF_MAIL_OVERRIDE = (process.env.STAFF_MAIL_OVERRIDE ?? "coefadesk@gmail.com").trim();
// ---------------------------------------------------------------------------

// Staff-email test redirect and admin fallback address are editable at
// Manage -> Site Settings (defaults preserved from the original hardcoded values).

async function sendMeetingEmail({ email, name, ticket, teamsLink, group, meetingSlot, meetingDate }) {
  name = esc(name); group = esc(group); meetingSlot = esc(meetingSlot); meetingDate = esc(meetingDate);
  const subject = `SAMADHANAM: Meeting Scheduled for Ticket ${ticket}`;
  const html = `
  <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #e0e0e0;border-radius:8px;">
    <h2 style="color:#4a2c0a;">SAMADHANAM — CAG Help Desk Portal</h2>
    <p style="color:#666;font-size:13px;">Meeting Scheduled Notification</p>
    <hr style="border:none;border-top:1px solid #eee;margin:16px 0;">
    <p>Dear <strong>${name}</strong>,</p>
    <p>Your query has been reviewed and a consultation meeting has been scheduled.</p>
    <table style="width:100%;border-collapse:collapse;margin:16px 0;">
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;width:40%;">Ticket No</td><td style="padding:10px;border:1px solid #eee;">${ticket}</td></tr>
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;">Assigned Group</td><td style="padding:10px;border:1px solid #eee;">${group}</td></tr>
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;">Meeting Date</td><td style="padding:10px;border:1px solid #eee;"><strong>${meetingDate || "—"}</strong></td></tr>
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;">Meeting Time</td><td style="padding:10px;border:1px solid #eee;"><strong>${meetingSlot || "—"}</strong></td></tr>
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;">Meeting Link</td><td style="padding:10px;border:1px solid #eee;"><a href="${teamsLink}">${teamsLink}</a></td></tr>
    </table>
    <p>Please join the meeting at the scheduled time.</p>
    <p style="color:#888;font-size:12px;">SAMADHANAM Support Team · CAG Help Desk Portal</p>
  </div>`;
  await transporter.sendMail({
    from: `"SAMADHANAM Support" <${process.env.GMAIL_USER}>`,
    to: email, subject, html,
  });
}

// Resolution email now includes the final solution text for the querist
async function sendResolutionEmail({ email, name, ticket, query, modeOfSolution, finalSolution, attachments }) {
  name = esc(name); query = esc(query); modeOfSolution = esc(modeOfSolution); finalSolution = esc(finalSolution);
  const subject = `SAMADHANAM: Query Resolved — Ticket ${ticket}`;
  const docList = Array.isArray(attachments) ? attachments.filter(Boolean) : [];
  const html = `
  <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #e0e0e0;border-radius:8px;">
    <h2 style="color:#4a2c0a;">SAMADHANAM — CAG Help Desk Portal</h2>
    <p style="color:#666;font-size:13px;">Query Resolution Notification</p>
    <hr style="border:none;border-top:1px solid #eee;margin:16px 0;">
    <p>Dear <strong>${name}</strong>,</p>
    <p>Your query has been reviewed and resolved by our team. Please find the resolution details below.</p>
    <table style="width:100%;border-collapse:collapse;margin:16px 0;">
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;width:40%;">Ticket No</td><td style="padding:10px;border:1px solid #eee;">${ticket}</td></tr>
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;">Query</td><td style="padding:10px;border:1px solid #eee;">${query}</td></tr>
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;">Closed Via</td><td style="padding:10px;border:1px solid #eee;"><strong style="color:#2e7d32;">${modeOfSolution}</strong></td></tr>
    </table>
    ${finalSolution ? `
    <div style="background:#e8f5e9;border-left:4px solid #2e7d32;padding:16px;border-radius:4px;margin:16px 0;">
      <div style="font-weight:700;color:#1b5e20;margin-bottom:8px;">Final Solution / Resolution</div>
      <div style="font-size:14px;color:#1a3320;line-height:1.7;white-space:pre-wrap;">${finalSolution}</div>
    </div>` : ""}
    ${docList.length ? `
    <div style="background:#fff8e1;border-left:4px solid #C1922B;padding:14px 16px;border-radius:4px;margin:16px 0;">
      <div style="font-weight:700;color:#8a6d1a;margin-bottom:6px;">Attached Document${docList.length > 1 ? "s" : ""}</div>
      <div style="font-size:13px;color:#5b4a12;">${docList.map(d => esc(d.filename)).join("<br>")}</div>
      <div style="font-size:12px;color:#888;margin-top:6px;">The resolution document${docList.length > 1 ? "s are" : " is"} attached to this email, and also available on the Query Tracker.</div>
    </div>` : ""}
    <div style="background:#e8f5e9;border-left:4px solid #2e7d32;padding:12px 16px;border-radius:4px;">
      <strong>Your query has been closed. Thank you for using SAMADHANAM.</strong>
    </div>
    <p style="color:#888;font-size:12px;">SAMADHANAM Support Team · CAG Help Desk Portal</p>
  </div>`;
  await transporter.sendMail({
    from: `"SAMADHANAM Support" <${process.env.GMAIL_USER}>`,
    to: email, subject, html,
    ...(docList.length ? { attachments: docList } : {}),
  });
}

// Escalation email -- supports Admin, CoEFA, and Headquarters targets
async function sendEscalationEmail({ ticket, name, group, query, escalationTarget, escalationReason, recipientEmails }) {
  name = esc(name); group = esc(group); query = esc(query); escalationReason = esc(escalationReason);
  const target = esc(escalationTarget || "Admin");
  const subject = `SAMADHANAM: Ticket Escalated to ${target} — ${ticket}`;
  const html = `
  <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #e0e0e0;border-radius:8px;">
    <h2 style="color:#4a2c0a;">SAMADHANAM — CAG Help Desk Portal</h2>
    <p style="color:#666;font-size:13px;">Escalation Notification</p>
    <hr style="border:none;border-top:1px solid #eee;margin:16px 0;">
    <p>A ticket has been <strong style="color:#e65100;">escalated to ${target}</strong> and requires your attention.</p>
    <table style="width:100%;border-collapse:collapse;margin:16px 0;">
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;width:40%;">Ticket No</td><td style="padding:10px;border:1px solid #eee;">${ticket}</td></tr>
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;">Raised By</td><td style="padding:10px;border:1px solid #eee;">${name}</td></tr>
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;">Escalated By Group</td><td style="padding:10px;border:1px solid #eee;"><strong>${group}</strong></td></tr>
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;">Escalated To</td><td style="padding:10px;border:1px solid #eee;"><strong style="color:#e65100;">${target}</strong></td></tr>
      ${escalationReason ? `<tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;">Reason</td><td style="padding:10px;border:1px solid #eee;font-style:italic;">${escalationReason}</td></tr>` : ""}
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;">Query</td><td style="padding:10px;border:1px solid #eee;">${query}</td></tr>
    </table>
    <div style="background:#fff3e0;border-left:4px solid #e65100;padding:12px 16px;border-radius:4px;">
      <strong>Please log in to SAMADHANAM to review and reassign this ticket.</strong>
    </div>
    <p style="color:#888;font-size:12px;">SAMADHANAM Support Team · CAG Help Desk Portal</p>
  </div>`;

  // Determine recipients: TEST override, or the specific target's emails, or admin fallback
  const list = (recipientEmails || []).filter(Boolean);
  const testEmail = await getSetting("test_staff_email", "");
  const adminEmail = await getSetting("admin_email", "");
  const recipient = STAFF_MAIL_OVERRIDE || testEmail || (list.length ? list.join(", ") : adminEmail);
  console.log(`[SAMADHANAM mail] escalation to ${target}: attempting send to ${recipient} (ticket ${ticket})`);
  await transporter.sendMail({
    from: `"SAMADHANAM Support" <${process.env.GMAIL_USER}>`,
    to: recipient, subject, html,
  });
  console.log(`[SAMADHANAM mail] escalation to ${target}: Gmail accepted for ${recipient} (ticket ${ticket})`);
}

async function sendGroupAssignmentEmail({ emails, ticket, assignedBy, toGroup, queristName, indAS, query, assignmentReason }) {
  assignedBy = esc(assignedBy); toGroup = esc(toGroup); queristName = esc(queristName); indAS = esc(indAS); query = esc(query); assignmentReason = esc(assignmentReason);
  const list = (emails || []).filter(Boolean);
  const recipient = STAFF_MAIL_OVERRIDE || (await getSetting("test_staff_email", "")) || list.join(", ");
  if (!recipient) return;
  const subject = `SAMADHANAM: Query ${ticket} assigned to ${toGroup}`;
  const html = `
  <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #e0e0e0;border-radius:8px;">
    <h2 style="color:#4a2c0a;">SAMADHANAM — CAG Help Desk Portal</h2>
    <p style="color:#666;font-size:13px;">Query Assigned to Your Group</p>
    <hr style="border:none;border-top:1px solid #eee;margin:16px 0;">
    <p>Dear <strong>${toGroup}</strong> Team,</p>
    <p><strong>${assignedBy}</strong> has assigned the following query to your group. Please review and resolve it.</p>
    <table style="width:100%;border-collapse:collapse;margin:16px 0;">
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;width:40%;">Ticket No</td><td style="padding:10px;border:1px solid #eee;">${ticket}</td></tr>
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;">Assigned By</td><td style="padding:10px;border:1px solid #eee;">${assignedBy}</td></tr>
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;">Group / Category</td><td style="padding:10px;border:1px solid #eee;">${indAS || "—"}</td></tr>
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;">Raised By</td><td style="padding:10px;border:1px solid #eee;">${queristName || "—"}</td></tr>
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;">Query</td><td style="padding:10px;border:1px solid #eee;">${query || "—"}</td></tr>
      ${assignmentReason ? `<tr><td style="padding:10px;background:#fffbeb;font-weight:bold;color:#92400e;">Assignment Note</td><td style="padding:10px;border:1px solid #fde68a;font-style:italic;">${assignmentReason}</td></tr>` : ""}
    </table>
    <div style="background:#fff7ed;border-left:4px solid #c2410c;padding:12px 16px;border-radius:4px;">
      <strong>Please log in to SAMADHANAM to view full details and resolve this query.</strong>
    </div>
    <p style="color:#888;font-size:12px;">SAMADHANAM Support Team · CAG Help Desk Portal</p>
  </div>`;
  console.log(`[SAMADHANAM mail] group-assign: attempting send to ${recipient} (ticket ${ticket})`);
  await transporter.sendMail({
    from: `"SAMADHANAM Support" <${process.env.GMAIL_USER}>`,
    to: recipient, subject, html,
  });
  console.log(`[SAMADHANAM mail] group-assign: Gmail accepted for ${recipient} (ticket ${ticket})`);
}

// Sent to the querist when their query is marked Not Relevant, with the reason.
async function sendNotRelevantEmail({ email, name, ticket, query, reason }) {
  name = esc(name); query = esc(query); reason = esc(reason);
  const subject = `SAMADHANAM: Query Closed — Ticket ${ticket}`;
  const html = `
  <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #e0e0e0;border-radius:8px;">
    <h2 style="color:#4a2c0a;">SAMADHANAM — CAG Help Desk Portal</h2>
    <p style="color:#666;font-size:13px;">Query Closed — Not Relevant</p>
    <hr style="border:none;border-top:1px solid #eee;margin:16px 0;">
    <p>Dear <strong>${name}</strong>,</p>
    <p>Your query has been reviewed by our team and found to be outside the mandate of the Samadhanam Desk (not relevant).</p>
    <table style="width:100%;border-collapse:collapse;margin:16px 0;">
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;width:40%;">Ticket No</td><td style="padding:10px;border:1px solid #eee;">${ticket}</td></tr>
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;">Query</td><td style="padding:10px;border:1px solid #eee;">${query || "—"}</td></tr>
    </table>
    ${reason ? `
    <div style="background:#fef2f2;border-left:4px solid #b91c1c;padding:16px;border-radius:4px;margin:16px 0;">
      <div style="font-weight:700;color:#7f1d1d;margin-bottom:8px;">Reason</div>
      <div style="font-size:14px;color:#450a0a;line-height:1.7;white-space:pre-wrap;">${reason}</div>
    </div>` : ""}
    <p style="color:#888;font-size:12px;">SAMADHANAM Support Team · CAG Help Desk Portal</p>
  </div>`;
  await transporter.sendMail({
    from: `"SAMADHANAM Support" <${process.env.GMAIL_USER}>`,
    to: email, subject, html,
  });
}

// Sent to an individual group/CoEFA member when a ticket is assigned to them personally.
async function sendMemberAssignmentEmail({ email, name, ticket, assignedBy, indAS, query, group }) {
  name = esc(name); assignedBy = esc(assignedBy); indAS = esc(indAS); query = esc(query); group = esc(group);
  const recipient = STAFF_MAIL_OVERRIDE || (await getSetting("test_staff_email", "")) || email;
  if (!recipient) return;
  const subject = `SAMADHANAM: Query ${ticket} assigned to you`;
  const html = `
  <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #e0e0e0;border-radius:8px;">
    <h2 style="color:#4a2c0a;">SAMADHANAM — CAG Help Desk Portal</h2>
    <p style="color:#666;font-size:13px;">Query Assigned to You</p>
    <hr style="border:none;border-top:1px solid #eee;margin:16px 0;">
    <p>Dear <strong>${name}</strong>,</p>
    <p><strong>${assignedBy}</strong> has assigned the following query to you. Please review and take action.</p>
    <table style="width:100%;border-collapse:collapse;margin:16px 0;">
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;width:40%;">Ticket No</td><td style="padding:10px;border:1px solid #eee;">${ticket}</td></tr>
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;">Group</td><td style="padding:10px;border:1px solid #eee;">${group || "—"}</td></tr>
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;">Group / Category</td><td style="padding:10px;border:1px solid #eee;">${indAS || "—"}</td></tr>
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;">Query</td><td style="padding:10px;border:1px solid #eee;">${query || "—"}</td></tr>
    </table>
    <div style="background:#f0fdf4;border-left:4px solid #15803d;padding:12px 16px;border-radius:4px;">
      <strong>Please log in to SAMADHANAM to view full details and resolve this query.</strong>
    </div>
    <p style="color:#888;font-size:12px;">SAMADHANAM Support Team · CAG Help Desk Portal</p>
  </div>`;
  console.log(`[SAMADHANAM mail] member-assign: attempting send to ${recipient} (ticket ${ticket})`);
  await transporter.sendMail({
    from: `"SAMADHANAM Support" <${process.env.GMAIL_USER}>`,
    to: recipient, subject, html,
  });
  console.log(`[SAMADHANAM mail] member-assign: Gmail accepted for ${recipient} (ticket ${ticket})`);
}

// Staff login 2FA OTP (Member / CoEFA / PD-MSME / HQ). Honors the TEST_STAFF_EMAIL
// redirect like other staff-facing mail, so it automatically switches to real
// official addresses once TEST_STAFF_EMAIL is cleared.
async function sendLoginOtpEmail({ email, name, otp }) {
  name = esc(name);
  const recipient = STAFF_MAIL_OVERRIDE || (await getSetting("test_staff_email", "")) || email;
  if (!recipient) return;
  const subject = `SAMADHANAM: Your Login OTP is ${otp}`;
  const html = `
  <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #e0e0e0;border-radius:8px;">
    <h2 style="color:#4a2c0a;">SAMADHANAM — CAG Help Desk Portal</h2>
    <p style="color:#666;font-size:13px;">Login Verification (2FA)</p>
    <hr style="border:none;border-top:1px solid #eee;margin:16px 0;">
    <p>Dear <strong>${name || "User"}</strong>,</p>
    <p>Use the one-time password below to complete your SAMADHANAM sign-in.</p>
    <div style="text-align:center;margin:20px 0;">
      <span style="display:inline-block;font-size:28px;font-weight:800;letter-spacing:6px;color:#4a2c0a;background:#f5f5f5;padding:12px 24px;border-radius:8px;">${otp}</span>
    </div>
    <p>This OTP is valid for 10 minutes. If you did not attempt to sign in, please ignore this email or contact your administrator.</p>
    <p style="color:#888;font-size:12px;">SAMADHANAM Support Team · CAG Help Desk Portal</p>
  </div>`;
  console.log(`[SAMADHANAM mail] login-otp: attempting send to ${recipient}`);
  await transporter.sendMail({
    from: `"SAMADHANAM Support" <${process.env.GMAIL_USER}>`,
    to: recipient, subject, html,
  });
  console.log(`[SAMADHANAM mail] login-otp: Gmail accepted for ${recipient}`);
}

// Sent to the group that resolved a query when a querist asks to reopen it.
// Honors the TEST_STAFF_EMAIL redirect like other staff-facing mail.
async function sendReopenRequestEmail({ recipientEmails, ticket, name, group, reason, docCount }) {
  name = esc(name); group = esc(group); reason = esc(reason);
  const testEmail = await getSetting("test_staff_email", "");
  const list = (recipientEmails || []).filter(Boolean);
  const recipient = STAFF_MAIL_OVERRIDE || testEmail || list.join(", ");
  if (!recipient) { console.log(`[SAMADHANAM mail] reopen-request: no recipient for ${ticket}`); return; }
  const subject = `SAMADHANAM: Query Reopen Request — Ticket ${ticket}`;
  const html = `
  <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #e0e0e0;border-radius:8px;">
    <h2 style="color:#4a2c0a;">SAMADHANAM — CAG Help Desk Portal</h2>
    <p style="color:#666;font-size:13px;">Reopen Request from Querist</p>
    <hr style="border:none;border-top:1px solid #eee;margin:16px 0;">
    <p>A querist has requested to <strong>reopen a closed query</strong> handled by your group (<strong>${group}</strong>).</p>
    <table style="width:100%;border-collapse:collapse;margin:16px 0;">
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;width:40%;">Ticket No</td><td style="padding:10px;border:1px solid #eee;">${ticket}</td></tr>
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;">Querist</td><td style="padding:10px;border:1px solid #eee;">${name || "-"}</td></tr>
      <tr><td style="padding:10px;background:#f5f5f5;font-weight:bold;">Attachments</td><td style="padding:10px;border:1px solid #eee;">${docCount || 0} file(s)</td></tr>
    </table>
    <div style="background:#fff7ed;border-left:4px solid #c2410c;padding:16px;border-radius:4px;margin:16px 0;">
      <div style="font-weight:700;color:#9a3412;margin-bottom:8px;">Reason for Reopening</div>
      <div style="font-size:14px;color:#4a2c0a;line-height:1.7;white-space:pre-wrap;">${reason || "-"}</div>
    </div>
    <p style="font-size:13px;color:#555;">Please open the ticket in SAMADHANAM to review the request (and any attachments) and either <strong>Accept</strong> or <strong>Reject</strong> it.</p>
    <p style="color:#888;font-size:12px;">SAMADHANAM Support Team · CAG Help Desk Portal</p>
  </div>`;
  console.log(`[SAMADHANAM mail] reopen-request: attempting send to ${recipient}`);
  await transporter.sendMail({ from: `"SAMADHANAM Support" <${process.env.GMAIL_USER}>`, to: recipient, subject, html });
}

// Sent to the querist when their reopen request is accepted or rejected.
// Goes to the querist's real address (no staff redirect), like resolution mail.
async function sendReopenDecisionEmail({ email, name, ticket, decision, reason }) {
  if (!email) return;
  name = esc(name); reason = esc(reason);
  const accepted = decision === "accepted";
  const subject = accepted
    ? `SAMADHANAM: Reopen Request Accepted — Ticket ${ticket}`
    : `SAMADHANAM: Reopen Request Not Accepted — Ticket ${ticket}`;
  const banner = accepted
    ? `<div style="background:#e8f5e9;border-left:4px solid #2e7d32;padding:16px;border-radius:4px;margin:16px 0;">
         <div style="font-weight:700;color:#1b5e20;margin-bottom:6px;">Your query has been reopened</div>
         <div style="font-size:14px;color:#1a3320;line-height:1.7;">Our team will review it again. You can continue to track its progress on the portal using the same ticket number and email.</div>
       </div>`
    : `<div style="background:#fdecea;border-left:4px solid #c62828;padding:16px;border-radius:4px;margin:16px 0;">
         <div style="font-weight:700;color:#a12622;margin-bottom:6px;">Your reopen request was not accepted</div>
         <div style="font-size:14px;color:#4a2c0a;line-height:1.7;white-space:pre-wrap;"><strong>Reason:</strong> ${reason || "-"}</div>
       </div>`;
  const html = `
  <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #e0e0e0;border-radius:8px;">
    <h2 style="color:#4a2c0a;">SAMADHANAM — CAG Help Desk Portal</h2>
    <p style="color:#666;font-size:13px;">Reopen Request Update</p>
    <hr style="border:none;border-top:1px solid #eee;margin:16px 0;">
    <p>Dear <strong>${name || "Querist"}</strong>,</p>
    <p>This is an update on your request to reopen ticket <strong>${ticket}</strong>.</p>
    ${banner}
    <p style="color:#888;font-size:12px;">SAMADHANAM Support Team · CAG Help Desk Portal</p>
  </div>`;
  await transporter.sendMail({ from: `"SAMADHANAM Support" <${process.env.GMAIL_USER}>`, to: email, subject, html });
}

module.exports = { sendMeetingEmail, sendResolutionEmail, sendEscalationEmail, sendGroupAssignmentEmail,
  sendNotRelevantEmail, sendMemberAssignmentEmail, sendLoginOtpEmail,
  sendReopenRequestEmail, sendReopenDecisionEmail };
