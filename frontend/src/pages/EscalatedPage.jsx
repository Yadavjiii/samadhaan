import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { StatusBadge, Toast, EmptyState } from "../components/ui";
import TicketModal from "../components/tickets/TicketModal";
import api from "../utils/api";

const STATUS_COLORS = {
  "Escalated to Admin":        "#dc2626",
  "Escalated to CoEFA":        "#7c3aed",
  "Escalated to PD-MSME":      "#0369a1",
  "Escalated to Higher Officials": "#9333ea",
};

export default function EscalatedPage() {
  const { isAdmin, isCoefa, isHQ, isMSME, role } = useAuth();
  const [tickets,     setTickets]     = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [selected,    setSelected]    = useState(null);
  const [members,     setMembers]     = useState([]);
  const [toast,       setToast]       = useState(null);
  const [search,      setSearch]      = useState("");

  // Label for what this user sees
  const viewLabel = isAdmin
    ? "All Escalated Queries"
    : isCoefa
    ? "Queries Escalated to CoEFA"
    : isMSME
    ? "Queries Escalated to PD-MSME"
    : isHQ
    ? "Queries Escalated to Higher Officials"
    : "";

  async function load() {
    setLoading(true);
    try {
      const res = await api.get("/api/tickets/escalated");
      setTickets(res.data || []);
    } catch { setTickets([]); }
    finally { setLoading(false); }
  }

  useEffect(() => { load(); }, []);

  async function openTicket(t) {
    setSelected(t);
    try {
      const res = await api.get(`/api/tickets/members/${t.group}`);
      setMembers(res.data || []);
    } catch { setMembers([]); }
  }

  function showToast(msg, type="success") {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  }

  const filtered = tickets.filter(t =>
    !search ||
    t.ticket?.toLowerCase().includes(search.toLowerCase()) ||
    t.name?.toLowerCase().includes(search.toLowerCase()) ||
    t.indAS?.toLowerCase().includes(search.toLowerCase()) ||
    t.group?.toLowerCase().includes(search.toLowerCase())
  );

  const inputSt = { padding:"7px 11px", border:"1px solid var(--cream-dark)", borderRadius:4,
    fontFamily:"inherit", fontSize:12, color:"var(--text)", background:"#fff", outline:"none" };

  return (
    <div style={{ flex:1, display:"flex", flexDirection:"column", overflow:"hidden" }}>
      {toast && <Toast message={toast.msg} type={toast.type} onClose={()=>setToast(null)} />}

      <div style={{ padding:"16px 24px 12px", borderBottom:"1px solid var(--cream-dark)", background:"#fff", flexShrink:0 }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", flexWrap:"wrap", gap:10 }}>
          <div>
            <div style={{ fontSize:15, fontWeight:700, color:"#dc2626", display:"flex", alignItems:"center", gap:8 }}>
              <i className="ti ti-urgent" style={{ fontSize:18 }} aria-hidden="true" />
              {viewLabel}
            </div>
            <div style={{ fontSize:11, color:"var(--text-muted)", marginTop:2 }}>
              {isAdmin
                ? "Queries escalated to Admin, CoEFA, PD-MSME, or Headquarters from any group."
                : isCoefa
                ? "Queries that groups have escalated to CoEFA for guidance or resolution."
                : isMSME
                ? "Queries that have been escalated to PD-MSME."
                : "Queries that groups have escalated to Headquarters."}
              &nbsp;You can review, take action, and reassign to any group.
            </div>
          </div>
          <button onClick={load} style={{ padding:"7px 16px", borderRadius:4, border:"1px solid var(--cream-dark)",
            background:"#fff", color:"var(--brown)", fontSize:12, cursor:"pointer", display:"flex", alignItems:"center", gap:6 }}>
            <i className="ti ti-refresh" style={{ fontSize:13 }} aria-hidden="true" /> Refresh
          </button>
        </div>

        <div style={{ display:"flex", gap:10, marginTop:12, flexWrap:"wrap", alignItems:"center" }}>
          <input type="text" placeholder="Search ticket, name, category, group..."
            value={search} onChange={e=>setSearch(e.target.value)}
            style={{ ...inputSt, minWidth:280 }} />
          <div style={{ fontSize:12, color:"var(--text-muted)", marginLeft:"auto" }}>
            {filtered.length} ticket{filtered.length!==1?"s":""} found
          </div>
        </div>
      </div>

      <div style={{ flex:1, overflowY:"auto", padding:"16px 24px" }}>
        {loading ? (
          <div style={{ display:"flex", justifyContent:"center", padding:60, color:"var(--text-muted)" }}>
            <i className="ti ti-loader-2" style={{ fontSize:24, animation:"spin 1s linear infinite" }} aria-hidden="true" />
          </div>
        ) : !filtered.length ? (
          <EmptyState icon="ti-circle-check" message="No escalated queries" />
        ) : (
          <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
            {filtered.map(t => {
              const escColor = STATUS_COLORS[t.status] || "#dc2626";
              return (
                <div key={t.id} onClick={()=>openTicket(t)}
                  style={{ background:"#fff", border:`1px solid ${escColor}44`,
                    borderLeft:`4px solid ${escColor}`, borderRadius:5,
                    padding:"14px 18px", cursor:"pointer",
                    boxShadow:"0 1px 4px rgba(0,0,0,.06)",
                    transition:"box-shadow .15s, transform .15s",
                  }}
                  onMouseEnter={e=>{ e.currentTarget.style.boxShadow="0 4px 16px rgba(0,0,0,.12)"; e.currentTarget.style.transform="translateY(-1px)"; }}
                  onMouseLeave={e=>{ e.currentTarget.style.boxShadow="0 1px 4px rgba(0,0,0,.06)"; e.currentTarget.style.transform=""; }}>

                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:12, flexWrap:"wrap" }}>
                    <div style={{ flex:1 }}>
                      {/* Top row */}
                      <div style={{ display:"flex", alignItems:"center", gap:10, flexWrap:"wrap", marginBottom:6 }}>
                        <span style={{ fontSize:13, fontWeight:700, color:"var(--brown)" }}>{t.ticket}</span>
                        <StatusBadge status={t.status} />
                        <span style={{ fontSize:11, color:"#888", padding:"2px 8px", borderRadius:3,
                          background:"var(--cream)", border:"1px solid var(--cream-dark)" }}>{t.indAS || "—"}</span>
                        <span style={{ fontSize:11, color:"#888" }}>From: <strong style={{ color:"var(--text)" }}>{t.group || "—"}</strong></span>
                      </div>

                      {/* Querist info */}
                      <div style={{ fontSize:13, fontWeight:600, color:"var(--text)", marginBottom:3 }}>{t.name}</div>
                      <div style={{ fontSize:11, color:"var(--text-muted)", marginBottom:4 }}>
                        {t.office && <span>{t.office}</span>}
                        {t.designation && <span style={{ marginLeft:8 }}>{t.designation}</span>}
                      </div>

                      {/* Query snippet */}
                      <div style={{ fontSize:12, color:"var(--text-mid)", lineHeight:1.5,
                        maxHeight:40, overflow:"hidden", textOverflow:"ellipsis",
                        display:"-webkit-box", WebkitLineClamp:2, WebkitBoxOrient:"vertical" }}>
                        {t.query || "—"}
                      </div>

                      {/* Escalation reason */}
                      {t.escalationReason && (
                        <div style={{ marginTop:8, padding:"6px 10px", background:`${escColor}0d`,
                          border:`1px solid ${escColor}44`, borderRadius:4 }}>
                          <span style={{ fontSize:10, fontWeight:700, color:escColor,
                            textTransform:"uppercase", letterSpacing:.5 }}>Escalation Reason: </span>
                          <span style={{ fontSize:11, color:"var(--text)", fontStyle:"italic" }}>{t.escalationReason}</span>
                        </div>
                      )}
                    </div>

                    {/* Right meta */}
                    <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:5, flexShrink:0 }}>
                      <div style={{ fontSize:10, color:"var(--text-muted)" }}>Raised: <strong>{t.raisedDate}</strong></div>
                      {t.lastUpdatedBy && <div style={{ fontSize:10, color:"var(--text-muted)" }}>Updated by: <strong>{t.lastUpdatedBy}</strong></div>}
                      {t.lastUpdatedOn && <div style={{ fontSize:10, color:"var(--text-muted)" }}>{t.lastUpdatedOn}</div>}
                      <div style={{ marginTop:4, padding:"5px 12px", borderRadius:4,
                        background:escColor, color:"#fff", fontSize:11, fontWeight:700 }}>
                        Open &rarr;
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {selected && (
        <TicketModal
          ticket={selected}
          members={members}
          onClose={()=>setSelected(null)}
          onSaved={(msg,type)=>{ showToast(msg,type); if(type==="success"){ setSelected(null); load(); } }}
        />
      )}
    </div>
  );
}
