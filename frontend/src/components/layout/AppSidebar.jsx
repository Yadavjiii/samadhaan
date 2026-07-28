import { useState, useRef, useCallback } from "react";
import { useAuth } from "../../context/AuthContext";

const NAV = [
  { id:"home",        icon:"ti-home-2",          label:"Home",              always:true },
  { id:"tickets",     icon:"ti-ticket",           label:"My Tickets",        always:true },
  { id:"all-tickets", icon:"ti-list-details",     label:"All Tickets",       role:"coefaAllTickets" },
  { id:"resolved",    icon:"ti-circle-check",     label:"Resolved",          always:true, success:true },
  { id:"pending",     icon:"ti-clock",            label:"Pending",           always:true, warn:true },
  { id:"meetings",    icon:"ti-calendar-event",   label:"Meetings",          always:true },
  { id:"escalated",   icon:"ti-urgent",           label:"Escalated Queries", role:"escalation", danger:true },
  { id:"reopen-requests", icon:"ti-refresh-alert", label:"Reopen Requests",  always:true, reopenAccent:true },
  { divider: true },
  { id:"reports",     icon:"ti-file-spreadsheet", label:"Reports",           always:true },
  { id:"analytics",   icon:"ti-chart-bar",        label:"Analytics",         role:"elevated" },
  { id:"data",        icon:"ti-database",         label:"Query Data",        role:"admin" },
  { divider: true },
  { id:"formbuilder", icon:"ti-forms",            label:"Form Builder",      role:"formEdit" },
  { id:"manage",      icon:"ti-settings",         label:"Manage",            role:"super" },
  { id:"help",        icon:"ti-headset",          label:"Help & Support",    always:true },
  { id:"lms",         icon:"ti-books",            label:"Knowledge Corner",  always:true },
];

const RAIL = 52;        // icon-only width
const FULL = 214;       // expanded width

export default function AppSidebar({ open, tab, onNav, counts, isAdmin, isCoefa, isHQ, isMSME, isSuperAdmin, canSeeEscalated, contentPages, viewAllTickets, canEditForm, isEscalationTeam, homeLabel }) {
  const { logout, user, role, group } = useAuth();
  const [hovered, setHovered] = useState(false);
  const leaveTimer = useRef(null);

  const expanded = open && hovered;

  const onEnter = useCallback(() => {
    if (!open) return;
    clearTimeout(leaveTimer.current);
    setHovered(true);
  }, [open]);

  const onLeave = useCallback(() => {
    leaveTimer.current = setTimeout(() => setHovered(false), 200);
  }, []);

  function canShow(item) {
    if (item.always) return true;
    if (item.role === "admin")           return isAdmin;
    if (item.role === "super")           return isSuperAdmin;
    if (item.role === "elevated")        return isAdmin || isEscalationTeam;
    if (item.role === "escalation")      return canSeeEscalated;
    if (item.role === "coefaAllTickets") return viewAllTickets && !!homeLabel;
    if (item.role === "formEdit")        return isAdmin || canEditForm;
    return false;
  }

  // When fully hidden (toggle off), width = 0
  // When icon-only, width = RAIL (52px) — the rail is always visible
  // When hovered, the inner panel floats over content at FULL width
  const railWidth = open ? RAIL : 0;

  function NavItem({ item }) {
    if (item.divider) {
      return (
        <div style={{ margin:"4px 0", borderTop:"1px solid rgba(255,255,255,.08)" }} />
      );
    }
    if (!canShow(item)) return null;
    const active = tab === item.id;
    const label  = item.id === "tickets" && (isAdmin || (viewAllTickets && !homeLabel))
      ? "All Tickets" : item.label;

    const badge = item.id === "pending"   ? counts?.pending
                : item.id === "resolved"  ? counts?.resolved
                : item.id === "escalated" ? counts?.escalated
                : item.id === "reopen-requests" ? counts?.reopenRequests
                : item.id === "meetings"  ? counts?.meetings : 0;

    const iconColor = active         ? "#fff"
                    : item.danger    ? "#fca5a5"
                    : item.success   ? "#86efac"
                    : item.warn      ? "#fde68a"
                    : item.reopenAccent ? "#d8b4fe"
                    : "rgba(255,255,255,.65)";

    const badgeBg = item.success ? "#15803d"
                  : item.warn    ? "#c2410c"
                  : item.danger  ? "#dc2626"
                  : item.reopenAccent ? "#7c3aed"
                  : "var(--brown)";

    return (
      <div
        onClick={() => onNav(item.id)}
        title={!expanded ? label : ""}
        style={{
          position:"relative",
          display:"flex",
          alignItems:"center",
          height:40,
          margin:"1px 6px",
          borderRadius:7,
          cursor:"pointer",
          background: active
            ? "rgba(255,255,255,.18)"
            : "transparent",
          transition:"background .13s",
        }}
        onMouseEnter={e=>{ if(!active) e.currentTarget.style.background="rgba(255,255,255,.1)"; }}
        onMouseLeave={e=>{ if(!active) e.currentTarget.style.background="transparent"; }}>

        {/* Icon — always centered in the 52px rail */}
        <div style={{ width:40, flexShrink:0, display:"flex", alignItems:"center", justifyContent:"center" }}>
          <i className={`ti ${item.icon}`} style={{ fontSize:18, color:iconColor }} />
        </div>

        {/* Label — only visible when expanded */}
        {expanded && (
          <span style={{ flex:1, fontSize:12.5, fontWeight: active ? 700 : 400,
            color: active ? "#fff" : item.danger ? "#fca5a5" : "rgba(255,255,255,.85)",
            overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", paddingRight:8 }}>
            {label}
          </span>
        )}

        {/* Badge */}
        {badge > 0 && expanded && (
          <span style={{ background:badgeBg, color:"#fff", fontSize:9.5, minWidth:20, textAlign:"center",
            padding:"1px 5px", borderRadius:99, fontWeight:700, flexShrink:0, marginRight:8 }}>
            {badge}
          </span>
        )}
        {/* Dot badge when collapsed */}
        {badge > 0 && !expanded && (
          <span style={{ position:"absolute", top:6, right:6, width:8, height:8,
            borderRadius:"50%", background:badgeBg, border:"1.5px solid var(--side-bg)" }} />
        )}

        {/* Active bar */}
        {active && (
          <div style={{ position:"absolute", left:0, top:"20%", height:"60%",
            width:3, borderRadius:"0 2px 2px 0", background:"var(--gold)" }} />
        )}
      </div>
    );
  }

  return (
    /* Outer rail — always RAIL wide when open, 0 when hidden */
    <div style={{
      width: railWidth,
      minWidth: railWidth,
      flexShrink:0,
      transition:"width .22s cubic-bezier(.4,0,.2,1), min-width .22s cubic-bezier(.4,0,.2,1)",
      position:"relative",
      zIndex:20,
    }}>
      {/* Inner panel — floats over content when expanded */}
      <div
        onMouseEnter={onEnter}
        onMouseLeave={onLeave}
        style={{
          position:"absolute",
          top:0, left:0, bottom:0,
          width: expanded ? FULL : (open ? RAIL : 0),
          transition:"width .22s cubic-bezier(.4,0,.2,1)",
          background:"var(--side-bg)",
          display:"flex",
          flexDirection:"column",
          overflowX:"hidden",
          overflowY:"auto",
          boxShadow: expanded ? "4px 0 20px rgba(0,0,0,.25)" : "none",
          zIndex:20,
        }}>

        {/* User card */}
        <div style={{ padding:"14px 0 10px", borderBottom:"1px solid rgba(255,255,255,.08)",
          flexShrink:0, display:"flex", flexDirection:"column", alignItems:"center" }}>
          <div style={{ width:36, height:36, borderRadius:10,
            background:"rgba(255,255,255,.15)", display:"flex",
            alignItems:"center", justifyContent:"center", marginBottom: expanded ? 8 : 0 }}>
            <i className="ti ti-user" style={{ fontSize:18, color:"#fff" }} />
          </div>
          {expanded && (
            <div style={{ paddingLeft:12, paddingRight:12, width:"100%", boxSizing:"border-box" }}>
              <div style={{ fontSize:13, fontWeight:700, color:"#fff",
                overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{user}</div>
              <div style={{ fontSize:10, color:"rgba(255,255,255,.5)", marginTop:2, textTransform:"uppercase", letterSpacing:.5 }}>
                {isAdmin?"Administrator":isHQ?"Higher Officials":isMSME?"PD (MSME)":isCoefa?"CoEFA Member":group?`${group} Member`:"Group Member"}
              </div>
            </div>
          )}
        </div>

        {/* Nav items */}
        <div style={{ flex:1, paddingTop:6, paddingBottom:6 }}>
          {NAV.map((item,i) => <NavItem key={item.id||i} item={item} />)}
          {(contentPages || []).length > 0 && (
            <>
              <div style={{ margin:"4px 0", borderTop:"1px solid rgba(255,255,255,.08)" }} />
              {contentPages.map(p => (
                <NavItem key={`content-${p.slug}`} item={{
                  id: `content:${p.slug}`, icon: `ti-${p.icon || "file-text"}`, label: p.title, always: true,
                }} />
              ))}
            </>
          )}
        </div>

        {/* Sign out */}
        <div style={{ borderTop:"1px solid rgba(255,255,255,.08)", padding:"6px 6px 10px", flexShrink:0 }}>
          <div
            onClick={logout}
            title={!expanded ? "Sign Out" : ""}
            style={{ display:"flex", alignItems:"center", height:40, margin:"1px 0",
              borderRadius:7, cursor:"pointer", transition:"background .13s" }}
            onMouseEnter={e=>e.currentTarget.style.background="rgba(255,255,255,.1)"}
            onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
            <div style={{ width:40, flexShrink:0, display:"flex", alignItems:"center", justifyContent:"center" }}>
              <i className="ti ti-logout" style={{ fontSize:18, color:"#fca5a5" }} />
            </div>
            {expanded && (
              <span style={{ fontSize:12.5, fontWeight:600, color:"#fca5a5",
                overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                Sign Out
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
