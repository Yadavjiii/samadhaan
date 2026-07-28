import { useState, useMemo } from "react";
import { useAuth } from "../../context/AuthContext";
import { StatusBadge, GroupBadge, AssignedBadge, EmptyState } from "../ui";
import { ALL_STATUSES } from "../charts/chartConstants";
import { useGroups } from "../../utils/useGroups";

export default function TicketsTable({ tickets, onRowClick, forceGroupView = false }) {
  const { isAdmin } = useAuth();
  const GROUPS = useGroups();
  const showGroupView = isAdmin || forceGroupView; // All Tickets (cross-group) also needs the Group column/filter
  const [search,   setSearch]   = useState("");
  const [stFilter, setStFilter] = useState("");
  const [slFilter, setSlFilter] = useState("");
  const [grFilter, setGrFilter] = useState("");
  const [dtFilter, setDtFilter] = useState("");
  const [asFilter, setAsFilter] = useState("");
  const [sortBy,   setSortBy]   = useState("latest"); // latest | oldest | updated | ticket | status

  function inputDateToDisplay(val) {
    if (!val) return "";
    const [y, m, d] = val.split("-");
    return `${d}-${m}-${y}`;
  }

  const filtered = useMemo(() => {
    const s = search.toLowerCase();
    const ymdLocal = (v) => { const d = v ? new Date(v) : null; return (d && !isNaN(d))
      ? `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}` : ""; };
    const rows = tickets.filter(t => {
      const matchSearch = !s ||
        (t.ticket||"").toLowerCase().includes(s) ||
        (t.name||"").toLowerCase().includes(s) ||
        (t.company||"").toLowerCase().includes(s) ||
        (t.indAS||"").toLowerCase().includes(s) ||
        (t.query||"").toLowerCase().includes(s);
      const matchStatus   = !stFilter || t.status === stFilter;
      const matchSlot     = !slFilter || t.slot === slFilter;
      const matchGroup    = !grFilter || t.group === grFilter;
      const matchDate     = !dtFilter || ymdLocal(t.submittedAt) === dtFilter;  // filter by submission date
      const matchAssigned = !asFilter ||
        (asFilter === "unassigned" && !t.assignedTo) ||
        (asFilter === "assigned"   &&  t.assignedTo);
      return matchSearch && matchStatus && matchSlot && matchGroup && matchDate && matchAssigned;
    });

    const ts = (v) => { const d = v ? new Date(v).getTime() : 0; return isNaN(d) ? 0 : d; };
    const sorted = [...rows];
    switch (sortBy) {
      case "oldest":  sorted.sort((a,b)=> ts(a.submittedAt) - ts(b.submittedAt)); break;
      case "updated": sorted.sort((a,b)=> ts(b.lastUpdatedAt||b.submittedAt) - ts(a.lastUpdatedAt||a.submittedAt)); break;
      case "ticket":  sorted.sort((a,b)=> (a.ticket||"").localeCompare(b.ticket||"", undefined, { numeric:true })); break;
      case "status":  sorted.sort((a,b)=> (a.status||"").localeCompare(b.status||"")); break;
      case "latest":
      default:        sorted.sort((a,b)=> ts(b.submittedAt) - ts(a.submittedAt)); break;
    }
    return sorted;
  }, [tickets, search, stFilter, slFilter, grFilter, dtFilter, asFilter, sortBy]);

  const inputSt = {
    padding:"6px 10px", border:"1px solid var(--cream-dark)", borderRadius:4,
    background:"#fff", color:"var(--text)", fontFamily:"inherit", fontSize:12, outline:"none",
  };

  return (
    <div>
      {/* Filters */}
      <div style={{ background:"var(--cream)", border:"1px solid var(--border)", borderRadius:5,
        padding:"10px 14px", marginBottom:14, display:"flex", gap:8, flexWrap:"wrap", alignItems:"center" }}>
        <div style={{ fontSize:11, fontWeight:700, color:"var(--brown)", marginRight:4 }}>Filter:</div>
        <div style={{ position:"relative" }}>
          <i className="ti ti-search" style={{ position:"absolute", left:8, top:"50%",
            transform:"translateY(-50%)", fontSize:13, color:"var(--text-muted)", pointerEvents:"none" }} aria-hidden="true" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search ticket, name, company..."
            style={{ ...inputSt, paddingLeft:28, minWidth:220, cursor:"text" }} />
        </div>
        <select value={stFilter} onChange={e => setStFilter(e.target.value)} style={inputSt}>
          <option value="">All Status</option>
          {ALL_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={slFilter} onChange={e => setSlFilter(e.target.value)} style={inputSt}>
          <option value="">All Slots</option>
          <option>Forenoon</option><option>Afternoon</option>
        </select>
        <input type="date" value={dtFilter} onChange={e => setDtFilter(e.target.value)}
          style={inputSt} title="Filter by submission date" />
        {dtFilter && (
          <button onClick={() => setDtFilter("")} style={{ ...inputSt, cursor:"pointer", color:"var(--warn)" }}>✕</button>
        )}
        {showGroupView && (
          <select value={grFilter} onChange={e => setGrFilter(e.target.value)} style={inputSt}>
            <option value="">All Groups</option>
            {GROUPS.map(g => <option key={g} value={g}>{g}</option>)}
          </select>
        )}
        {!showGroupView && (
          <select value={asFilter} onChange={e => setAsFilter(e.target.value)} style={inputSt}>
            <option value="">All Assignments</option>
            <option value="unassigned">Unassigned</option>
            <option value="assigned">Assigned</option>
          </select>
        )}
        <div style={{ marginLeft:"auto", display:"flex", alignItems:"center", gap:6 }}>
          <i className="ti ti-arrows-sort" style={{ fontSize:14, color:"var(--text-muted)" }} aria-hidden="true" />
          <select value={sortBy} onChange={e => setSortBy(e.target.value)} style={inputSt} title="Sort tickets">
            <option value="latest">Latest tickets</option>
            <option value="oldest">Oldest tickets</option>
            <option value="updated">Last updated</option>
            <option value="ticket">Ticket number</option>
            <option value="status">Status</option>
          </select>
        </div>
      </div>

      <div style={{ fontSize:11, color:"var(--text-muted)", marginBottom:8 }}>
        Showing <strong style={{ color:"var(--brown)" }}>{filtered.length}</strong> of {tickets.length} records
      </div>

      <div style={{ background:"#fff", border:"1px solid var(--border)", borderRadius:5,
        overflow:"auto", boxShadow:"var(--shadow)" }}>
        {filtered.length === 0 ? <EmptyState icon="ti-inbox" text="No tickets found" /> : (
          <table style={{ width:"100%", borderCollapse:"collapse", fontSize:12 }}>
            <thead>
              <tr style={{ background:"var(--brown)" }}>
                {["Ticket No.","Raised Date","Name","Company","Category","Consult Date","Status",
                  ...(showGroupView ? ["Group"] : ["Assigned To"]),
                  "Resolved On","Days"].map(h => (
                  <th key={h} style={{ padding:"10px 14px", textAlign:"left", fontWeight:700,
                    fontSize:10, letterSpacing:.8, textTransform:"uppercase",
                    whiteSpace:"nowrap", color:"rgba(255,255,255,.7)" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((t, i) => {
                const baseBg = t.reopened ? "#f6f0ff" : (i%2===0 ? "#fff" : "var(--cream)");
                return (
                <tr key={t.id} onClick={() => onRowClick(t)}
                  style={{ borderBottom:"1px solid #f5ede0", cursor:"pointer",
                    background: baseBg,
                    ...(t.reopened ? { boxShadow:"inset 3px 0 0 #7c3aed" } : {}) }}
                  onMouseEnter={e => e.currentTarget.style.background="#fff5e6"}
                  onMouseLeave={e => e.currentTarget.style.background = baseBg}
                >
                  <td style={{ padding:"10px 14px" }}>
                    <strong style={{ color:"var(--brown)" }}>{t.ticket}</strong>
                    {t.reopened && (
                      <span title="This query was reopened at the querist's request" style={{
                        display:"inline-flex", alignItems:"center", gap:3, marginLeft:6, verticalAlign:"middle",
                        padding:"1px 7px", borderRadius:20, fontSize:9.5, fontWeight:800, letterSpacing:.3,
                        background:"#f3e8ff", color:"#7c3aed", border:"1px solid #d8b4fe", textTransform:"uppercase" }}>
                        <i className="ti ti-refresh" style={{ fontSize:11 }} aria-hidden="true" /> Reopened
                      </span>
                    )}
                    {t.reopenRequested && (
                      <span title="Reopen requested by querist" style={{
                        display:"inline-flex", alignItems:"center", gap:3, marginLeft:6, verticalAlign:"middle",
                        padding:"1px 7px", borderRadius:20, fontSize:9.5, fontWeight:800, letterSpacing:.3,
                        background:"#fff7ed", color:"#c2410c", border:"1px solid #fdba74", textTransform:"uppercase" }}>
                        <i className="ti ti-refresh-alert" style={{ fontSize:11 }} aria-hidden="true" /> Reopen
                      </span>
                    )}
                  </td>
                  <td style={{ padding:"10px 14px", color:"var(--text-muted)", whiteSpace:"nowrap" }}>{t.raisedDate || "—"}</td>
                  <td style={{ padding:"10px 14px", maxWidth:130, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{t.name}</td>
                  <td style={{ padding:"10px 14px", maxWidth:140, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", color:"var(--text-mid)" }}>{t.company}</td>
                  <td style={{ padding:"10px 14px", color:"var(--text-mid)" }}>{t.indAS}</td>
                  <td style={{ padding:"10px 14px", color:"var(--text-muted)", whiteSpace:"nowrap" }}>{t.consultDate || "—"}</td>
                  <td style={{ padding:"10px 14px" }}><StatusBadge status={t.status} /></td>
                  {showGroupView
                    ? <td style={{ padding:"10px 14px" }}><GroupBadge group={t.group} /></td>
                    : <td style={{ padding:"10px 14px" }}><AssignedBadge name={t.assignedTo} /></td>
                  }
                  <td style={{ padding:"10px 14px", color:"var(--text-muted)", fontSize:11 }}>{t.resolvedOn || "—"}</td>
                  <td style={{ padding:"10px 14px", color:"var(--text-muted)", fontSize:11 }}>{t.resolutionDays ? `${t.resolutionDays}d` : "—"}</td>
                </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
