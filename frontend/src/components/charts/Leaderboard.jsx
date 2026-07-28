import { useState, useMemo } from "react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
} from "recharts";
import { GROUP_COLORS } from "./chartConstants";
import CategoryTick from "./CategoryTick";

// Shared leaderboard widget used on both the Overview tab ("Top Resolvers")
// and the Group & Member Stats tab ("All Groups"). Two tabs split the ranking
// by what matters most: who resolved the most, and who resolves fastest.
// Filters: group, status counted, minimum handled (hides low-volume noise).
//
// `members` must be an array of objects shaped like:
//   { name, group, handled, resolved, pending, escalated, meeting, avgResolutionHours }
// `groups` is the list of group names available in the filter dropdown.
export default function Leaderboard({ title, subtitle, members, groups, showGroupColumn = true }) {
  const [tab, setTab] = useState("resolved"); // resolved | speed
  const [groupFilter, setGroupFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("resolved"); // resolved | all
  const [minHandled, setMinHandled] = useState(0);

  const inputSt = { padding:"6px 9px", borderRadius:4, border:"1px solid var(--cream-dark)",
    fontFamily:"inherit", fontSize:11.5, color:"var(--text)", background:"#fff", outline:"none" };

  const filtered = useMemo(() => {
    let rows = members || [];
    if (groupFilter) rows = rows.filter(m => m.group === groupFilter);
    if (minHandled > 0) rows = rows.filter(m => (m.handled||0) >= minHandled);
    // statusFilter changes which count is treated as the member's "score" for ranking purposes
    rows = rows.map(m => ({
      ...m,
      scoreCount: statusFilter === "resolved" ? (m.resolved||0) : (m.handled||0),
    }));
    return rows;
  }, [members, groupFilter, minHandled, statusFilter]);

  const byResolved = useMemo(() =>
    [...filtered].sort((a,b)=>b.scoreCount-a.scoreCount || (b.resolved||0)-(a.resolved||0)).slice(0,20),
    [filtered]);

  const bySpeed = useMemo(() =>
    [...filtered].filter(m=>m.avgResolutionHours!=null)
      .sort((a,b)=>a.avgResolutionHours-b.avgResolutionHours).slice(0,20),
    [filtered]);

  const chartRows = tab === "resolved" ? byResolved : bySpeed;
  const chartData = chartRows.map(m => ({
    name: m.name,
    value: tab === "resolved" ? m.scoreCount : m.avgResolutionHours,
  }));

  function colorForGroup(g) {
    const idx = (groups||[]).indexOf(g);
    return GROUP_COLORS[idx >= 0 ? idx % GROUP_COLORS.length : 0];
  }

  function tooltipBox(text) {
    return (
      <div style={{ background:"#fff", border:"1px solid var(--border)", borderRadius:5,
        padding:"7px 10px", fontSize:12, boxShadow:"var(--shadow-md)" }}>{text}</div>
    );
  }

  return (
    <div style={{ background:"#fff", borderRadius:5, padding:"16px 18px",
      border:"1px solid var(--border)", boxShadow:"0 1px 4px rgba(0,0,0,.06)", marginBottom:18 }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start",
        marginBottom:12, flexWrap:"wrap", gap:10 }}>
        <div>
          <div style={{ fontSize:10, fontWeight:700, color:"var(--brown)", textTransform:"uppercase", letterSpacing:1 }}>
            {title}
          </div>
          {subtitle && <div style={{ fontSize:10.5, color:"var(--text-muted)", marginTop:2 }}>{subtitle}</div>}
        </div>
        <div style={{ display:"flex", gap:6 }}>
          {[
            { id:"resolved", label:"By Resolved" },
            { id:"speed", label:"By Avg Time" },
          ].map(t=>(
            <button key={t.id} onClick={()=>setTab(t.id)} className="lb-toggle"
              style={{ padding:"6px 13px", borderRadius:4, fontSize:11, fontWeight:700,
                border:"1px solid var(--cream-dark)", cursor:"pointer",
                background: tab===t.id ? "var(--brown)" : "#fff",
                color: tab===t.id ? "#fff" : "var(--text)" }}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div style={{ display:"flex", gap:10, flexWrap:"wrap", marginBottom:16, alignItems:"flex-end" }}>
        {groups && groups.length > 0 && (
          <div>
            <div style={{ fontSize:9.5, textTransform:"uppercase", letterSpacing:.6, color:"#888", marginBottom:3 }}>Group</div>
            <select value={groupFilter} onChange={e=>setGroupFilter(e.target.value)} style={inputSt}>
              <option value="">All Groups</option>
              {groups.map(g=><option key={g} value={g}>{g}</option>)}
            </select>
          </div>
        )}
        <div>
          <div style={{ fontSize:9.5, textTransform:"uppercase", letterSpacing:.6, color:"#888", marginBottom:3 }}>Count</div>
          <select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)} style={inputSt}>
            <option value="resolved">Resolved only</option>
            <option value="all">All handled</option>
          </select>
        </div>
        <div>
          <div style={{ fontSize:9.5, textTransform:"uppercase", letterSpacing:.6, color:"#888", marginBottom:3 }}>Min Handled</div>
          <select value={minHandled} onChange={e=>setMinHandled(Number(e.target.value))} style={inputSt}>
            <option value={0}>Any</option>
            <option value={3}>3+</option>
            <option value={5}>5+</option>
            <option value={10}>10+</option>
          </select>
        </div>
      </div>

      {/* Chart */}
      {chartData.length > 0 && (
        <div style={{ width:"100%", height: Math.max(180, chartData.length*28), marginBottom:18 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} layout="vertical" margin={{ left:150, right:24, top:6, bottom:6 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--cream-mid)" horizontal={false} />
              <XAxis type="number" tick={{ fontSize:11 }} unit={tab==="speed"?"h":""} allowDecimals={false} />
              <YAxis type="category" dataKey="name" width={150} interval={0}
                tick={<CategoryTick width={150} fontSize={11} />} />
              <Tooltip cursor={{ fill:"rgba(0,0,0,.04)" }} content={({active,payload})=>active&&payload?.length ?
                tooltipBox(`${payload[0].payload.name}: ${payload[0].value}${tab==="speed"?"h avg":""}`) : null} />
              <Bar dataKey="value" radius={[0,4,4,0]}
                fill={tab==="resolved" ? "var(--success)" : "#0369a1"} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Table */}
      {chartRows.length === 0 ? (
        <p style={{ color:"var(--text-muted)", fontSize:13 }}>No members match these filters.</p>
      ) : (
        <div style={{ overflowX:"auto" }}>
          <table style={{ width:"100%", borderCollapse:"collapse", fontSize:12 }}>
            <thead>
              <tr style={{ background:"var(--cream-mid)" }}>
                {["#","Member", ...(showGroupColumn?["Group"]:[]), "Handled","Resolved","Avg Res (h)","Rate"].map(h=>(
                  <th key={h} style={{ padding:"7px 12px", textAlign:"left", fontSize:10,
                    fontWeight:700, color:"var(--brown)", textTransform:"uppercase", letterSpacing:.5,
                    whiteSpace:"nowrap" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {chartRows.map((m,i)=>{
                const rate = m.handled>0?Math.round((m.resolved/m.handled)*100):0;
                return (
                  <tr key={m.name+(m.group||"")} className="data-row" style={{ borderBottom:"1px solid var(--cream-mid)",
                    background:i%2===0?"#fff":"#fafaf8" }}>
                    <td style={{ padding:"7px 12px", fontWeight:700,
                      color:i<3?"var(--gold)":"var(--text-muted)" }}>
                      {i===0?"\ud83e\udd47":i===1?"\ud83e\udd48":i===2?"\ud83e\udd49":`${i+1}`}
                    </td>
                    <td style={{ padding:"7px 12px", fontWeight:600, color:"var(--text)" }}>{m.name}</td>
                    {showGroupColumn && (
                      <td style={{ padding:"7px 12px" }}>
                        {m.group && <span style={{ padding:"2px 8px", borderRadius:3, fontSize:10,
                          background:`${colorForGroup(m.group)}18`, color:colorForGroup(m.group) }}>{m.group}</span>}
                      </td>
                    )}
                    <td style={{ padding:"7px 12px", textAlign:"center" }}>{m.handled}</td>
                    <td style={{ padding:"7px 12px", textAlign:"center", color:"#15803d", fontWeight:700 }}>{m.resolved}</td>
                    <td style={{ padding:"7px 12px", textAlign:"center", color:"#0369a1" }}>
                      {m.avgResolutionHours!=null?`${m.avgResolutionHours}h`:"\u2014"}
                    </td>
                    <td style={{ padding:"7px 12px", textAlign:"center" }}>
                      <span style={{ fontWeight:700, color:rate>=75?"#15803d":rate>=40?"#c2410c":"#dc2626" }}>{rate}%</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
