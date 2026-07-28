import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import AdminDashboard from "../components/admin/AdminDashboard";
import TimelapseDB    from "../components/admin/TimelapseDB";
import IndAsDB        from "../components/admin/IndAsDB";
import GroupMemberDB  from "../components/admin/GroupMemberDB";
import OfficeDB       from "../components/admin/OfficeDB";
import { downloadFile } from "../utils/download";

const SECTIONS = [
  { id:"overview",  icon:"ti-chart-donut",   label:"Overview",           sub:"Status totals, resolution rate, monthly trend" },
  { id:"journey",   icon:"ti-route",          label:"Journey of Query",   sub:"Full lifecycle timing in hours per ticket" },
  { id:"indas",     icon:"ti-book",           label:"Category Analytics",   sub:"Query volume and resolution by category" },
  { id:"groups",    icon:"ti-users-group",    label:"Group & Member Stats",sub:"Performance by group and individual member" },
  { id:"offices",   icon:"ti-building",       label:"Office Analytics",   sub:"Query volume and resolution by querist office" },
];

function DownloadBar() {
  const [busy, setBusy] = useState(false);

  async function dlExcel() {
    setBusy(true);
    try {
      await downloadFile("/api/reports/dashboard.xlsx", "SAMADHANAM_Analytics.xlsx");
    } catch (e) { console.error("Analytics Excel download failed:", e); }
    finally { setBusy(false); }
  }

  return (
    <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
      <button onClick={dlExcel} disabled={busy}
        className="btn btn-secondary btn-sm">
        <i className={`ti ${busy?"ti-loader-2":"ti-file-spreadsheet"}`} style={{ fontSize:12, animation:busy?"spin 1s linear infinite":undefined }} />
        Excel
      </button>
      <button onClick={()=>window.print()} className="btn btn-ghost btn-sm">
        <i className="ti ti-printer" style={{ fontSize:12 }} /> Print / PDF
      </button>
    </div>
  );
}

export default function AnalyticsHub() {
  const { isAdmin, analyticsTabs } = useAuth();
  const visibleSections = (isAdmin || !analyticsTabs || !analyticsTabs.length)
    ? SECTIONS
    : SECTIONS.filter(s => analyticsTabs.includes(s.id));
  const [active, setActive] = useState(visibleSections[0]?.id || "overview");
  const cur = visibleSections.find(s=>s.id===active) || visibleSections[0];

  return (
    <div style={{ flex:1, display:"flex", flexDirection:"column", overflow:"hidden" }}>
      {/* Header */}
      <div style={{ padding:"16px 24px 0", background:"#fff", borderBottom:"1px solid var(--border)", flexShrink:0 }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14, flexWrap:"wrap", gap:10 }}>
          <div>
            <div style={{ fontSize:16, fontWeight:700, color:"var(--brown)", display:"flex", alignItems:"center", gap:8 }}>
              <i className="ti ti-chart-bar" style={{ fontSize:18, color:"#7c3aed" }} />
              Analytics
            </div>
            <div style={{ fontSize:11, color:"var(--text-muted)", marginTop:2 }}>
              {cur?.sub}
            </div>
          </div>
          <DownloadBar />
        </div>

        {/* Sub-navigation */}
        <div className="sub-nav" style={{ marginBottom:0 }}>
          {visibleSections.map(s=>(
            <button key={s.id} onClick={()=>setActive(s.id)}
              className={`sub-nav-item ${active===s.id?"active":""}`}>
              <i className={`ti ${s.icon}`} style={{ fontSize:13, marginRight:5 }} />
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Section landing cards when no sub-section selected -- show as card tiles */}
      <div id="dash-print" className="scroll-area" style={{ flex:1, overflowY:"auto", padding:"22px 24px" }}>
        {active==="overview"  && <AdminDashboard />}
        {active==="journey"   && <TimelapseDB />}
        {active==="indas"     && <IndAsDB />}
        {active==="groups"    && <GroupMemberDB />}
        {active==="offices"   && <OfficeDB />}
      </div>
    </div>
  );
}
