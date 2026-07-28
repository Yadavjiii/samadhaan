import { useEffect, useState } from "react";
import api from "../../utils/api";

const blank  = { full_name:"", username:"", email:"", password:"", role:"member", group_name:"", is_active:true };

export default function UserManagement() {
  const [users, setUsers]   = useState([]);
  const [roles, setRoles]   = useState([]);
  const [groups, setGroups] = useState([]);
  const [form,  setForm]    = useState(null);   // null = closed; object = open (create/edit)
  const [editId, setEditId] = useState(null);
  const [msg,   setMsg]     = useState(null);   // { text, ok }
  const [busy,  setBusy]    = useState(false);

  const flash = (text, ok=true) => { setMsg({ text, ok }); setTimeout(()=>setMsg(null), 3000); };

  async function load() {
    try {
      const [u, r, g] = await Promise.all([
        api.get("/api/manage/users"),
        api.get("/api/manage/roles"),
        api.get("/api/manage/groups"),
      ]);
      setUsers(u.data); setRoles(r.data); setGroups(g.data.filter(x => x.is_active));
    }
    catch { flash("Failed to load users", false); }
  }
  useEffect(() => { load(); }, []);

  const roleLabel = (key) => roles.find(r => r.role_key === key)?.label || key;
  const isAdminRole = (key) => !!roles.find(r => r.role_key === key)?.is_admin;

  const openNew  = () => { setEditId(null); setForm({ ...blank, role: roles[0]?.role_key || "member", group_name: groups[0]?.name || "" }); };
  const openEdit = (u) => { setEditId(u.id); setForm({
    full_name:u.full_name, username:u.username, email:u.email||"", password:"",
    role:u.role, group_name:u.group_name||(groups[0]?.name||""), is_active:!!u.is_active }); };
  const close = () => setForm(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type==="checkbox" ? e.target.checked : e.target.value });
  const isGroupRole = form && !isAdminRole(form.role);

  async function save() {
    if (!form.full_name || !form.username || (!editId && !form.password)) {
      flash("Name, username" + (editId?"":" and password") + " are required", false); return;
    }
    setBusy(true);
    try {
      const body = { full_name:form.full_name, username:form.username, email:form.email,
        role:form.role, group_name:isGroupRole?form.group_name:null, is_active:form.is_active };
      if (editId) await api.put(`/api/manage/users/${editId}`, body);
      else        await api.post("/api/manage/users", { ...body, password:form.password });
      flash(editId ? "User updated" : "User created");
      close(); load();
    } catch (e) { flash(e.response?.data?.error || "Save failed", false); }
    finally { setBusy(false); }
  }

  async function resetPw(u) {
    const pw = window.prompt(`New password for ${u.full_name}:`);
    if (!pw) return;
    try { await api.put(`/api/manage/users/${u.id}/password`, { password: pw }); flash("Password reset"); }
    catch (e) { flash(e.response?.data?.error || "Reset failed", false); }
  }

  async function del(u) {
    if (!window.confirm(`Delete ${u.full_name} (${u.username})? This cannot be undone.`)) return;
    try { await api.delete(`/api/manage/users/${u.id}`); flash("User deleted"); load(); }
    catch (e) { flash(e.response?.data?.error || "Delete failed", false); }
  }

  return (
    <div>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
        <div style={{ fontSize:13, color:"var(--text-mid)" }}>{users.length} users</div>
        <button style={btnPrimary} onClick={openNew}>+ Add User</button>
      </div>

      {msg && <div style={{ ...flashBox, background: msg.ok?"#e8f5e9":"#fdecea",
        color: msg.ok?"#256029":"#a12622", border:`1px solid ${msg.ok?"#b6dfbb":"#f5c6cb"}` }}>{msg.text}</div>}

      {form && (
        <div style={panel}>
          <div style={{ fontWeight:700, color:"var(--brown)", marginBottom:10 }}>
            {editId ? "Edit User" : "New User"}
          </div>
          <div style={grid}>
            <L label="Full Name *"><input style={inp} value={form.full_name} onChange={set("full_name")} /></L>
            <L label="Username (login) *"><input style={inp} value={form.username} onChange={set("username")} /></L>
            <L label="Email"><input style={inp} value={form.email} onChange={set("email")} /></L>
            <L label="Role *">
              <select style={inp} value={form.role} onChange={set("role")}>
                {roles.map(r => <option key={r.role_key} value={r.role_key}>{r.label}</option>)}
              </select>
            </L>
            {isGroupRole && (
              <L label="Group">
                <select style={inp} value={form.group_name} onChange={set("group_name")}>
                  {groups.map(g => <option key={g.name} value={g.name}>{g.name}</option>)}
                </select>
              </L>
            )}
            {!editId && <L label="Password *"><input style={inp} value={form.password} onChange={set("password")} /></L>}
            <L label="Active">
              <label style={{ fontSize:13, display:"flex", alignItems:"center", gap:8, paddingTop:8 }}>
                <input type="checkbox" checked={form.is_active} onChange={set("is_active")} /> Account enabled
              </label>
            </L>
          </div>
          <div style={{ marginTop:12, display:"flex", gap:10 }}>
            <button style={btnPrimary} disabled={busy} onClick={save}>{busy?"Saving...":"Save"}</button>
            <button style={btnGhost} onClick={close}>Cancel</button>
          </div>
        </div>
      )}

      <div style={{ overflowX:"auto" }}>
        <table style={table}>
          <thead><tr>
            {["Name","Username","Role","Group","Active","Actions"].map(h =>
              <th key={h} style={th}>{h}</th>)}
          </tr></thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id} style={{ borderBottom:"1px solid var(--border)" }}>
                <td style={td}>{u.full_name}</td>
                <td style={{ ...td, fontFamily:"monospace", fontSize:12 }}>{u.username}</td>
                <td style={td}>{roleLabel(u.role)}</td>
                <td style={td}>{u.group_name || "—"}</td>
                <td style={td}>{u.is_active ? "Yes" : "No"}</td>
                <td style={{ ...td, whiteSpace:"nowrap" }}>
                  <button style={btnSm} onClick={()=>openEdit(u)}>Edit</button>
                  <button style={btnSm} onClick={()=>resetPw(u)}>Reset PW</button>
                  <button style={{ ...btnSm, color:"#a12622" }} onClick={()=>del(u)}>Delete</button>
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
