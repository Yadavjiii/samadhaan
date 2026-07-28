import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import api from "../utils/api";
import TicketsTable from "../components/tickets/TicketsTable";
import TicketModal  from "../components/tickets/TicketModal";
import { StatCard, LoaderWrap, Toast } from "../components/ui";

export default function TicketsPage({ filter, onCountsUpdate, viewAll = false }) {
  const { user, isAdmin, group, role } = useAuth();
  const [tickets,  setTickets]  = useState([]);
  const [members,  setMembers]  = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading,  setLoading]  = useState(true);
  const [toast,    setToast]    = useState({ message:"", type:"success" });
  const isCoefaRole = role === "coefa" && !viewAll;
  const [coefaView, setCoefaView] = useState("team"); // "team" = CoEFA Queries, "mine" = Assigned to Me

  async function loadTickets() {
    setLoading(true);
    try {
      const endpoint = filter === "my-actions" ? "/api/tickets/my-actions"
                     : viewAll                 ? "/api/tickets?all=1"
                     :                           "/api/tickets";
      const res = await api.get(endpoint);
      setTickets(res.data);
      if (onCountsUpdate) onCountsUpdate({
        total:   res.data.length,
        pending: res.data.filter(t => t.status === "Pending").length,
      });
    } catch { showToast("Failed to load tickets", "error"); }
    finally { setLoading(false); }
  }

  async function loadMembers() {
    if (isAdmin || viewAll) return; // view-only oversight page doesn't need a per-group member list
    try {
      const res = await api.get(`/api/tickets/members/${encodeURIComponent(group)}`);
      setMembers(res.data);
    } catch (_) {}
  }

  useEffect(() => { loadTickets(); loadMembers(); }, []);

  function showToast(message, type = "success") { setToast({ message, type }); }

  const coefaScoped = isCoefaRole && coefaView === "mine"
    ? tickets.filter(t => t.assignedTo === user)
    : tickets;

  const total     = coefaScoped.length;
  const pending   = coefaScoped.filter(t => t.status === "Pending").length;
  const meeting   = coefaScoped.filter(t => t.status === "Meeting Scheduled").length;
  const escalated = coefaScoped.filter(t => (t.status||"").startsWith("Escalated")).length;
  const resolved  = coefaScoped.filter(t => t.status === "Resolved").length;

  const filtered = filter === "pending"  ? coefaScoped.filter(t => t.status === "Pending")
                 : filter === "resolved" ? coefaScoped.filter(t => t.status === "Resolved")
                 : coefaScoped;

  const titles = {
    tickets:      isAdmin ? "All Tickets" : "My Tickets",
    "all-tickets": "All Tickets",
    "my-actions": "My Actions",
    pending:      "Pending Tickets",
    resolved:     "Resolved Tickets",
  };

  return (
    <div style={{ flex:1, overflowY:"auto", padding:"20px 28px" }}>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between",
        marginBottom:4, paddingBottom:10, borderBottom:"2px solid var(--brown)" }}>
        <div>
          <div style={{ fontSize:16, fontWeight:700, color:"var(--brown)" }}>
            {titles[filter] || titles.tickets}
          </div>
          <div style={{ fontSize:11, color:"var(--text-muted)", marginTop:2 }}>
            {new Date().toLocaleDateString("en-IN", { weekday:"long", day:"numeric", month:"long", year:"numeric" })}
            {viewAll && <span style={{ marginLeft:8, padding:"2px 8px", borderRadius:4, background:"#f1f5f9", color:"#475569", fontSize:10.5, fontWeight:600 }}>
              <i className="ti ti-eye" style={{ fontSize:11 }} aria-hidden="true" /> View only -- oversight across every group
            </span>}
          </div>
        </div>
        <button onClick={loadTickets} style={{
          display:"flex", alignItems:"center", gap:6, padding:"7px 16px",
          background:"var(--brown)", color:"#fff", border:"none",
          borderRadius:4, cursor:"pointer", fontSize:12, fontWeight:700, letterSpacing:.5,
        }}>
          <i className="ti ti-refresh" style={{ fontSize:14 }} aria-hidden="true" />
          REFRESH
        </button>
      </div>

      {/* CoEFA-only: "Others" split -- Assigned to Me vs all of CoEFA's own queries */}
      {isCoefaRole && (
        <div style={{ display:"flex", gap:8, margin:"14px 0 0" }}>
          {[
            { key:"team", label:"CoEFA Queries" },
            { key:"mine", label:"Assigned to Me" },
          ].map(t => (
            <button key={t.key} onClick={()=>setCoefaView(t.key)} style={{
              padding:"7px 16px", borderRadius:4, border:"1px solid",
              borderColor: coefaView===t.key ? "var(--brown)" : "var(--cream-dark)",
              background:  coefaView===t.key ? "var(--brown)" : "transparent",
              color:       coefaView===t.key ? "#fff" : "var(--text-mid)",
              fontSize:12, fontWeight:700, cursor:"pointer", letterSpacing:.3,
            }}>{t.label}</button>
          ))}
        </div>
      )}

      {/* Stats — 5 cards now including Escalated */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(5,1fr)", gap:12, margin:"16px 0 20px" }}>
        <StatCard num={total}     label="Total"    variant="default" icon="ti-ticket" />
        <StatCard num={pending}   label="Pending"  variant="warn"    icon="ti-clock" />
        <StatCard num={meeting}   label="Meeting"  variant="blue"    icon="ti-video" />
        <StatCard num={escalated} label="Escalated" variant="escalate" icon="ti-alert-triangle" />
        <StatCard num={resolved}  label="Resolved" variant="success" icon="ti-circle-check" />
      </div>

      {loading ? <LoaderWrap text="Loading tickets..." /> : (
        <TicketsTable tickets={filtered} onRowClick={setSelected} forceGroupView={viewAll} />
      )}

      {selected && (
        <TicketModal ticket={selected} members={members}
          onClose={() => setSelected(null)}
          onSaved={(msg, type) => { showToast(msg, type); loadTickets(); }} />
      )}

      <Toast message={toast.message} type={toast.type}
        onHide={() => setToast({ message:"", type:"success" })} />
    </div>
  );
}
