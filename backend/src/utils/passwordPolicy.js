// Minimum password policy for staff accounts. Kept intentionally simple (not
// requiring symbols) since most roles already require OTP 2FA at login, this
// is a baseline floor an auditor expects to see enforced, not the only line
// of defense.

const MIN_LENGTH = 8;

function validatePassword(password) {
  if (!password || password.length < MIN_LENGTH)
    return `Password must be at least ${MIN_LENGTH} characters`;
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password))
    return "Password must contain at least one letter and one number";
  return null; // null = valid
}

module.exports = { validatePassword, MIN_LENGTH };
