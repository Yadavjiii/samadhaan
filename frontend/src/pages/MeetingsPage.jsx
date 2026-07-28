import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { Toast, EmptyState } from "../components/ui";
import TicketModal from "../components/tickets/TicketModal";
import api from "../utils/api";
import { useGroups, useGroupObjects } from "../utils/useGroups";


function fmtDate(str) {
  if (!str) return "—";
  const d = new Date(str);
  if (isNaN(d)) return String(str);
  return d.toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"});
}

function isPast(dateStr, slotStr) {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  if (isNaN(d)) return false;
  const today = new Date(); today.setHours(0,0,0,0);
  return d < today;
}

function isToday(dateStr) {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  if (isNaN(d)) return false;
  const t = new Date(); t.setHours(0,0,0,0);
  d.setHours(0,0,0,0);
  return d.getTime() === t.getTime();
}

export default function MeetingsPage({ isAdmin, onCountsUpdate }) {
  const GROUPS = useGroups();
  const groupObjs = useGroupObjects();
  const { group: myGroup, isCoefa, isHQ } = useAuth();
  const [meetings, setMeetings]   = useState([]);
  const [loading,  setLoading]    = useState(true);
  const [toast,    setToast]      = useState(null);
  const [selected, setSelected]   = useState(null);
  const [members,  setMembers]    = useState([]);
  const [grpFilter,setGrpFilter]  = useState("");
  const [view,     setView]       = useState("cards"); // cards | list

  async function load() {
    setLoading(true);
    try {
      const res = await api.get("/api/tickets/meetings");
      const m = res.data || [];
      setMeetings(m);
      if (onCountsUpdate) onCountsUpdate({ meetings: m.length });
    } catch { setMeetings([]); }
    finally { setLoading(false); }
  }

  useEffect(()=>{ load(); },[]);

  async function openTicket(t) {
    setSelected(t);
    try { const r = await api.get(`/api/tickets/members/${encodeURIComponent(t.group)}`); setMembers(r.data||[]); } catch { setMembers([]); }
  }

  const showGroupFilter = isAdmin || isCoefa || isHQ;
  const filtered = meetings.filter(m => !grpFilter || m.group === grpFilter);

  // Group meetings by date
  const byDate = {};
  filtered.forEach(m => {
    const key = m.meetingDate || "No Date";
    if (!byDate[key]) byDate[key] = [];
    byDate[key].push(m);
  });
  const sortedDates = Object.keys(byDate).sort();

  const upcoming = filtered.filter(m => !isPast(m.meetingDate));
  const past     = filtered.filter(m => isPast(m.meetingDate));
  const todayM   = filtered.filter(m => isToday(m.meetingDate));

  function showToast(msg,type){ setToast({msg,type}); setTimeout(()=>setToast(null),3500); }

  // Teams links come from Manage -> Groups (live), so updating a group's link
  // there is reflected here without a code change.
  const TEAMS_LINKS = Object.fromEntries(
    groupObjs.filter(g => g.teams_link).map(g => [g.name, g.teams_link])
  );

  function MeetingCard({ m }) {
    const past = isPast(m.meetingDate);
    const today = isToday(m.meetingDate);
    const teamsLink = TEAMS_LINKS[m.group] || "#";
    return (
      <div className="card"
        style={{ padding:"16px 18px", borderTop:`3px solid ${today?"#1d4ed8":past?"#94a3b8":"#15803d"}`,
          position:"relative" }}>
        {today && (
          <div style={{ position:"absolute", top:10, right:12, background:"#1d4ed8", color:"#fff",
            fontSize:9, fontWeight:700, padding:"2px 8px", borderRadius:99, textTransform:"uppercase", letterSpacing:.5 }}>
            Today
          </div>
        )}
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:10 }}>
          <div>
            <div style={{ fontSize:11, fontWeight:700, color:"var(--brown)", marginBottom:2 }}>{m.ticket}</div>
            <div style={{ fontSize:13, fontWeight:700, color:"var(--text)" }}>{m.name}</div>
            <div style={{ fontSize:11, color:"var(--text-muted)" }}>{m.office||""}</div>
          </div>
          <div style={{ padding:"4px 10px", borderRadius:6, background:today?"#eff6ff":past?"#f1f5f9":"#f0fdf4",
            color:today?"#1d4ed8":past?"#64748b":"#15803d", fontSize:11, fontWeight:700, textAlign:"right" }}>
            {m.meetingDate ? fmtDate(m.meetingDate+"T00:00:00") : "—"}<br/>
            <span style={{ fontSize:10, fontWeight:400 }}>{m.meetingSlot||"—"}</span>
          </div>
        </div>

        <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginBottom:10, fontSize:11, color:"var(--text-muted)" }}>
          <span style={{ padding:"2px 8px", borderRadius:4, background:"var(--cream-mid)", color:"var(--brown)", fontWeight:600 }}>{m.group}</span>
          <span style={{ padding:"2px 8px", borderRadius:4, background:"var(--info-bg)", color:"var(--info)" }}>{m.indAS}</span>
          {m.assignedTo && <span style={{ padding:"2px 8px", borderRadius:4, background:"var(--success-bg)", color:"var(--success)" }}>
            <i className="ti ti-user" style={{ fontSize:10 }} /> {m.assignedTo}
          </span>}
        </div>

        {m.query && (
          <div style={{ fontSize:12, color:"var(--text-mid)", lineHeight:1.5, marginBottom:10,
            maxHeight:36, overflow:"hidden", textOverflow:"ellipsis",
            display:"-webkit-box", WebkitLineClamp:2, WebkitBoxOrient:"vertical" }}>
            {m.query}
          </div>
        )}

        <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
          <a href={teamsLink} target="_blank" rel="noreferrer"
            style={{ display:"inline-flex", alignItems:"center", gap:5, padding:"6px 12px",
              borderRadius:5, background:"#1d4ed8", color:"#fff", fontSize:11, fontWeight:700,
              textDecoration:"none" }}>
            <i className="ti ti-brand-teams" style={{ fontSize:13 }} /> Join Meeting
          </a>
          <button onClick={()=>openTicket(m)}
            style={{ padding:"6px 12px", borderRadius:5, border:"1px solid var(--border)",
              background:"#fff", color:"var(--brown)", fontSize:11, fontWeight:700, cursor:"pointer" }}>
            <i className="ti ti-eye" style={{ fontSize:13 }} /> View Query
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ flex:1, display:"flex", flexDirection:"column", overflow:"hidden" }}>
      {toast && <Toast message={toast.msg} type={toast.type} onClose={()=>setToast(null)} />}

      {/* Header */}
      <div style={{ padding:"16px 24px", borderBottom:"1px solid var(--border)", background:"#fff", flexShrink:0 }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:10 }}>
          <div>
            <div style={{ fontSize:16, fontWeight:700, color:"var(--brown)", display:"flex", alignItems:"center", gap:8 }}>
              <i className="ti ti-calendar-event" style={{ fontSize:18, color:"#1d4ed8" }} />
              Scheduled Meetings
            </div>
            <div style={{ fontSize:11, color:"var(--text-muted)", marginTop:2 }}>
              {isAdmin||isCoefa||isHQ ? "All groups' scheduled consultation meetings" : `${myGroup} scheduled meetings`}
            </div>
          </div>
          <div style={{ display:"flex", gap:8, alignItems:"center" }}>
            {/* Summary pills */}
            {todayM.length>0&&<span style={{ padding:"4px 12px", borderRadius:99, background:"#1d4ed8", color:"#fff", fontSize:11, fontWeight:700 }}>
              {todayM.length} today</span>}
            <span style={{ padding:"4px 12px", borderRadius:99, background:"var(--success-bg)", color:"var(--success)", fontSize:11, fontWeight:600, border:"1px solid var(--success-bd)" }}>
              {upcoming.length} upcoming</span>
            <button onClick={load} className="btn btn-ghost btn-sm">
              <i className="ti ti-refresh" style={{ fontSize:12 }} /> Refresh
            </button>
          </div>
        </div>

        {/* Filters */}
        <div style={{ display:"flex", gap:10, marginTop:12, flexWrap:"wrap", alignItems:"center" }}>
          {showGroupFilter && (
            <select value={grpFilter} onChange={e=>setGrpFilter(e.target.value)}
              className="input-base" style={{ width:"auto", minWidth:140 }}>
              <option value="">All Groups</option>
              {GROUPS.map(g=><option key={g} value={g}>{g}</option>)}
            </select>
          )}
          <div style={{ display:"flex", gap:4, marginLeft:"auto" }}>
            {["cards","list"].map(v=>(
              <button key={v} onClick={()=>setView(v)}
                className={`btn btn-sm ${view===v?"btn-primary":"btn-ghost"}`}>
                <i className={`ti ti-layout-${v==="cards"?"grid":"list"}`} style={{ fontSize:12 }} />
                {v.charAt(0).toUpperCase()+v.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <div style={{ flex:1, overflowY:"auto", padding:"20px 24px" }}>
        {loading ? (
          <div style={{ display:"flex", justifyContent:"center", padding:60 }}>
            <div className="btn btn-ghost btn-lg" style={{ pointerEvents:"none" }}>
              <i className="ti ti-loader-2" style={{ animation:"spin 1s linear infinite" }} /> Loading...
            </div>
          </div>
        ) : !filtered.length ? (
          <EmptyState icon="ti-calendar-off" message="No scheduled meetings" />
        ) : view === "cards" ? (
          /* Date-grouped cards */
          <div>
            {sortedDates.map(date=>(
              <div key={date} style={{ marginBottom:24 }}>
                <div style={{ fontSize:11, fontWeight:700, color:"var(--text-muted)", textTransform:"uppercase",
                  letterSpacing:1, marginBottom:10, display:"flex", alignItems:"center", gap:8 }}>
                  <div style={{ flex:1, borderTop:"1px solid var(--cream-dark)" }} />
                  {date==="No Date" ? "No Date Set" : fmtDate(date+"T00:00:00")}
                  {isToday(date)&&<span style={{ background:"#1d4ed8",color:"#fff",fontSize:9,padding:"1px 7px",borderRadius:99,fontWeight:700 }}>TODAY</span>}
                  <span style={{ color:"var(--text-muted)", fontWeight:400 }}>({byDate[date].length})</span>
                  <div style={{ flex:1, borderTop:"1px solid var(--cream-dark)" }} />
                </div>
                <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(300px,1fr))", gap:12 }}>
                  {byDate[date].map(m=><MeetingCard key={m.id} m={m} />)}
                </div>
              </div>
            ))}
          </div>
        ) : (
          /* List view */
          <div className="card" style={{ overflow:"hidden" }}>
            <table className="data-table">
              <thead>
                <tr>
                  {["Ticket","Name","Group","Category","Date","Time","Assigned To","Action"].map(h=>(
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(m=>(
                  <tr key={m.id}>
                    <td style={{ fontWeight:700, color:"var(--brown)" }}>{m.ticket}</td>
                    <td><div style={{ fontWeight:600 }}>{m.name}</div><div style={{ fontSize:10.5, color:"var(--text-muted)" }}>{m.office}</div></td>
                    <td><span className="badge" style={{ background:"var(--cream-mid)",color:"var(--brown)" }}>{m.group}</span></td>
                    <td>{m.indAS||"—"}</td>
                    <td style={{ whiteSpace:"nowrap" }}>
                      {m.meetingDate?fmtDate(m.meetingDate+"T00:00:00"):"—"}
                      {isToday(m.meetingDate)&&<span style={{ marginLeft:5,background:"#1d4ed8",color:"#fff",fontSize:9,padding:"1px 6px",borderRadius:99,fontWeight:700 }}>Today</span>}
                    </td>
                    <td style={{ whiteSpace:"nowrap" }}>{m.meetingSlot||"—"}</td>
                    <td>{m.assignedTo||"—"}</td>
                    <td>
                      <div style={{ display:"flex", gap:6 }}>
                        <a href={TEAMS_LINKS[m.group]||"#"} target="_blank" rel="noreferrer"
                          className="btn btn-primary btn-sm">Join</a>
                        <button onClick={()=>openTicket(m)} className="btn btn-ghost btn-sm">View</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected && (
        <TicketModal ticket={selected} members={members}
          onClose={()=>setSelected(null)}
          onSaved={(msg,type)=>{ showToast(msg,type); if(type==="success"){ setSelected(null); load(); } }} />
      )}
    </div>
  );
}
