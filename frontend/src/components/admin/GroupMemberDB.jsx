import { useState, useEffect } from "react";
import api from "../../utils/api";
import ChartCard from "../charts/ChartCard";
import Leaderboard from "../charts/Leaderboard";
import CategoryTick from "../charts/CategoryTick";
import { GROUP_COLORS } from "../charts/chartConstants";
import { useGroups } from "../../utils/useGroups";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";


function Panel({ title, children, extra }) {
  return (
    <div style={{ background:"#fff", borderRadius:5, padding:"16px 18px",
      border:"1px solid var(--border)", boxShadow:"0 1px 4px rgba(0,0,0,.06)", marginBottom:18 }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center",
        marginBottom:14, borderBottom:"1px solid var(--cream-dark)", paddingBottom:8 }}>
        <div style={{ fontSize:10, fontWeight:700, color:"var(--brown)", textTransform:"uppercase", letterSpacing:1 }}>
          {title}
        </div>
        {extra}
      </div>
      {children}
    </div>
  );
}

function tooltipBox(text) {
  return (
    <div style={{ background:"#fff", border:"1px solid var(--border)", borderRadius:5,
      padding:"7px 10px", fontSize:12, boxShadow:"var(--shadow-md)" }}>{text}</div>
  );
}

export default function GroupMemberDB() {
  const GROUPS = useGroups();
  const [data,    setData]    = useState([]);
  const [loading, setLoading] = useState(true);
  const [from,    setFrom]    = useState("");
  const [to,      setTo]      = useState("");
  const [groupFilter, setGroupFilter] = useState("");
  const [expanded,setExpanded]= useState(null);
  const [view,    setView]    = useState("grid"); // grid | table

  async function load() {
    setLoading(true);
    try {
      const params={};
      if (from) params.from=from; if (to) params.to=to; if (groupFilter) params.group=groupFilter;
      const res = await api.get("/api/tickets/admin/group-analytics",{params});
      setData(res.data||[]);
    } catch { setData([]); }
    finally { setLoading(false); }
  }

  useEffect(()=>{ load(); },[]);

  const inputSt = { padding:"6px 10px", borderRadius:4, border:"1px solid var(--cream-dark)",
    fontFamily:"inherit", fontSize:12, color:"var(--text)", background:"#fff", outline:"none" };

  // Global leaderboard (all members across all groups), shaped for the
  // shared Leaderboard widget: name, group, handled, resolved, avgResolutionHours.
  const allMembers = [];
  data.forEach(g=>{
    (g.members||[]).forEach(m=>{
      allMembers.push({ ...m, group:g.group });
    });
  });

  const groupNames = data.map(g=>g.group);
  const statusBreakdown = data.map(g=>({
    group: g.group, Resolved: g.resolved, Meeting: g.meeting, Escalated: g.escalated, Pending: g.pending,
  }));
  const topMembersChart = [...allMembers].sort((a,b)=>b.resolved-a.resolved||b.handled-a.handled)
    .slice(0,10).map(m=>({ name:m.name, handled:m.handled, resolved:m.resolved }));

  // Avg resolution time by group, moved here from Journey of Query
  const avgResolutionByGroup = data
    .filter(g=>g.avgResolutionHours!=null)
    .map(g=>({ group:g.group, hours:g.avgResolutionHours }))
    .sort((a,b)=>a.hours-b.hours);

  function StatusBreakdownView({ tall }) {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={statusBreakdown} margin={{ top:10, right:16, left:0, bottom: tall?40:50 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--cream-mid)" vertical={false} />
          <XAxis dataKey="group" tick={{ fontSize: tall?11:9 }} angle={-35} textAnchor="end" height={tall?50:50} />
          <YAxis tick={{ fontSize:11 }} allowDecimals={false} />
          <Tooltip content={({active,payload,label})=>{
            if (!active || !payload?.length) return null;
            return tooltipBox(
              <div>
                <div style={{ fontWeight:700, marginBottom:4 }}>{label}</div>
                {payload.map(p=><div key={p.dataKey}>{p.dataKey}: {p.value}</div>)}
              </div>
            );
          }} />
          {tall && <Legend wrapperStyle={{ fontSize:11 }} />}
          <Bar dataKey="Resolved" stackId="a" fill="#15803d" />
          <Bar dataKey="Meeting" stackId="a" fill="#1d4ed8" />
          <Bar dataKey="Escalated" stackId="a" fill="#dc2626" />
          <Bar dataKey="Pending" stackId="a" fill="#c2410c" />
        </BarChart>
      </ResponsiveContainer>
    );
  }

  function TopMembersView({ tall }) {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={topMembersChart} layout="vertical" margin={{ left: tall?150:130, right:20, top:10, bottom:10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--cream-mid)" horizontal={false} />
          <XAxis type="number" tick={{ fontSize:11 }} allowDecimals={false} />
          <YAxis type="category" dataKey="name" width={tall?150:130} interval={0}
            tick={<CategoryTick width={tall?150:130} fontSize={tall?12:10} />} />
          <Tooltip content={({active,payload})=>{
            if (!active || !payload?.length) return null;
            const d = payload[0].payload;
            return tooltipBox(`${d.name}: ${d.resolved} resolved / ${d.handled} handled`);
          }} />
          {tall && <Legend wrapperStyle={{ fontSize:11 }} />}
          <Bar dataKey="handled" fill="var(--cream-dark)" radius={[0,4,4,0]} name="Handled" />
          <Bar dataKey="resolved" fill="var(--success)" radius={[0,4,4,0]} name="Resolved" />
        </BarChart>
      </ResponsiveContainer>
    );
  }

  // Group comparison cards
  function AvgResView({ tall }) {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={avgResolutionByGroup} layout="vertical" margin={{ left: tall?140:120, right:20, top:10, bottom:10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--cream-mid)" horizontal={false} />
          <XAxis type="number" tick={{ fontSize:11 }} unit="h" />
          <YAxis type="category" dataKey="group" width={tall?140:120} interval={0}
            tick={<CategoryTick width={tall?140:120} fontSize={tall?12:10} />} />
          <Tooltip content={({active,payload})=>active&&payload?.length ?
            tooltipBox(`${payload[0].payload.group}: ${payload[0].payload.hours}h avg`) : null} />
          <Bar dataKey="hours" radius={[0,4,4,0]} fill="var(--success)" />
        </BarChart>
      </ResponsiveContainer>
    );
  }

  // Group comparison cards
  function GroupCard({ g, idx }) {
    const isOpen = expanded === g.group;
    const color  = GROUP_COLORS[idx % GROUP_COLORS.length];
    const resolvedPct = g.total > 0 ? Math.round(g.resolved/g.total*100) : 0;
    return (
      <div style={{ border:`2px solid ${color}22`, borderRadius:6, overflow:"hidden",
        boxShadow:`0 2px 12px ${color}18`, background:"#fff" }}>
        <div onClick={()=>setExpanded(isOpen?null:g.group)}
          style={{ background:`${color}11`, borderBottom:`1px solid ${color}22`,
            padding:"12px 16px", cursor:"pointer", display:"flex", justifyContent:"space-between" }}>
          <div>
            <div style={{ fontSize:13, fontWeight:700, color }}>{g.group}</div>
            <div style={{ fontSize:10, color:"#888", marginTop:2 }}>{g.total} queries</div>
          </div>
          <div style={{ textAlign:"right" }}>
            <div style={{ fontSize:20, fontWeight:800, color }}>{resolvedPct}%</div>
            <div style={{ fontSize:9, color:"#888" }}>resolved</div>
          </div>
        </div>

        <div style={{ padding:"10px 14px", display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:8 }}>
          {[
            { label:"Total", val:g.total, color },
            { label:"Resolved", val:g.resolved, color:"#15803d" },
            { label:"Pending", val:g.pending, color:"#c2410c" },
            { label:"Avg Res (h)", val:g.avgResolutionHours!=null?`${g.avgResolutionHours}h`:"\u2014", color:"#0369a1" },
          ].map(m=>(
            <div key={m.label} style={{ textAlign:"center" }}>
              <div style={{ fontSize:15, fontWeight:700, color:m.color }}>{m.val}</div>
              <div style={{ fontSize:9, color:"#888", textTransform:"uppercase", letterSpacing:.5 }}>{m.label}</div>
            </div>
          ))}
        </div>

        <div style={{ padding:"0 14px 10px", display:"flex", gap:0, borderRadius:3, overflow:"hidden", height:8, margin:"0 14px 10px" }}>
          {g.total > 0 && [
            { val:g.resolved, c:"#15803d" },
            { val:g.meeting, c:"#1d4ed8" },
            { val:g.escalated, c:"#dc2626" },
            { val:g.pending, c:"#c2410c" },
          ].map((seg,si)=>seg.val>0 ? (
            <div key={si} style={{ height:8, width:`${(seg.val/g.total)*100}%`,
              background:seg.c, minWidth:2 }} />
          ) : null)}
        </div>

        {isOpen && (
          <div style={{ padding:"0 14px 14px", borderTop:"1px solid var(--cream-mid)" }}>
            <div style={{ fontSize:9, fontWeight:700, color, textTransform:"uppercase",
              letterSpacing:.8, margin:"10px 0 8px" }}>
              Member Breakdown
            </div>
            {!g.members?.length
              ? <p style={{ fontSize:12, color:"#888" }}>No member assignments recorded.</p>
              : g.members.map((m)=>{
                  return (
                    <div key={m.name} style={{ marginBottom:10 }}>
                      <div style={{ display:"flex", justifyContent:"space-between", marginBottom:3, fontSize:11 }}>
                        <span style={{ fontWeight:600, color:"var(--text)" }}>{m.name}</span>
                        <span style={{ color:"#888" }}>{m.handled} handled / {m.resolved} resolved
                          {m.avgResolutionHours!=null&&<span style={{ color:"#0369a1", marginLeft:6 }}>~{m.avgResolutionHours}h avg</span>}
                        </span>
                      </div>
                      <div style={{ display:"flex", gap:4, alignItems:"center" }}>
                        <div style={{ flex:1, display:"flex", gap:0, height:8, borderRadius:3, overflow:"hidden" }}>
                          {m.resolved>0&&<div style={{ width:`${(m.resolved/m.handled)*100}%`, background:"#15803d" }} />}
                          {(m.handled-m.resolved)>0&&<div style={{ flex:1, background:"#c2410c22" }} />}
                        </div>
                        <span style={{ fontSize:10, color:"#15803d", width:30, textAlign:"right" }}>
                          {m.handled>0?Math.round(m.resolved/m.handled*100):0}%
                        </span>
                      </div>
                    </div>
                  );
                })
            }
          </div>
        )}

        <div onClick={()=>setExpanded(isOpen?null:g.group)}
          style={{ padding:"6px 14px", textAlign:"center", cursor:"pointer",
            borderTop:"1px solid var(--cream-mid)", fontSize:10, color }}>
          <i className={`ti ti-chevron-${isOpen?"up":"down"}`} aria-hidden="true" /> {isOpen?"Hide":"Show"} Members
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ fontSize:16, fontWeight:700, color:"var(--brown)", marginBottom:4 }}>
        Group and Member Analytics
      </div>
      <div style={{ fontSize:11, color:"var(--text-muted)", marginBottom:18 }}>
        Query volume, resolution rates, average hours per group and per member.
      </div>

      {/* Filters */}
      <div style={{ display:"flex", gap:10, flexWrap:"wrap", marginBottom:18, alignItems:"flex-end" }}>
        <div>
          <div style={{ fontSize:10, textTransform:"uppercase", letterSpacing:.6, color:"#888", marginBottom:3 }}>Group</div>
          <select value={groupFilter} onChange={e=>setGroupFilter(e.target.value)} style={inputSt}>
            <option value="">All Groups</option>
            {GROUPS.map(g=><option key={g} value={g}>{g}</option>)}
          </select>
        </div>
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
        <div style={{ marginLeft:"auto", display:"flex", gap:6, marginTop:16 }}>
          {["grid","table"].map(v=>(
            <button key={v} onClick={()=>setView(v)}
              style={{ padding:"6px 14px", borderRadius:4, fontSize:11, fontWeight:700,
                border:"1px solid var(--cream-dark)", cursor:"pointer",
                background: view===v ? "var(--brown)" : "#fff",
                color: view===v ? "#fff" : "var(--text)" }}>
              <i className={`ti ti-${v==="grid"?"layout-grid":"table"}`} aria-hidden="true" /> {v.charAt(0).toUpperCase()+v.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {loading ? <div style={{ color:"var(--text-muted)", padding:24 }}>Loading...</div> : (
        <>
          {/* Charts */}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:16, marginBottom:18 }}>
            <ChartCard title="Status Breakdown by Group" subtitle="Resolved / Meeting / Escalated / Pending" height={280}
              renderFull={()=><StatusBreakdownView tall />}
              tableColumns={[
                { key:"group", label:"Group" }, { key:"Resolved", label:"Resolved", align:"right" },
                { key:"Meeting", label:"Meeting", align:"right" }, { key:"Escalated", label:"Escalated", align:"right" },
                { key:"Pending", label:"Pending", align:"right" },
              ]}
              tableRows={statusBreakdown}>
              <StatusBreakdownView />
            </ChartCard>
            <ChartCard title="Top 10 Members" subtitle="Handled vs resolved, all groups" height={280}
              renderFull={()=><TopMembersView tall />}
              tableColumns={[
                { key:"name", label:"Member" }, { key:"handled", label:"Handled", align:"right" },
                { key:"resolved", label:"Resolved", align:"right" },
              ]}
              tableRows={topMembersChart}>
              <TopMembersView />
            </ChartCard>
            {avgResolutionByGroup.length > 0 && (
              <ChartCard title="Avg Resolution Time by Group" subtitle="Fastest to slowest, in hours" height={280}
                renderFull={()=><AvgResView tall />}
                tableColumns={[
                  { key:"group", label:"Group" },
                  { key:"hours", label:"Avg Hours", align:"right" },
                ]}
                tableRows={avgResolutionByGroup}>
                <AvgResView />
              </ChartCard>
            )}
          </div>

          {/* Group grid or table */}
          {view === "grid" ? (
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(280px,1fr))", gap:14, marginBottom:20 }}>
              {data.map((g,i)=><GroupCard key={g.group} g={g} idx={i} />)}
            </div>
          ) : (
            <Panel title="Group Performance Table">
              <div style={{ overflowX:"auto" }}>
                <table style={{ width:"100%", borderCollapse:"collapse", fontSize:12 }}>
                  <thead>
                    <tr style={{ background:"var(--cream-mid)" }}>
                      {["Group","Total","Resolved","Pending","Escalated","Meeting","Avg Res (h)","Resolution %"].map(h=>(
                        <th key={h} style={{ padding:"7px 12px", textAlign:"left", fontSize:10,
                          fontWeight:700, color:"var(--brown)", textTransform:"uppercase",
                          letterSpacing:.5, whiteSpace:"nowrap" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.map((g,i)=>{
                      const pct = g.total>0?Math.round(g.resolved/g.total*100):0;
                      return (
                        <tr key={g.group} style={{ borderBottom:"1px solid var(--cream-mid)",
                          background:i%2===0?"#fff":"#fafaf8" }}>
                          <td style={{ padding:"8px 12px", fontWeight:700, color:GROUP_COLORS[i%GROUP_COLORS.length] }}>{g.group}</td>
                          <td style={{ padding:"8px 12px", fontWeight:700 }}>{g.total}</td>
                          <td style={{ padding:"8px 12px", color:"#15803d", fontWeight:600 }}>{g.resolved}</td>
                          <td style={{ padding:"8px 12px", color:"#c2410c" }}>{g.pending}</td>
                          <td style={{ padding:"8px 12px", color:"#dc2626" }}>{g.escalated}</td>
                          <td style={{ padding:"8px 12px", color:"#1d4ed8" }}>{g.meeting}</td>
                          <td style={{ padding:"8px 12px", color:"#0369a1", fontWeight:600 }}>
                            {g.avgResolutionHours!=null?`${g.avgResolutionHours}h`:"\u2014"}
                          </td>
                          <td style={{ padding:"8px 12px" }}>
                            <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                              <div style={{ width:60, height:8, background:"var(--cream-mid)", borderRadius:4, overflow:"hidden" }}>
                                <div style={{ height:"100%", width:`${pct}%`, background:"#15803d", borderRadius:4 }} />
                              </div>
                              <span style={{ fontWeight:700, color:"#15803d" }}>{pct}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}

          {/* Global member leaderboard, with By Resolved / By Avg Time tabs and filters */}
          <Leaderboard
            title="Member Performance Leaderboard (All Groups)"
            subtitle="Ranked by resolved count or by average resolution speed"
            members={allMembers}
            groups={groupNames}
          />

          {/* Escalation summary */}
          {data.some(g=>g.escalated>0) && (
            <Panel title="Escalation Summary by Group">
              <div style={{ display:"flex", gap:14, flexWrap:"wrap" }}>
                {data.filter(g=>g.escalated>0).map((g)=>(
                  <div key={g.group} style={{ padding:"10px 14px", borderRadius:5,
                    border:"1px solid #fca5a5", background:"#fff1f2", minWidth:100 }}>
                    <div style={{ fontSize:11, fontWeight:700, color:"#dc2626" }}>{g.group}</div>
                    <div style={{ fontSize:20, fontWeight:800, color:"#dc2626" }}>{g.escalated}</div>
                    <div style={{ fontSize:9, color:"#888", textTransform:"uppercase" }}>escalated</div>
                  </div>
                ))}
              </div>
            </Panel>
          )}
        </>
      )}
    </div>
  );
}
