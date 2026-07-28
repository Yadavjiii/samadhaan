import { useState, useEffect } from "react";
import api from "../../utils/api";
import ChartCard from "../charts/ChartCard";
import { STATUS_COLORS, STATUS_SHORT, ALL_STATUSES } from "../charts/chartConstants";
import CategoryTick from "../charts/CategoryTick";
import { useGroups } from "../../utils/useGroups";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  AreaChart, Area,
} from "recharts";


function tooltipBox(text) {
  return <div style={{ background:"#fff", border:"1px solid var(--border)", borderRadius:5,
    padding:"7px 10px", fontSize:12, boxShadow:"var(--shadow-md)" }}>{text}</div>;
}

export default function OfficeDB() {
  const GROUPS = useGroups({ excludeHigher: true });
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);
  const [from,    setFrom]    = useState("");
  const [to,      setTo]      = useState("");
  const [group,   setGroup]   = useState("");
  const [search,  setSearch]  = useState("");

  async function load() {
    setLoading(true);
    try {
      const params={};
      if (from) params.from=from; if (to) params.to=to; if (group) params.group=group;
      const res = await api.get("/api/tickets/admin/office-analytics",{params});
      setData(res.data);
    } catch { setData(null); }
    finally { setLoading(false); }
  }

  useEffect(()=>{ load(); },[]);

  const inputSt = { padding:"6px 10px", borderRadius:4, border:"1px solid var(--cream-dark)",
    fontFamily:"inherit", fontSize:12, color:"var(--text)", background:"#fff", outline:"none" };

  const offices = data?.offices || [];
  const filtered = offices.filter(o =>
    !search || o.office.toLowerCase().includes(search.toLowerCase())
  );

  // Top 15 by total for charts
  const top15 = filtered.slice(0,15);
  const top15Vol = top15.map(o=>({ office:o.office.slice(0,35)+(o.office.length>35?"...":""), total:o.total }));
  const top15Rate = [...filtered].sort((a,b)=>b.resolutionRate-a.resolutionRate).slice(0,10)
    .map(o=>({ office:o.office.slice(0,35)+(o.office.length>35?"...":""), rate:o.resolutionRate }));
  const top15Avg = filtered.filter(o=>o.avgDays!=null).sort((a,b)=>a.avgDays-b.avgDays).slice(0,10)
    .map(o=>({ office:o.office.slice(0,35)+(o.office.length>35?"...":""), days:o.avgDays }));

  function VolumeView({ tall }) {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={top15Vol} layout="vertical" margin={{ left: tall?250:180, right:20, top:10, bottom:10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--cream-mid)" horizontal={false} />
          <XAxis type="number" tick={{ fontSize:11 }} allowDecimals={false} />
          <YAxis type="category" dataKey="office" width={tall?250:180} interval={0}
            tick={<CategoryTick width={tall?250:180} fontSize={tall?11:9} />} />
          <Tooltip content={({active,payload})=>active&&payload?.length ?
            tooltipBox(`${payload[0].payload.office}: ${payload[0].value} queries`) : null} />
          <Bar dataKey="total" radius={[0,4,4,0]} fill="var(--brown)" />
        </BarChart>
      </ResponsiveContainer>
    );
  }

  function RateView({ tall }) {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={top15Rate} layout="vertical" margin={{ left: tall?250:180, right:20, top:10, bottom:10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--cream-mid)" horizontal={false} />
          <XAxis type="number" tick={{ fontSize:11 }} unit="%" domain={[0,100]} />
          <YAxis type="category" dataKey="office" width={tall?250:180} interval={0}
            tick={<CategoryTick width={tall?250:180} fontSize={tall?11:9} />} />
          <Tooltip content={({active,payload})=>active&&payload?.length ?
            tooltipBox(`${payload[0].payload.office}: ${payload[0].value}% resolved`) : null} />
          <Bar dataKey="rate" radius={[0,4,4,0]} fill="#15803d" />
        </BarChart>
      </ResponsiveContainer>
    );
  }

  function AvgView({ tall }) {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={top15Avg} layout="vertical" margin={{ left: tall?250:180, right:20, top:10, bottom:10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--cream-mid)" horizontal={false} />
          <XAxis type="number" tick={{ fontSize:11 }} unit="d" />
          <YAxis type="category" dataKey="office" width={tall?250:180} interval={0}
            tick={<CategoryTick width={tall?250:180} fontSize={tall?11:9} />} />
          <Tooltip content={({active,payload})=>active&&payload?.length ?
            tooltipBox(`${payload[0].payload.office}: ${payload[0].value}d avg resolution`) : null} />
          <Bar dataKey="days" radius={[0,4,4,0]} fill="#0369a1" />
        </BarChart>
      </ResponsiveContainer>
    );
  }

  return (
    <div>
      <div style={{ fontSize:16, fontWeight:700, color:"var(--brown)", marginBottom:4 }}>
        Office Analytics
      </div>
      <div style={{ fontSize:11, color:"var(--text-muted)", marginBottom:18 }}>
        Query volume, resolution rate, and average resolution time by querist office.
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
        <div>
          <div style={{ fontSize:10, textTransform:"uppercase", letterSpacing:.6, color:"#888", marginBottom:3 }}>Group</div>
          <select value={group} onChange={e=>setGroup(e.target.value)} style={inputSt}>
            <option value="">All Groups</option>
            {GROUPS.map(g=><option key={g} value={g}>{g}</option>)}
          </select>
        </div>
        <button onClick={load} style={{ padding:"7px 18px", borderRadius:4, border:"none",
          background:"var(--brown)", color:"#fff", fontSize:12, fontWeight:700, cursor:"pointer", marginTop:16 }}>
          Apply
        </button>
        <div style={{ flex:1, minWidth:180 }}>
          <div style={{ fontSize:10, textTransform:"uppercase", letterSpacing:.6, color:"#888", marginBottom:3 }}>Search Office</div>
          <input type="text" value={search} onChange={e=>setSearch(e.target.value)}
            placeholder="Filter by office name..." style={{ ...inputSt, width:"100%" }} />
        </div>
      </div>

      {loading ? <div style={{ color:"var(--text-muted)", padding:24 }}>Loading...</div> : !data ? (
        <div style={{ color:"var(--text-muted)", padding:24 }}>No data available.</div>
      ) : (
        <>
          {/* Summary strip */}
          <div style={{ display:"flex", gap:12, flexWrap:"wrap", marginBottom:18 }}>
            {[
              { label:"Total Offices",      val:filtered.length, color:"var(--brown)" },
              { label:"Total Queries",      val:filtered.reduce((s,o)=>s+o.total,0), color:"var(--brown)" },
              { label:"Avg Resolution Rate", val:`${filtered.length?Math.round(filtered.reduce((s,o)=>s+o.resolutionRate,0)/filtered.length):0}%`, color:"#15803d" },
            ].map(m=>(
              <div key={m.label} style={{ background:"#fff", borderRadius:6, padding:"12px 16px",
                border:"1px solid var(--border)" }}>
                <div style={{ fontSize:9.5, color:"var(--text-muted)", textTransform:"uppercase", letterSpacing:.6, marginBottom:4 }}>{m.label}</div>
                <div style={{ fontSize:20, fontWeight:800, color:m.color }}>{m.val}</div>
              </div>
            ))}
          </div>

          {/* Charts */}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16, marginBottom:18 }}>
            <div style={{ gridColumn:"span 2" }}>
              <ChartCard title={`Query Volume by Office (top ${top15Vol.length})`} subtitle="Offices with most queries" height={Math.max(260, top15Vol.length*30)}
                renderFull={()=><VolumeView tall />}
                tableColumns={[{ key:"office", label:"Office" },{ key:"total", label:"Queries", align:"right" }]}
                tableRows={top15Vol}>
                <VolumeView />
              </ChartCard>
            </div>
            <ChartCard title="Top Offices by Resolution Rate" subtitle="Best performing offices" height={Math.max(260, top15Rate.length*34)}
              renderFull={()=><RateView tall />}
              tableColumns={[{ key:"office", label:"Office" },{ key:"rate", label:"Rate %", align:"right" }]}
              tableRows={top15Rate}>
              <RateView />
            </ChartCard>
            <ChartCard title="Fastest Resolved Offices" subtitle="Avg days from submission to resolution" height={Math.max(260, top15Avg.length*34)}
              renderFull={()=><AvgView tall />}
              tableColumns={[{ key:"office", label:"Office" },{ key:"days", label:"Avg Days", align:"right" }]}
              tableRows={top15Avg}>
              <AvgView />
            </ChartCard>
          </div>

          {/* Full table */}
          <div style={{ background:"#fff", border:"1px solid var(--border)", borderRadius:5, padding:"14px 16px", overflowX:"auto" }}>
            <div style={{ fontSize:10, fontWeight:700, color:"var(--brown)", textTransform:"uppercase",
              letterSpacing:1, marginBottom:12, borderBottom:"1px solid var(--cream-dark)", paddingBottom:6 }}>
              All Offices ({filtered.length})
            </div>
            <table style={{ width:"100%", borderCollapse:"collapse", fontSize:12 }}>
              <thead>
                <tr style={{ background:"var(--cream-mid)" }}>
                  {["#","Office","Total","Resolved","Pending","Escalated","Resolution %","Avg Days","Primary Group"].map(h=>(
                    <th key={h} style={{ padding:"7px 10px", textAlign:"left", fontSize:10,
                      fontWeight:700, color:"var(--brown)", textTransform:"uppercase", letterSpacing:.5, whiteSpace:"nowrap" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((o,i)=>(
                  <tr key={o.office} style={{ borderBottom:"1px solid var(--cream-mid)", background:i%2===0?"#fff":"#fafaf8" }}>
                    <td style={{ padding:"7px 10px", color:"var(--text-muted)", fontWeight:600 }}>{i+1}</td>
                    <td style={{ padding:"7px 10px", fontWeight:600, color:"var(--text)", maxWidth:280 }}>
                      <div style={{ overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }} title={o.office}>{o.office}</div>
                    </td>
                    <td style={{ padding:"7px 10px", fontWeight:700 }}>{o.total}</td>
                    <td style={{ padding:"7px 10px", color:"#15803d", fontWeight:600 }}>{o.resolved}</td>
                    <td style={{ padding:"7px 10px", color:"#c2410c" }}>{o.pending}</td>
                    <td style={{ padding:"7px 10px", color:"#dc2626" }}>{o.escalated}</td>
                    <td style={{ padding:"7px 10px" }}>
                      <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                        <div style={{ width:50, height:7, background:"var(--cream-mid)", borderRadius:3, overflow:"hidden" }}>
                          <div style={{ height:"100%", width:`${o.resolutionRate}%`, background:"#15803d", borderRadius:3 }} />
                        </div>
                        <span style={{ fontWeight:700, color:o.resolutionRate>=75?"#15803d":o.resolutionRate>=40?"#c2410c":"#dc2626" }}>
                          {o.resolutionRate}%
                        </span>
                      </div>
                    </td>
                    <td style={{ padding:"7px 10px", color:"#0369a1" }}>{o.avgDays!=null?`${o.avgDays}d`:"\u2014"}</td>
                    <td style={{ padding:"7px 10px" }}>
                      {o.topGroup && <span style={{ fontSize:10, padding:"2px 7px", borderRadius:3,
                        background:"var(--cream)", color:"var(--brown)", fontWeight:600 }}>{o.topGroup}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
