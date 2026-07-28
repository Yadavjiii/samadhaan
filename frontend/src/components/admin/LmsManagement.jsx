import { useEffect, useState } from "react";
import api from "../../utils/api";

const KNOWLEDGE_CATEGORIES = [
  "Recruitment, Promotion, Postings & Transfers",
  "Pay, Pension, GPF, NPS & Advances",
  "Leave, Ex India Travel & Passport",
  "Training & Capacity Building",
  "Medical & CGHS",
  "Disciplinary & Vigilance",
  "Legal",
  "Works, Estate & Transport",
  "Procurement, GFR & Budget",
  "Miscellaneous / Others",
];


export default function LmsManagement() {
  const [docs,  setDocs]  = useState([]);
  const [form,  setForm]  = useState(null); // { title, category, sort_order, is_active, file }
  const [editId, setEditId] = useState(null);
  const [msg,   setMsg]   = useState(null);
  const [busy,  setBusy]  = useState(false);

  const flash = (text, ok=true) => { setMsg({ text, ok }); setTimeout(()=>setMsg(null), 3500); };

  async function load() {
    try { const { data } = await api.get("/api/manage/lms"); setDocs(data); }
    catch { flash("Failed to load documents", false); }
  }
  useEffect(() => { load(); }, []);

  const categories = [...new Set(docs.map(d => d.category))];

  const openNew  = () => { setEditId(null); setForm({ title:"", category: categories[0] || "General", doc_type:"file", link_url:"", sort_order:99, is_active:true, file:null }); };
  const openEdit = (d) => { setEditId(d.id); setForm({ title:d.title, category:d.category, doc_type:d.doc_type || "file", link_url:d.link_url || "", sort_order:d.sort_order, is_active:!!d.is_active, file:null }); };
  const close = () => setForm(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  async function save() {
    if (!form.title.trim()) { flash("Title is required", false); return; }
    const isLink = form.doc_type === "link";
    if (isLink && !form.link_url.trim()) { flash("Please enter a web link (URL)", false); return; }
    if (!isLink && !editId && !form.file) { flash("Please choose a PDF file", false); return; }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("title", form.title);
      fd.append("category", form.category || "General");
      fd.append("doc_type", form.doc_type || "file");
      fd.append("sort_order", form.sort_order);
      fd.append("is_active", form.is_active ? "1" : "0");
      if (isLink) fd.append("link_url", form.link_url);
      if (!isLink && form.file) fd.append("file", form.file);

      if (editId) await api.put(`/api/manage/lms/${editId}`, fd);
      else        await api.post("/api/manage/lms", fd);
      flash(editId ? "Entry updated" : (isLink ? "Link added" : "Document uploaded"));
      close(); load();
    } catch (e) { flash(e.response?.data?.error || "Save failed", false); }
    finally { setBusy(false); }
  }

  async function del(d) {
    if (!window.confirm(`Delete "${d.title}"?`)) return;
    try { await api.delete(`/api/manage/lms/${d.id}`); flash("Document deleted"); load(); }
    catch (e) { flash(e.response?.data?.error || "Delete failed", false); }
  }

  return (
    <div>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
        <div style={{ fontSize:13, color:"var(--text-mid)" }}>
          {docs.length} entries · PDFs and web links shown in Knowledge Corner (logged-in and public pages)
        </div>
        <button style={btnPrimary} onClick={openNew}>+ Add Document / Link</button>
      </div>

      {msg && <div style={{ ...flashBox, background: msg.ok?"#e8f5e9":"#fdecea",
        color: msg.ok?"#256029":"#a12622", border:`1px solid ${msg.ok?"#b6dfbb":"#f5c6cb"}` }}>{msg.text}</div>}

      {form && (
        <div style={panel}>
          <div style={{ fontWeight:700, color:"var(--brown)", marginBottom:10 }}>
            {editId ? `Edit — ${form.title}` : "New Document"}
          </div>
          <div style={grid}>
            <L label="Title *"><input style={inp} value={form.title} onChange={set("title")} placeholder="e.g. GFR 2017 Rulebook, Leave Rules Handbook" /></L>
            <L label="Category (any label, groups entries together)">
              <input style={inp} value={form.category} onChange={set("category")} placeholder="e.g. Recruitment, Pay & Pension, Leave, Legal..." list="lms-categories" />
              <datalist id="lms-categories">{[...new Set([...KNOWLEDGE_CATEGORIES, ...categories])].map(c => <option key={c} value={c} />)}</datalist>
            </L>
            <L label="Type">
              <select style={inp} value={form.doc_type} onChange={set("doc_type")}>
                <option value="file">PDF Document</option>
                <option value="link">Web Link (URL)</option>
              </select>
            </L>
            {form.doc_type === "link" ? (
              <L label="Web Link (URL) *">
                <input style={inp} type="url" value={form.link_url} onChange={set("link_url")}
                  placeholder="e.g. https://cag.gov.in or https://doe.gov.in/..." />
              </L>
            ) : (
              <L label={editId ? "Replace PDF (optional)" : "PDF File *"}>
                <input type="file" accept="application/pdf" style={inp}
                  onChange={e => setForm({ ...form, file: e.target.files[0] })} />
              </L>
            )}
            <L label="Sort Order"><input type="number" style={inp} value={form.sort_order} onChange={set("sort_order")} /></L>
            <L label="Active">
              <label style={{ fontSize:13, display:"flex", alignItems:"center", gap:8, paddingTop:8 }}>
                <input type="checkbox" checked={form.is_active} onChange={set("is_active")} /> Visible in Knowledge Corner
              </label>
            </L>
          </div>
          <div style={{ marginTop:14, display:"flex", gap:10 }}>
            <button style={btnPrimary} disabled={busy} onClick={save}>{busy?"Saving...":"Save"}</button>
            <button style={btnGhost} onClick={close}>Cancel</button>
          </div>
        </div>
      )}

      <div style={{ overflowX:"auto" }}>
        <table style={table}>
          <thead><tr>{["Title","Category","Type","Size","Sort","Active","Actions"].map(h=><th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>
            {docs.map(d => {
              const isLink = d.doc_type === "link";
              const viewHref = isLink ? d.link_url : `/uploads/lms/${encodeURIComponent(d.filename)}`;
              return (
              <tr key={d.id} style={{ borderBottom:"1px solid var(--border)" }}>
                <td style={td}>{d.title}</td>
                <td style={td}>{d.category}</td>
                <td style={td}>{isLink ? "Link" : "PDF"}</td>
                <td style={td}>{isLink ? "\u2014" : `${d.size_kb} KB`}</td>
                <td style={td}>{d.sort_order}</td>
                <td style={td}>{d.is_active ? "Yes" : "No"}</td>
                <td style={{ ...td, whiteSpace:"nowrap" }}>
                  <a href={viewHref} target="_blank" rel="noopener noreferrer" style={btnSm}>View</a>
                  <button style={btnSm} onClick={()=>openEdit(d)}>Edit</button>
                  <button style={{ ...btnSm, color:"#a12622" }} onClick={()=>del(d)}>Delete</button>
                </td>
              </tr>
            );})}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const L = ({ label, children }) => (
  <div><label style={{ display:"block", fontSize:11, fontWeight:700, color:"var(--text-mid)", textTransform:"uppercase", letterSpacing:.5, marginBottom:4 }}>{label}</label>{children}</div>
);
const panel = { background:"#fff", border:"1px solid var(--border)", borderRadius:6, padding:16, marginBottom:14 };
const grid  = { display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))", gap:12 };
const inp   = { width:"100%", padding:"8px 10px", border:"1px solid var(--border)", borderRadius:4, fontSize:13, boxSizing:"border-box" };
const table = { width:"100%", borderCollapse:"collapse", background:"#fff", fontSize:13 };
const th    = { textAlign:"left", padding:"9px 10px", background:"var(--cream)", color:"var(--brown)", fontSize:11, textTransform:"uppercase", letterSpacing:.5, borderBottom:"2px solid var(--brown)" };
const td    = { padding:"8px 10px", color:"var(--text)" };
const btnPrimary = { padding:"8px 16px", background:"var(--brown)", color:"#fff", border:"none", borderRadius:4, fontSize:13, cursor:"pointer" };
const btnGhost   = { padding:"8px 16px", background:"#fff", color:"var(--brown)", border:"1px solid var(--brown)", borderRadius:4, fontSize:13, cursor:"pointer" };
const btnSm      = { padding:"4px 8px", background:"transparent", border:"1px solid var(--border)", borderRadius:3, fontSize:11, cursor:"pointer", marginRight:5, color:"var(--brown)", textDecoration:"none", display:"inline-block" };
const flashBox   = { padding:"9px 12px", borderRadius:4, fontSize:13, marginBottom:12 };
