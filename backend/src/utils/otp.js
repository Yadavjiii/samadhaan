// Shared OTP logic for staff login 2FA and query-form email verification.
// One active OTP per (purpose, identifier); re-issuing overwrites the previous one.

const bcrypt = require("bcryptjs");
const { pool } = require("../config/db");

const OTP_EXPIRY_MIN     = 10;   // 6-digit OTP valid for 10 minutes
const RESEND_COOLDOWN_SEC = 30;  // minimum gap between resend requests
const MAX_ATTEMPTS       = 5;    // wrong tries allowed before a fresh OTP is required

function generateOtp() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

// Creates (or overwrites) the OTP for this purpose+identifier and returns the plaintext code
// so the caller can email it. Throws { code: "COOLDOWN", message } if resent too soon.
async function issueOtp(purpose, identifier) {
  const id = String(identifier).toLowerCase().trim();

  const [rows] = await pool.execute(
    "SELECT last_sent_at FROM otp_verifications WHERE purpose=? AND identifier=?",
    [purpose, id]
  );
  if (rows.length) {
    const secsSince = (Date.now() - new Date(rows[0].last_sent_at).getTime()) / 1000;
    if (secsSince < RESEND_COOLDOWN_SEC) {
      const wait = Math.max(1, Math.ceil(RESEND_COOLDOWN_SEC - secsSince));
      const err  = new Error(`Please wait ${wait}s before requesting another OTP.`);
      err.code = "COOLDOWN";
      throw err;
    }
  }

  const otp       = generateOtp();
  const otpHash   = await bcrypt.hash(otp, 10);
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MIN * 60000);

  await pool.execute(
    `INSERT INTO otp_verifications (purpose, identifier, otp_hash, expires_at, attempts, last_sent_at, verified)
     VALUES (?, ?, ?, ?, 0, NOW(), 0)
     ON DUPLICATE KEY UPDATE
       otp_hash = VALUES(otp_hash), expires_at = VALUES(expires_at),
       attempts = 0, last_sent_at = NOW(), verified = 0`,
    [purpose, id, otpHash, expiresAt]
  );

  return otp;
}

// Returns { ok: true } or { ok: false, error }.
async function verifyOtp(purpose, identifier, code) {
  const id = String(identifier).toLowerCase().trim();

  const [rows] = await pool.execute(
    "SELECT * FROM otp_verifications WHERE purpose=? AND identifier=?",
    [purpose, id]
  );
  if (!rows.length) return { ok: false, error: "No OTP request found. Please request a new OTP." };

  const row = rows[0];
  if (row.verified) return { ok: false, error: "This OTP has already been used. Please request a new one." };
  if (new Date(row.expires_at).getTime() < Date.now())
    return { ok: false, error: "OTP has expired. Please request a new one." };
  if (row.attempts >= MAX_ATTEMPTS)
    return { ok: false, error: "Too many incorrect attempts. Please request a new OTP." };

  const match = await bcrypt.compare(String(code || "").trim(), row.otp_hash);
  if (!match) {
    await pool.execute("UPDATE otp_verifications SET attempts = attempts + 1 WHERE id=?", [row.id]);
    const remaining = MAX_ATTEMPTS - (row.attempts + 1);
    return {
      ok: false,
      error: remaining > 0
        ? `Incorrect OTP. ${remaining} attempt(s) left.`
        : "Too many incorrect attempts. Please request a new OTP.",
    };
  }

  await pool.execute("UPDATE otp_verifications SET verified=1 WHERE id=?", [row.id]);
  return { ok: true };
}

module.exports = { issueOtp, verifyOtp, OTP_EXPIRY_MIN, RESEND_COOLDOWN_SEC, MAX_ATTEMPTS };
