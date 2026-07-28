const jwt = require("jsonwebtoken");
const { getRole } = require("../utils/permissions");

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "No token provided" });
  }
  const token = authHeader.split(" ")[1];
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

function adminOnly(req, res, next) {
  if (!req.user?.isAdmin) return res.status(403).json({ error: "Admin access required" });
  next();
}

// 'super_admin' stays a hardcoded, protected literal (not a togglable permission flag)
// so nobody can ever edit their way into locking every developer out of Manage.
function superAdminOnly(req, res, next) {
  if (req.user?.role !== "super_admin") return res.status(403).json({ error: "Super Admin access required" });
  next();
}

// Escalation-team-level access (view escalated tickets, analytics, full-scope reports).
// Reads the role's is_escalation_team flag from the DB (editable in Manage → Roles)
// instead of a hardcoded list of role names.
async function escalationTeam(req, res, next) {
  if (req.user?.isAdmin) return next();
  try {
    const role = await getRole(req.user?.role);
    if (role?.is_escalation_team) return next();
    return res.status(403).json({ error: "Access restricted" });
  } catch (err) {
    console.error("escalationTeam middleware error:", err.message);
    return res.status(500).json({ error: "Server error" });
  }
}

// Query Form editing access. Reads the role's can_edit_form flag from the DB
// (editable in Manage → Roles) instead of a hardcoded "coefa only" check.
async function formEditTeam(req, res, next) {
  if (req.user?.isAdmin) return next();
  try {
    const role = await getRole(req.user?.role);
    if (role?.can_edit_form) return next();
    return res.status(403).json({ error: "Access restricted to permitted roles" });
  } catch (err) {
    console.error("formEditTeam middleware error:", err.message);
    return res.status(500).json({ error: "Server error" });
  }
}

// "All Performance" report access. Super Admin always; others need the role's
// view_all_reports flag (set by Super Admin in Manage -> Roles).
async function allReportsScope(req, res, next) {
  if (req.user?.role === "super_admin") return next();
  try {
    const role = await getRole(req.user?.role);
    if (role?.view_all_reports) return next();
    return res.status(403).json({ error: "Access restricted" });
  } catch (err) {
    console.error("allReportsScope middleware error:", err.message);
    return res.status(500).json({ error: "Server error" });
  }
}

module.exports = { authMiddleware, adminOnly, superAdminOnly, escalationTeam, formEditTeam, allReportsScope };
