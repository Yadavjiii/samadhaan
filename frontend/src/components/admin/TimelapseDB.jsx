import { useState, useEffect, useMemo } from "react";
import CategoryTick from "../charts/CategoryTick";
import api from "../../utils/api";
import ChartCard from "../charts/ChartCard";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  AreaChart, Area,
} from "recharts";

const STATUS_COLORS = {
  "Pending":"#c2410c","Meeting Scheduled":"#1d4ed8",
  "Escalated to Admin":"#dc2626","Escalated to CoEFA":"#7c3aed","Escalated to Higher Officials":"#9333ea",
  "Resolved":"#15803d",
};

const EVT_COLOR = {
  submitted:"#1d4ed8",viewed:"#7c3aed",group_assigned:"#0369a1",
  member_assigned:"#0891b2",status_changed:"#92400e",escalated:"#dc2626",
  discussion_added:"#15803d",solution_added:"#15803d",resolved:"#15803d",
};

const FUNNEL_COLORS = ["#0B2447","#14406E","#0369a1","#0891b2","#15803d"];

function hrs(h) {
  if (h==null) return "\u2014";
  if (h < 1) return `${Math.round(h*60)}m`;
  if (h < 24) return `${h}h`;
  return `${Math.round(h/24*10)/10}d`;
}

function fmtDate(d) {
  if (!d) return "\u2014";
  return new Date(d).toLocaleString("en-IN",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit",hour12:true});
}

function StatPill({ label, value, color="var(--brown)" }) {
  return (
    <div style={{ background:"#fff", border:"1px solid var(--cream-dark)", borderRadius:4,
      padding:"8px 14px", display:"inline-flex", flexDirection:"column", minWidth:110 }}>
      <div style={{ fontSize:9, textTransform:"uppercase", letterSpacing:.8, color:"#888", marginBottom:2 }}>{label}</div>
      <div style={{ fontSize:16, fontWeight:700, color }}>{value}</div>
    </div>
  );
}

function tooltipBox(text) {
  return <div style={{ background:"#fff", border:"1px solid var(--border)", borderRadius:5,
    padding:"7px 10px", fontSize:12, boxShadow:"var(--shadow-md)" }}>{text}</div>;
}

// ---------------------------------------------------------------------------
// Clean CSS-based funnel (no Recharts FunnelChart - avoids label clipping)
// ---------------------------------------------------------------------------
function CssFunnel({ data }) {
  if (!data || !data.length) return null;
  const maxVal = data[0].count;
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:4, padding:"8px 0" }}>
      {data.map((row, i) => {
        const pct = maxVal > 0 ? Math.max(18, Math.round((row.count / maxVal) * 100)) : 18;
        const dropPct = i > 0 && data[i-1].count > 0
          ? Math.round((1 - row.count / data[i-1].count) * 100) : null;
        return (
          <div key={row.stage} style={{ display:"flex", alignItems:"center", gap:10 }}>
            <div style={{ flex:1, display:"flex", justifyContent:"center" }}>
              <div style={{
                width:`${pct}%`, minWidth:100, background:FUNNEL_COLORS[i % FUNNEL_COLORS.length],
                borderRadius:4, padding:"10px 14px", display:"flex", justifyContent:"space-between",
                alignItems:"center", transition:"width .4s ease",
              }}>
                <span style={{ color:"#fff", fontWeight:700, fontSize:15 }}>{row.count}</span>
                <span style={{ color:"rgba(255,255,255,.8)", fontSize:11 }}>{row.stage}</span>
              </div>
            </div>
            {dropPct != null && dropPct > 0 && (
              <div style={{ fontSize:10, color:"#dc2626", fontWeight:700, width:46, textAlign:"right", flexShrink:0 }}>
                -{dropPct}%
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Ticket analytics popup modal
// ---------------------------------------------------------------------------
function TicketModal({ ticket, onClose }) {
  if (!ticket) return null;
  const events = ticket.events || [];

  // Build milestone segments for the visual progress bar
  const milestones = [
    { label:"Submitted",       time:ticket.submittedAt,          by:ticket.name,                   color:"#1d4ed8" },
    { label:"First Viewed",    time:ticket.firstViewedAt,        by:ticket.firstViewedBy,          color:"#7c3aed" },
    { label:"Group Assigned",  time:ticket.firstGroupAssignedAt, by:ticket.firstGroupAssignedBy,   color:"#0369a1" },
    { label:"Member Assigned", time:ticket.firstMemberAssignedAt,by:ticket.firstMemberAssignedBy,  color:"#0891b2" },
    { label:"Resolved",        time:ticket.resolvedAt,           by:ticket.assignedTo,             color:"#15803d" },
  ].filter(m => m.time);

  const stages = [
    { label:"Submit \u2192 First View",    val:ticket.hoursToFirstView,    color:"#7c3aed" },
    { label:"Submit \u2192 Group Assign",  val:ticket.hoursToGroupAssign,  color:"#0369a1" },
    { label:"Submit \u2192 Member Assign", val:ticket.hoursToMemberAssign, color:"#0891b2" },
    { label:"Total Resolution",            val:ticket.hoursToResolution,   color:"#15803d" },
  ];

  return (
    <div onClick={onClose} style={{
      position:"fixed", inset:0, background:"rgba(20,12,4,.6)", zIndex:2000,
      display:"flex", alignItems:"center", justifyContent:"center", padding:20,
    }}>
      <div onClick={e=>e.stopPropagation()} style={{
        background:"var(--cream)", borderRadius:10, width:"min(960px,100%)",
        maxHeight:"90vh", overflowY:"auto", boxShadow:"0 24px 80px rgba(0,0,0,.35)",
      }}>
        {/* Header */}
        <div style={{ background:"var(--brown)", borderRadius:"10px 10px 0 0", padding:"18px 24px",
          display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
          <div>
            <div style={{ fontSize:18, fontWeight:800, color:"#fff", letterSpacing:.5 }}>
              {ticket.ticketNumber}
            </div>
            <div style={{ fontSize:12, color:"rgba(255,255,255,.7)", marginTop:4 }}>
              {ticket.name} &nbsp;&bull;&nbsp; {ticket.indAS} &nbsp;&bull;&nbsp; {ticket.group}
            </div>
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:12 }}>
            <span style={{ padding:"4px 10px", borderRadius:4, fontSize:11, fontWeight:700,
              background:(STATUS_COLORS[ticket.status]||"#888")+"33", color:"#fff", border:"1px solid rgba(255,255,255,.3)" }}>
              {ticket.status}
            </span>
            <button onClick={onClose} style={{ width:30, height:30, borderRadius:6,
              background:"rgba(255,255,255,.15)", border:"1px solid rgba(255,255,255,.3)",
              color:"#fff", cursor:"pointer", fontSize:16, lineHeight:1 }}>
              <i className="ti ti-x" />
            </button>
          </div>
        </div>

        <div style={{ padding:"20px 24px", display:"flex", flexDirection:"column", gap:20 }}>
          {/* Stage duration cards */}
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))", gap:10 }}>
            {stages.map(s=>(
              <div key={s.label} style={{ background:"#fff", borderRadius:6, padding:"12px 14px",
                border:`1px solid ${s.color}33`, boxShadow:`0 1px 4px ${s.color}18` }}>
                <div style={{ fontSize:9.5, textTransform:"uppercase", letterSpacing:.7, color:"#888", marginBottom:4 }}>{s.label}</div>
                <div style={{ fontSize:20, fontWeight:800, color:s.val!=null?s.color:"#ccc" }}>
                  {hrs(s.val)}
                </div>
              </div>
            ))}
          </div>

          {/* Visual milestone timeline */}
          <div style={{ background:"#fff", borderRadius:8, padding:"18px 20px", border:"1px solid var(--border)" }}>
            <div style={{ fontSize:10, fontWeight:700, color:"var(--brown)", textTransform:"uppercase",
              letterSpacing:1, marginBottom:16 }}>Lifecycle Timeline</div>
            <div style={{ position:"relative", paddingBottom:16 }}>
              {/* connecting line */}
              <div style={{ position:"absolute", top:18, left:0, right:0, height:3,
                background:"linear-gradient(90deg,#1d4ed8,#15803d)", borderRadius:2, opacity:.25 }} />
              <div style={{ display:"flex", justifyContent:"space-between", position:"relative" }}>
                {milestones.map((m,i)=>(
                  <div key={i} style={{ display:"flex", flexDirection:"column", alignItems:"center",
                    flex:1, minWidth:0 }}>
                    <div style={{ width:36, height:36, borderRadius:"50%", background:m.color,
                      border:"3px solid #fff", boxShadow:`0 0 0 2px ${m.color}`, zIndex:1,
                      display:"flex", alignItems:"center", justifyContent:"center" }}>
                      <span style={{ color:"#fff", fontWeight:800, fontSize:13 }}>{i+1}</span>
                    </div>
                    <div style={{ marginTop:10, textAlign:"center", fontSize:11, fontWeight:700, color:m.color }}>
                      {m.label}
                    </div>
                    {m.by && (
                      <div style={{ fontSize:10, color:"#888", marginTop:2, textAlign:"center",
                        overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", maxWidth:100 }}>
                        {m.by}
                      </div>
                    )}
                    <div style={{ fontSize:10, color:"#aaa", marginTop:2, textAlign:"center" }}>
                      {fmtDate(m.time)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Events strip */}
          {events.length > 0 && (
            <div style={{ background:"#fff", borderRadius:8, padding:"16px 20px", border:"1px solid var(--border)" }}>
              <div style={{ fontSize:10, fontWeight:700, color:"var(--brown)", textTransform:"uppercase",
                letterSpacing:1, marginBottom:12 }}>All Events ({events.length})</div>
              <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
                {events.map((e,i)=>{
                  const c = EVT_COLOR[e.eventType]||"#888";
                  return (
                    <div key={i} style={{ display:"flex", gap:12, alignItems:"flex-start",
                      padding:"8px 10px", borderRadius:6, background:`${c}08`, border:`1px solid ${c}22` }}>
                      <div style={{ width:22, height:22, borderRadius:"50%", background:c, color:"#fff",
                        fontSize:10, fontWeight:700, display:"flex", alignItems:"center",
                        justifyContent:"center", flexShrink:0, marginTop:1 }}>{i+1}</div>
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ display:"flex", flexWrap:"wrap", gap:4, alignItems:"center" }}>
                          <span style={{ fontWeight:700, fontSize:12, color:c }}>
                            {e.eventLabel||e.eventType?.replace(/_/g," ")||""}
                          </span>
                          {e.from&&<span style={{ fontSize:11, color:"#888" }}>{e.from}</span>}
                          {e.to&&<><span style={{ color:"#bbb", fontSize:11 }}>\u2192</span>
                            <span style={{ fontSize:11, fontWeight:600, color:"var(--brown)" }}>{e.to}</span></>}
                          {e.actorName&&<span style={{ fontSize:11, color:"#666", marginLeft:4 }}>by {e.actorName}</span>}
                        </div>
                        {e.notes&&<div style={{ fontSize:11, color:"#888", fontStyle:"italic", marginTop:2 }}>{e.notes}</div>}
                      </div>
                      <div style={{ fontSize:10.5, color:"#aaa", whiteSpace:"nowrap", flexShrink:0 }}>
                        {fmtDate(e.eventAt)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Additional info */}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
            {[
              { label:"Assigned To", val:ticket.assignedTo||"\u2014" },
              { label:"Resolution Days", val:ticket.resolutionDays!=null?`${ticket.resolutionDays} days`:"\u2014" },
              { label:"Escalation Target", val:ticket.escalationTarget||"\u2014" },
              { label:"Escalation Reason", val:ticket.escalationReason||"\u2014" },
            ].map(r=>(
              <div key={r.label} style={{ background:"#fff", borderRadius:6, padding:"10px 14px",
                border:"1px solid var(--border)" }}>
                <div style={{ fontSize:9.5, textTransform:"uppercase", letterSpacing:.7, color:"#aaa", marginBottom:3 }}>{r.label}</div>
                <div style={{ fontSize:12, fontWeight:600, color:"var(--text)" }}>{r.val}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------
export default function TimelapseDB() {
  const [data,      setData]      = useState([]);
  const [funnelData,setFunnelData]= useState(null);
  const [loading,   setLoading]   = useState(true);
  const [from,      setFrom]      = useState("");
  const [to,        setTo]        = useState("");
  const [search,    setSearch]    = useState("");
  const [selected,  setSelected]  = useState(null); // ticket for modal
  const [sort,      setSort]      = useState({ key:null, dir:"asc" }); // Query Journey Details sorting

  async function load() {
    setLoading(true);
    try {
      const params = {};
      if (from) params.from=from; if (to) params.to=to;
      const [tlRes, fnRes] = await Promise.all([
        api.get("/api/tickets/admin/timelapse",{params}),
        api.get("/api/tickets/admin/journey-funnel",{params}),
      ]);
      setData(tlRes.data||[]);
      setFunnelData(fnRes.data||null);
    } catch { setData([]); setFunnelData(null); }
    finally { setLoading(false); }
  }

  useEffect(()=>{ load(); },[]);

  const filtered = data.filter(t =>
    !search ||
    t.ticketNumber?.toLowerCase().includes(search.toLowerCase()) ||
    t.name?.toLowerCase().includes(search.toLowerCase()) ||
    t.indAS?.toLowerCase().includes(search.toLowerCase())
  );

  // Query Journey Details: click a column header to sort; click again to flip.
  // Empty / not-yet-reached values always sink to the bottom regardless of direction.
  const sorted = useMemo(() => {
    if (!sort.key) return filtered;
    const arr = [...filtered];
    arr.sort((a, b) => {
      let x = a[sort.key], y = b[sort.key];
      const xEmpty = x == null || x === "";
      const yEmpty = y == null || y === "";
      if (xEmpty && yEmpty) return 0;
      if (xEmpty) return 1;
      if (yEmpty) return -1;
      let cmp;
      if (typeof x === "number" && typeof y === "number") cmp = x - y;
      else cmp = String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: "base" });
      return sort.dir === "asc" ? cmp : -cmp;
    });
    return arr;
  }, [filtered, sort]);

  const toggleSort = (key) =>
    setSort(s => s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" });
  const sortArrow = (key) => sort.key === key ? (sort.dir === "asc" ? " \u25B2" : " \u25BC") : "";

  function avg(arr, key) {
    const vals = arr.map(t=>t[key]).filter(v=>v!=null&&v>0);
    if (!vals.length) return null;
    return Math.round(vals.reduce((a,b)=>a+b,0)/vals.length*10)/10;
  }

  const avgView       = avg(filtered,"hoursToFirstView");
  const avgGrpAssign  = avg(filtered,"hoursToGroupAssign");
  const avgMemAssign  = avg(filtered,"hoursToMemberAssign");
  const avgResolution = avg(filtered,"hoursToResolution");

  const funnel       = funnelData?.funnel || [];
  const stageDurations = (funnelData?.stageDurations || []).filter(s=>s.avgHours!=null);
  const monthlyTrend = funnelData?.monthlyTrend || [];

  const inputSt = { padding:"6px 10px", borderRadius:4, border:"1px solid var(--cream-dark)",
    fontFamily:"inherit", fontSize:12, color:"var(--text)", background:"#fff", outline:"none" };

  function DurationView({ tall }) {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={stageDurations} layout="vertical" margin={{ left: tall?150:100, right:24, top:10, bottom:10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--cream-mid)" horizontal={false} />
          <XAxis type="number" tick={{ fontSize:11 }} unit="h" />
          <YAxis type="category" dataKey="stage" width={tall?170:130} interval={0}
            tick={<CategoryTick width={tall?170:130} fontSize={tall?12:10} />} />
          <Tooltip content={({active,payload})=>active&&payload?.length ?
            tooltipBox(`${payload[0].payload.stage}: ${payload[0].payload.avgHours}h avg`) : null} />
          <Bar dataKey="avgHours" radius={[0,4,4,0]} fill="var(--brown)" />
        </BarChart>
      </ResponsiveContainer>
    );
  }

  function MonthlyTrendView({ tall }) {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={monthlyTrend} margin={{ top:10, right:16, left:0, bottom: tall?20:30 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--cream-mid)" vertical={false} />
          <XAxis dataKey="month" tick={{ fontSize: tall?11:9 }} angle={-35} textAnchor="end" height={tall?40:40} />
          <YAxis tick={{ fontSize:11 }} unit="h" />
          <Tooltip content={({active,payload,label})=>active&&payload?.length ?
            tooltipBox(`${label}: ${payload[0].payload.avgHours}h avg (${payload[0].payload.count} tickets)`) : null} />
          <Area type="monotone" dataKey="avgHours" stroke="#0369a1" fill="#0369a1" fillOpacity={.18} strokeWidth={2} />
        </AreaChart>
      </ResponsiveContainer>
    );
  }

  return (
    <div>
      {selected && <TicketModal ticket={selected} onClose={()=>setSelected(null)} />}

      <div style={{ fontSize:16, fontWeight:700, color:"var(--brown)", marginBottom:4 }}>
        Journey of Query
      </div>
      <div style={{ fontSize:11, color:"var(--text-muted)", marginBottom:18 }}>
        Lifecycle stages, time-at-each-step, and per-ticket analytics. Click any row to open full details.
      </div>

      {/* Filters */}
      <div style={{ display:"flex", gap:10, flexWrap:"wrap", marginBottom:18, alignItems:"flex-end" }}>
        <div>
          <div style={{ fontSize:10, textTransform:"uppercase", letterSpacing:.6, color:"#888", marginBottom:3 }}>From</div>
          <input type="date" value={from} onChange={e=>setFrom(e.target.value)} style={inputSt} />
        </div>
        <div>
          <div style={{ fontSize:10, textTransform:"uppercase", letterSpacing:.6, color:"#888", marginBottom:3 }}>To</div>
          <input type="date" value={to} onChange={e=>setTo(e.target.value)} style={inputSt} />
        </div>
        <button onClick={load} style={{ padding:"7px 18px", borderRadius:4, border:"none",
          background:"var(--brown)", color:"#fff", fontSize:12, fontWeight:700, cursor:"pointer", marginTop:16 }}>
          Apply
        </button>
        <div style={{ flex:1, minWidth:160 }}>
          <div style={{ fontSize:10, textTransform:"uppercase", letterSpacing:.6, color:"#888", marginBottom:3 }}>Search Ticket</div>
          <input type="text" placeholder="Ticket no / name / category..."
            value={search} onChange={e=>setSearch(e.target.value)} style={{ ...inputSt, width:"100%" }} />
        </div>
      </div>

      {loading ? <div style={{ color:"var(--text-muted)", padding:24 }}>Loading...</div> : (
        <>
          {/* Summary pills */}
          <div style={{ display:"flex", gap:10, flexWrap:"wrap", marginBottom:20 }}>
            <StatPill label="Total Tickets"       value={filtered.length} />
            <StatPill label="Avg: First View"     value={hrs(avgView)}       color="#7c3aed" />
            <StatPill label="Avg: Group Assign"   value={hrs(avgGrpAssign)}  color="#0369a1" />
            <StatPill label="Avg: Member Assign"  value={hrs(avgMemAssign)}  color="#0891b2" />
            <StatPill label="Avg: Resolution"     value={hrs(avgResolution)} color="#15803d" />
          </div>

          {/* Charts */}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16, marginBottom:18 }}>
            {funnel.length > 0 && (
              <ChartCard title="Lifecycle Funnel" subtitle="How many tickets reach each stage" height={funnel.length*58+20}
                renderFull={()=><CssFunnel data={funnel} />}
                tableColumns={[{ key:"stage", label:"Stage" },{ key:"count", label:"Tickets", align:"right" }]}
                tableRows={funnel}>
                <CssFunnel data={funnel} />
              </ChartCard>
            )}
            {stageDurations.length > 0 && (
              <ChartCard title="Avg Time per Stage" subtitle="Hours from submission to each milestone" height={280}
                renderFull={()=><DurationView tall />}
                tableColumns={[{ key:"stage", label:"Stage" },{ key:"avgHours", label:"Avg Hours", align:"right" }]}
                tableRows={stageDurations}>
                <DurationView />
              </ChartCard>
            )}
            {monthlyTrend.length > 0 && (
              <div style={{ gridColumn:"span 2" }}>
                <ChartCard title="Resolution Speed Trend" subtitle="Avg hours to resolve, by month submitted" height={240}
                  renderFull={()=><MonthlyTrendView tall />}
                  tableColumns={[
                    { key:"month", label:"Month" },
                    { key:"avgHours", label:"Avg Hours", align:"right" },
                    { key:"count", label:"Tickets", align:"right" },
                  ]}
                  tableRows={monthlyTrend}>
                  <MonthlyTrendView />
                </ChartCard>
              </div>
            )}
          </div>

          {/* Ticket table - click row opens modal */}
          <div style={{ background:"#fff", border:"1px solid var(--border)", borderRadius:5,
            padding:"14px 16px", overflowX:"auto" }}>
            <div style={{ fontSize:10, fontWeight:700, color:"var(--brown)", textTransform:"uppercase",
              letterSpacing:1, marginBottom:4, borderBottom:"1px solid var(--cream-dark)", paddingBottom:6,
              display:"flex", justifyContent:"space-between" }}>
              <span>Query Journey Details ({sorted.length})</span>
              <span style={{ fontSize:9, fontWeight:400, color:"#aaa", textTransform:"none", letterSpacing:0 }}>
                Click a column to sort · click a row to open analytics popup
              </span>
            </div>
            {!filtered.length
              ? <p style={{ color:"var(--text-muted)", fontSize:13, marginTop:12 }}>No tickets match the filter.</p>
              : (
              <table style={{ width:"100%", borderCollapse:"collapse", fontSize:12 }}>
                <thead>
                  <tr style={{ background:"var(--cream-mid)" }}>
                    {[
                      { label:"Ticket",         key:"ticketNumber" },
                      { label:"Group",          key:"group" },
                      { label:"Category",       key:"indAS" },
                      { label:"Status",         key:"status" },
                      { label:"Raised",         key:"submittedAt" },
                      { label:"1st Viewed",     key:"firstViewedAt" },
                      { label:"Grp Assigned",   key:"firstGroupAssignedAt" },
                      { label:"Mbr Assigned",   key:"firstMemberAssignedAt" },
                      { label:"View (h)",       key:"hoursToFirstView" },
                      { label:"Grp Assign (h)", key:"hoursToGroupAssign" },
                      { label:"Total (h)",      key:"hoursToResolution" },
                    ].map(c=>(
                      <th key={c.key} onClick={()=>toggleSort(c.key)} className="sort-th"
                        title="Click to sort"
                        style={{ padding:"7px 10px", textAlign:"left", fontSize:10,
                        fontWeight:700, color: sort.key===c.key ? "var(--gold-dark)" : "var(--brown)",
                        textTransform:"uppercase", letterSpacing:.5, whiteSpace:"nowrap",
                        cursor:"pointer", userSelect:"none" }}>{c.label}{sortArrow(c.key)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((t,i)=>(
                    <tr key={t.id} onClick={()=>setSelected(t)}
                      style={{ background:i%2===0?"#fff":"#fafaf8", cursor:"pointer",
                        borderBottom:"1px solid var(--cream-mid)",
                        transition:"background .12s" }}
                      onMouseEnter={e=>e.currentTarget.style.background="#fdf5e8"}
                      onMouseLeave={e=>e.currentTarget.style.background=i%2===0?"#fff":"#fafaf8"}>
                      <td style={{ padding:"8px 10px", fontWeight:700, color:"var(--brown)" }}>
                        <span style={{ display:"flex", alignItems:"center", gap:5 }}>
                          {t.ticketNumber}
                          <i className="ti ti-external-link" style={{ fontSize:10, color:"#aaa" }} />
                        </span>
                      </td>
                      <td style={{ padding:"8px 10px", whiteSpace:"nowrap" }}>{t.group||"\u2014"}</td>
                      <td style={{ padding:"8px 10px", whiteSpace:"nowrap" }}>{t.indAS||"\u2014"}</td>
                      <td style={{ padding:"8px 10px" }}>
                        <span style={{ padding:"2px 7px", borderRadius:3, fontSize:10, fontWeight:600,
                          background:(STATUS_COLORS[t.status]||"#888")+"22",
                          color:STATUS_COLORS[t.status]||"#888" }}>{t.status}</span>
                      </td>
                      <td style={{ padding:"8px 10px", whiteSpace:"nowrap", fontSize:11 }}>{fmtDate(t.submittedAt)}</td>
                      <td style={{ padding:"8px 10px", whiteSpace:"nowrap", fontSize:11 }}>
                        {fmtDate(t.firstViewedAt)}
                        {t.firstViewedBy&&<div style={{ fontSize:9, color:"#888" }}>{t.firstViewedBy}</div>}
                      </td>
                      <td style={{ padding:"8px 10px", whiteSpace:"nowrap", fontSize:11 }}>
                        {fmtDate(t.firstGroupAssignedAt)}
                      </td>
                      <td style={{ padding:"8px 10px", whiteSpace:"nowrap", fontSize:11 }}>
                        {fmtDate(t.firstMemberAssignedAt)}
                        {t.firstMemberAssignedBy&&<div style={{ fontSize:9, color:"#888" }}>{t.firstMemberAssignedBy}</div>}
                      </td>
                      <td style={{ padding:"8px 10px", fontWeight:600, color:t.hoursToFirstView!=null?"#7c3aed":"#ccc" }}>
                        {hrs(t.hoursToFirstView)}
                      </td>
                      <td style={{ padding:"8px 10px", fontWeight:600, color:t.hoursToGroupAssign!=null?"#0369a1":"#ccc" }}>
                        {hrs(t.hoursToGroupAssign)}
                      </td>
                      <td style={{ padding:"8px 10px", fontWeight:700, color:t.hoursToResolution!=null?"#15803d":"#ccc" }}>
                        {hrs(t.hoursToResolution)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
