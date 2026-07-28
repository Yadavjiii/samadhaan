const { getAllSettings, setSetting } = require("../utils/settings");

const KNOWN_KEYS = ["admin_email", "test_staff_email", "idle_timeout_minutes"];

async function listSettings(req, res) {
  try {
    const all = await getAllSettings(true);
    res.json({
      admin_email: all.admin_email || "",
      test_staff_email: all.test_staff_email || "",
      idle_timeout_minutes: all.idle_timeout_minutes || "30",
    });
  } catch (e) { console.error("listSettings:", e.message); res.status(500).json({ error: "Failed to load settings" }); }
}

async function updateSettings(req, res) {
  const b = req.body || {};
  try {
    for (const key of KNOWN_KEYS) {
      if (b[key] !== undefined) await setSetting(key, String(b[key]));
    }
    res.json({ success: true });
  } catch (e) { console.error("updateSettings:", e.message); res.status(500).json({ error: "Failed to save settings" }); }
}

module.exports = { listSettings, updateSettings };
