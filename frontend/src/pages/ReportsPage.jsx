import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import api from "../utils/api";
import { downloadFile } from "../utils/download";
import { StatCard, LoaderWrap, Toast, EmptyState } from "../components/ui";
import { ALL_STATUSES } from "../components/charts/chartConstants";
import { useGroupObjects } from "../utils/useGroups";

const STATUSES = ALL_STATUSES;
const field = { width:"100%", padding:"7px 9px", fontSize:12, border:"1px solid var(--border)", borderRadius:4, background:"#fff", color:"var(--text)" };
const label = { fontSize:10, fontWeight:700, color:"var(--text-muted)", textTransform:"uppercase", letterSpacing:.6, marginBottom:4, display:"block" };
const KIND_LABEL = { querist:"Querist Groups", higher_official:"Higher Official Groups", dg:"DG Groups", internal:"Internal" };

function Btn({ onClick, busy, children, variant="primary" }) {
  const bg = variant==="primary" ? "var(--brown)" : "#fff";
  const col = variant==="primary" ? "#fff" : "var(--brown)";
  return (
    <button onClick={onClick} disabled={busy} style={{
      display:"inline-flex", alignItems:"center", gap:7, padding:"8px 16px",
      background:bg, color:col, border:`1px solid var(--brown)`, borderRadius:4,
      cursor: busy?"wait":"pointer", fontSize:12, fontWeight:700, letterSpacing:.4, opacity:busy?.7:1,
    }}>
      <i className={`ti ${busy?"ti-loader-2":"ti-file-spreadsheet"}`} aria-hidden="true" />
      {children}
    </button>
  );
}
function SectionCard({ title, subtitle, children }) {
  return (
    <div style={{ background:"#fff", border:"1px solid var(--border)", borderRadius:"var(--radius)",
      boxShadow:"var(--shadow)", padding:"18px 20px", marginBottom:18 }}>
      <div style={{ fontSize:14, fontWeight:700, color:"var(--brown)" }}>{title}</div>
      {subtitle && <div style={{ fontSize:11, color:"var(--text-muted)", marginTop:2, marginBottom:14 }}>{subtitle}</div>}
      {children}
    </div>
  );
}
function PerfTable({ rows, busy, onDownload }) {
  if (!rows || !rows.length) return <EmptyState text="No members found" />;
  return (
    <div style={{ overflowX:"auto", border:"1px solid var(--border)", borderRadius:4 }}>
      <table style={{ width:"100%", borderCollapse:"collapse", fontSize:12 }}>
        <thead><tr style={{ background:"var(--cream)" }}>
          {["Member","Group","Handled","Resolved","Pending","Esc.","Rate","Avg Days",""].map((h,i)=>(
            <th key={i} style={{ textAlign:i<2?"left":"center", padding:"8px 10px", color:"var(--brown)", fontWeight:700, borderBottom:"1px solid var(--border)", whiteSpace:"nowrap" }}>{h}</th>
          ))}
        </tr></thead>
        <tbody>
          {rows.map((m,i)=>(
            <tr key={i} style={{ borderBottom:"1px solid var(--cream-mid)" }}>
              <td style={{ padding:"7px 10px", fontWeight:600 }}>{m.name}</td>
              <td style={{ padding:"7px 10px", color:"var(--text-muted)" }}>{m.group}</td>
              <td style={{ padding:"7px 10px", textAlign:"center" }}>{m.handled}</td>
              <td style={{ padding:"7px 10px", textAlign:"center", color:"var(--success)", fontWeight:700 }}>{m.resolved}</td>
              <td style={{ padding:"7px 10px", textAlign:"center" }}>{m.pending}</td>
              <td style={{ padding:"7px 10px", textAlign:"center" }}>{m.escalated}</td>
              <td style={{ padding:"7px 10px", textAlign:"center" }}>{m.resolutionRate}%</td>
              <td style={{ padding:"7px 10px", textAlign:"center" }}>{m.avgResolutionDays}</td>
              <td style={{ padding:"7px 10px", textAlign:"center" }}>
                <i title={`Download ${m.name}'s report`} className="ti ti-download"
                  onClick={()=>onDownload(`m${i}`, `/api/reports/member/${encodeURIComponent(m.name)}/performance.xlsx`, `SAMADHANAM_${m.name}.xlsx`)}
                  style={{ cursor: busy?"wait":"pointer", color:"var(--brown)", fontSize:16 }} aria-hidden="true" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ReportsPage() {
  const groupObjs = useGroupObjects();
  const { isAdmin, viewAllReports, group: myGroup } = useAuth();
  const canAll = isAdmin || viewAllReports;   // access to "All Performance"

  const [mode, setMode] = useState("mine");   // "mine" | "all"
  const [toast, setToast] = useState({ message:"", type:"success" });
  const show = (message, type="success") => setToast({ message, type });

  const [f, setF] = useState({ status:"", group:"", from:"", to:"", q:"" });
  const [busy, setBusy] = useState("");

  const [mine, setMine] = useState(null);
  const [myGroupRep, setMyGroupRep] = useState(null);
  const [team, setTeam] = useState(null);
  const [scopeGroup, setScopeGroup] = useState("");   // "" = all groups
  const [loadingPerf, setLoadingPerf] = useState(true);

  useEffect(() => {
    (async () => {
      setLoadingPerf(true);
      try {
        const calls = [
          api.get("/api/reports/my-performance").then(r=>setMine(r.data)).catch(()=>{}),
          api.get("/api/reports/my-group-performance").then(r=>setMyGroupRep(r.data)).catch(()=>{}),
        ];
        if (canAll) calls.push(api.get("/api/reports/members-performance").then(r=>setTeam(r.data)).catch(()=>{}));
        await Promise.all(calls);
      } catch { show("Failed to load performance data", "error"); }
      finally { setLoadingPerf(false); }
    })();
  }, [canAll]);

  const isFullScope = canAll;
  const GROUP_NAMES = groupObjs.map(g => g.name);
  const groupsByKind = groupObjs.reduce((acc,g)=>{ const k=g.kind||"querist"; (acc[k]||=[]).push(g); return acc; }, {});

  function qs() {
    const p = new URLSearchParams();
    Object.entries(f).forEach(([k,v]) => { if (v) p.append(k, v); });
    const s = p.toString(); return s ? `?${s}` : "";
  }
  async function run(key, url, name) {
    setBusy(key);
    try { await downloadFile(url, name); show("Download started"); }
    catch (e) { show(e.response?.data?.error || "Download failed", "error"); }
    finally { setBusy(""); }
  }

  const teamScoped = scopeGroup ? (team||[]).filter(m => m.group === scopeGroup) : (team||[]);

  return (
    <div style={{ flex:1, overflowY:"auto", padding:"20px 28px" }}>
      <div style={{ marginBottom:16, paddingBottom:10, borderBottom:"2px solid var(--brown)", display:"flex", justifyContent:"space-between", alignItems:"flex-end", gap:12, flexWrap:"wrap" }}>
        <div>
          <div style={{ fontSize:16, fontWeight:700, color:"var(--brown)" }}>Reports &amp; Exports</div>
          <div style={{ fontSize:11, color:"var(--text-muted)", marginTop:2 }}>Download query and performance reports as Excel</div>
        </div>
        <div>
          <span style={label}>Report</span>
          <select style={{ ...field, width:220, fontWeight:700 }} value={mode} onChange={e=>setMode(e.target.value)}>
            <option value="mine">My Performance Report</option>
            {canAll && <option value="all">All Performance Report</option>}
          </select>
        </div>
      </div>

      {/* ============ MY PERFORMANCE ============ */}
      {mode === "mine" && (
        <>
          <SectionCard title="Query Report (Excel)" subtitle="Export your group's queries. Use the filters to narrow the sheet.">
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))", gap:12, marginBottom:14 }}>
              <div><span style={label}>Status</span>
                <select style={field} value={f.status} onChange={e=>setF({...f,status:e.target.value})}>
                  <option value="">All statuses</option>{STATUSES.map(s=><option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div><span style={label}>From (submitted)</span>
                <input type="date" style={field} value={f.from} onChange={e=>setF({...f,from:e.target.value})} /></div>
              <div><span style={label}>To (submitted)</span>
                <input type="date" style={field} value={f.to} onChange={e=>setF({...f,to:e.target.value})} /></div>
              <div style={{ gridColumn:"span 2" }}><span style={label}>Search</span>
                <input style={field} placeholder="Ticket / name / company / category"
                  value={f.q} onChange={e=>setF({...f,q:e.target.value})} /></div>
            </div>
            <Btn busy={busy==="tickets"} onClick={()=>run("tickets", `/api/reports/tickets.xlsx${qs()}`, "SAMADHANAM_Query_Report.xlsx")}>
              Apply Filters &amp; Export to Excel
            </Btn>
          </SectionCard>

          <SectionCard title="My Performance" subtitle="Your handled and resolved queries.">
            {loadingPerf ? <LoaderWrap text="Loading..." /> : mine && (
              <>
                <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(120px,1fr))", gap:12, marginBottom:14 }}>
                  <StatCard num={mine.handled}   label="Handled"   variant="default" icon="ti-briefcase" />
                  <StatCard num={mine.resolved}  label="Resolved"  variant="success" icon="ti-circle-check" />
                  <StatCard num={mine.pending}   label="Pending"   variant="warn"    icon="ti-clock" />
                  <StatCard num={`${mine.resolutionRate}%`} label="Resolution Rate" variant="blue" icon="ti-percentage" />
                  <StatCard num={mine.avgResolutionDays}    label="Avg Days" variant="default" icon="ti-calendar" />
                </div>
                <Btn busy={busy==="mine"} onClick={()=>run("mine", "/api/reports/my-performance.xlsx", "SAMADHANAM_My_Performance.xlsx")}>
                  Download My Performance Report
                </Btn>
              </>
            )}
          </SectionCard>

          <SectionCard title={`My Group Performance${myGroup ? ` — ${myGroup}` : ""}`}
            subtitle="Your group's queries and every member's contribution. Available to all members of the group.">
            {loadingPerf ? <LoaderWrap text="Loading..." /> : myGroupRep && (
              <>
                <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(120px,1fr))", gap:12, marginBottom:14 }}>
                  <StatCard num={myGroupRep.totals?.total ?? 0}    label="Group Total" variant="default" icon="ti-inbox" />
                  <StatCard num={myGroupRep.totals?.resolved ?? 0} label="Resolved"    variant="success" icon="ti-circle-check" />
                  <StatCard num={myGroupRep.totals?.pending ?? 0}  label="Pending"     variant="warn"    icon="ti-clock" />
                  <StatCard num={(myGroupRep.members||[]).length}  label="Members"     variant="blue"    icon="ti-users" />
                </div>
                <div style={{ marginBottom:14 }}>
                  <Btn busy={busy==="mygroup"} onClick={()=>run("mygroup", "/api/reports/my-group-performance.xlsx", "SAMADHANAM_My_Group_Performance.xlsx")}>
                    Download Group Performance Report
                  </Btn>
                </div>
                <PerfTable rows={myGroupRep.members} busy={busy} onDownload={run} />
              </>
            )}
          </SectionCard>
        </>
      )}

      {/* ============ ALL PERFORMANCE (gated) ============ */}
      {mode === "all" && canAll && (
        <>
          <SectionCard title="Query Report (Excel) — All Groups" subtitle="Export queries across all groups. Use the filters to narrow the sheet.">
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))", gap:12, marginBottom:14 }}>
              <div><span style={label}>Status</span>
                <select style={field} value={f.status} onChange={e=>setF({...f,status:e.target.value})}>
                  <option value="">All statuses</option>{STATUSES.map(s=><option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div><span style={label}>Group</span>
                <select style={field} value={f.group} onChange={e=>setF({...f,group:e.target.value})}>
                  <option value="">All groups</option>
                  {["querist","higher_official","dg"].map(k => groupsByKind[k]?.length ? (
                    <optgroup key={k} label={KIND_LABEL[k]}>
                      {groupsByKind[k].map(g=><option key={g.id} value={g.name}>{g.name}</option>)}
                    </optgroup>
                  ) : null)}
                </select>
              </div>
              <div><span style={label}>From (submitted)</span>
                <input type="date" style={field} value={f.from} onChange={e=>setF({...f,from:e.target.value})} /></div>
              <div><span style={label}>To (submitted)</span>
                <input type="date" style={field} value={f.to} onChange={e=>setF({...f,to:e.target.value})} /></div>
              <div><span style={label}>Search</span>
                <input style={field} placeholder="Ticket / name / company" value={f.q} onChange={e=>setF({...f,q:e.target.value})} /></div>
            </div>
            <div style={{ display:"flex", gap:10, alignItems:"center" }}>
              <Btn busy={busy==="tickets"} onClick={()=>run("tickets", `/api/reports/tickets.xlsx${qs()}`, "SAMADHANAM_Query_Report.xlsx")}>
                Apply Filters &amp; Export
              </Btn>
              {(f.status||f.group||f.from||f.to||f.q) && (
                <button onClick={()=>setF({ status:"", group:"", from:"", to:"", q:"" })}
                  style={{ background:"transparent", border:"none", color:"var(--text-muted)", fontSize:11, textDecoration:"underline", cursor:"pointer" }}>Clear filters</button>
              )}
            </div>
          </SectionCard>

          <SectionCard title="All Performance"
            subtitle="Ranked by resolved queries. Scope by group (querist, Higher Official, DG) or download any individual's report.">
            <div style={{ display:"flex", gap:12, alignItems:"flex-end", marginBottom:14, flexWrap:"wrap" }}>
              <div>
                <span style={label}>Scope</span>
                <select style={{ ...field, width:260 }} value={scopeGroup} onChange={e=>setScopeGroup(e.target.value)}>
                  <option value="">All members (every group)</option>
                  {["querist","higher_official","dg"].map(k => groupsByKind[k]?.length ? (
                    <optgroup key={k} label={KIND_LABEL[k]}>
                      {groupsByKind[k].map(g=><option key={g.id} value={g.name}>{g.name}</option>)}
                    </optgroup>
                  ) : null)}
                </select>
              </div>
              <Btn busy={busy==="team"} onClick={()=>run("team",
                `/api/reports/members-performance.xlsx${scopeGroup?`?group=${encodeURIComponent(scopeGroup)}`:""}`,
                `SAMADHANAM_${scopeGroup||"All"}_Performance.xlsx`)}>
                Download {scopeGroup ? "Group" : "All Members"} Report
              </Btn>
            </div>
            {loadingPerf ? <LoaderWrap text="Loading..." /> : <PerfTable rows={teamScoped} busy={busy} onDownload={run} />}
          </SectionCard>
        </>
      )}

      <Toast message={toast.message} type={toast.type} onHide={()=>setToast({ message:"", type:"success" })} />
    </div>
  );
}
