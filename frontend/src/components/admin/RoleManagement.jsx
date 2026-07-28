import { useEffect, useState } from "react";
import api from "../../utils/api";

const ANALYTICS_TAB_OPTIONS = [
  { id:"overview", label:"Overview" },
  { id:"journey",  label:"Journey of Query" },
  { id:"indas",    label:"Category Analytics" },
  { id:"groups",   label:"Group & Member Stats" },
  { id:"offices",  label:"Office Analytics" },
];

// Navbar items a Super Admin can hide per-role. Ids match the tabs in TopNav / App.
const NAV_ITEM_OPTIONS = [
  { id:"home",            label:"Dashboard" },
  { id:"all-tickets",     label:"Tickets - All Tickets" },
  { id:"tickets",         label:"Tickets - My Tickets" },
  { id:"resolved",        label:"Tickets - Resolved" },
  { id:"pending",         label:"Tickets - Pending" },
  { id:"reopen-requests", label:"Tickets - Reopen" },
  { id:"my-actions",      label:"Tickets - My Actions" },
  { id:"meetings",        label:"Meeting" },
  { id:"analytics",       label:"Analytics" },
  { id:"reports",         label:"Reports" },
  { id:"lms",             label:"Knowledge" },
  { id:"help",            label:"Help" },
  { id:"formbuilder",     label:"More - Form Builder" },
  { id:"manage",          label:"More - Manage" },
  { id:"data",            label:"More - Query Data" },
];

const blank = {
  role_key:"", label:"", requires_otp:true, view_all_tickets:false,
  can_edit_form:false, edit_all_tickets:false, see_all_meetings:false, view_all_reports:false, is_escalation_team:false, escalation_targets:"", sort_order:50,
  analytics_tabs:[], nav_hidden:[],
};

export default function RoleManagement() {
  const [roles, setRoles]   = useState([]);
  const [form,  setForm]    = useState(null);
  const [editId, setEditId] = useState(null);
  const [msg,   setMsg]     = useState(null);
  const [busy,  setBusy]    = useState(false);

  const flash = (text, ok=true) => { setMsg({ text, ok }); setTimeout(()=>setMsg(null), 3500); };

  async function load() {
    try { const { data } = await api.get("/api/manage/roles"); setRoles(data); }
    catch { flash("Failed to load roles", false); }
  }
  useEffect(() => { load(); }, []);

  const openNew  = () => { setEditId(null); setForm({ ...blank }); };
  const openEdit = (r) => { setEditId(r.id); setForm({
    role_key: r.role_key, label: r.label,
    requires_otp: !!r.requires_otp, view_all_tickets: !!r.view_all_tickets,
    can_edit_form: !!r.can_edit_form,
    edit_all_tickets: !!r.edit_all_tickets, see_all_meetings: !!r.see_all_meetings, view_all_reports: !!r.view_all_reports,
    is_escalation_team: !!r.is_escalation_team,
    escalation_targets: (r.escalation_targets || []).join(", "),
    analytics_tabs: r.analytics_tabs || [],
    nav_hidden: r.nav_hidden || [],
    sort_order: r.sort_order,
    is_system: !!r.is_system, is_admin: !!r.is_admin, role_key_locked: r.role_key,
  }); };
  const close = () => setForm(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const toggleAnalyticsTab = (id) => setForm(f => ({ ...f, analytics_tabs: f.analytics_tabs.includes(id)
    ? f.analytics_tabs.filter(t => t !== id) : [...f.analytics_tabs, id] }));
  const toggleNavHidden = (id) => setForm(f => ({ ...f, nav_hidden: (f.nav_hidden||[]).includes(id)
    ? f.nav_hidden.filter(t => t !== id) : [...(f.nav_hidden||[]), id] }));

  async function save() {
    if (!editId && !form.role_key.trim()) { flash("Role key is required", false); return; }
    if (!form.label.trim()) { flash("Label is required", false); return; }
    setBusy(true);
    try {
      const body = {
        label: form.label, view_all_tickets: form.view_all_tickets,
        can_edit_form: form.can_edit_form,
        edit_all_tickets: form.edit_all_tickets, see_all_meetings: form.see_all_meetings, view_all_reports: form.view_all_reports,
        is_escalation_team: form.is_escalation_team,
        escalation_targets: form.escalation_targets, analytics_tabs: form.analytics_tabs,
        nav_hidden: form.nav_hidden, sort_order: form.sort_order,
      };
      if (editId) await api.put(`/api/manage/roles/${editId}`, body);
      else        await api.post("/api/manage/roles", { ...body, role_key: form.role_key.trim().toLowerCase() });
      flash(editId ? "Role updated" : "Role created");
      close(); load();
    } catch (e) { flash(e.response?.data?.error || "Save failed", false); }
    finally { setBusy(false); }
  }

  async function del(r) {
    if (!window.confirm(`Delete role "${r.label}"? This cannot be undone.`)) return;
    try { await api.delete(`/api/manage/roles/${r.id}`); flash("Role deleted"); load(); }
    catch (e) { flash(e.response?.data?.error || "Delete failed", false); }
  }

  return (
    <div>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
        <div style={{ fontSize:13, color:"var(--text-mid)" }}>
          {roles.length} roles · controls ticket view/edit scope, form access, escalation targets, and per-role navbar visibility
        </div>
        <button style={btnPrimary} onClick={openNew}>+ Add Role</button>
      </div>

      {msg && <div style={{ ...flashBox, background: msg.ok?"#e8f5e9":"#fdecea",
        color: msg.ok?"#256029":"#a12622", border:`1px solid ${msg.ok?"#b6dfbb":"#f5c6cb"}` }}>{msg.text}</div>}

      {form && (
        <div style={panel}>
          <div style={{ fontWeight:700, color:"var(--brown)", marginBottom:10 }}>
            {editId ? `Edit Role — ${form.label}` : "New Role"}
          </div>
          <div style={grid}>
            <L label="Role Key * (used internally, cannot be changed later)">
              <input style={inp} value={form.role_key} onChange={set("role_key")}
                disabled={!!editId} placeholder="e.g. auditor_l2"
                title={editId ? "Role key cannot be changed after creation" : ""} />
            </L>
            <L label="Display Label *">
              <input style={inp} value={form.label} onChange={set("label")} placeholder="e.g. Auditor Level 2" />
            </L>
            <L label="Escalation Targets (comma-separated group/role labels)">
              <input style={inp} value={form.escalation_targets} onChange={set("escalation_targets")}
                placeholder="e.g. CoEFA, Headquarters, Admin" />
            </L>
            <L label="Sort Order">
              <input type="number" style={inp} value={form.sort_order} onChange={set("sort_order")} />
            </L>
          </div>

          <div style={{ marginTop:14, display:"flex", flexDirection:"column", gap:9 }}>
            {form.is_admin && (
              <div style={{ fontSize:11.5, color:"var(--text-muted)", fontStyle:"italic" }}>
                This role has full admin access (protected, cannot be changed here).
              </div>
            )}
            <div style={{ fontSize:11.5, color:"var(--text-muted)", fontStyle:"italic" }}>
              {form.role_key_locked === "super_admin"
                ? "OTP at login: not required (Super Admin is exempt)."
                : "OTP at login: required for all roles (locked by policy)."}
            </div>
            <Check label="Can view all tickets (All Tickets oversight)" checked={form.view_all_tickets} onChange={set("view_all_tickets")} />
            <Check label="Edit all tickets (act on any ticket, not just own)" checked={form.edit_all_tickets} onChange={set("edit_all_tickets")} />
            <Check label="Can see all scheduled meetings" checked={form.see_all_meetings} onChange={set("see_all_meetings")} />
            <Check label="Can view all reports (All Performance)" checked={form.view_all_reports} onChange={set("view_all_reports")} />
            <Check label="Can edit the Query Form (Form Builder)" checked={form.can_edit_form} onChange={set("can_edit_form")} />
            <Check label="Escalation-team access (Analytics, full-scope Reports)"
              checked={form.is_escalation_team} onChange={set("is_escalation_team")} />
          </div>

          {form.is_escalation_team && (
            <div style={{ marginTop:12 }}>
              <label style={{ display:"block", fontSize:11, fontWeight:700, color:"var(--text-mid)", textTransform:"uppercase", letterSpacing:.5, marginBottom:4 }}>
                Analytics Tabs Visible (leave all unchecked = all tabs visible)
              </label>
              <div style={{ display:"flex", flexWrap:"wrap", gap:10 }}>
                {ANALYTICS_TAB_OPTIONS.map(t => (
                  <label key={t.id} style={{ display:"flex", alignItems:"center", gap:6, fontSize:12.5, cursor:"pointer" }}>
                    <input type="checkbox" checked={form.analytics_tabs.includes(t.id)} onChange={()=>toggleAnalyticsTab(t.id)} /> {t.label}
                  </label>
                ))}
              </div>
            </div>
          )}

          <div style={{ marginTop:14 }}>
            <label style={{ display:"block", fontSize:11, fontWeight:700, color:"var(--text-mid)", textTransform:"uppercase", letterSpacing:.5, marginBottom:4 }}>
              Hide navbar items for this role (leave unchecked = visible per its permissions)
            </label>
            {form.role_key_locked === "super_admin" ? (
              <div style={{ fontSize:11.5, color:"var(--text-muted)", fontStyle:"italic" }}>Super Admin always sees every navbar item.</div>
            ) : (
              <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))", gap:"6px 14px" }}>
                {NAV_ITEM_OPTIONS.map(n => (
                  <label key={n.id} style={{ display:"flex", alignItems:"center", gap:6, fontSize:12.5, cursor:"pointer" }}>
                    <input type="checkbox" checked={(form.nav_hidden||[]).includes(n.id)} onChange={()=>toggleNavHidden(n.id)} /> {n.label}
                  </label>
                ))}
              </div>
            )}
          </div>

          <div style={{ marginTop:14, display:"flex", gap:10 }}>
            <button style={btnPrimary} disabled={busy} onClick={save}>{busy?"Saving...":"Save"}</button>
            <button style={btnGhost} onClick={close}>Cancel</button>
          </div>
        </div>
      )}

      <div style={{ overflowX:"auto" }}>
        <table style={table}>
          <thead><tr>
            {["Label","Key","OTP","View All","Edit All","Meetings","Reports","Edit Form","Esc Team","Type","Actions"].map(h =>
              <th key={h} style={th}>{h}</th>)}
          </tr></thead>
          <tbody>
            {roles.map(r => (
              <tr key={r.id} style={{ borderBottom:"1px solid var(--border)" }}>
                <td style={td}>{r.label}</td>
                <td style={{ ...td, fontFamily:"monospace", fontSize:12 }}>{r.role_key}</td>
                <td style={td}>{r.requires_otp ? "Yes" : "No"}</td>
                <td style={td}>{r.view_all_tickets ? "Yes" : "No"}</td>
                <td style={td}>{r.edit_all_tickets ? "Yes" : "No"}</td>
                <td style={td}>{r.see_all_meetings ? "All" : "Own"}</td>
                <td style={td}>{r.view_all_reports ? "All" : "Own"}</td>
                <td style={td}>{r.can_edit_form ? "Yes" : "No"}</td>
                <td style={td}>{r.is_escalation_team ? "Yes" : "No"}</td>
                <td style={td}>{r.is_system ? "Built-in" : "Custom"}</td>
                <td style={{ ...td, whiteSpace:"nowrap" }}>
                  <button style={btnSm} onClick={()=>openEdit(r)}>Edit</button>
                  {!r.is_system && (
                    <button style={{ ...btnSm, color:"#a12622" }} onClick={()=>del(r)}>Delete</button>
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

const Check = ({ label, checked, onChange, disabled }) => (
  <label style={{ display:"flex", alignItems:"center", gap:8, fontSize:13, cursor: disabled ? "not-allowed" : "pointer",
    color: disabled ? "var(--text-muted)" : "var(--text)" }}>
    <input type="checkbox" checked={checked} onChange={onChange} disabled={disabled} /> {label}
  </label>
);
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
