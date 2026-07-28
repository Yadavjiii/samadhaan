import { useEffect, useState } from "react";
import api from "../../utils/api";

export default function IndAsRouting() {
  const [rows, setRows]   = useState([]);
  const [groups, setGroups] = useState([]);   // live groups from Manage -> Groups
  const [form, setForm]   = useState(null);   // {ind_as, group_name}
  const [editId, setEditId] = useState(null);
  const [msg, setMsg]     = useState(null);

  const flash = (text, ok=true) => { setMsg({ text, ok }); setTimeout(()=>setMsg(null), 3000); };

  async function load() {
    try { const { data } = await api.get("/api/manage/routing"); setRows(data); }
    catch { flash("Failed to load routing", false); }
  }
  async function loadGroups() {
    try {
      const { data } = await api.get("/api/manage/groups");
      // Exclude the internal escalation group; querist-facing categories only.
      const names = (data || [])
        .filter(g => g.is_active && g.name !== "Higher Officials")
        .sort((a,b)=>(a.sort_order||0)-(b.sort_order||0))
        .map(g => g.name);
      setGroups(names);
    } catch { /* non-fatal: routing still lists existing mappings */ }
  }
  useEffect(() => { load(); loadGroups(); }, []);

  const groupOptions = groups.length ? groups : [...new Set(rows.map(r => r.group_name).filter(Boolean))];

  const openNew  = () => { setEditId(null); setForm({ ind_as:"", group_name: groupOptions[0] || "" }); };
  const openEdit = (r) => { setEditId(r.id); setForm({ ind_as:r.ind_as, group_name:r.group_name }); };
  const close = () => setForm(null);

  async function save() {
    if (!form.ind_as.trim()) { flash("Category is required", false); return; }
    try {
      if (editId) await api.put(`/api/manage/routing/${editId}`, form);
      else        await api.post("/api/manage/routing", form);
      flash("Saved"); close(); load();
    } catch (e) { flash(e.response?.data?.error || "Save failed", false); }
  }

  async function del(r) {
    if (!window.confirm(`Delete routing for ${r.ind_as}?`)) return;
    try { await api.delete(`/api/manage/routing/${r.id}`); flash("Deleted"); load(); }
    catch (e) { flash(e.response?.data?.error || "Delete failed", false); }
  }

  return (
    <div>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
        <div style={{ fontSize:13, color:"var(--text-mid)" }}>
          {rows.length} mappings · used to auto-assign new queries to a group
        </div>
        <button style={btnPrimary} onClick={openNew}>+ Add Mapping</button>
      </div>

      {msg && <div style={{ ...flashBox, background: msg.ok?"#e8f5e9":"#fdecea",
        color: msg.ok?"#256029":"#a12622", border:`1px solid ${msg.ok?"#b6dfbb":"#f5c6cb"}` }}>{msg.text}</div>}

      {form && (
        <div style={panel}>
          <div style={{ fontWeight:700, color:"var(--brown)", marginBottom:10 }}>{editId?"Edit Mapping":"New Mapping"}</div>
          <div style={{ display:"flex", gap:12, flexWrap:"wrap", alignItems:"flex-end" }}>
            <div>
              <label style={lbl}>Category / Keyword</label>
              <input style={inp} placeholder="e.g. Leave, Pension, GFR, Others"
                value={form.ind_as} onChange={e=>setForm({ ...form, ind_as:e.target.value })} />
            </div>
            <div>
              <label style={lbl}>Group</label>
              <select style={inp} value={form.group_name} onChange={e=>setForm({ ...form, group_name:e.target.value })}>
                {groupOptions.map(g => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
            <button style={btnPrimary} onClick={save}>Save</button>
            <button style={btnGhost} onClick={close}>Cancel</button>
          </div>
        </div>
      )}

      <div style={{ overflowX:"auto" }}>
        <table style={table}>
          <thead><tr>{["Category","Group","Actions"].map(h=><th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id} style={{ borderBottom:"1px solid var(--border)" }}>
                <td style={td}>{r.ind_as}</td>
                <td style={td}>{r.group_name}</td>
                <td style={{ ...td, whiteSpace:"nowrap" }}>
                  <button style={btnSm} onClick={()=>openEdit(r)}>Edit</button>
                  <button style={{ ...btnSm, color:"#a12622" }} onClick={()=>del(r)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const lbl   = { display:"block", fontSize:11, fontWeight:700, color:"var(--text-mid)", textTransform:"uppercase", letterSpacing:.5, marginBottom:4 };
const panel = { background:"#fff", border:"1px solid var(--border)", borderRadius:6, padding:16, marginBottom:14 };
const inp   = { padding:"8px 10px", border:"1px solid var(--border)", borderRadius:4, fontSize:13, minWidth:200 };
const table = { width:"100%", borderCollapse:"collapse", background:"#fff", fontSize:13 };
const th    = { textAlign:"left", padding:"9px 10px", background:"var(--cream)", color:"var(--brown)", fontSize:11, textTransform:"uppercase", letterSpacing:.5, borderBottom:"2px solid var(--brown)" };
const td    = { padding:"8px 10px", color:"var(--text)" };
const btnPrimary = { padding:"8px 16px", background:"var(--brown)", color:"#fff", border:"none", borderRadius:4, fontSize:13, cursor:"pointer" };
const btnGhost   = { padding:"8px 16px", background:"#fff", color:"var(--brown)", border:"1px solid var(--brown)", borderRadius:4, fontSize:13, cursor:"pointer" };
const btnSm      = { padding:"4px 8px", background:"transparent", border:"1px solid var(--border)", borderRadius:3, fontSize:11, cursor:"pointer", marginRight:5, color:"var(--brown)" };
const flashBox   = { padding:"9px 12px", borderRadius:4, fontSize:13, marginBottom:12 };
