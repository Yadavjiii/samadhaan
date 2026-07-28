import { useState, useEffect, useRef, useCallback } from "react";
import api from "../../utils/api";

// Where each notification type takes the user when clicked.
const ROUTE_FOR = {
  new_query: "tickets", assigned: "tickets", comment: "tickets",
  meeting: "meetings", resolved: "tickets", not_relevant: "tickets",
  escalated: "escalated", reopen_request: "reopen-requests", reopen_decision: "tickets",
};
const ICON_FOR = {
  new_query: "ti-inbox", assigned: "ti-user-check", comment: "ti-message-2",
  meeting: "ti-calendar-event", resolved: "ti-circle-check", not_relevant: "ti-ban",
  escalated: "ti-alert-triangle", reopen_request: "ti-refresh-alert", reopen_decision: "ti-refresh",
};

function timeAgo(d) {
  const s = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s/60)}m ago`;
  if (s < 86400) return `${Math.floor(s/3600)}h ago`;
  return `${Math.floor(s/86400)}d ago`;
}

export default function NotificationBell({ onNav }) {
  const [items, setItems]   = useState([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen]     = useState(false);
  const [perm, setPerm]     = useState(typeof Notification !== "undefined" ? Notification.permission : "unsupported");
  const seenMax = useRef(0);            // highest notification id already shown as a desktop toast
  const boxRef  = useRef(null);
  const primed  = useRef(false);        // don't desktop-toast the very first load (existing backlog)

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/api/notifications?limit=20");
      const list = data.items || [];
      setItems(list);
      setUnread(data.unread || 0);

      // Fire desktop notifications for genuinely new unread items (after the first load).
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        const fresh = list.filter(n => n.id > seenMax.current && !n.isRead);
        if (primed.current) {
          fresh.slice(0, 4).forEach(n => {
            try { new Notification(n.title, { body: n.body || "", tag: `smd-${n.id}` }); } catch { /* ignore */ }
          });
        }
      }
      if (list.length) seenMax.current = Math.max(seenMax.current, ...list.map(n => n.id));
      primed.current = true;
    } catch { /* not logged in / transient */ }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);   // poll every 30s
    return () => clearInterval(t);
  }, [load]);

  // Close on outside click
  useEffect(() => {
    const h = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next && unread > 0) {
      try { await api.post("/api/notifications/read-all"); } catch { /* ignore */ }
      setUnread(0);
      setItems(prev => prev.map(n => ({ ...n, isRead: 1 })));
    }
  }

  async function enableDesktop() {
    if (typeof Notification === "undefined") return;
    try { const p = await Notification.requestPermission(); setPerm(p); } catch { /* ignore */ }
  }

  function clickItem(n) {
    setOpen(false);
    const dest = ROUTE_FOR[n.type] || "tickets";
    if (onNav) onNav(dest);
  }

  async function clearAll() {
    try { await api.delete("/api/notifications"); } catch { /* ignore */ }
    setItems([]); setUnread(0);
  }

  return (
    <div ref={boxRef} style={{ position: "relative" }}>
      <button className="tn-icon" title="Notifications" onClick={toggle} style={{ position: "relative" }}>
        <i className="ti ti-bell" />
        {unread > 0 && (
          <span style={{
            position: "absolute", top: 2, right: 2, minWidth: 16, height: 16, padding: "0 4px",
            background: "#e11d48", color: "#fff", borderRadius: 999, fontSize: 10, fontWeight: 700,
            display: "flex", alignItems: "center", justifyContent: "center", lineHeight: 1,
          }}>{unread > 99 ? "99+" : unread}</span>
        )}
      </button>

      {open && (
        <div style={{
          position: "absolute", right: 0, top: "calc(100% + 8px)", width: 360, maxWidth: "92vw",
          background: "#fff", border: "1px solid var(--border, #e5e7eb)", borderRadius: 10,
          boxShadow: "0 12px 32px rgba(0,0,0,.18)", zIndex: 1000, overflow: "hidden",
        }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between",
            padding: "12px 14px", borderBottom: "1px solid var(--border, #eee)" }}>
            <strong style={{ fontSize: 14, color: "var(--brown, #0B2447)" }}>Notifications</strong>
            {items.length > 0 && (
              <button onClick={clearAll} style={{ background: "none", border: "none", cursor: "pointer",
                fontSize: 12, color: "var(--gold, #C1922B)", fontWeight: 600 }}>Clear all</button>
            )}
          </div>

          {/* Desktop-alert opt-in */}
          {perm !== "granted" && perm !== "unsupported" && (
            <div style={{ padding: "10px 14px", background: "var(--goldLight, #FFF7E6)",
              borderBottom: "1px solid var(--border, #eee)", fontSize: 12, color: "#5b4a1a",
              display: "flex", alignItems: "center", gap: 8, justifyContent: "space-between" }}>
              <span><i className="ti ti-bell-ringing" /> Get desktop alerts for new activity</span>
              <button onClick={enableDesktop} style={{ background: "var(--brown, #0B2447)", color: "#fff",
                border: "none", borderRadius: 6, padding: "5px 10px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
                {perm === "denied" ? "Blocked" : "Enable"}
              </button>
            </div>
          )}
          {perm === "denied" && (
            <div style={{ padding: "6px 14px", fontSize: 11, color: "#9a3412", background: "#fff7ed" }}>
              Desktop alerts are blocked in the browser. Allow notifications for this site in your browser settings.
            </div>
          )}

          <div style={{ maxHeight: 360, overflowY: "auto" }}>
            {items.length === 0 ? (
              <div style={{ padding: "28px 14px", textAlign: "center", color: "var(--text-muted, #94a3b8)", fontSize: 13 }}>
                <i className="ti ti-bell-off" style={{ fontSize: 26, display: "block", marginBottom: 6 }} />
                You're all caught up
              </div>
            ) : items.map(n => (
              <button key={n.id} onClick={() => clickItem(n)} style={{
                display: "flex", gap: 10, width: "100%", textAlign: "left", cursor: "pointer",
                padding: "10px 14px", border: "none", borderBottom: "1px solid var(--border, #f1f5f9)",
                background: n.isRead ? "#fff" : "var(--navyPale, #eef4fb)" }}>
                <i className={`ti ${ICON_FOR[n.type] || "ti-bell"}`}
                   style={{ fontSize: 18, color: "var(--brown, #0B2447)", marginTop: 2, flexShrink: 0 }} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 13, fontWeight: 700, color: "var(--text, #1e293b)" }}>{n.title}</span>
                  {n.body && <span style={{ display: "block", fontSize: 12, color: "var(--text-mid, #475569)", marginTop: 1 }}>{n.body}</span>}
                  <span style={{ display: "block", fontSize: 10.5, color: "var(--text-muted, #94a3b8)", marginTop: 3 }}>
                    {n.ticketNumber ? n.ticketNumber + " · " : ""}{timeAgo(n.createdAt)}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
