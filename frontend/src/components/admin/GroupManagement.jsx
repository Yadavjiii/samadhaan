import { useEffect, useState } from "react";
import api from "../../utils/api";

const blank = { name:"", kind:"querist", escalation_targets:[], teams_link:"", is_active:true, sort_order:50 };

export default function GroupManagement() {
  const [groups, setGroups] = useState([]);
  const [form,   setForm]   = useState(null);
  const [editId, setEditId] = useState(null);
  const [msg,    setMsg]    = useState(null);
  const [busy,   setBusy]   = useState(false);

  const flash = (text, ok=true) => { setMsg({ text, ok }); setTimeout(()=>setMsg(null), 3500); };

  async function load() {
    try { const { data } = await api.get("/api/manage/groups"); setGroups(data); }
    catch { flash("Failed to load groups", false); }
  }
  useEffect(() => { load(); }, []);

  const openNew  = () => { setEditId(null); setForm({ ...blank }); };
  const openEdit = (g) => { setEditId(g.id); setForm({
    name: g.name, kind: g.kind || "querist",
    escalation_targets: Array.isArray(g.escalation_targets) ? g.escalation_targets : [],
    teams_link: g.teams_link || "", is_active: !!g.is_active,
    sort_order: g.sort_order, is_system: !!g.is_system,
  }); };
  const toggleTarget = (name) => setForm(f => ({ ...f, escalation_targets: (f.escalation_targets||[]).includes(name)
    ? f.escalation_targets.filter(t => t !== name) : [...(f.escalation_targets||[]), name] }));
  const close = () => setForm(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  async function save() {
    if (!form.name.trim()) { flash("Group name is required", false); return; }
    setBusy(true);
    try {
      const body = { name: form.name, kind: form.kind, escalation_targets: form.escalation_targets || [], teams_link: form.teams_link || null, is_active: form.is_active, sort_order: form.sort_order };
      if (editId) await api.put(`/api/manage/groups/${editId}`, body);
      else        await api.post("/api/manage/groups", body);
      flash(editId ? "Group updated" : "Group created");
      close(); load();
    } catch (e) { flash(e.response?.data?.error || "Save failed", false); }
    finally { setBusy(false); }
  }

  async function del(g) {
    if (!window.confirm(`Delete group "${g.name}"? This cannot be undone.`)) return;
    try { await api.delete(`/api/manage/groups/${g.id}`); flash("Group deleted"); load(); }
    catch (e) { flash(e.response?.data?.error || "Delete failed", false); }
  }

  return (
    <div>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
        <div style={{ fontSize:13, color:"var(--text-mid)" }}>
          {groups.length} groups · used in assign-to dropdowns, Teams links, and query routing
        </div>
        <button style={btnPrimary} onClick={openNew}>+ Add Group</button>
      </div>

      {msg && <div style={{ ...flashBox, background: msg.ok?"#e8f5e9":"#fdecea",
        color: msg.ok?"#256029":"#a12622", border:`1px solid ${msg.ok?"#b6dfbb":"#f5c6cb"}` }}>{msg.text}</div>}

      {form && (
        <div style={panel}>
          <div style={{ fontWeight:700, color:"var(--brown)", marginBottom:10 }}>{editId ? `Edit Group — ${form.name}` : "New Group"}</div>
          <div style={grid}>
            <L label="Group Name *">
              <input style={inp} value={form.name} onChange={set("name")}
                disabled={!!form.is_system} placeholder="e.g. Group IX"
                title={form.is_system ? "Built-in group names cannot be renamed" : ""} />
            </L>
            <L label="Group Kind">
              <select style={inp} value={form.kind} onChange={set("kind")}>
                <option value="querist">Querist group (query subjects)</option>
                <option value="higher_official">Higher Official group</option>
                <option value="dg">DG group</option>
                <option value="internal">Internal (hidden)</option>
              </select>
            </L>
            <L label="Microsoft Teams Meeting Link">
              <input style={inp} value={form.teams_link} onChange={set("teams_link")} placeholder="https://teams.microsoft.com/meet/..." />
            </L>
            <L label="Sort Order">
              <input type="number" style={inp} value={form.sort_order} onChange={set("sort_order")} />
            </L>
            <L label="Active">
              <label style={{ fontSize:13, display:"flex", alignItems:"center", gap:8, paddingTop:8 }}>
                <input type="checkbox" checked={form.is_active} onChange={set("is_active")} /> Available for assignment
              </label>
            </L>
          </div>
          <div style={{ marginTop:14 }}>
            <label style={{ display:"block", fontSize:11, fontWeight:700, color:"var(--text-mid)", textTransform:"uppercase", letterSpacing:.5, marginBottom:4 }}>
              Can escalate to (Higher Official / DG groups this group may escalate a query to)
            </label>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))", gap:"6px 14px", maxHeight:180, overflowY:"auto", padding:"4px 2px" }}>
              {groups.filter(g => (g.kind==="higher_official"||g.kind==="dg") && g.name !== form.name).map(g => (
                <label key={g.id} style={{ display:"flex", alignItems:"center", gap:6, fontSize:12.5, cursor:"pointer" }}>
                  <input type="checkbox" checked={(form.escalation_targets||[]).includes(g.name)} onChange={()=>toggleTarget(g.name)} />
                  {g.name} <span style={{ color:"var(--text-muted)", fontSize:10 }}>({g.kind==="dg"?"DG":"HQ"})</span>
                </label>
              ))}
              {groups.filter(g => (g.kind==="higher_official"||g.kind==="dg") && g.name !== form.name).length === 0 &&
                <span style={{ fontSize:12, color:"var(--text-muted)" }}>No Higher Official / DG groups yet.</span>}
            </div>
          </div>

          <div style={{ marginTop:14, display:"flex", gap:10 }}>
            <button style={btnPrimary} disabled={busy} onClick={save}>{busy?"Saving...":"Save"}</button>
            <button style={btnGhost} onClick={close}>Cancel</button>
          </div>
        </div>
      )}

      <div style={{ overflowX:"auto" }}>
        <table style={table}>
          <thead><tr>{["Name","Kind","Teams Link","Active","Type","Actions"].map(h=><th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>
            {groups.map(g => (
              <tr key={g.id} style={{ borderBottom:"1px solid var(--border)" }}>
                <td style={td}>{g.name}</td>
                <td style={td}>{({querist:"Querist",higher_official:"Higher Official",dg:"DG",internal:"Internal"})[g.kind||"querist"]}</td>
                <td style={{ ...td, maxWidth:280, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", fontSize:11.5 }}>
                  {g.teams_link || "—"}
                </td>
                <td style={td}>{g.is_active ? "Yes" : "No"}</td>
                <td style={td}>{g.is_system ? "Built-in" : "Custom"}</td>
                <td style={{ ...td, whiteSpace:"nowrap" }}>
                  <button style={btnSm} onClick={()=>openEdit(g)}>Edit</button>
                  {!g.is_system && (
                    <button style={{ ...btnSm, color:"#a12622" }} onClick={()=>del(g)}>Delete</button>
                  )}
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
