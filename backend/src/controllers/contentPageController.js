const { pool } = require("../config/db");

function parseVisibleTo(s) {
  try { const v = JSON.parse(s || "[]"); return Array.isArray(v) ? v : []; }
  catch { return []; }
}

const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$/;

function slugify(s) {
  return String(s || "").trim().toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-").slice(0, 60);
}

// GET /api/content-pages -- authenticated. Pages visible to the current user's role,
// for rendering as sidebar nav items. isAdmin sees everything.
async function listVisiblePages(req, res) {
  try {
    const { role, isAdmin } = req.user;
    const [rows] = await pool.execute(
      "SELECT id, slug, title, icon, sort_order, visible_to FROM content_pages WHERE is_active=1 ORDER BY sort_order, title"
    );
    const filtered = rows.filter(r => {
      if (isAdmin) return true;
      const vis = parseVisibleTo(r.visible_to);
      return vis.length === 0 || vis.includes(role);
    }).map(({ visible_to, ...rest }) => rest);
    res.json(filtered);
  } catch (err) { console.error("listVisiblePages:", err.message); res.status(500).json({ error: "Failed to load pages" }); }
}

// GET /api/content-pages/:slug -- authenticated, full content, with visibility check.
async function getPage(req, res) {
  const { slug } = req.params;
  try {
    const [rows] = await pool.execute("SELECT * FROM content_pages WHERE slug=? AND is_active=1", [slug]);
    if (!rows.length) return res.status(404).json({ error: "Page not found" });
    const page = rows[0];
    const { role, isAdmin } = req.user;
    const vis = parseVisibleTo(page.visible_to);
    if (!isAdmin && vis.length && !vis.includes(role))
      return res.status(403).json({ error: "You don't have access to this page" });
    res.json({ ...page, visible_to: vis });
  } catch (err) { console.error("getPage:", err.message); res.status(500).json({ error: "Failed to load page" }); }
}

// --- Manage (Super Admin only) ---

async function listAllPages(req, res) {
  try {
    const [rows] = await pool.execute("SELECT * FROM content_pages ORDER BY sort_order, title");
    res.json(rows.map(r => ({ ...r, visible_to: parseVisibleTo(r.visible_to) })));
  } catch (err) { console.error("listAllPages:", err.message); res.status(500).json({ error: "Failed to load pages" }); }
}

async function createPage(req, res) {
  const b = req.body || {};
  const title = (b.title || "").trim();
  if (!title) return res.status(400).json({ error: "Title is required" });
  let slug = slugify(b.slug || title);
  if (!SLUG_RE.test(slug)) return res.status(400).json({ error: "Slug must be lowercase letters/numbers/hyphens (3-60 chars)" });

  try {
    await pool.execute(
      `INSERT INTO content_pages (slug, title, icon, body, visible_to, sort_order, is_active)
       VALUES (?,?,?,?,?,?,1)`,
      [slug, title, (b.icon || "file-text").trim(), b.body || "",
       JSON.stringify(Array.isArray(b.visible_to) ? b.visible_to : []), parseInt(b.sort_order) || 50]
    );
    res.json({ success: true });
  } catch (e) {
    if (e.code === "ER_DUP_ENTRY") return res.status(409).json({ error: "A page with this slug already exists" });
    console.error("createPage:", e.message); res.status(500).json({ error: "Failed to create page" });
  }
}

async function updatePage(req, res) {
  const { id } = req.params;
  const b = req.body || {};
  try {
    const [rows] = await pool.execute("SELECT * FROM content_pages WHERE id=?", [id]);
    if (!rows.length) return res.status(404).json({ error: "Page not found" });
    const p = rows[0];

    let slug = p.slug;
    if (b.slug !== undefined) {
      slug = slugify(b.slug);
      if (!SLUG_RE.test(slug)) return res.status(400).json({ error: "Slug must be lowercase letters/numbers/hyphens (3-60 chars)" });
    }

    await pool.execute(
      `UPDATE content_pages SET slug=?, title=?, icon=?, body=?, visible_to=?, sort_order=?, is_active=? WHERE id=?`,
      [
        slug,
        b.title !== undefined ? b.title.trim() : p.title,
        b.icon !== undefined ? (b.icon || "file-text").trim() : p.icon,
        b.body !== undefined ? b.body : p.body,
        b.visible_to !== undefined ? JSON.stringify(Array.isArray(b.visible_to) ? b.visible_to : []) : p.visible_to,
        b.sort_order !== undefined ? (parseInt(b.sort_order) || 0) : p.sort_order,
        b.is_active !== undefined ? (b.is_active ? 1 : 0) : p.is_active,
        id,
      ]
    );
    res.json({ success: true });
  } catch (e) {
    if (e.code === "ER_DUP_ENTRY") return res.status(409).json({ error: "A page with this slug already exists" });
    console.error("updatePage:", e.message); res.status(500).json({ error: "Failed to update page" });
  }
}

async function deletePage(req, res) {
  const { id } = req.params;
  try {
    const [r] = await pool.execute("DELETE FROM content_pages WHERE id=?", [id]);
    if (!r.affectedRows) return res.status(404).json({ error: "Page not found" });
    res.json({ success: true });
  } catch (e) { console.error("deletePage:", e.message); res.status(500).json({ error: "Failed to delete page" }); }
}

module.exports = { listVisiblePages, getPage, listAllPages, createPage, updatePage, deletePage };
