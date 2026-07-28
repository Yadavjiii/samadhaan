import { useEffect, useState } from "react";
import api from "../../utils/api";
import MarkdownLite from "../MarkdownLite";

const blank = { title:"", slug:"", icon:"file-text", body:"", visible_to:[], sort_order:50, is_active:true };

export default function ContentPageManagement() {
  const [pages, setPages] = useState([]);
  const [roles, setRoles] = useState([]);
  const [form,  setForm]  = useState(null);
  const [editId, setEditId] = useState(null);
  const [msg,   setMsg]   = useState(null);
  const [busy,  setBusy]  = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);

  const flash = (text, ok=true) => { setMsg({ text, ok }); setTimeout(()=>setMsg(null), 3500); };

  async function load() {
    try {
      const [p, r] = await Promise.all([
        api.get("/api/manage/content-pages"),
        api.get("/api/manage/roles"),
      ]);
      setPages(p.data); setRoles(r.data);
    } catch { flash("Failed to load pages", false); }
  }
  useEffect(() => { load(); }, []);

  const slugify = (s) => s.trim().toLowerCase().replace(/[^a-z0-9\s-]/g,"").replace(/\s+/g,"-").replace(/-+/g,"-").slice(0,60);

  const openNew  = () => { setEditId(null); setSlugTouched(false); setForm({ ...blank }); };
  const openEdit = (p) => { setEditId(p.id); setSlugTouched(true); setForm({
    title:p.title, slug:p.slug, icon:p.icon, body:p.body||"",
    visible_to: p.visible_to || [], sort_order:p.sort_order, is_active:!!p.is_active,
  }); };
  const close = () => setForm(null);

  function setTitle(e) {
    const title = e.target.value;
    setForm(f => ({ ...f, title, slug: slugTouched ? f.slug : slugify(title) }));
  }
  function toggleRole(roleKey) {
    setForm(f => ({ ...f, visible_to: f.visible_to.includes(roleKey)
      ? f.visible_to.filter(r => r !== roleKey) : [...f.visible_to, roleKey] }));
  }

  async function save() {
    if (!form.title.trim()) { flash("Title is required", false); return; }
    if (!form.slug.trim()) { flash("Slug is required", false); return; }
    setBusy(true);
    try {
      const body = { title:form.title, slug:form.slug, icon:form.icon || "file-text",
        body:form.body, visible_to:form.visible_to, sort_order:form.sort_order, is_active:form.is_active };
      if (editId) await api.put(`/api/manage/content-pages/${editId}`, body);
      else        await api.post("/api/manage/content-pages", body);
      flash(editId ? "Page updated" : "Page created");
      close(); load();
    } catch (e) { flash(e.response?.data?.error || "Save failed", false); }
    finally { setBusy(false); }
  }

  async function del(p) {
    if (!window.confirm(`Delete page "${p.title}"?`)) return;
    try { await api.delete(`/api/manage/content-pages/${p.id}`); flash("Page deleted"); load(); }
    catch (e) { flash(e.response?.data?.error || "Delete failed", false); }
  }

  return (
    <div>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
        <div style={{ fontSize:13, color:"var(--text-mid)" }}>
          {pages.length} pages · appear automatically in the sidebar for the roles you choose
        </div>
        <button style={btnPrimary} onClick={openNew}>+ Add Page</button>
      </div>

      {msg && <div style={{ ...flashBox, background: msg.ok?"#e8f5e9":"#fdecea",
        color: msg.ok?"#256029":"#a12622", border:`1px solid ${msg.ok?"#b6dfbb":"#f5c6cb"}` }}>{msg.text}</div>}

      {form && (
        <div style={panel}>
          <div style={{ fontWeight:700, color:"var(--brown)", marginBottom:10 }}>
            {editId ? `Edit — ${form.title}` : "New Page"}
          </div>
          <div style={grid}>
            <L label="Title *"><input style={inp} value={form.title} onChange={setTitle} placeholder="e.g. Announcements" /></L>
            <L label="Slug (URL identifier)">
              <input style={inp} value={form.slug}
                onChange={e => { setSlugTouched(true); setForm({ ...form, slug: slugify(e.target.value) }); }} />
            </L>
            <L label="Icon (Tabler icon name, e.g. speakerphone, file-text, alert-circle)">
              <input style={inp} value={form.icon} onChange={e=>setForm({ ...form, icon:e.target.value })} placeholder="file-text" />
            </L>
            <L label="Sort Order"><input type="number" style={inp} value={form.sort_order} onChange={e=>setForm({ ...form, sort_order:e.target.value })} /></L>
          </div>

          <div style={{ marginTop:12 }}>
            <label style={{ display:"block", fontSize:11, fontWeight:700, color:"var(--text-mid)", textTransform:"uppercase", letterSpacing:.5, marginBottom:4 }}>
              Visible To (leave empty = all logged-in roles)
            </label>
            <div style={{ display:"flex", flexWrap:"wrap", gap:10 }}>
              {roles.map(r => (
                <label key={r.role_key} style={{ display:"flex", alignItems:"center", gap:6, fontSize:12.5, cursor:"pointer" }}>
                  <input type="checkbox" checked={form.visible_to.includes(r.role_key)} onChange={()=>toggleRole(r.role_key)} /> {r.label}
                </label>
              ))}
            </div>
          </div>

          <div style={{ marginTop:12, display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
            <div>
              <label style={{ display:"block", fontSize:11, fontWeight:700, color:"var(--text-mid)", textTransform:"uppercase", letterSpacing:.5, marginBottom:4 }}>
                Body (markdown: # heading, **bold**, *italic*, - bullets, 1. numbered, [text](url))
              </label>
              <textarea style={{ ...inp, minHeight:220, fontFamily:"monospace", fontSize:12.5, resize:"vertical" }}
                value={form.body} onChange={e=>setForm({ ...form, body:e.target.value })}
                placeholder={"# Welcome\n\nUse **bold**, *italic*, and:\n- bullet points\n- like this\n\n1. or numbered\n2. lists too"} />
            </div>
            <div>
              <label style={{ display:"block", fontSize:11, fontWeight:700, color:"var(--text-mid)", textTransform:"uppercase", letterSpacing:.5, marginBottom:4 }}>
                Live Preview
              </label>
              <div style={{ minHeight:220, maxHeight:320, overflowY:"auto", background:"#fff", border:"1px solid var(--border)", borderRadius:4, padding:"12px 14px" }}>
                <MarkdownLite text={form.body} />
              </div>
            </div>
          </div>

          <div style={{ marginTop:14 }}>
            <label style={{ fontSize:13, display:"flex", alignItems:"center", gap:8 }}>
              <input type="checkbox" checked={form.is_active} onChange={e=>setForm({ ...form, is_active:e.target.checked })} /> Active (visible in sidebar)
            </label>
          </div>

          <div style={{ marginTop:14, display:"flex", gap:10 }}>
            <button style={btnPrimary} disabled={busy} onClick={save}>{busy?"Saving...":"Save"}</button>
            <button style={btnGhost} onClick={close}>Cancel</button>
          </div>
        </div>
      )}

      <div style={{ overflowX:"auto" }}>
        <table style={table}>
          <thead><tr>{["Title","Slug","Visible To","Sort","Active","Actions"].map(h=><th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>
            {pages.map(p => (
              <tr key={p.id} style={{ borderBottom:"1px solid var(--border)" }}>
                <td style={td}>{p.title}</td>
                <td style={{ ...td, fontFamily:"monospace", fontSize:12 }}>{p.slug}</td>
                <td style={td}>{(p.visible_to && p.visible_to.length) ? p.visible_to.join(", ") : "All roles"}</td>
                <td style={td}>{p.sort_order}</td>
                <td style={td}>{p.is_active ? "Yes" : "No"}</td>
                <td style={{ ...td, whiteSpace:"nowrap" }}>
                  <button style={btnSm} onClick={()=>openEdit(p)}>Edit</button>
                  <button style={{ ...btnSm, color:"#a12622" }} onClick={()=>del(p)}>Delete</button>
                </td>
              </tr>
            ))}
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
const btnSm      = { padding:"4px 8px", background:"transparent", border:"1px solid var(--border)", borderRadius:3, fontSize:11, cursor:"pointer", marginRight:5, color:"var(--brown)" };
const flashBox   = { padding:"9px 12px", borderRadius:4, fontSize:13, marginBottom:12 };
