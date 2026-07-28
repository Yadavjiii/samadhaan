import { useState, useEffect } from "react";
import api from "../../utils/api";
import { StatCard, LoaderWrap } from "../ui";
import ChartCard from "../charts/ChartCard";
import CategoryTick from "../charts/CategoryTick";
import Leaderboard from "../charts/Leaderboard";
import { ALL_STATUSES } from "../charts/chartConstants";
import { useGroups } from "../../utils/useGroups";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  AreaChart, Area, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
  ComposedChart, Line,
} from "recharts";


function tooltipBox(text) {
  return (
    <div style={{ background:"#fff", border:"1px solid var(--border)", borderRadius:5,
      padding:"7px 10px", fontSize:12, boxShadow:"var(--shadow-md)" }}>{text}</div>
  );
}

export default function AdminDashboard() {
  const GROUPS = useGroups({ excludeHigher: true });
  const [stats, setStats]     = useState(null);
  const [loading, setLoading] = useState(true);
  const [f, setF]             = useState({ from:"", to:"", group:"" });

  async function load() {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      Object.entries(f).forEach(([k,v])=>{ if (v) p.append(k,v); });
      const res = await api.get(`/api/tickets/admin/stats${p.toString()?`?${p}`:""}`);
      setStats(res.data);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const field = { padding:"7px 9px", fontSize:12, border:"1px solid var(--border)", borderRadius:4, background:"#fff", color:"var(--text)" };

  // ---- derived chart data ----
  const byGroupData = stats ? Object.entries(stats.byGroup||{})
    .map(([g,v]) => ({ group:g, total: ALL_STATUSES.reduce((s,k)=>s+(v[k]||0),0), ...v }))
    .filter(r=>r.total>0).sort((a,b)=>b.total-a.total) : [];

  const avgByGroupData = stats ? Object.entries(stats.avgByGroup||{})
    .map(([g,v])=>({ group:g, days:v })).filter(r=>r.days>0).sort((a,b)=>a.days-b.days) : [];

  const topIndAsData = stats ? (stats.topIndAs||[]).map(x=>({ indAs:x.indAs, count:x.count })) : [];

  const trendData = stats?.byMonth || [];

  const leaderboardMembers = stats?.leaderboard || [];

  const radarData = byGroupData.slice(0,8).map(g=>({
    group: g.group, resolutionRate: g.total>0 ? Math.round((g.Resolved/g.total)*100) : 0,
  }));

  // Pending vs Resolved diverging comparison, replaces the old status donut
  // with something more actionable: which groups have a backlog building up.
  const pendingVsResolvedData = byGroupData.map(g=>({
    group: g.group, Resolved: g.Resolved||0, Pending: -(g.Pending||0),
  }));

  // Monthly query volume plotted against the OVERALL resolution rate as a
  // flat reference line (we don't have month-level resolution data from the
  // backend, only an all-time rate, so the line is a benchmark, not a trend).
  const rateTrendData = trendData.map(d => ({
    month: d.month, count: d.count, rate: stats?.resolutionRate ?? 0,
  }));

  function ByGroupView({ tall }) {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={byGroupData} margin={{ top:10, right:16, left:0, bottom: tall?40:50 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--cream-mid)" vertical={false} />
          <XAxis dataKey="group" tick={{ fontSize: tall?11:9 }} angle={-35} textAnchor="end" height={tall?50:50} />
          <YAxis tick={{ fontSize:11 }} allowDecimals={false} />
          <Tooltip content={({active,payload,label})=>active&&payload?.length ?
            tooltipBox(`${label}: ${payload[0].payload.total} queries`) : null} />
          <Bar dataKey="total" radius={[4,4,0,0]} fill="var(--brown)" />
        </BarChart>
      </ResponsiveContainer>
    );
  }

  function AvgDaysView({ tall }) {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={avgByGroupData} layout="vertical" margin={{ left: tall?140:120, right:20, top:10, bottom:10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--cream-mid)" horizontal={false} />
          <XAxis type="number" tick={{ fontSize:11 }} unit="d" />
          <YAxis type="category" dataKey="group" width={tall?140:120} interval={0}
            tick={<CategoryTick width={tall?140:120} fontSize={tall?12:10} />} />
          <Tooltip content={({active,payload})=>active&&payload?.length ?
            tooltipBox(`${payload[0].payload.group}: ${payload[0].payload.days}d avg`) : null} />
          <Bar dataKey="days" radius={[0,4,4,0]} fill="var(--success)" />
        </BarChart>
      </ResponsiveContainer>
    );
  }

  function TopIndAsView({ tall }) {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={topIndAsData} layout="vertical" margin={{ left: tall?140:120, right:20, top:10, bottom:10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--cream-mid)" horizontal={false} />
          <XAxis type="number" tick={{ fontSize:11 }} allowDecimals={false} />
          <YAxis type="category" dataKey="indAs" width={tall?140:120} interval={0}
            tick={<CategoryTick width={tall?140:120} fontSize={tall?12:10} />} />
          <Tooltip content={({active,payload})=>active&&payload?.length ?
            tooltipBox(`${payload[0].payload.indAs}: ${payload[0].payload.count} queries`) : null} />
          <Bar dataKey="count" radius={[0,4,4,0]} fill="#0369a1" />
        </BarChart>
      </ResponsiveContainer>
    );
  }

  function TrendView({ tall }) {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={trendData} margin={{ top:10, right:16, left:0, bottom: tall?20:30 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--cream-mid)" vertical={false} />
          <XAxis dataKey="month" tick={{ fontSize: tall?11:9 }} angle={-35} textAnchor="end" height={tall?40:40} />
          <YAxis tick={{ fontSize:11 }} allowDecimals={false} />
          <Tooltip content={({active,payload,label})=>active&&payload?.length ?
            tooltipBox(`${label}: ${payload[0].value} queries`) : null} />
          <Area type="monotone" dataKey="count" stroke="var(--brown)" fill="var(--brown)" fillOpacity={.18} strokeWidth={2} />
        </AreaChart>
      </ResponsiveContainer>
    );
  }

  function RadarView({ tall }) {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={radarData}>
          <PolarGrid stroke="var(--cream-mid)" />
          <PolarAngleAxis dataKey="group" tick={{ fontSize: tall?12:10 }} />
          <PolarRadiusAxis domain={[0,100]} tick={{ fontSize:10 }} />
          <Tooltip content={({active,payload})=>active&&payload?.length ?
            tooltipBox(`${payload[0].payload.group}: ${payload[0].payload.resolutionRate}% resolved`) : null} />
          <Radar dataKey="resolutionRate" stroke="var(--brown)" fill="var(--brown)" fillOpacity={.35} />
        </RadarChart>
      </ResponsiveContainer>
    );
  }

  function PendingVsResolvedView({ tall }) {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={pendingVsResolvedData} layout="vertical" margin={{ left: tall?140:120, right:20, top:10, bottom:10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--cream-mid)" horizontal={false} />
          <XAxis type="number" tick={{ fontSize:11 }} tickFormatter={v=>Math.abs(v)} />
          <YAxis type="category" dataKey="group" width={tall?140:120} interval={0}
            tick={<CategoryTick width={tall?140:120} fontSize={tall?12:10} />} />
          <Tooltip content={({active,payload,label})=>{
            if (!active || !payload?.length) return null;
            return tooltipBox(`${label}: ${payload[0].payload.Resolved} resolved, ${Math.abs(payload[0].payload.Pending)} pending`);
          }} />
          <Bar dataKey="Resolved" fill="#15803d" radius={[0,4,4,0]} />
          <Bar dataKey="Pending" fill="#c2410c" radius={[4,0,0,4]} />
        </BarChart>
      </ResponsiveContainer>
    );
  }

  function RateTrendView({ tall }) {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={rateTrendData} margin={{ top:10, right:30, left:0, bottom: tall?20:30 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--cream-mid)" vertical={false} />
          <XAxis dataKey="month" tick={{ fontSize: tall?11:9 }} angle={-35} textAnchor="end" height={tall?40:40} />
          <YAxis yAxisId="left" tick={{ fontSize:11 }} allowDecimals={false} />
          <YAxis yAxisId="right" orientation="right" domain={[0,100]} tick={{ fontSize:11 }} unit="%" />
          <Tooltip content={({active,payload,label})=>{
            if (!active || !payload?.length) return null;
            const vol = payload.find(p=>p.dataKey==="count");
            const rate = payload.find(p=>p.dataKey==="rate");
            return tooltipBox(`${label}: ${vol?vol.value:0} queries, ${rate?rate.value:0}% overall resolution rate`);
          }} />
          <Bar yAxisId="left" dataKey="count" fill="var(--cream-dark)" radius={[4,4,0,0]} />
          <Line yAxisId="right" type="monotone" dataKey="rate" stroke="#0369a1" strokeWidth={2} dot={{ r:3 }} />
        </ComposedChart>
      </ResponsiveContainer>
    );
  }

  return (
    <div className="animate-fadeUp">
      {/* Toolbar (hidden in print) */}
      <div className="no-print" style={{ display:"flex", flexWrap:"wrap", gap:8, marginBottom:16, alignItems:"center" }}>
        <input type="date" style={field} value={f.from} onChange={e=>setF({...f,from:e.target.value})} title="From" />
        <input type="date" style={field} value={f.to} onChange={e=>setF({...f,to:e.target.value})} title="To" />
        <select style={field} value={f.group} onChange={e=>setF({...f,group:e.target.value})}>
          <option value="">All groups</option>{GROUPS.map(g=><option key={g} value={g}>{g}</option>)}
        </select>
        <button onClick={load} style={{ padding:"8px 16px", background:"var(--brown)", color:"#fff",
          border:"none", borderRadius:4, cursor:"pointer", fontSize:12, fontWeight:700 }}>APPLY</button>
      </div>

      {loading ? <LoaderWrap text="Loading dashboard..." /> : !stats ? (
        <div style={{ color:"var(--text-muted)", padding:40 }}>Failed to load.</div>
      ) : (
        <div id="dash-print">
          <div style={{ fontSize:15, fontWeight:700, color:"var(--brown)", marginBottom:12 }}>
            SAMADHANAM Dashboard
            <span style={{ fontSize:11, fontWeight:400, color:"var(--text-muted)", marginLeft:10 }}>
              {f.group || "All groups"}
              {f.from || f.to ? ` \u00b7 ${f.from||"start"} to ${f.to||"today"}` : ""}
            </span>
          </div>

          {/* KPIs */}
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(120px,1fr))", gap:12, marginBottom:18 }}>
            <StatCard num={stats.total}                          label="Total"     variant="default"  icon="ti-ticket" />
            <StatCard num={stats.byStatus?.["Pending"]||0}       label="Pending"   variant="warn"     icon="ti-clock" />
            <StatCard num={stats.byStatus?.["Meeting Scheduled"]||0} label="Meeting" variant="blue"   icon="ti-video" />
            <StatCard num={
              (stats.byStatus?.["Escalated to Admin"]||0) +
              (stats.byStatus?.["Escalated to CoEFA"]||0) +
              (stats.byStatus?.["Escalated to Higher Officials"]||0)
            } label="Escalated" variant="escalate" icon="ti-alert-triangle" />
            <StatCard num={stats.byStatus?.["Resolved"]||0}      label="Resolved"  variant="success"  icon="ti-circle-check" />
            <StatCard num={`${stats.resolutionRate||0}%`}        label="Resolution Rate" variant="blue" icon="ti-percentage" />
            <StatCard num={`${stats.avgOverall||0}d`}            label="Avg Days"  variant="default"  icon="ti-calendar" />
          </div>

          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
            <ChartCard title="Tickets by Group" subtitle="Total queries received per group" height={260}
              renderFull={()=><ByGroupView tall />}
              tableColumns={[{ key:"group", label:"Group" },{ key:"total", label:"Total", align:"right" }]}
              tableRows={byGroupData}>
              <ByGroupView />
            </ChartCard>

            <ChartCard title="Pending vs Resolved by Group" subtitle="Where the backlog is building up" height={260}
              renderFull={()=><PendingVsResolvedView tall />}
              tableColumns={[
                { key:"group", label:"Group" },
                { key:"Resolved", label:"Resolved", align:"right" },
                { key:"Pending", label:"Pending", align:"right", render:r=>Math.abs(r.Pending) },
              ]}
              tableRows={pendingVsResolvedData}>
              <PendingVsResolvedView />
            </ChartCard>

            <ChartCard title="Avg Resolution Days by Group" subtitle="Lower is faster" height={260}
              renderFull={()=><AvgDaysView tall />}
              tableColumns={[{ key:"group", label:"Group" },{ key:"days", label:"Avg Days", align:"right" }]}
              tableRows={avgByGroupData}>
              <AvgDaysView />
            </ChartCard>

            <ChartCard title="Top Categories by Volume" subtitle="Most-raised categories" height={260}
              renderFull={()=><TopIndAsView tall />}
              tableColumns={[{ key:"indAs", label:"Category" },{ key:"count", label:"Queries", align:"right" }]}
              tableRows={topIndAsData}>
              <TopIndAsView />
            </ChartCard>

            <div style={{ gridColumn:"span 2" }}>
              <ChartCard title="Monthly Volume Trend" subtitle="Queries submitted per month (last 12)" height={260}
                renderFull={()=><TrendView tall />}
                tableColumns={[{ key:"month", label:"Month" },{ key:"count", label:"Queries", align:"right" }]}
                tableRows={trendData}>
                <TrendView />
              </ChartCard>
            </div>

            <div style={{ gridColumn:"span 2" }}>
              <ChartCard title="Volume vs Overall Resolution Rate" subtitle="Monthly query volume against the all-time resolution rate (benchmark line)" height={260}
                renderFull={()=><RateTrendView tall />}
                tableColumns={[
                  { key:"month", label:"Month" }, { key:"count", label:"Queries", align:"right" },
                  { key:"rate", label:"Resolution Rate %", align:"right" },
                ]}
                tableRows={rateTrendData}>
                <RateTrendView />
              </ChartCard>
            </div>

            {radarData.length > 2 && (
              <div style={{ gridColumn:"span 2" }}>
                <ChartCard title="Resolution Rate by Group" subtitle="Radar comparison across groups" height={300}
                  renderFull={()=><RadarView tall />}
                  tableColumns={[{ key:"group", label:"Group" },{ key:"resolutionRate", label:"Resolution %", align:"right" }]}
                  tableRows={radarData}>
                  <RadarView />
                </ChartCard>
              </div>
            )}

            <div style={{ gridColumn:"span 2" }}>
              <Leaderboard
                title="Member Leaderboard (Top Resolvers)"
                subtitle="Ranked by resolved count or by average resolution speed"
                members={leaderboardMembers}
                groups={GROUPS}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
