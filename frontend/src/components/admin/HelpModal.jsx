import { useState } from "react";
import api from "../../utils/api";

const lbl = { fontSize:10, fontWeight:700, color:"var(--text-muted)", textTransform:"uppercase", letterSpacing:.5, marginBottom:3, display:"block" };
const inp = { width:"100%", padding:"8px 10px", fontSize:12, border:"1px solid var(--border)", borderRadius:4, background:"#fff", color:"var(--text)" };

export default function HelpModal({ contact, onClose, onSaved }) {
  const isEdit = !!contact;
  const [f, setF] = useState({
    category: contact?.category || "General",
    name: contact?.name || "",
    designation: contact?.designation || "",
    email: contact?.email || "",
    phone: contact?.phone || "",
    notes: contact?.notes || "",
    sort_order: contact?.sort_order ?? 0,
    is_active: contact ? contact.is_active === 1 : true,
  });
  const [saving, setSaving] = useState(false);
  const set = (k,v) => setF(s => ({ ...s, [k]: v }));

  async function save() {
    setSaving(true);
    try {
      if (isEdit) await api.put(`/api/help/${contact.id}`, f);
      else        await api.post(`/api/help`, f);
      onSaved(isEdit ? "Contact updated" : "Contact added", "success");
      onClose();
    } catch (e) { onSaved(e.response?.data?.error || "Save failed", "error"); }
    finally { setSaving(false); }
  }

  return (
    <div onClick={onClose} style={{ position:"fixed", inset:0, background:"rgba(26,10,0,.45)",
      display:"flex", alignItems:"center", justifyContent:"center", zIndex:800, padding:20 }}>
      <div onClick={e=>e.stopPropagation()} style={{ background:"#fff", borderRadius:6, width:"min(560px,96vw)",
        maxHeight:"92vh", display:"flex", flexDirection:"column", boxShadow:"0 10px 40px rgba(0,0,0,.3)" }}>
        <div style={{ background:"var(--brown)", color:"#fff", padding:"14px 20px",
          display:"flex", justifyContent:"space-between", alignItems:"center", borderRadius:"6px 6px 0 0" }}>
          <div style={{ fontSize:14, fontWeight:700 }}>{isEdit ? "Edit Help Contact" : "Add Help Contact"}</div>
          <button onClick={onClose} style={{ background:"rgba(255,255,255,.12)", border:"none",
            color:"#fff", width:28, height:28, borderRadius:4, cursor:"pointer", fontSize:16 }}>×</button>
        </div>

        <div style={{ padding:"18px 20px", overflowY:"auto", display:"flex", flexDirection:"column", gap:12 }}>
          <div>
            <span style={lbl}>Category / Heading</span>
            <input style={inp} value={f.category} onChange={e=>set("category", e.target.value)}
              placeholder="e.g. Technical Support, General Queries" />
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
            <div><span style={lbl}>Name</span>
              <input style={inp} value={f.name} onChange={e=>set("name", e.target.value)} /></div>
            <div><span style={lbl}>Designation</span>
              <input style={inp} value={f.designation} onChange={e=>set("designation", e.target.value)} /></div>
            <div><span style={lbl}>Email</span>
              <input style={inp} value={f.email} onChange={e=>set("email", e.target.value)} /></div>
            <div><span style={lbl}>Phone</span>
              <input style={inp} value={f.phone} onChange={e=>set("phone", e.target.value)} /></div>
          </div>
          <div>
            <span style={lbl}>Notes / Details</span>
            <textarea style={{ ...inp, minHeight:60, resize:"vertical", fontFamily:"inherit" }}
              value={f.notes} onChange={e=>set("notes", e.target.value)} />
          </div>
          <div style={{ display:"flex", gap:16, alignItems:"center" }}>
            <div style={{ width:120 }}>
              <span style={lbl}>Sort order</span>
              <input type="number" style={inp} value={f.sort_order} onChange={e=>set("sort_order", e.target.value)} />
            </div>
            <label style={{ display:"flex", alignItems:"center", gap:7, fontSize:12, marginTop:14, cursor:"pointer" }}>
              <input type="checkbox" checked={f.is_active} onChange={e=>set("is_active", e.target.checked)} />
              Active (visible on Help page)
            </label>
          </div>
        </div>

        <div style={{ padding:"12px 20px", borderTop:"1px solid var(--border)", display:"flex", justifyContent:"flex-end", gap:8 }}>
          <button onClick={onClose} style={{ padding:"8px 18px", background:"#fff", color:"var(--text-mid)",
            border:"1px solid var(--border)", borderRadius:4, cursor:"pointer", fontSize:12, fontWeight:700 }}>CANCEL</button>
          <button onClick={save} disabled={saving} style={{ padding:"8px 18px", background:"var(--brown)",
            color:"#fff", border:"none", borderRadius:4, cursor:saving?"wait":"pointer", fontSize:12, fontWeight:700, opacity:saving?.7:1 }}>
            {saving ? "SAVING..." : "SAVE"}
          </button>
        </div>
      </div>
    </div>
  );
}
