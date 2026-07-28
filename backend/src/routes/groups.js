// GET /api/groups  (any logged-in user)
// Lightweight, read-only list of the LIVE groups so every filter/assign dropdown
// in the app stays in sync with Manage -> Groups automatically. Backed by the
// short-lived groupCache, so this is cheap to call from many screens.
//
// Returns active groups by default, ordered by sort_order. Pass ?all=1 to include
// inactive groups too (used by admin screens that still want to show them).

const express = require("express");
const router  = express.Router();
const { getGroupsRaw } = require("../utils/groupCache");

router.get("/", async (req, res) => {
  try {
    const rows = await getGroupsRaw();               // active groups, sorted
    const kindFilter = req.query.kind;               // e.g. ?kind=querist
    let groups = rows
      .filter(g => !kindFilter || (g.kind || "querist") === kindFilter)
      .map(g => ({
        id: g.id,
        name: g.name,
        kind: g.kind || "querist",
        sort_order: g.sort_order,
        teams_link: g.teams_link || "",
        is_active: g.is_active,
      }));
    res.json({ groups, names: groups.map(g => g.name) });
  } catch (e) {
    console.error("listGroupsPublic:", e.message);
    res.status(500).json({ error: "Failed to load groups" });
  }
});

module.exports = router;
