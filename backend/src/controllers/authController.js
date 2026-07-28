const jwt    = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const { pool } = require("../config/db");
const { issueOtp, verifyOtp } = require("../utils/otp");
const { sendLoginOtpEmail } = require("../utils/mailer");
const { getRole } = require("../utils/permissions");
const { getSetting } = require("../utils/settings");

// Simple in-memory lockout for repeated failed password attempts (single-instance
// deployment; move to DB-backed tracking if this ever runs behind multiple instances).
const failedAttempts = new Map(); // username -> { count, lockUntil }
const MAX_FAILED = 5;
const LOCK_MIN   = 15;

function checkLock(username) {
  const rec = failedAttempts.get(username);
  if (rec && rec.lockUntil && rec.lockUntil > Date.now())
    return Math.ceil((rec.lockUntil - Date.now()) / 60000);
  return 0;
}
function registerFail(username) {
  const rec = failedAttempts.get(username) || { count: 0, lockUntil: 0 };
  rec.count += 1;
  if (rec.count >= MAX_FAILED) { rec.lockUntil = Date.now() + LOCK_MIN * 60000; rec.count = 0; }
  failedAttempts.set(username, rec);
}
function clearFail(username) { failedAttempts.delete(username); }

async function issueSessionToken(u) {
  const roleDef = await getRole(u.role);
  // Fall back to the old hardcoded check only if a role somehow isn't in the table
  // (shouldn't happen post-migration, but avoids a hard crash if it does).
  const isAdmin = roleDef ? !!roleDef.is_admin : (u.role === "admin" || u.role === "super_admin");
  const idleTimeoutMinutes = parseInt(await getSetting("idle_timeout_minutes", "30")) || 30;
  const token = jwt.sign(
    { username: u.username, role: u.role, group: u.group_name, name: u.full_name, isAdmin },
    process.env.JWT_SECRET,
    { expiresIn: "8h" }
  );
  return {
    token,
    user: u.full_name || u.username,
    username: u.username,
    role: u.role,
    group: u.group_name,
    isAdmin,
    // Generic permission flags, so a brand-new custom role gets consistent sidebar/page
    // visibility without needing its role name hardcoded into the frontend anywhere.
    viewAllTickets:   roleDef ? !!roleDef.view_all_tickets   : false,
    canEditForm:      roleDef ? !!roleDef.can_edit_form      : false,
    canEditTickets:   roleDef ? (roleDef.can_edit_tickets !== 0) : true,
    editAllTickets:   roleDef ? !!roleDef.edit_all_tickets   : false,
    seeAllMeetings:   roleDef ? !!roleDef.see_all_meetings   : false,
    viewAllReports:   roleDef ? !!roleDef.view_all_reports   : false,
    isEscalationTeam: roleDef ? !!roleDef.is_escalation_team : false,
    homeLabel:        roleDef ? (roleDef.home_label || "")   : "",
    escalationTargets: roleDef ? roleDef.escalation_targets  : [],
    analyticsTabs: roleDef ? roleDef.analytics_tabs : [],
    navHidden: roleDef ? (() => { try { return JSON.parse(roleDef.nav_hidden || "[]"); } catch { return []; } })() : [],
    idleTimeoutMinutes,
  };
}

function maskEmail(email) {
  return String(email || "").replace(/(.{2}).+(@.+)/, "$1***$2");
}

async function login(req, res) {
  const { username, password } = req.body;
  if (!username || !password)
    return res.status(400).json({ error: "Username and password required" });
  const uname = username.trim();

  const lockedMins = checkLock(uname);
  if (lockedMins > 0)
    return res.status(429).json({ error: `Too many failed attempts. Try again in ${lockedMins} minute(s).` });

  try {
    const [rows] = await pool.execute(
      "SELECT * FROM users WHERE username = ? AND is_active = 1",
      [uname]
    );
    if (!rows.length) { registerFail(uname); return res.status(401).json({ error: "Invalid credentials" }); }

    const u  = rows[0];
    const ok = await bcrypt.compare(password, u.password_hash);
    if (!ok) { registerFail(uname); return res.status(401).json({ error: "Invalid credentials" }); }
    clearFail(uname);

    const roleDef = await getRole(u.role);
    const needsOtp = roleDef ? !!roleDef.requires_otp : false;

    // Admin / Super Admin (or any role with requires_otp off): password only.
    if (!needsOtp) {
      return res.json(await issueSessionToken(u));
    }

    // Everyone else: password step passed, now require OTP.
    if (!u.email)
      return res.status(500).json({ error: "No email on file for this account. Contact your administrator." });

    const otp = await issueOtp("login", u.username);
    sendLoginOtpEmail({ email: u.email, name: u.full_name, otp })
      .catch(e => console.error("login otp mail:", e.message));

    const pendingToken = jwt.sign(
      { username: u.username, stage: "login_otp" },
      process.env.JWT_SECRET,
      { expiresIn: "10m" }
    );
    res.json({ otpRequired: true, pendingToken, maskedEmail: maskEmail(u.email) });
  } catch (err) {
    console.error("Login error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
}

async function verifyLoginOtp(req, res) {
  const { pendingToken, otp } = req.body;
  if (!pendingToken || !otp) return res.status(400).json({ error: "OTP is required" });

  let payload;
  try { payload = jwt.verify(pendingToken, process.env.JWT_SECRET); }
  catch { return res.status(401).json({ error: "Session expired. Please login again." }); }
  if (payload.stage !== "login_otp")
    return res.status(401).json({ error: "Invalid session. Please login again." });

  const result = await verifyOtp("login", payload.username, otp);
  if (!result.ok) return res.status(400).json({ error: result.error });

  try {
    const [rows] = await pool.execute(
      "SELECT * FROM users WHERE username = ? AND is_active = 1",
      [payload.username]
    );
    if (!rows.length) return res.status(401).json({ error: "Account is no longer active." });
    res.json(await issueSessionToken(rows[0]));
  } catch (err) {
    console.error("verifyLoginOtp error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
}

async function resendLoginOtp(req, res) {
  const { pendingToken } = req.body;
  if (!pendingToken) return res.status(400).json({ error: "Missing session" });

  let payload;
  try { payload = jwt.verify(pendingToken, process.env.JWT_SECRET); }
  catch { return res.status(401).json({ error: "Session expired. Please login again." }); }
  if (payload.stage !== "login_otp")
    return res.status(401).json({ error: "Invalid session. Please login again." });

  try {
    const [rows] = await pool.execute(
      "SELECT * FROM users WHERE username = ? AND is_active = 1",
      [payload.username]
    );
    if (!rows.length) return res.status(401).json({ error: "Account is no longer active." });

    const u   = rows[0];
    const otp = await issueOtp("login", u.username);
    sendLoginOtpEmail({ email: u.email, name: u.full_name, otp })
      .catch(e => console.error("login otp resend mail:", e.message));
    res.json({ success: true });
  } catch (err) {
    if (err.code === "COOLDOWN") return res.status(429).json({ error: err.message });
    console.error("resendLoginOtp error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
}

module.exports = { login, verifyLoginOtp, resendLoginOtp };
