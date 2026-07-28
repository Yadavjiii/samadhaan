import { useState, useRef, useEffect } from "react";
import NotificationBell from "./NotificationBell";

// Horizontal portal navigation.
// Sequence: Dashboard · Tickets(dropdown) · Meeting · Analytics · Reports · Knowledge · Help · More(dropdown)
// Tickets dropdown: All Tickets · My Tickets · Resolved · Pending · Escalated (Super Admin only) · Reopen · My Actions
// More dropdown:    Form Builder · Manage · Query Data
// Every item is role-gated; Super Admin can additionally hide items per-role via nav_hidden.

const TICKETS_CHILDREN = [
  { id:"all-tickets",     icon:"ti-list-details",  label:"All Tickets",  role:"viewAll", badge:"total" },
  { id:"tickets",         icon:"ti-ticket",        label:"My Tickets",   always:true, badge:"total" },
  { id:"resolved",        icon:"ti-circle-check",  label:"Resolved",     always:true, badge:"resolved" },
  { id:"pending",         icon:"ti-clock",         label:"Pending",      always:true, badge:"pending" },
  { id:"escalated",       icon:"ti-alert-triangle",label:"Escalated",    role:"super", badge:"escalated" },
  { id:"reopen-requests", icon:"ti-refresh-alert", label:"Reopen",       always:true, badge:"reopenRequests" },
  { id:"my-actions",      icon:"ti-history",       label:"My Actions",   always:true, badge:"myActions" },
];
const MORE_CHILDREN = [
  { id:"formbuilder", icon:"ti-forms",    label:"Form Builder", role:"formEdit" },
  { id:"manage",      icon:"ti-settings", label:"Manage",       role:"super" },
  { id:"data",        icon:"ti-database", label:"Query Data",   role:"admin" },
];
const MIDDLE = [
  { id:"meetings",  icon:"ti-calendar-event",   label:"Meeting",   always:true, badge:"meetings" },
  { id:"analytics", icon:"ti-chart-bar",        label:"Analytics", role:"elevated" },
  { id:"reports",   icon:"ti-file-spreadsheet", label:"Reports",   always:true },
  { id:"lms",       icon:"ti-books",            label:"Knowledge", always:true },
  { id:"help",      icon:"ti-headset",          label:"Help",      always:true },
];

export default function TopNav(props) {
  const { tab, onNav, counts = {}, contentPages = [], user, logout,
    isAdmin, isCoefa, isHQ, isMSME, isSuperAdmin,
    viewAllTickets, canEditForm, isEscalationTeam, group, navHidden = [] } = props;

  const [ticketsOpen, setTicketsOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const ticketsRef = useRef(null);
  const moreRef = useRef(null);
  const userRef = useRef(null);

  useEffect(() => {
    function onDoc(e) {
      if (ticketsRef.current && !ticketsRef.current.contains(e.target)) setTicketsOpen(false);
      if (moreRef.current && !moreRef.current.contains(e.target)) setMoreOpen(false);
      if (userRef.current && !userRef.current.contains(e.target)) setUserOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  // Base role gate for an item, before the Super-Admin nav_hidden overlay.
  function roleAllows(item) {
    if (item.always) return true;
    switch (item.role) {
      case "admin":    return isAdmin;
      case "super":    return isSuperAdmin;
      case "elevated": return isAdmin || isEscalationTeam;
      case "viewAll":  return isAdmin || viewAllTickets;
      case "formEdit": return isAdmin || canEditForm;
      default:         return false;
    }
  }
  // Super Admin sees everything; other roles also respect the per-role hidden list.
  function canShow(item) {
    if (!roleAllows(item)) return false;
    if (isSuperAdmin) return true;
    return !navHidden.includes(item.id);
  }

  const badgeVal = (key) => (key ? counts[key] : 0) || 0;

  const ticketsItems = TICKETS_CHILDREN.filter(canShow);
  const moreItems = [
    ...MORE_CHILDREN.filter(canShow),
    ...(contentPages || []).map(p => ({ id:`content:${p.slug}`, icon:`ti-${p.icon || "file-text"}`, label:p.title, always:true })),
  ].filter(canShow);
  const middleItems = MIDDLE.filter(canShow);

  const ticketsActive = ticketsItems.some(i => i.id === tab);
  const moreActive = moreItems.some(i => i.id === tab);

  const roleLabel = isAdmin ? "Administrator"
    : isHQ ? "Higher Official"
    : isMSME ? "PD (MSME)"
    : isCoefa ? "CoEFA"
    : group ? group : "Group Official";
  const initials = (user || "?").trim().slice(0, 2).toUpperCase();

  const Tab = ({ item }) => {
    const active = tab === item.id;
    const b = badgeVal(item.badge);
    return (
      <button className={`tn-tab${active ? " on" : ""}`} onClick={() => onNav(item.id)}>
        <i className={`ti ${item.icon}`} />
        <span>{item.label}</span>
        {b > 0 && <span className="tn-badge">{b}</span>}
      </button>
    );
  };

  const Dropdown = ({ label, icon, items, open, setOpen, active, dref }) => (
    <div className="tn-more" ref={dref}>
      <button className={`tn-tab${active ? " on" : ""}`} onClick={() => setOpen(o => !o)}>
        <i className={`ti ${icon}`} />
        <span>{label}</span>
        <i className="ti ti-chevron-down" style={{ fontSize:13, marginLeft:2 }} />
      </button>
      {open && (
        <div className="tn-menu">
          {items.map(item => {
            const b = badgeVal(item.badge);
            return (
              <button key={item.id} className={`tn-mi${tab === item.id ? " on" : ""}`}
                onClick={() => { onNav(item.id); setOpen(false); }}>
                <i className={`ti ${item.icon}`} />
                <span>{item.label}</span>
                {b > 0 && <span className="tn-badge dark">{b}</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div className="tn-wrap">
      <div className="tn-inner">
        <nav className="tn-tabs">
          {/* Dashboard */}
          <Tab item={{ id:"home", icon:"ti-layout-dashboard", label:"Dashboard" }} />

          {/* Tickets dropdown */}
          {ticketsItems.length > 0 && (
            <Dropdown label="Tickets" icon="ti-ticket"
              items={ticketsItems} open={ticketsOpen} setOpen={setTicketsOpen}
              active={ticketsActive} dref={ticketsRef} />
          )}

          {/* Meeting · Analytics · Reports · Knowledge · Help */}
          {middleItems.map(item => <Tab key={item.id} item={item} />)}

          {/* More dropdown */}
          {moreItems.length > 0 && (
            <Dropdown label="More" icon="ti-dots"
              items={moreItems} open={moreOpen} setOpen={setMoreOpen}
              active={moreActive} dref={moreRef} />
          )}
        </nav>

        <div className="tn-right" ref={userRef}>
          <NotificationBell onNav={onNav} />
          <button className="tn-user" onClick={() => setUserOpen(o => !o)}>
            <span className="tn-ava">{initials}</span>
            <span className="tn-uinfo">
              <span className="tn-nm">{user}</span>
              <span className="tn-rl">{roleLabel}</span>
            </span>
            <i className="ti ti-chevron-down" style={{ fontSize:14, color:"rgba(255,255,255,.6)" }} />
          </button>
          {userOpen && (
            <div className="tn-menu tn-umenu">
              <div className="tn-uhead">
                <div className="tn-nm2">{user}</div>
                <div className="tn-rl2">{roleLabel}</div>
              </div>
              <button className="tn-mi danger" onClick={logout}>
                <i className="ti ti-logout" /><span>Sign out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
