const fs   = require("fs");
const path = require("path");
const { pool } = require("../config/db");

const LMS_DIR = path.join(__dirname, "..", "..", "uploads", "lms");
fs.mkdirSync(LMS_DIR, { recursive: true });

function toPublicDoc(r) {
  const isLink = r.doc_type === "link";
  return {
    id: r.id,
    displayName: r.title,
    category: r.category,
    type: isLink ? "link" : "file",
    sizeKB: r.size_kb,
    // For links, url is the external address; for files, the static path.
    url: isLink ? (r.link_url || "") : `/uploads/lms/${encodeURIComponent(r.filename)}`,
  };
}

// GET /api/lms -- public, no auth. Used by both the logged-in Knowledge Corner
// page and the pre-login Query Form / Login / Tracker pages.
async function listPublicDocs(req, res) {
  try {
    const [rows] = await pool.execute(
      "SELECT * FROM lms_documents WHERE is_active=1 ORDER BY sort_order, category, title"
    );
    const documents = rows.map(toPublicDoc);
    const categories = [...new Set(rows.map(r => r.category))];
    res.json({ documents, categories, total: documents.length });
  } catch (err) {
    console.error("listPublicDocs:", err.message);
    res.status(500).json({ error: "Failed to load Knowledge Corner documents" });
  }
}

// --- Manage (Super Admin only) ---

async function listAllDocs(req, res) {
  try {
    const [rows] = await pool.execute("SELECT * FROM lms_documents ORDER BY sort_order, category, title");
    res.json(rows);
  } catch (err) { console.error("listAllDocs:", err.message); res.status(500).json({ error: "Failed to load documents" }); }
}

function normalizeUrl(u) {
  u = (u || "").trim();
  if (!u) return "";
  // Add a scheme if the user pasted a bare domain, so target=_blank navigates
  // to the external site instead of a relative path inside the app.
  if (!/^https?:\/\//i.test(u)) u = "https://" + u;
  return u;
}

async function uploadDoc(req, res) {
  const { title, category, sort_order } = req.body || {};
  const docType = (req.body?.doc_type === "link") ? "link" : "file";

  if (!title || !title.trim()) {
    if (req.file) fs.unlink(req.file.path, () => {});
    return res.status(400).json({ error: "Title is required" });
  }

  try {
    if (docType === "link") {
      const linkUrl = normalizeUrl(req.body?.link_url);
      if (!linkUrl) {
        if (req.file) fs.unlink(req.file.path, () => {});
        return res.status(400).json({ error: "A web link (URL) is required" });
      }
      // A stray file uploaded alongside a link is discarded.
      if (req.file) fs.unlink(req.file.path, () => {});
      await pool.execute(
        `INSERT INTO lms_documents (title, category, doc_type, filename, link_url, size_kb, sort_order, is_active)
         VALUES (?,?,'link',NULL,?,0,?,1)`,
        [title.trim(), (category || "General").trim(), linkUrl, parseInt(sort_order) || 99]
      );
      return res.json({ success: true });
    }

    // doc_type === "file"
    if (!req.file) return res.status(400).json({ error: "A PDF file is required" });
    const stat = fs.statSync(req.file.path);
    await pool.execute(
      `INSERT INTO lms_documents (title, category, doc_type, filename, link_url, size_kb, sort_order, is_active)
       VALUES (?,?,'file',?,NULL,?,?,1)`,
      [title.trim(), (category || "General").trim(), req.file.filename, Math.round(stat.size / 1024), parseInt(sort_order) || 99]
    );
    res.json({ success: true });
  } catch (err) {
    if (req.file) fs.unlink(req.file.path, () => {});
    console.error("uploadDoc:", err.message); res.status(500).json({ error: "Upload failed" });
  }
}

async function updateDoc(req, res) {
  const { id } = req.params;
  const { title, category, sort_order, is_active, link_url } = req.body || {};
  const docTypeReq = req.body?.doc_type; // 'file' | 'link' | undefined (keep)
  try {
    const [rows] = await pool.execute("SELECT * FROM lms_documents WHERE id=?", [id]);
    if (!rows.length) return res.status(404).json({ error: "Document not found" });
    const d = rows[0];

    const newType = docTypeReq === "link" || docTypeReq === "file" ? docTypeReq : d.doc_type;

    let filename = d.filename, sizeKb = d.size_kb, newLinkUrl = d.link_url;

    if (newType === "link") {
      const provided = link_url !== undefined ? normalizeUrl(link_url) : d.link_url;
      if (!provided) {
        if (req.file) fs.unlink(req.file.path, () => {});
        return res.status(400).json({ error: "A web link (URL) is required" });
      }
      newLinkUrl = provided;
      // Switching a file entry to a link: drop the stored PDF.
      if (d.doc_type === "file" && d.filename) fs.unlink(path.join(LMS_DIR, d.filename), () => {});
      if (req.file) fs.unlink(req.file.path, () => {}); // ignore any stray upload
      filename = null; sizeKb = 0;
    } else {
      // newType === "file"
      newLinkUrl = null;
      if (req.file) {
        if (d.filename) fs.unlink(path.join(LMS_DIR, d.filename), () => {});
        filename = req.file.filename;
        sizeKb = Math.round(fs.statSync(req.file.path).size / 1024);
      } else if (d.doc_type === "link") {
        // Switching link -> file but no PDF supplied.
        return res.status(400).json({ error: "Please choose a PDF file to switch this entry to a file" });
      }
    }

    await pool.execute(
      `UPDATE lms_documents SET title=?, category=?, doc_type=?, filename=?, link_url=?, size_kb=?, sort_order=?, is_active=? WHERE id=?`,
      [
        title !== undefined ? title.trim() : d.title,
        category !== undefined ? (category || "General").trim() : d.category,
        newType, filename, newLinkUrl, sizeKb,
        sort_order !== undefined ? (parseInt(sort_order) || 0) : d.sort_order,
        is_active !== undefined ? (is_active ? 1 : 0) : d.is_active,
        id,
      ]
    );
    res.json({ success: true });
  } catch (err) {
    if (req.file) fs.unlink(req.file.path, () => {});
    console.error("updateDoc:", err.message); res.status(500).json({ error: "Update failed" });
  }
}

async function deleteDoc(req, res) {
  const { id } = req.params;
  try {
    const [rows] = await pool.execute("SELECT * FROM lms_documents WHERE id=?", [id]);
    if (!rows.length) return res.status(404).json({ error: "Document not found" });
    const d = rows[0];
    await pool.execute("DELETE FROM lms_documents WHERE id=?", [id]);
    if (d.doc_type !== "link" && d.filename) {
      fs.unlink(path.join(LMS_DIR, d.filename), () => {}); // best-effort file cleanup
    }
    res.json({ success: true });
  } catch (err) { console.error("deleteDoc:", err.message); res.status(500).json({ error: "Delete failed" }); }
}

module.exports = { listPublicDocs, listAllDocs, uploadDoc, updateDoc, deleteDoc, LMS_DIR };
