import { useAuth } from "../../context/AuthContext";

export default function NavBar({ activeTab, onTabChange }) {
  const { isAdmin, isCoefa, isHQ, role } = useAuth();
  const isSuperAdmin = role === "super_admin";
  const canSeeEscalated = isAdmin || isCoefa || isHQ;

  const tabs = [
    { id: "tickets",   label: "Home" },
    { id: "pending",   label: "Pending" },
    { id: "resolved",  label: "Resolved" },
    ...(canSeeEscalated ? [{ id: "escalated", label: "Escalated Queries", red: true }] : []),
    { id: "reports",   label: "Reports" },
    ...(isAdmin ? [
      { id: "data",       label: "Query Data" },
      { id: "admin",      label: "Dashboard" },
      { id: "timelapse",  label: "Timelapse" },
      { id: "indas-db",   label: "Category Analytics" },
      { id: "group-db",   label: "Group Analytics" },
      { id: "formbuilder",label: "Form Builder" },
    ] : []),
    ...(isAdmin || isCoefa || isHQ ? [{ id: "timelapse", label: "Timelapse" }] : []),
    ...(isSuperAdmin ? [{ id: "manage", label: "Manage" }] : []),
    { id: "help", label: "Help" },
  ];

  // Deduplicate (admin already gets timelapse via the admin block)
  const seen = new Set();
  const dedupedTabs = tabs.filter(t => { if (seen.has(t.id)) return false; seen.add(t.id); return true; });

  return (
    <div style={{ background:"var(--brown)", display:"flex", padding:"0 28px", flexShrink:0, overflowX:"auto" }}>
      {dedupedTabs.map(tab => (
        <div key={tab.id} onClick={() => onTabChange(tab.id)}
          style={{
            padding:"10px 15px", fontSize:12, cursor:"pointer", whiteSpace:"nowrap",
            color: activeTab === tab.id ? "#fff" : tab.red ? "#fca5a5" : "rgba(255,255,255,.6)",
            borderBottom: activeTab === tab.id ? "3px solid var(--gold)" : "3px solid transparent",
            fontWeight: activeTab === tab.id ? 600 : 400,
            transition:"all .15s",
          }}
          onMouseEnter={e => { if (activeTab !== tab.id) e.currentTarget.style.background = "rgba(255,255,255,.07)"; }}
          onMouseLeave={e => { if (activeTab !== tab.id) e.currentTarget.style.background = "transparent"; }}
        >
          {tab.red && activeTab !== tab.id && <span style={{ marginRight:4 }}>⚠</span>}
          {tab.label}
        </div>
      ))}
    </div>
  );
}
