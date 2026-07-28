// Escapes a value for safe insertion into an HTML email body. Applied to any
// field that ultimately comes from user input (querist name, query text,
// reasons, etc.), so a submitted value like "<script>" or a stray HTML tag
// can't alter the structure of a notification email sent to staff.

function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

module.exports = { escapeHtml };
