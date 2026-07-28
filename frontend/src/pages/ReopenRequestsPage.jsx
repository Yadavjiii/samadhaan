/*
 * SAMADHANAM Desk — CAG Help Desk Portal Query Management Portal
 * Developed by CoEFA Hyderabad · Developer: Prateek Yadav, CoEFA Hyderabad
 * Copyright (c) 2026 Comptroller & Auditor General of India / CoEFA Hyderabad.
 * All rights reserved. See COPYRIGHT.txt.
 */
import { useState, useEffect } from "react";
import { StatusBadge, Toast, EmptyState } from "../components/ui";
import TicketModal from "../components/tickets/TicketModal";
import api from "../utils/api";

const ACCENT = "#7c3aed"; // violet — matches the "Reopened" styling in the tickets list

export default function ReopenRequestsPage({ onCountsUpdate }) {
  const [items,    setItems]    = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [selected, setSelected] = useState(null);
  const [members,  setMembers]  = useState([]);
  const [toast,    setToast]    = useState(null);
  const [search,   setSearch]   = useState("");
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [busyId,   setBusyId]   = useState(null);

  async function load() {
    setLoading(true);
    try {
      const res = await api.get("/api/tickets/reopen-requests");
      setItems(res.data || []);
      onCountsUpdate?.({ reopenRequests: (res.data || []).length });
    } catch { setItems([]); }
    finally { setLoading(false); setRejectingId(null); setRejectReason(""); }
  }

  useEffect(() => { load(); }, []);

  function showToast(msg, type="success") {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  }

  async function openTicket(t) {
    setSelected(t);
    try {
      const res = await api.get(`/api/tickets/members/${t.group}`);
      setMembers(res.data || []);
    } catch { setMembers([]); }
  }

  async function accept(reqId, ticketId) {
    setBusyId(reqId);
    try {
      await api.put(`/api/tickets/${ticketId}/reopen-requests/${reqId}/accept`);
      showToast("Reopen request accepted. The query is back in My Tickets as Pending and the querist has been notified.","success");
      await load();
    } catch (err) {
      showToast(err.response?.data?.error || "Could not accept the request","error");
    } finally { setBusyId(null); }
  }

  async function reject(reqId, ticketId) {
    if (!rejectReason.trim()) { showToast("Please enter a reason for rejecting the request","error"); return; }
    setBusyId(reqId);
    try {
      await api.put(`/api/tickets/${ticketId}/reopen-requests/${reqId}/reject`, { reason: rejectReason.trim() });
      showToast("Reopen request rejected. The querist has been notified with your reason.","success");
      await load();
    } catch (err) {
      showToast(err.response?.data?.error || "Could not reject the request","error");
    } finally { setBusyId(null); }
  }

  const filtered = items.filter(it => {
    const t = it.ticket || {};
    const s = search.toLowerCase();
    return !search ||
      t.ticket?.toLowerCase().includes(s) ||
      t.name?.toLowerCase().includes(s) ||
      t.indAS?.toLowerCase().includes(s) ||
      it.requestedByEmail?.toLowerCase().includes(s) ||
      it.reason?.toLowerCase().includes(s);
  });

  const inputSt = { padding:"7px 11px", border:"1px solid var(--cream-dark)", borderRadius:4,
    fontFamily:"inherit", fontSize:12, color:"var(--text)", background:"#fff", outline:"none" };

  return (
    <div style={{ flex:1, display:"flex", flexDirection:"column", overflow:"hidden" }}>
      {toast && <Toast message={toast.msg} type={toast.type} onClose={()=>setToast(null)} />}

      <div style={{ padding:"16px 24px 12px", borderBottom:"1px solid var(--cream-dark)", background:"#fff", flexShrink:0 }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", flexWrap:"wrap", gap:10 }}>
          <div>
            <div style={{ fontSize:15, fontWeight:700, color:ACCENT, display:"flex", alignItems:"center", gap:8 }}>
              <i className="ti ti-refresh-alert" style={{ fontSize:18 }} aria-hidden="true" />
              Reopen Requests
            </div>
            <div style={{ fontSize:11, color:"var(--text-muted)", marginTop:2 }}>
              Requests from querists to reopen a closed query. You only see requests for queries your group resolved.
              Accepting reopens the query into My Tickets as Pending; rejecting keeps it closed and notifies the querist.
            </div>
          </div>
          <button onClick={load} style={{ padding:"7px 16px", borderRadius:4, border:"1px solid var(--cream-dark)",
            background:"#fff", color:"var(--brown)", fontSize:12, cursor:"pointer", display:"flex", alignItems:"center", gap:6 }}>
            <i className="ti ti-refresh" style={{ fontSize:13 }} aria-hidden="true" /> Refresh
          </button>
        </div>

        <div style={{ display:"flex", gap:10, marginTop:12, flexWrap:"wrap", alignItems:"center" }}>
          <input type="text" placeholder="Search ticket, name, email, reason..."
            value={search} onChange={e=>setSearch(e.target.value)}
            style={{ ...inputSt, minWidth:280 }} />
          <div style={{ fontSize:12, color:"var(--text-muted)", marginLeft:"auto" }}>
            {filtered.length} request{filtered.length!==1?"s":""}
          </div>
        </div>
      </div>

      <div style={{ flex:1, overflowY:"auto", padding:"16px 24px" }}>
        {loading ? (
          <div style={{ display:"flex", justifyContent:"center", padding:60, color:"var(--text-muted)" }}>
            <i className="ti ti-loader-2" style={{ fontSize:24, animation:"spin 1s linear infinite" }} aria-hidden="true" />
          </div>
        ) : !filtered.length ? (
          <EmptyState icon="ti-circle-check" message="No reopen requests to action" />
        ) : (
          <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
            {filtered.map(it => {
              const t = it.ticket || {};
              const busy = busyId === it.id;
              return (
                <div key={it.id}
                  style={{ background:"#fff", border:`1px solid ${ACCENT}44`, borderLeft:`4px solid ${ACCENT}`,
                    borderRadius:5, padding:"14px 18px", boxShadow:"0 1px 4px rgba(0,0,0,.06)" }}>

                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:12, flexWrap:"wrap" }}>
                    <div style={{ flex:1, minWidth:240 }}>
                      <div style={{ display:"flex", alignItems:"center", gap:10, flexWrap:"wrap", marginBottom:6 }}>
                        <span style={{ fontSize:13, fontWeight:700, color:"var(--brown)" }}>{t.ticket}</span>
                        <StatusBadge status={t.status} />
                        <span style={{ fontSize:11, color:"#888", padding:"2px 8px", borderRadius:3,
                          background:"var(--cream)", border:"1px solid var(--cream-dark)" }}>{t.indAS || "—"}</span>
                        <span style={{ fontSize:11, color:"#888" }}>Resolved by: <strong style={{ color:"var(--text)" }}>{it.resolverGroup || t.group || "—"}</strong></span>
                      </div>

                      <div style={{ fontSize:13, fontWeight:600, color:"var(--text)", marginBottom:2 }}>{t.name}</div>
                      <div style={{ fontSize:11, color:"var(--text-muted)", marginBottom:6 }}>
                        Requested by {it.requestedByName || "Querist"}
                        {it.requestedByEmail ? ` (${it.requestedByEmail})` : ""}
                        {it.createdAt ? ` · ${new Date(it.createdAt).toLocaleString("en-IN")}` : ""}
                      </div>

                      <div style={{ background:`${ACCENT}0d`, border:`1px solid ${ACCENT}33`, borderRadius:4,
                        padding:"8px 12px", marginBottom:8 }}>
                        <span style={{ fontSize:10, fontWeight:700, color:ACCENT, textTransform:"uppercase", letterSpacing:.5 }}>Reason: </span>
                        <span style={{ fontSize:12.5, color:"var(--text)", whiteSpace:"pre-wrap" }}>{it.reason || "(no reason provided)"}</span>
                      </div>

                      {it.documents?.length > 0 && (
                        <div style={{ marginBottom:4 }}>
                          <div style={{ fontSize:10, fontWeight:700, color:"var(--text-muted)", marginBottom:4 }}>Attachments</div>
                          <div style={{ display:"flex", flexWrap:"wrap", gap:8 }}>
                            {it.documents.map((d, i) => (
                              <a key={i} href={`${import.meta.env.VITE_API_URL || ""}${d}`} target="_blank" rel="noopener noreferrer"
                                style={{ display:"inline-flex", alignItems:"center", gap:5, padding:"5px 10px",
                                  background:"var(--cream)", border:"1px solid var(--cream-dark)", borderRadius:4,
                                  fontSize:11.5, color:"var(--brown)", textDecoration:"none", fontWeight:600 }}>
                                <i className="ti ti-paperclip" aria-hidden="true" /> {d.split("/").pop().replace(/^\d+_/, "")}
                              </a>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:6, flexShrink:0 }}>
                      <button onClick={()=>openTicket(t)} style={{ padding:"5px 12px", borderRadius:4,
                        border:"1px solid var(--cream-dark)", background:"#fff", color:"var(--brown)", fontSize:11,
                        cursor:"pointer", display:"flex", alignItems:"center", gap:5 }}>
                        <i className="ti ti-external-link" style={{ fontSize:12 }} aria-hidden="true" /> Open full query
                      </button>
                    </div>
                  </div>

                  {/* Action bar */}
                  <div style={{ marginTop:12, paddingTop:12, borderTop:"1px solid var(--cream-mid)" }}>
                    {rejectingId === it.id ? (
                      <div>
                        <textarea value={rejectReason} onChange={e=>setRejectReason(e.target.value)} rows={3}
                          placeholder="Reason for rejecting (this will be emailed to the querist)…"
                          style={{ width:"100%", padding:"9px 11px", fontSize:13, borderRadius:6, fontFamily:"inherit",
                            border:"1.5px solid var(--cream-dark)", outline:"none", resize:"vertical", marginBottom:8, boxSizing:"border-box" }} />
                        <div style={{ display:"flex", gap:8 }}>
                          <button onClick={()=>reject(it.id, t.id)} disabled={busy} style={{
                            padding:"8px 16px", background:"#c62828", color:"#fff", border:"none", borderRadius:6,
                            fontSize:12.5, fontWeight:700, cursor:"pointer", opacity: busy ? .7 : 1 }}>
                            Confirm Reject
                          </button>
                          <button onClick={()=>{ setRejectingId(null); setRejectReason(""); }} disabled={busy} style={{
                            padding:"8px 16px", background:"var(--cream)", color:"var(--brown)", border:"1px solid var(--cream-dark)",
                            borderRadius:6, fontSize:12.5, fontWeight:700, cursor:"pointer" }}>
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div style={{ display:"flex", gap:8 }}>
                        <button onClick={()=>accept(it.id, t.id)} disabled={busy} style={{
                          padding:"8px 18px", background:"#2e7d32", color:"#fff", border:"none", borderRadius:6,
                          fontSize:12.5, fontWeight:700, cursor:"pointer", opacity: busy ? .7 : 1,
                          display:"flex", alignItems:"center", gap:5 }}>
                          <i className="ti ti-check" aria-hidden="true" /> Accept &amp; Reopen
                        </button>
                        <button onClick={()=>{ setRejectingId(it.id); setRejectReason(""); }} disabled={busy} style={{
                          padding:"8px 18px", background:"#fff", color:"#c62828", border:"1.5px solid #f5c6cb", borderRadius:6,
                          fontSize:12.5, fontWeight:700, cursor:"pointer", display:"flex", alignItems:"center", gap:5 }}>
                          <i className="ti ti-x" aria-hidden="true" /> Reject
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {selected && (
        <TicketModal
          ticket={selected}
          members={members}
          onClose={()=>setSelected(null)}
          onSaved={(msg,type)=>{ showToast(msg,type); if(type==="success"){ setSelected(null); load(); } }}
        />
      )}
    </div>
  );
}
