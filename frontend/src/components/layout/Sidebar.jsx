import { useAuth } from "../../context/AuthContext";

export default function Sidebar({ activeTab, onTabChange, counts, onCollapse, open = true }) {
  const { user, isAdmin, isCoefa, isHQ, role, logout } = useAuth();
  const isSuperAdmin = role === "super_admin";

  const navItems = [
    { id: "tickets",  icon: "ti-ticket",       label: "My Tickets", badge: counts?.total },
    { id: "pending",  icon: "ti-clock",         label: "Pending",    badge: counts?.pending, warn: true },
    { id: "resolved", icon: "ti-circle-check",  label: "Resolved",   badge: null },
  ];

  const actionItems = [
    { id: "meeting",  icon: "ti-video",     label: "Start Meeting", link: true },
    { id: "admin",    icon: "ti-chart-bar", label: "Dashboard",     adminOnly: true },
  ];

  const MEETING_LINKS = {
    "Group I": "https://teams.meeting.group1", "Group II": "https://teams.meeting.group2",
    "Group III": "https://teams.meeting.group3", "Group IV": "https://teams.meeting.group4",
    "Group V": "https://teams.meeting.group5", "Group VI": "https://teams.meeting.group6",
    "Group VII": "https://teams.meeting.group7", "Group VIII": "https://teams.meeting.group8",
  };

  function SideItem({ id, icon, label, badge, warn, link, href, onClick, red }) {
    const active = activeTab === id;
    return (
      <div onClick={link ? undefined : (onClick || (() => onTabChange(id)))}
        style={{
          display: "flex", alignItems: "center", gap: 9,
          padding: "9px 18px", fontSize: 12, cursor: "pointer",
          color: red ? "var(--brown)" : active ? "var(--brown)" : "var(--text-mid)",
          background: active ? "#fdf5ea" : "transparent",
          borderLeft: `3px solid ${active ? "var(--brown)" : "transparent"}`,
          fontWeight: active ? 600 : 400,
          transition: "all .15s",
        }}
        onMouseEnter={e => { if (!active) e.currentTarget.style.background = "#fdf8f0"; }}
        onMouseLeave={e => { if (!active) e.currentTarget.style.background = "transparent"; }}
      >
        {link ? (
          <a href={href} target="_blank" rel="noreferrer"
            style={{ display:"flex", alignItems:"center", gap:9, color:"inherit", textDecoration:"none", width:"100%" }}>
            <i className={`ti ${icon}`} style={{ fontSize: 14 }} aria-hidden="true" />
            {label}
          </a>
        ) : (
          <>
            <i className={`ti ${icon}`} style={{ fontSize: 14 }} aria-hidden="true" />
            <span style={{ flex: 1 }}>{label}</span>
            {badge > 0 && (
              <span style={{
                background: warn ? "var(--warn)" : "var(--brown)",
                color: "#fff", fontSize: 9, padding: "1px 6px", borderRadius: 3,
              }}>{badge}</span>
            )}
          </>
        )}
      </div>
    );
  }

  function Divider() {
    return <hr style={{ border: "none", borderTop: "1px solid #f0e4d0", margin: "6px 0" }} />;
  }

  function SectionLabel({ text }) {
    return (
      <div style={{ fontSize: 9, color: "var(--brown)", letterSpacing: 2,
        textTransform: "uppercase", padding: "5px 18px 4px", fontWeight: 700 }}>
        {text}
      </div>
    );
  }

  return (
    <div style={{
      width: open ? 200 : 0, flexShrink: 0, overflow: "hidden",
      transition: "width .28s cubic-bezier(.4,0,.2,1)",
    }}>
      <div className="scroll-area" style={{
        width: 200, height: "100%", background: "#fff", borderRight: "1px solid var(--border)",
        display: "flex", flexDirection: "column", overflowY: "auto",
        transform: open ? "translateX(0)" : "translateX(-16px)",
        opacity: open ? 1 : 0,
        transition: "transform .28s cubic-bezier(.4,0,.2,1), opacity .22s ease",
      }}>
      {/* User info */}
      <div style={{ padding: "12px 18px", borderBottom: "1px solid var(--border)",
        background: "var(--cream)", position:"relative" }}>
        {onCollapse && (
          <button onClick={onCollapse} title="Hide sidebar"
            style={{ position:"absolute", top:10, right:10, width:22, height:22, borderRadius:4,
              border:"1px solid var(--cream-dark)", background:"#fff", color:"var(--brown)",
              cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center" }}>
            <i className="ti ti-chevron-left" style={{ fontSize:13 }} aria-hidden="true" />
          </button>
        )}
        <div style={{ fontSize: 11, color: "var(--brown-light)" }}>Logged in as</div>
        <div style={{ fontSize: 13, fontWeight: 700, color: "var(--brown)", marginTop: 2 }}>{user}</div>
        <div style={{ fontSize: 10, color: "var(--brown-light)", marginTop: 1 }}>
          {isAdmin ? "Administrator" : isHQ ? "Higher Officials" : isCoefa ? "CoEFA" : "Group Member"}
        </div>
      </div>

      <div style={{ flex: 1, paddingTop: 8 }}>
        <SectionLabel text="My Account" />
        {navItems.map(item => <SideItem key={item.id} {...item} />)}

        <Divider />
        <SectionLabel text="Actions" />
        {!isAdmin && (
          <SideItem id="meeting" icon="ti-video" label="Start Meeting"
            link href={MEETING_LINKS[user] || "#"} />
        )}
        <SideItem id="reports" icon="ti-file-spreadsheet" label="Reports" />
        {(isAdmin || isCoefa || isHQ) && (
          <SideItem id="escalated" icon="ti-urgent" label="Escalated Queries"
            badge={null} warn={false}
            style={{ color:"#dc2626" }} />
        )}
        {isAdmin && <SideItem id="data" icon="ti-database" label="Query Data" />}
        {isAdmin && <SideItem id="admin" icon="ti-chart-bar" label="Dashboard" />}
        {isAdmin && <SideItem id="timelapse"  icon="ti-timeline" label="Timelapse" />}
        {isAdmin && <SideItem id="indas-db"   icon="ti-chart-dots" label="Category Analytics" />}
        {isAdmin && <SideItem id="group-db"   icon="ti-users-group" label="Group Analytics" />}
        {isAdmin && <SideItem id="formbuilder" icon="ti-forms" label="Query Form" />}
        {isSuperAdmin && <SideItem id="manage" icon="ti-settings" label="Manage" />}
        <SideItem id="help" icon="ti-headset" label="Help & Support" />
        <Divider />
        <SideItem id="signout" icon="ti-logout" label="Sign Out"
          red onClick={logout} />
      </div>

      {/* Bottom label */}
      <div style={{ padding: "10px 18px", borderTop: "1px solid var(--border)",
        background: "var(--cream)" }}>
        <div style={{ fontSize: 9, color: "var(--brown-light)", letterSpacing: .5 }}>
          © 2026 CAG India
        </div>
      </div>
      </div>
    </div>
  );
}
