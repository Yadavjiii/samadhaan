import { useEffect, useState } from "react";
import api from "../../utils/api";

// Friendly type names (Google-Forms style) mapped to internal types.
const TYPES = [
  { v:"text",     l:"Short answer" },
  { v:"textarea", l:"Paragraph" },
  { v:"radio",    l:"Multiple choice (one answer)" },
  { v:"checkbox", l:"Checkboxes (multiple answers)" },
  { v:"select",   l:"Dropdown" },
  { v:"email",    l:"Email" },
  { v:"tel",      l:"Phone" },
  { v:"number",   l:"Number" },
  { v:"date",     l:"Date" },
  { v:"time",     l:"Time" },
  { v:"file",     l:"File upload" },
  { v:"heading",  l:"Section heading (no answer)" },
  { v:"office-select", l:"Office / Department picker" },
  { v:"group-select",  l:"Group / Category picker (live)" },
];
const OPTION_TYPES = ["select","radio","checkbox"];
const typeLabel = (v) => (TYPES.find(t => t.v === v)?.l || v);
const blank = { label:"", description:"", field_type:"text", options:"", is_required:false, is_active:true };

export default function FormBuilder() {
  const [fields, setFields] = useState([]);
  const [form, setForm]     = useState(null);
  const [editId, setEditId] = useState(null);
  const [msg, setMsg]       = useState(null);

  const flash = (text, ok=true) => { setMsg({ text, ok }); setTimeout(()=>setMsg(null), 3000); };

  async function load() {
    try { const { data } = await api.get("/api/form"); setFields(data); }
    catch { flash("Failed to load fields", false); }
  }
  useEffect(() => { load(); }, []);

  const openNew  = () => { setEditId(null); setForm({ ...blank }); };
  const openEdit = (f) => { setEditId(f.id); setForm({
    label:f.label, description:f.description||"", field_type:f.field_type, options:f.options||"",
    is_required:!!f.is_required, is_active:!!f.is_active, is_core:!!f.is_core }); };
  const close = () => setForm(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type==="checkbox" ? e.target.checked : e.target.value });
  const showOptions = form && OPTION_TYPES.includes(form.field_type);
  const isHeading   = form && form.field_type === "heading";

  async function save() {
    if (!form.label.trim()) { flash("Label is required", false); return; }
    try {
      const body = { label:form.label, description:form.description, field_type:form.field_type,
        options:form.options, is_required:form.is_required, is_active:form.is_active };
      if (editId) await api.put(`/api/form/${editId}`, body);
      else        await api.post("/api/form", body);
      flash("Saved"); close(); load();
    } catch (e) { flash(e.response?.data?.error || "Save failed", false); }
  }

  async function del(f) {
    if (f.is_core) { flash("Core fields can be hidden but not deleted", false); return; }
    if (!window.confirm(`Delete question "${f.label}"?`)) return;
    try { await api.delete(`/api/form/${f.id}`); flash("Deleted"); load(); }
    catch (e) { flash(e.response?.data?.error || "Delete failed", false); }
  }

  async function move(idx, dir) {
    const arr = [...fields]; const j = idx + dir;
    if (j < 0 || j >= arr.length) return;
    [arr[idx], arr[j]] = [arr[j], arr[idx]];
    setFields(arr);
    try { await api.post("/api/form/reorder", { order: arr.map(f => f.id) }); }
    catch { flash("Reorder failed", false); load(); }
  }

  async function toggleActive(f) {
    try { await api.put(`/api/form/${f.id}`, { is_active: !f.is_active }); load(); }
    catch (e) { flash(e.response?.data?.error || "Update failed", false); }
  }

  return (
    <div>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
        <div style={{ fontSize:13, color:"var(--text-mid)" }}>
          {fields.length} items · reorder with arrows · changes apply to the public form instantly
        </div>
        <button style={btnPrimary} onClick={openNew}>+ Add Question</button>
      </div>

      {msg && <div style={{ ...flashBox, background: msg.ok?"#e8f5e9":"#fdecea",
        color: msg.ok?"#256029":"#a12622", border:`1px solid ${msg.ok?"#b6dfbb":"#f5c6cb"}` }}>{msg.text}</div>}

      {form && (
        <div style={panel}>
          <div style={{ fontWeight:700, color:"var(--brown)", marginBottom:10 }}>
            {editId ? (form.is_core ? "Edit Question (core)" : "Edit Question") : "New Question"}
          </div>
          <div style={grid}>
            <L label="Label / Question *"><input style={inp} value={form.label} onChange={set("label")} /></L>
            <L label="Type">
              <select style={inp} value={form.field_type} onChange={set("field_type")} disabled={form.is_core}>
                {TYPES.map(t => <option key={t.v} value={t.v}>{t.l}</option>)}
              </select>
            </L>
            {!isHeading && (
              <L label="Help text (optional, shown under the question)">
                <input style={inp} value={form.description} onChange={set("description")} />
              </L>
            )}
            {showOptions && (
              <L label="Choices (one per line)">
                <textarea style={{ ...inp, minHeight:80 }} value={form.options} onChange={set("options")}
                  placeholder={"Option A\nOption B\nOption C"} />
              </L>
            )}
            {!isHeading && (
              <div style={{ display:"flex", flexDirection:"column", gap:8, paddingTop:18 }}>
                <label style={chk}><input type="checkbox" checked={form.is_required} onChange={set("is_required")} /> Required</label>
                <label style={chk}><input type="checkbox" checked={form.is_active} onChange={set("is_active")} /> Show on form</label>
              </div>
            )}
            {isHeading && (
              <L label="Show on form">
                <label style={{ ...chk, paddingTop:8 }}><input type="checkbox" checked={form.is_active} onChange={set("is_active")} /> Visible</label>
              </L>
            )}
          </div>
          {form.is_core && <div style={{ fontSize:11, color:"var(--text-muted)", marginTop:6 }}>
            Core question: you can relabel, add help text, edit choices, toggle required/visible. Its type and storage are fixed.
          </div>}
          <div style={{ marginTop:12, display:"flex", gap:10 }}>
            <button style={btnPrimary} onClick={save}>Save</button>
            <button style={btnGhost} onClick={close}>Cancel</button>
          </div>
        </div>
      )}

      <div style={{ overflowX:"auto" }}>
        <table style={table}>
          <thead><tr>{["Order","Label","Type","Required","Visible","Kind","Actions"].map(h=><th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>
            {fields.map((f, i) => (
              <tr key={f.id} style={{ borderBottom:"1px solid var(--border)", opacity: f.is_active?1:0.5 }}>
                <td style={{ ...td, whiteSpace:"nowrap" }}>
                  <button style={arrow} onClick={()=>move(i,-1)} disabled={i===0}>↑</button>
                  <button style={arrow} onClick={()=>move(i,1)} disabled={i===fields.length-1}>↓</button>
                </td>
                <td style={td}>{f.label}</td>
                <td style={td}>{typeLabel(f.field_type)}</td>
                <td style={td}>{f.field_type==="heading" ? "—" : (f.is_required ? "Yes" : "No")}</td>
                <td style={td}><button style={btnSm} onClick={()=>toggleActive(f)}>{f.is_active ? "Hide" : "Show"}</button></td>
                <td style={td}>{f.is_core ? "Core" : "Custom"}</td>
                <td style={{ ...td, whiteSpace:"nowrap" }}>
                  <button style={btnSm} onClick={()=>openEdit(f)}>Edit</button>
                  <button style={{ ...btnSm, color: f.is_core?"#bbb":"#a12622" }} onClick={()=>del(f)} disabled={f.is_core}>Delete</button>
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
const chk   = { fontSize:13, display:"flex", alignItems:"center", gap:8 };
const table = { width:"100%", borderCollapse:"collapse", background:"#fff", fontSize:13 };
const th    = { textAlign:"left", padding:"9px 10px", background:"var(--cream)", color:"var(--brown)", fontSize:11, textTransform:"uppercase", letterSpacing:.5, borderBottom:"2px solid var(--brown)" };
const td    = { padding:"8px 10px", color:"var(--text)" };
const btnPrimary = { padding:"8px 16px", background:"var(--brown)", color:"#fff", border:"none", borderRadius:4, fontSize:13, cursor:"pointer" };
const btnGhost   = { padding:"8px 16px", background:"#fff", color:"var(--brown)", border:"1px solid var(--brown)", borderRadius:4, fontSize:13, cursor:"pointer" };
const btnSm      = { padding:"4px 8px", background:"transparent", border:"1px solid var(--border)", borderRadius:3, fontSize:11, cursor:"pointer", marginRight:5, color:"var(--brown)" };
const arrow      = { padding:"2px 7px", marginRight:3, border:"1px solid var(--border)", borderRadius:3, background:"#fff", cursor:"pointer", fontSize:12 };
const flashBox   = { padding:"9px 12px", borderRadius:4, fontSize:13, marginBottom:12 };
