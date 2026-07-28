/*
 * SAMADHANAM Desk — CAG Help Desk Portal Query Management Portal
 * Developed by CoEFA Hyderabad
 * Copyright (c) 2026 Comptroller & Auditor General of India / CoEFA Hyderabad.
 */
import { useState, useEffect } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import LoginPage      from "./pages/LoginPage";
import QueryFormPage  from "./pages/QueryFormPage";
import TrackerPage    from "./pages/TrackerPage";
import ManagePage     from "./pages/ManagePage";
import ReportsPage    from "./pages/ReportsPage";
import DataPage       from "./pages/DataPage";
import HelpPage       from "./pages/HelpPage";
import LmsPage        from "./pages/LmsPage";
import ContentPage    from "./pages/ContentPage";
import EscalatedPage  from "./pages/EscalatedPage";
import ReopenRequestsPage from "./pages/ReopenRequestsPage";
import MeetingsPage   from "./pages/MeetingsPage";
import FormBuilder    from "./components/admin/FormBuilder";
import TicketsPage    from "./pages/TicketsPage";
import AnalyticsHub   from "./pages/AnalyticsHub";
import GovHeader      from "./components/layout/GovHeader";
import TopNav         from "./components/layout/TopNav";
import Splash         from "./components/layout/Splash";
import { Samadhanam, DevCredit, Toast, StatusBadge } from "./components/ui";
import api from "./utils/api";

// ---- Page title map ----
const PAGE_TITLES = {
  home:       { label:"Home",               icon:"ti-home-2" },
  tickets:    { label:"All Tickets",        icon:"ti-ticket" },
  "all-tickets": { label:"All Tickets",     icon:"ti-list-details" },
  pending:    { label:"Pending",            icon:"ti-clock" },
  resolved:   { label:"Resolved",          icon:"ti-circle-check" },
  escalated:  { label:"Escalated Queries", icon:"ti-urgent" },
  "reopen-requests": { label:"Reopen Requests", icon:"ti-refresh-alert" },
  "my-actions": { label:"My Actions",       icon:"ti-history" },
  meetings:   { label:"Scheduled Meetings",icon:"ti-calendar-event" },
  reports:    { label:"Reports & Exports",  icon:"ti-file-spreadsheet" },
  analytics:  { label:"Analytics",         icon:"ti-chart-bar" },
  data:       { label:"Query Data",        icon:"ti-database" },
  formbuilder:{ label:"Form Builder",      icon:"ti-forms" },
  manage:     { label:"Manage Users",      icon:"ti-settings" },
  help:       { label:"Help & Support",    icon:"ti-headset" },
  lms:        { label:"Knowledge Corner",  icon:"ti-books" },
};

function Breadcrumb({ tab, contentPages }) {
  let p = PAGE_TITLES[tab];
  if (!p && tab.startsWith("content:")) {
    const slug = tab.slice(8);
    const cp = (contentPages || []).find(c => c.slug === slug);
    p = cp ? { label: cp.title, icon: `ti-${cp.icon || "file-text"}` } : { label: "Page", icon: "ti-file" };
  }
  if (!p) p = { label: tab, icon: "ti-file" };
  return (
    <div style={{ display:"flex", alignItems:"center", gap:6 }}>
      <i className="ti ti-home" style={{ fontSize:11, color:"var(--brown-light)" }} />
      <span style={{ color:"var(--brown-light)", fontSize:11 }}>Home</span>
      <span style={{ color:"var(--cream-dark)", fontSize:11 }}>›</span>
      <i className={`ti ${p.icon}`} style={{ fontSize:11, color:"var(--brown)" }} />
      <span style={{ color:"var(--brown)", fontSize:11, fontWeight:600 }}>{p.label}</span>
    </div>
  );
}

function AppShell() {
  const { user, isAdmin, isCoefa, isHQ, isMSME, role, group, logout, loading, idleWarning, staySignedIn,
    viewAllTickets, canEditForm, isEscalationTeam, homeLabel, navHidden } = useAuth();
  const isSuperAdmin = role === "super_admin";
  const [tab,         setTab]         = useState("home");
  const [counts,      setCounts]      = useState({ total:0, pending:0, escalated:0, meetings:0, resolved:0, reopenRequests:0, myActions:0 });
  const [sidebarOpen, setSidebarOpen] = useState(true); // true = icon-only, hover expands; toggle button hides fully
  const [toast,       setToast]       = useState(null);
  const [contentPages, setContentPages] = useState([]);

  useEffect(() => {
    if (!user) return;
    api.get("/api/content-pages").then(r => setContentPages(r.data)).catch(() => setContentPages([]));
    api.get("/api/tickets/reopen-requests")
      .then(r => setCounts(p => ({ ...p, reopenRequests: (r.data || []).length })))
      .catch(() => {});
    api.get("/api/tickets/my-actions")
      .then(r => setCounts(p => ({ ...p, myActions: (r.data || []).length })))
      .catch(() => {});
  }, [user]);

  const canSeeEscalated = isSuperAdmin;

  if (loading) return null;
  if (!user)   return <LoginPage />;

  function navigate(t) { setTab(t); }

  const pageWrap = { flex:1, overflowY:"auto", padding:"22px 28px" };

  return (
    <div style={{ display:"flex", flexDirection:"column", height:"100vh", overflow:"hidden", background:"var(--bg)" }}>
      {toast && <Toast message={toast.msg} type={toast.type} onClose={()=>setToast(null)} />}
      {idleWarning && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,.5)", zIndex:9999,
          display:"flex", alignItems:"center", justifyContent:"center" }}>
          <div style={{ background:"#fff", borderRadius:10, padding:"26px 28px", maxWidth:360,
            textAlign:"center", boxShadow:"0 10px 40px rgba(0,0,0,.25)" }}>
            <i className="ti ti-clock-exclamation" style={{ fontSize:34, color:"#c2410c" }} aria-hidden="true" />
            <div style={{ fontSize:15, fontWeight:800, color:"var(--brown)", margin:"12px 0 6px" }}>Still there?</div>
            <div style={{ fontSize:13, color:"var(--text-mid)", marginBottom:18, lineHeight:1.6 }}>
              You'll be signed out in a few minutes due to inactivity, for your account's security.
            </div>
            <button onClick={staySignedIn} style={{
              width:"100%", padding:"10px", background:"var(--brown)", color:"#fff", border:"none",
              borderRadius:6, fontSize:13, fontWeight:700, cursor:"pointer", fontFamily:"inherit",
            }}>
              Stay Signed In
            </button>
          </div>
        </div>
      )}

      {/* GOV HEADER */}
      <GovHeader />

      {/* TOP NAVIGATION (Layout B — portal) */}
      <TopNav
        tab={tab}
        onNav={navigate}
        counts={counts}
        contentPages={contentPages}
        user={user}
        group={group}
        isAdmin={isAdmin}
        isCoefa={isCoefa}
        isHQ={isHQ}
        isMSME={isMSME}
        isSuperAdmin={isSuperAdmin}
        viewAllTickets={viewAllTickets}
        canEditForm={canEditForm}
        isEscalationTeam={isEscalationTeam}
        navHidden={navHidden}
        logout={logout}
      />

      {/* MAIN CONTENT (centered portal container) */}
      <main key={tab} className="animate-fadeUp scroll-area"
        style={{ flex:1, overflowY:"auto" }}>
        <div className="portal-container">

          {/* HOME -- dashboard landing cards */}
          {tab === "home" && (
            <HomeDashboard navigate={navigate} counts={counts} setCounts={setCounts}
              isAdmin={isAdmin} isCoefa={isCoefa} isHQ={isHQ} isMSME={isMSME} canSeeEscalated={canSeeEscalated} />
          )}

          {(tab==="tickets"||tab==="pending"||tab==="resolved") && (
            <TicketsPage filter={tab} onCountsUpdate={c=>setCounts(p=>({...p,...c}))} viewAll={viewAllTickets && !homeLabel} />
          )}

          {tab==="all-tickets" && (isAdmin || viewAllTickets) && <TicketsPage filter="all-tickets" viewAll />}

          {tab==="my-actions" && <TicketsPage filter="my-actions" onCountsUpdate={c=>setCounts(p=>({...p,...c}))} />}

          {tab==="escalated" && isSuperAdmin && <EscalatedPage />}

          {tab==="reopen-requests" && (
            <ReopenRequestsPage onCountsUpdate={c=>setCounts(p=>({...p,...c}))} />
          )}

          {tab==="meetings" && (
            <MeetingsPage isAdmin={isAdmin} onCountsUpdate={c=>setCounts(p=>({...p,...c}))} />
          )}

          {tab==="reports" && <ReportsPage />}

          {tab==="analytics" && (isAdmin||isEscalationTeam) && <AnalyticsHub />}

          {tab==="data" && isAdmin && (
            <div style={pageWrap}><DataPage /></div>
          )}

          {tab==="formbuilder" && (isAdmin || canEditForm) && (
            <div style={pageWrap}>
              <SectionHeader title="Query Form Builder" sub="Configure fields shown on the public query submission form" />
              <FormBuilder />
            </div>
          )}

          {tab==="manage" && isSuperAdmin && <ManagePage />}

          {tab==="help" && <HelpPage />}
          {tab==="lms"  && <LmsPage />}

          {tab.startsWith("content:") && (
            <div style={pageWrap}><ContentPage slug={tab.slice(8)} /></div>
          )}

        </div>
        </main>

      {/* FOOTER */}
      <div style={{ background:"var(--brown-dark)", padding:"5px 24px",
        display:"flex", justifyContent:"space-between", alignItems:"center", flexShrink:0 }}>
        <div style={{ fontSize:10, color:"rgba(255,255,255,.35)" }}>
          © {new Date().getFullYear()} Comptroller &amp; Auditor General of India. All rights reserved.
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:8 }}>
          <DevCredit dark size={10} logo={false} />
          <span style={{ color:"rgba(255,255,255,.3)", fontSize:10 }}>·</span>
          <Samadhanam size={10} light letterSpacing={1.5} />
        </div>
      </div>
    </div>
  );
}

// ---- Section header shared component ----
export function SectionHeader({ title, sub, actions }) {
  return (
    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start",
      marginBottom:18, paddingBottom:12, borderBottom:"2px solid var(--brown)" }}>
      <div>
        <div className="font-display" style={{ fontSize:18, fontWeight:700, color:"var(--brown)" }}>{title}</div>
        {sub && <div style={{ fontSize:11, color:"var(--text-muted)", marginTop:2 }}>{sub}</div>}
      </div>
      {actions && <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>{actions}</div>}
    </div>
  );
}

// ---- HOME DASHBOARD (Layout B — portal) ----
function HomeDashboard({ navigate, counts, setCounts, isAdmin, isCoefa, isHQ, isMSME, canSeeEscalated }) {
  const [stats, setStats] = useState(null);
  const [rows,  setRows]  = useState([]);
  const { group, role, canEditForm, isEscalationTeam, viewAllTickets } = useAuth();
  const isSuperAdmin = role === "super_admin";

  useEffect(()=>{
    const endpoint = (isAdmin || viewAllTickets) ? "/api/tickets?all=1" : "/api/tickets";
    import("./utils/api").then(({default:api})=>{
      api.get(endpoint).then(r=>{
        const t = r.data || [];
        const pending   = t.filter(x=>x.status==="Pending").length;
        const meetings  = t.filter(x=>x.status==="Meeting Scheduled").length;
        const escalated = t.filter(x=>(x.status||"").startsWith("Escalated")).length;
        const resolved  = t.filter(x=>x.status==="Resolved").length;
        const s = { total:t.length, pending, meetings, escalated, resolved };
        setCounts(p => ({ ...p, ...s })); setStats(s); setRows(t);
      }).catch(()=>{});
    });
  },[]);

  const recent = [...rows]
    .sort((a,b)=> (b.id||0) - (a.id||0))
    .slice(0,5);

  const workload = Object.entries(
    rows.reduce((m,x)=>{ const g=x.group_name||"Unassigned"; m[g]=(m[g]||0)+1; return m; },{})
  ).sort((a,b)=>b[1]-a[1]).slice(0,5);
  const wlMax = Math.max(1, ...workload.map(([,n])=>n));

  const fmtDate = (d)=>{ try { return new Date(d).toLocaleDateString("en-IN",{day:"2-digit",month:"short"}); } catch { return "—"; } };

  const kpi = (icon,label,val,navTo,sub) => (
    <div className="k" onClick={()=>navTo&&navigate(navTo)} key={label}>
      <div className="t"><i className={`ti ${icon}`} />{label}</div>
      <div className="n">{val??0}</div>
      {sub && <div className="d">{sub}</div>}
    </div>
  );

  const ACTIONS = [
    { icon:"ti-ticket",           label:(isAdmin||isHQ||isMSME)?"All tickets":"My tickets", sub:"Browse queries", to:"tickets", show:true },
    { icon:"ti-file-spreadsheet", label:"Reports",       sub:"Export and print",   to:"reports",     show:true },
    { icon:"ti-chart-bar",        label:"Analytics",     sub:"Trends by group",    to:"analytics",   show:isAdmin||isEscalationTeam },
    { icon:"ti-forms",            label:"Form builder",  sub:"Edit the query form",to:"formbuilder", show:isAdmin||canEditForm },
    { icon:"ti-settings",         label:"Manage",        sub:"Users and groups",   to:"manage",      show:isSuperAdmin },
    { icon:"ti-headset",          label:"Help & support",sub:"Contacts and guides",to:"help",        show:true },
  ].filter(a=>a.show).slice(0,5);

  return (
    <div style={{ padding:"24px 28px" }}>
      {/* HERO */}
      <div className="dash-hero animate-fadeUp">
        <i className="ti ti-scale em" aria-hidden="true" />
        <h1>Welcome back</h1>
        <p>
          {new Date().toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric"})}
          {isAdmin ? " · oversight across all ten groups"
            : (!isHQ&&!isCoefa&&group) ? ` · ${group}` : ""}
        </p>
      </div>

      {/* KPI STRIP */}
      <div className="kpi-strip animate-fadeUp">
        {kpi("ti-stack-2","Total queries", stats?.total, "tickets")}
        {kpi("ti-clock","Pending",         stats?.pending, "pending", "awaiting action")}
        {kpi("ti-calendar-event","Meetings",stats?.meetings, "meetings", "scheduled")}
        {kpi("ti-alert-triangle","Escalated",stats?.escalated, canSeeEscalated?"escalated":"tickets", "needs attention")}
        {kpi("ti-circle-check","Resolved",  stats?.resolved, "resolved", "closed")}
      </div>

      {/* TWO-COLUMN WORKSPACE */}
      <div className="dash-cols">
        {/* LEFT */}
        <div>
          <div className="card" style={{ overflow:"hidden", marginBottom:18 }}>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"15px 18px", borderBottom:"1px solid var(--border)" }}>
              <div className="font-display" style={{ fontSize:16, fontWeight:700, color:"var(--brown)" }}>Recent queries</div>
              <span onClick={()=>navigate("tickets")} style={{ color:"var(--gold-dark)", fontWeight:600, fontSize:12.5, cursor:"pointer" }}>View all →</span>
            </div>
            {recent.length === 0 ? (
              <div style={{ padding:"28px 18px", textAlign:"center", color:"var(--text-muted)", fontSize:13 }}>
                No queries yet. New submissions will appear here.
              </div>
            ) : (
              <table style={{ width:"100%", borderCollapse:"collapse" }}>
                <thead>
                  <tr>
                    {["Ticket","Category","Name","Status"].map(h=>(
                      <th key={h} style={{ textAlign:"left", fontSize:10.5, letterSpacing:".06em", textTransform:"uppercase",
                        color:"var(--text-muted)", fontWeight:600, padding:"10px 18px", background:"var(--cream)" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {recent.map(x=>(
                    <tr key={x.id} className="card-link" style={{ cursor:"pointer" }} onClick={()=>navigate("tickets")}>
                      <td style={{ padding:"12px 18px", borderTop:"1px solid var(--border)", fontSize:13, fontWeight:600, color:"var(--brown)" }}>{x.ticket_number}</td>
                      <td style={{ padding:"12px 18px", borderTop:"1px solid var(--border)", fontSize:13 }}>
                        <span style={{ background:"var(--cream-mid)", color:"var(--brown)", borderRadius:999, padding:"3px 10px", fontSize:11.5, fontWeight:500 }}>{x.ind_as || x.group_name || "—"}</span>
                      </td>
                      <td style={{ padding:"12px 18px", borderTop:"1px solid var(--border)", fontSize:13 }}>{x.name}</td>
                      <td style={{ padding:"12px 18px", borderTop:"1px solid var(--border)", fontSize:13 }}><StatusBadge status={x.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="card" style={{ overflow:"hidden" }}>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"15px 18px", borderBottom:"1px solid var(--border)" }}>
              <div className="font-display" style={{ fontSize:16, fontWeight:700, color:"var(--brown)" }}>Workload by group</div>
              {(isAdmin||isEscalationTeam) && <span onClick={()=>navigate("analytics")} style={{ color:"var(--gold-dark)", fontWeight:600, fontSize:12.5, cursor:"pointer" }}>Analytics →</span>}
            </div>
            <div style={{ padding:"16px 18px" }}>
              {workload.length === 0 ? (
                <div style={{ color:"var(--text-muted)", fontSize:13, textAlign:"center", padding:"12px 0" }}>No data yet.</div>
              ) : workload.map(([g,n])=>(
                <div className="bar-row" key={g}>
                  <div className="lab"><span>{g}</span><b>{n}</b></div>
                  <div className="bar-track"><div className="bar-fill" style={{ width:`${Math.round(n/wlMax*100)}%` }} /></div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT */}
        <div>
          <div className="card" style={{ overflow:"hidden" }}>
            <div style={{ padding:"15px 18px", borderBottom:"1px solid var(--border)" }}>
              <div className="font-display" style={{ fontSize:16, fontWeight:700, color:"var(--brown)" }}>Quick actions</div>
            </div>
            <div style={{ padding:8 }}>
              {ACTIONS.map(a=>(
                <div className="act-row" key={a.label} onClick={()=>navigate(a.to)}>
                  <div className="ico"><i className={`ti ${a.icon}`} /></div>
                  <div>
                    <div style={{ fontWeight:600, fontSize:13, color:"var(--text)" }}>{a.label}</div>
                    <div style={{ fontSize:11, color:"var(--text-muted)" }}>{a.sub}</div>
                  </div>
                  <i className="ti ti-chevron-right" style={{ marginLeft:"auto", color:"var(--text-muted)" }} />
                </div>
              ))}
            </div>
            <div className="kn-card">
              <i className="ti ti-books" style={{ fontSize:24, color:"var(--gold-dark)" }} />
              <div className="font-display" style={{ fontSize:15, fontWeight:700, color:"var(--brown)", margin:"8px 0 4px" }}>Knowledge corner</div>
              <div style={{ fontSize:12, color:"var(--text-mid)" }}>Circulars and rule references across all ten groups.</div>
              <div onClick={()=>navigate("lms")} style={{ display:"inline-block", marginTop:10, background:"var(--brown)", color:"#fff",
                fontWeight:600, fontSize:12, padding:"7px 13px", borderRadius:8, cursor:"pointer" }}>Open library</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const path = window.location.pathname;
  let content;
  if (path.startsWith("/submit") || path.startsWith("/query")) content = <QueryFormPage />;
  else if (path.startsWith("/track")) content = <TrackerPage />;
  else if (path.startsWith("/lms")) content = (
    <AuthProvider>
      <div style={{ padding:"28px 32px", maxWidth:1100, margin:"0 auto" }}>
        <LmsPage />
      </div>
    </AuthProvider>
  );
  else content = <AuthProvider><AppShell /></AuthProvider>;
  return <><Splash />{content}</>;
}
