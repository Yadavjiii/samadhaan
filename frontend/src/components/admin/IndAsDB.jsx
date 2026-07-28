import { useState, useEffect } from "react";
import api from "../../utils/api";
import ChartCard from "../charts/ChartCard";
import { ALL_STATUSES, STATUS_COLORS, STATUS_SHORT } from "../charts/chartConstants";
import CategoryTick from "../charts/CategoryTick";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";

function Panel({ title, children }) {
  return (
    <div style={{ background:"#fff", borderRadius:5, padding:"16px 18px",
      border:"1px solid var(--border)", boxShadow:"0 1px 4px rgba(0,0,0,.06)", marginBottom:18 }}>
      <div style={{ fontSize:10, fontWeight:700, color:"var(--brown)", textTransform:"uppercase",
        letterSpacing:1, marginBottom:14, borderBottom:"1px solid var(--cream-dark)", paddingBottom:8 }}>
        {title}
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

export default function IndAsDB() {
  const [stats,   setStats]   = useState(null);
  const [loading, setLoading] = useState(true);
  const [from,    setFrom]    = useState("");
  const [to,      setTo]      = useState("");

  async function load() {
    setLoading(true);
    try {
      const params={};
      if (from) params.from=from; if (to) params.to=to;
      const res = await api.get("/api/tickets/admin/stats",{params});
      setStats(res.data);
    } catch { setStats(null); }
    finally { setLoading(false); }
  }

  useEffect(()=>{ load(); },[]);

  const inputSt = { padding:"6px 10px", borderRadius:4, border:"1px solid var(--cream-dark)",
    fontFamily:"inherit", fontSize:12, color:"var(--text)", background:"#fff", outline:"none" };

  if (loading) return <div style={{ color:"var(--text-muted)", padding:24 }}>Loading...</div>;
  if (!stats) return <div style={{ color:"var(--text-muted)", padding:24 }}>No data.</div>;

  const top = stats.topIndAs || [];

  // Stacked-bar data: one row per category, one key per status, using the
  // real per-category status breakdown from the backend (statusCounts).
  const stackedData = top.map(t => ({
    indAs: t.indAs, total: t.count, avgDays: t.avgDays,
    ...(t.statusCounts || {}),
  }));

  // Percentage-mix version of the same data: same statuses, normalized to
  // 100% per category so categories with very different volumes are still
  // comparable side by side (this is the chart that replaces the old donut).
  const mixData = stackedData.map(d => {
    const row = { indAs: d.indAs, total: d.total };
    ALL_STATUSES.forEach(s => { row[s] = d.total > 0 ? Math.round(((d[s]||0)/d.total)*1000)/10 : 0; });
    return row;
  });

  // Resolution speed by category, the other replacement for the donut: which
  // categories take the longest to resolve, sorted slowest first.
  const speedData = top.filter(t=>t.avgDays!=null)
    .map(t=>({ indAs:t.indAs, avgDays:t.avgDays }))
    .sort((a,b)=>b.avgDays-a.avgDays);

  function StackedBarView({ tall }) {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={stackedData} margin={{ top:10, right:16, left:0, bottom: tall?60:50 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--cream-mid)" vertical={false} />
          <XAxis dataKey="indAs" tick={{ fontSize: tall?11:9 }} angle={-40} textAnchor="end" interval={0} height={tall?70:60} />
          <YAxis tick={{ fontSize:11 }} allowDecimals={false} />
          <Tooltip content={({active,payload,label})=>{
            if (!active || !payload?.length) return null;
            const nonZero = payload.filter(p=>p.value>0);
            return tooltipBox(
              <div>
                <div style={{ fontWeight:700, marginBottom:4 }}>{label}</div>
                {nonZero.map(p=><div key={p.dataKey}>{p.dataKey}: {p.value}</div>)}
              </div>
            );
          }} />
          {tall && <Legend wrapperStyle={{ fontSize:11 }} />}
          {ALL_STATUSES.map(s=>(
            <Bar key={s} dataKey={s} stackId="a" fill={STATUS_COLORS[s]} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    );
  }

  function MixView({ tall }) {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={mixData} margin={{ top:10, right:16, left:0, bottom: tall?60:50 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--cream-mid)" vertical={false} />
          <XAxis dataKey="indAs" tick={{ fontSize: tall?11:9 }} angle={-40} textAnchor="end" interval={0} height={tall?70:60} />
          <YAxis tick={{ fontSize:11 }} unit="%" domain={[0,100]} />
          <Tooltip content={({active,payload,label})=>{
            if (!active || !payload?.length) return null;
            const nonZero = payload.filter(p=>p.value>0);
            return tooltipBox(
              <div>
                <div style={{ fontWeight:700, marginBottom:4 }}>{label}</div>
                {nonZero.map(p=><div key={p.dataKey}>{p.dataKey}: {p.value}%</div>)}
              </div>
            );
          }} />
          {tall && <Legend wrapperStyle={{ fontSize:11 }} />}
          {ALL_STATUSES.map(s=>(
            <Bar key={s} dataKey={s} stackId="a" fill={STATUS_COLORS[s]} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    );
  }

  function SpeedView({ tall }) {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={speedData} layout="vertical" margin={{ left: tall?130:100, right:20, top:10, bottom:10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--cream-mid)" horizontal={false} />
          <XAxis type="number" tick={{ fontSize:11 }} unit="d" />
          <YAxis type="category" dataKey="indAs" width={tall?150:130} interval={0}
            tick={<CategoryTick width={tall?150:130} fontSize={tall?12:10} />} />
          <Tooltip content={({active,payload})=>active&&payload?.length ?
            tooltipBox(`${payload[0].payload.indAs}: ${payload[0].payload.avgDays}d avg`) : null} />
          <Bar dataKey="avgDays" radius={[0,4,4,0]} fill="#c2410c" />
        </BarChart>
      </ResponsiveContainer>
    );
  }

  return (
    <div>
      <div style={{ fontSize:16, fontWeight:700, color:"var(--brown)", marginBottom:4 }}>
        Category Analytics Dashboard
      </div>
      <div style={{ fontSize:11, color:"var(--text-muted)", marginBottom:18 }}>
        Query volume, resolution speed, and status breakdown by category.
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
      </div>

      {/* Key metrics strip (replaces the old donut + metrics two-column layout) */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))", gap:12, marginBottom:18 }}>
        {[
          { label:"Total Tickets",       val:stats.total,             color:"var(--brown)" },
          { label:"Resolution Rate",     val:`${stats.resolutionRate||0}%`, color:"#15803d" },
          { label:"Avg Resolution (days)", val:`${stats.avgOverall||"\u2014"} days`, color:"#0369a1" },
          { label:"Categories Tracked", val:top.length, color:"#7c3aed" },
        ].map(m=>(
          <div key={m.label} style={{ background:"#fff", borderRadius:5, padding:"14px 16px",
            border:"1px solid var(--border)", boxShadow:"0 1px 4px rgba(0,0,0,.06)" }}>
            <div style={{ fontSize:10, color:"var(--text-muted)", textTransform:"uppercase", letterSpacing:.6, marginBottom:6 }}>{m.label}</div>
            <div style={{ fontSize:20, fontWeight:700, color:m.color }}>{m.val}</div>
          </div>
        ))}
      </div>

      {/* Category stacked bar (real per-category status counts) + percentage mix */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16, marginBottom:18 }}>
        <ChartCard title={`Queries by Category (top ${top.length})`} subtitle="Status breakdown per category (counts)" height={320}
          renderFull={()=><StackedBarView tall />}
          tableColumns={[
            { key:"indAs", label:"Category" },
            { key:"total", label:"Total", align:"right" },
            ...ALL_STATUSES.map(s=>({ key:s, label:STATUS_SHORT[s], align:"right" })),
            { key:"avgDays", label:"Avg Days", align:"right", render:r=>r.avgDays!=null?r.avgDays:"\u2014" },
          ]}
          tableRows={stackedData}>
          <StackedBarView />
        </ChartCard>

        <ChartCard title="Status Mix by Category" subtitle="Same data as percentages, easier to compare across categories" height={320}
          renderFull={()=><MixView tall />}
          tableColumns={[
            { key:"indAs", label:"Category" },
            ...ALL_STATUSES.map(s=>({ key:s, label:STATUS_SHORT[s], align:"right", render:r=>`${r[s]}%` })),
          ]}
          tableRows={mixData}>
          <MixView />
        </ChartCard>
      </div>

      {/* Resolution speed by category + monthly trend */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16, marginBottom:18 }}>
        {speedData.length > 0 && (
          <ChartCard title="Slowest Categories to Resolve" subtitle="Avg days from submission to resolution" height={Math.max(260, speedData.length*30)}
            renderFull={()=><SpeedView tall />}
            tableColumns={[{ key:"indAs", label:"Category" },{ key:"avgDays", label:"Avg Days", align:"right" }]}
            tableRows={speedData}>
            <SpeedView />
          </ChartCard>
        )}
      </div>
    </div>
  );
}
