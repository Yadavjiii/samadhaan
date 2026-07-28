import { useState, useEffect, useCallback } from "react";
import api from "../utils/api";
import { downloadFile } from "../utils/download";
import { StatusBadge, GroupBadge, LoaderWrap, Toast, EmptyState } from "../components/ui";
import QueryEditModal from "../components/admin/QueryEditModal";
import { useGroups } from "../utils/useGroups";

const STATUSES = ["Pending","Meeting Scheduled","Escalated to Admin","Resolved"];

const field = { padding:"7px 9px", fontSize:12, border:"1px solid var(--border)", borderRadius:4, background:"#fff", color:"var(--text)" };
const th = { textAlign:"left", padding:"9px 10px", color:"var(--brown)", fontWeight:700, fontSize:11, borderBottom:"1px solid var(--border)", whiteSpace:"nowrap" };
const td = { padding:"8px 10px", fontSize:12, borderBottom:"1px solid var(--cream-mid)", verticalAlign:"middle" };

function fmt(v){ if(!v) return ""; const d=new Date(v); if(isNaN(d)) return String(v).slice(0,10);
  return `${String(d.getDate()).padStart(2,"0")}-${String(d.getMonth()+1).padStart(2,"0")}-${d.getFullYear()}`; }

export default function DataPage() {
  const GROUPS = useGroups({ excludeHigher: true });
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ total:0, page:1, pages:1, limit:25 });
  const [loading, setLoading] = useState(true);
  const [busyExport, setBusyExport] = useState(false);
  const [sel, setSel] = useState(new Set());
  const [editId, setEditId] = useState(null);
  const [toast, setToast] = useState({ message:"", type:"success" });
  const show = (message,type="success") => setToast({ message, type });

  // filters (q is debounced via Apply button / Enter)
  const [f, setF] = useState({ q:"", status:"", group:"", from:"", to:"" });
  const [page, setPage] = useState(1);

  const load = useCallback(async (goPage = page) => {
    setLoading(true);
    try {
      const p = new URLSearchParams({ page:String(goPage), limit:"25" });
      Object.entries(f).forEach(([k,v]) => { if (v) p.append(k, v); });
      const res = await api.get(`/api/data/tickets?${p.toString()}`);
      setRows(res.data.rows);
      setMeta({ total:res.data.total, page:res.data.page, pages:res.data.pages, limit:res.data.limit });
      setSel(new Set());
    } catch { show("Failed to load query data", "error"); }
    finally { setLoading(false); }
  }, [f, page]);

  useEffect(() => { load(1); setPage(1); /* eslint-disable-next-line */ }, []);

  function applyFilters() { setPage(1); load(1); }
  function goto(p) { if (p<1 || p>meta.pages) return; setPage(p); load(p); }

  function toggle(id) {
    setSel(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }
  function toggleAll() {
    setSel(s => s.size === rows.length ? new Set() : new Set(rows.map(r=>r.id)));
  }

  async function delOne(id, ticket) {
    if (!window.confirm(`Delete query ${ticket}? This cannot be undone.`)) return;
    try { await api.delete(`/api/data/tickets/${id}`); show("Query deleted"); load(); }
    catch (e) { show(e.response?.data?.error || "Delete failed", "error"); }
  }
  async function delBulk() {
    if (!sel.size) return;
    if (!window.confirm(`Delete ${sel.size} selected ${sel.size===1?"query":"queries"}? This cannot be undone.`)) return;
    try {
      const res = await api.post(`/api/data/tickets/bulk-delete`, { ids:[...sel] });
      show(`Deleted ${res.data.deleted} ${res.data.deleted===1?"query":"queries"}`);
      load();
    } catch (e) { show(e.response?.data?.error || "Bulk delete failed", "error"); }
  }

  async function exportView() {
    setBusyExport(true);
    try {
      const p = new URLSearchParams();
      Object.entries(f).forEach(([k,v]) => { if (v) p.append(k, v); });
      const s = p.toString();
      await downloadFile(`/api/reports/tickets.xlsx${s?`?${s}`:""}`, "SAMADHANAM_Query_Data.xlsx");
      show("Download started");
    } catch (e) { show(e.response?.data?.error || "Export failed", "error"); }
    finally { setBusyExport(false); }
  }

  return (
    <div style={{ flex:1, overflowY:"auto", padding:"20px 28px" }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-end",
        marginBottom:14, paddingBottom:10, borderBottom:"2px solid var(--brown)" }}>
        <div>
          <div style={{ fontSize:16, fontWeight:700, color:"var(--brown)" }}>Query Data</div>
          <div style={{ fontSize:11, color:"var(--text-muted)", marginTop:2 }}>
            Search, edit, delete and export all queries · {meta.total} total
          </div>
        </div>
        <button onClick={exportView} disabled={busyExport} style={{ display:"inline-flex", alignItems:"center", gap:7,
          padding:"8px 16px", background:"#fff", color:"var(--brown)", border:"1px solid var(--brown)",
          borderRadius:4, cursor:busyExport?"wait":"pointer", fontSize:12, fontWeight:700 }}>
          <i className="ti ti-file-spreadsheet" aria-hidden="true" /> Export View
        </button>
      </div>

      {/* filters */}
      <div style={{ display:"flex", flexWrap:"wrap", gap:8, marginBottom:14, alignItems:"center" }}>
        <input style={{ ...field, flex:"1 1 200px", minWidth:160 }} placeholder="Search ticket / name / company / category / assignee"
          value={f.q} onChange={e=>setF({...f,q:e.target.value})}
          onKeyDown={e=>e.key==="Enter"&&applyFilters()} />
        <select style={field} value={f.status} onChange={e=>setF({...f,status:e.target.value})}>
          <option value="">All statuses</option>{STATUSES.map(s=><option key={s} value={s}>{s}</option>)}
        </select>
        <select style={field} value={f.group} onChange={e=>setF({...f,group:e.target.value})}>
          <option value="">All groups</option>{GROUPS.map(g=><option key={g} value={g}>{g}</option>)}
        </select>
        <input type="date" style={field} value={f.from} onChange={e=>setF({...f,from:e.target.value})} title="From date" />
        <input type="date" style={field} value={f.to} onChange={e=>setF({...f,to:e.target.value})} title="To date" />
        <button onClick={applyFilters} style={{ padding:"8px 16px", background:"var(--brown)", color:"#fff",
          border:"none", borderRadius:4, cursor:"pointer", fontSize:12, fontWeight:700 }}>APPLY</button>
      </div>

      {/* bulk bar */}
      {sel.size > 0 && (
        <div style={{ display:"flex", alignItems:"center", gap:12, padding:"8px 12px", marginBottom:10,
          background:"var(--warn-bg)", border:"1px solid var(--warn-bd)", borderRadius:4 }}>
          <span style={{ fontSize:12, color:"var(--warn)", fontWeight:700 }}>{sel.size} selected</span>
          <button onClick={delBulk} style={{ padding:"5px 12px", background:"var(--warn)", color:"#fff",
            border:"none", borderRadius:4, cursor:"pointer", fontSize:11, fontWeight:700 }}>
            <i className="ti ti-trash" aria-hidden="true" /> Delete selected
          </button>
        </div>
      )}

      {loading ? <LoaderWrap text="Loading query data..." /> :
        !rows.length ? <EmptyState text="No queries match these filters" /> : (
        <div style={{ overflowX:"auto", border:"1px solid var(--border)", borderRadius:5, background:"#fff" }}>
          <table style={{ width:"100%", borderCollapse:"collapse" }}>
            <thead>
              <tr style={{ background:"var(--cream)" }}>
                <th style={{ ...th, width:36, textAlign:"center" }}>
                  <input type="checkbox" checked={sel.size===rows.length && rows.length>0} onChange={toggleAll} />
                </th>
                <th style={th}>Ticket</th>
                <th style={th}>Submitted</th>
                <th style={th}>Name</th>
                <th style={th}>Company</th>
                <th style={th}>Category</th>
                <th style={th}>Group</th>
                <th style={th}>Status</th>
                <th style={th}>Assigned</th>
                <th style={{ ...th, textAlign:"center" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r=>(
                <tr key={r.id} style={{ background: sel.has(r.id)?"#fdf5ea":"#fff" }}>
                  <td style={{ ...td, textAlign:"center" }}>
                    <input type="checkbox" checked={sel.has(r.id)} onChange={()=>toggle(r.id)} />
                  </td>
                  <td style={{ ...td, fontWeight:700, color:"var(--brown)", whiteSpace:"nowrap" }}>{r.ticket}</td>
                  <td style={{ ...td, whiteSpace:"nowrap", color:"var(--text-muted)" }}>{fmt(r.submitted)}</td>
                  <td style={td}>{r.name}</td>
                  <td style={td}>{r.company}</td>
                  <td style={{ ...td, whiteSpace:"nowrap" }}>{r.indAS}</td>
                  <td style={td}>{r.group ? <GroupBadge group={r.group} /> : ""}</td>
                  <td style={td}><StatusBadge status={r.status} /></td>
                  <td style={td}>{r.assignedTo || <span style={{ color:"var(--text-muted)" }}>—</span>}</td>
                  <td style={{ ...td, textAlign:"center", whiteSpace:"nowrap" }}>
                    <i title="Edit" className="ti ti-edit" onClick={()=>setEditId(r.id)}
                      style={{ cursor:"pointer", color:"var(--brown)", fontSize:16, marginRight:14 }} aria-hidden="true" />
                    <i title="Delete" className="ti ti-trash" onClick={()=>delOne(r.id, r.ticket)}
                      style={{ cursor:"pointer", color:"var(--warn)", fontSize:16 }} aria-hidden="true" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* pagination */}
      {!loading && rows.length>0 && (
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginTop:14, fontSize:12, color:"var(--text-muted)" }}>
          <span>Page {meta.page} of {meta.pages} · {meta.total} queries</span>
          <div style={{ display:"flex", gap:6 }}>
            <button onClick={()=>goto(meta.page-1)} disabled={meta.page<=1}
              style={{ padding:"6px 12px", border:"1px solid var(--border)", borderRadius:4, background:"#fff",
                cursor:meta.page<=1?"not-allowed":"pointer", opacity:meta.page<=1?.5:1, fontSize:12 }}>Prev</button>
            <button onClick={()=>goto(meta.page+1)} disabled={meta.page>=meta.pages}
              style={{ padding:"6px 12px", border:"1px solid var(--border)", borderRadius:4, background:"#fff",
                cursor:meta.page>=meta.pages?"not-allowed":"pointer", opacity:meta.page>=meta.pages?.5:1, fontSize:12 }}>Next</button>
          </div>
        </div>
      )}

      {editId && (
        <QueryEditModal id={editId} onClose={()=>setEditId(null)}
          onSaved={(msg,type)=>{ show(msg,type); load(); }} />
      )}

      <Toast message={toast.message} type={toast.type} onHide={()=>setToast({ message:"", type:"success" })} />
    </div>
  );
}
