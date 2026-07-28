import { useEffect, useState } from "react";
import api from "../../utils/api";

export default function SiteSettings() {
  const [settings, setSettings] = useState(null);
  const [msg,  setMsg]  = useState(null);
  const [busy, setBusy] = useState(false);

  const flash = (text, ok=true) => { setMsg({ text, ok }); setTimeout(()=>setMsg(null), 3500); };

  async function load() {
    try { const { data } = await api.get("/api/manage/settings"); setSettings(data); }
    catch { flash("Failed to load settings", false); }
  }
  useEffect(() => { load(); }, []);

  async function save() {
    setBusy(true);
    try {
      await api.put("/api/manage/settings", settings);
      flash("Settings saved. Some changes (like idle timeout) apply on next login.");
    } catch (e) { flash(e.response?.data?.error || "Save failed", false); }
    finally { setBusy(false); }
  }

  if (!settings) return <div style={{ color:"var(--text-mid)", fontSize:13 }}>Loading…</div>;

  return (
    <div style={{ maxWidth:640 }}>
      {msg && <div style={{ ...flashBox, background: msg.ok?"#e8f5e9":"#fdecea",
        color: msg.ok?"#256029":"#a12622", border:`1px solid ${msg.ok?"#b6dfbb":"#f5c6cb"}` }}>{msg.text}</div>}

      <div style={panel}>
        <L label="Admin Fallback Email"
          hint="Used when an escalation has no specific recipient list to send to.">
          <input style={inp} value={settings.admin_email}
            onChange={e=>setSettings({ ...settings, admin_email:e.target.value })} placeholder="coefa.cag@gmail.com" />
        </L>

        <L label="Staff Email Test Redirect (leave blank once ready for go-live)"
          hint="While set, ALL staff-facing notification emails (escalations, assignments, login OTPs) go to this single address instead of real staff inboxes, so testing doesn't spam real users. Querist-facing emails (acknowledgement, resolution, meeting notices) are never affected by this, they always go to the querist's real address.">
          <input style={inp} value={settings.test_staff_email}
            onChange={e=>setSettings({ ...settings, test_staff_email:e.target.value })} placeholder="coefa.cag@gmail.com (or leave blank)" />
        </L>

        <L label="Idle Session Timeout (minutes)"
          hint="Staff are automatically signed out after this many minutes of inactivity, with a warning 5 minutes before. Standard practice for security-audited systems is 15-30 minutes.">
          <input type="number" style={{ ...inp, maxWidth:120 }} value={settings.idle_timeout_minutes}
            onChange={e=>setSettings({ ...settings, idle_timeout_minutes:e.target.value })} min="5" max="120" />
        </L>

        <button style={btnPrimary} disabled={busy} onClick={save}>{busy?"Saving...":"Save Settings"}</button>
      </div>

      {settings.test_staff_email && (
        <div style={{ background:"#fff7ed", border:"1px solid #fdba74", borderRadius:6, padding:"10px 14px", fontSize:12.5, color:"#9a3412" }}>
          <i className="ti ti-alert-triangle" style={{ marginRight:6 }} aria-hidden="true" />
          Test mode is ON, staff emails are being redirected to <strong>{settings.test_staff_email}</strong>. Clear this field before go-live.
        </div>
      )}
    </div>
  );
}

const L = ({ label, hint, children }) => (
  <div style={{ marginBottom:20 }}>
    <label style={{ display:"block", fontSize:12, fontWeight:700, color:"var(--text)", marginBottom:4 }}>{label}</label>
    {hint && <div style={{ fontSize:11.5, color:"var(--text-muted)", marginBottom:6, lineHeight:1.5 }}>{hint}</div>}
    {children}
  </div>
);
const panel = { background:"#fff", border:"1px solid var(--border)", borderRadius:6, padding:18, marginBottom:14 };
const inp   = { width:"100%", padding:"8px 10px", border:"1px solid var(--border)", borderRadius:4, fontSize:13, boxSizing:"border-box" };
const btnPrimary = { padding:"9px 18px", background:"var(--brown)", color:"#fff", border:"none", borderRadius:4, fontSize:13, cursor:"pointer" };
const flashBox   = { padding:"9px 12px", borderRadius:4, fontSize:13, marginBottom:12 };
