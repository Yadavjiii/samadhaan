/*
 * SAMADHANAM Desk — CAG Help Desk Portal Query Management Portal
 * Developed by CoEFA Hyderabad · Developer: Prateek Yadav, CoEFA Hyderabad
 * Copyright (c) 2026 Comptroller & Auditor General of India / CoEFA Hyderabad.
 * All rights reserved. See COPYRIGHT.txt.
 */
import { useState } from "react";
import api from "../utils/api";
import cagLogo from "../assets/cag-logo.png";
import { Samadhanam, DevCredit } from "../components/ui";
import PublicHelpButton from "../components/PublicHelpButton";

const GOLD = "#c9a227";

const STATUS_COLORS = {
  "Pending":                 { bg:"#fff7ed", fg:"#c2410c", border:"#fdba74" },
  "Meeting Scheduled":       { bg:"#eff6ff", fg:"#1d4ed8", border:"#93c5fd" },
  "Resolved":                { bg:"#f0fdf4", fg:"#15803d", border:"#86efac" },
  "Not Relevant":  { bg:"#f9fafb", fg:"#4b5563", border:"#d1d5db" },
};
function statusStyle(s) {
  return STATUS_COLORS[s] || { bg:"#fef2f2", fg:"#dc2626", border:"#fca5a5" };
}

// Colour per journey event, kept close to the staff-side lifecycle view.
const EVT_COLOR = {
  submitted:"#1d4ed8", group_assigned:"#0891b2", viewed:"#7c3aed", member_assigned:"#0d9488",
  status_changed:"#b45309", escalated:"#dc2626", solution_added:"#15803d", resolved:"#15803d",
  reopen_requested:"#c2410c", reopen_accepted:"#15803d", reopen_rejected:"#dc2626",
};
function fmtWhen(v) {
  if (!v) return "";
  const d = new Date(v);
  return isNaN(d) ? "" : d.toLocaleString("en-IN", { day:"2-digit", month:"short", year:"numeric", hour:"2-digit", minute:"2-digit" });
}

export default function TrackerPage() {
  const [ticket, setTicket] = useState("");
  const [email,  setEmail]  = useState("");
  const [busy,   setBusy]   = useState(false);
  const [error,  setError]  = useState("");
  const [result, setResult] = useState(null);

  // Reopen request UI state
  const [showReopen,  setShowReopen]  = useState(false);
  const [reopenReason,setReopenReason]= useState("");
  const [reopenFiles, setReopenFiles] = useState([]);
  const [reopenBusy,  setReopenBusy]  = useState(false);
  const [reopenMsg,   setReopenMsg]   = useState("");

  async function lookup(t, e) {
    const tk = (t ?? ticket).trim(), em = (e ?? email).trim();
    setError(""); setResult(null); setReopenMsg(""); setShowReopen(false);
    setReopenReason(""); setReopenFiles([]);
    if (!tk || !em) {
      setError("Please enter both your ticket number and the email you used to raise the query.");
      return;
    }
    setBusy(true);
    try {
      const { data } = await api.get("/api/queries/track", { params: { ticket: tk, email: em } });
      setResult(data);
    } catch (err) {
      setError(err?.response?.data?.error ||
        "No matching query found. Please check your ticket number and email, or check the confirmation email sent when you submitted the query.");
    } finally { setBusy(false); }
  }

  async function submitReopen() {
    setReopenMsg("");
    if (!reopenReason.trim()) { setReopenMsg("Please enter a reason for reopening."); return; }
    setReopenBusy(true);
    try {
      const fd = new FormData();
      fd.append("email", email.trim());
      fd.append("reason", reopenReason.trim());
      reopenFiles.forEach(f => fd.append("documents", f));
      await api.post(`/api/queries/${encodeURIComponent(ticket.trim())}/reopen`, fd,
        { headers: { "Content-Type": "multipart/form-data" } });
      // Refresh so the tracker now reflects the "under review" state.
      await lookup(ticket, email);
    } catch (err) {
      setReopenMsg(err?.response?.data?.error || "Could not submit your reopen request. Please try again.");
      setReopenBusy(false);
    }
  }

  const inputSt = {
    width:"100%", padding:"11px 14px", fontSize:14, color:"var(--text)",
    background:"#fff", borderRadius:6, fontFamily:"inherit", outline:"none",
    border:"1.5px solid var(--cream-dark)", transition:"border-color .15s, box-shadow .15s",
  };

  const GovBand = () => (
    <>
      <div style={{ background:"var(--cream)", borderBottom:"4px solid var(--brown)",
        padding:"10px 20px", display:"flex", alignItems:"center", gap:14 }}>
        <img src={cagLogo} alt="Comptroller & Auditor General of India" style={{ height:52, width:52, objectFit:"contain" }} />
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ fontSize:12, fontWeight:700, color:"var(--brown)" }}>भारत के नियंत्रक एवं महालेखापरीक्षक</div>
          <div style={{ fontSize:14, fontWeight:700, color:"var(--text)" }}>Comptroller &amp; Auditor General of India</div>
        </div>
        <div style={{ textAlign:"right" }}>
          <Samadhanam size={18} />
          <div style={{ fontSize:9, color:"var(--brown-light)", marginTop:3 }}>CAG Help Desk Portal · Query Portal</div>
        </div>
      </div>
      <div style={{ background:"var(--brown)", padding:"7px 20px", display:"flex", justifyContent:"flex-end", alignItems:"center", gap:10 }}>
        <PublicHelpButton variant="bar" />
        <a href="/lms" target="_blank" rel="noopener noreferrer"
          style={{ display:"inline-flex", alignItems:"center", gap:5,
            padding:"5px 14px", borderRadius:4, background:"rgba(255,255,255,.15)",
            border:"1px solid rgba(255,255,255,.3)", color:"#fff",
            fontSize:11, fontWeight:700, textDecoration:"none", letterSpacing:.3 }}>
          <i className="ti ti-books" aria-hidden="true" style={{ fontSize:13 }} />
          Knowledge Corner
        </a>
        <a href="/submit"
          style={{ display:"inline-flex", alignItems:"center", gap:5,
            padding:"5px 14px", borderRadius:4, background:"rgba(255,255,255,.15)",
            border:"1px solid rgba(255,255,255,.3)", color:"#fff",
            fontSize:11, fontWeight:700, textDecoration:"none", letterSpacing:.3 }}>
          <i className="ti ti-file-text" aria-hidden="true" style={{ fontSize:13 }} />
          Raise a Query
        </a>
      </div>
    </>
  );

  const Foot = () => (
    <>
      <div style={{ background:"var(--cream-mid)", borderTop:"1px solid var(--cream-dark)", padding:"7px 20px" }}>
        <DevCredit />
      </div>
      <div style={{ background:"var(--brown-dark)", padding:"9px 20px", textAlign:"center" }}>
        <span style={{ fontSize:10, color:"rgba(255,255,255,.45)" }}>
          © {new Date().getFullYear()} Comptroller &amp; Auditor General of India. All rights reserved.
        </span>
      </div>
    </>
  );

  return (
    <div style={{ minHeight:"100vh", background:"var(--bg)", display:"flex", flexDirection:"column" }}>
      <GovBand />
      <div style={{ flex:1, display:"flex", justifyContent:"center", padding:"32px 20px" }}>
        <div style={{ width:"100%", maxWidth:520, background:"#fff", border:"1px solid var(--border)",
          borderRadius:10, overflow:"hidden", boxShadow:"var(--shadow)", height:"fit-content" }}>

          <div style={{ background:"var(--brown)", padding:"18px 24px" }}>
            <div style={{ fontSize:16, fontWeight:800, color:"#fff", display:"flex", alignItems:"center", gap:8 }}>
              <i className="ti ti-search" aria-hidden="true" />
              Track Your Query
            </div>
            <div style={{ fontSize:11.5, color:"rgba(255,255,255,.6)", marginTop:3 }}>
              Enter your ticket number and email to check the current status.
            </div>
          </div>

          <div style={{ padding:"24px 28px" }}>
            {error && (
              <div style={{ background:"#fdecea", border:"1px solid #f5c6cb", color:"#a12622",
                padding:"10px 14px", borderRadius:8, marginBottom:16, fontSize:13, display:"flex", alignItems:"flex-start", gap:8 }}>
                <i className="ti ti-alert-circle" style={{ marginTop:1 }} aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {!result ? (
              <>
                <div style={{ marginBottom:16 }}>
                  <label style={{ display:"block", fontSize:13, fontWeight:700, color:"var(--text-mid)", marginBottom:5 }}>
                    Ticket Number
                  </label>
                  <input value={ticket} onChange={e => setTicket(e.target.value)}
                    onKeyDown={e => e.key==="Enter" && lookup()}
                    placeholder="e.g. SAMADHANAM/G1/2026/001" style={inputSt}
                    onFocus={e => e.target.style.borderColor="var(--brown)"}
                    onBlur={e => e.target.style.borderColor="var(--cream-dark)"} />
                </div>
                <div style={{ marginBottom:20 }}>
                  <label style={{ display:"block", fontSize:13, fontWeight:700, color:"var(--text-mid)", marginBottom:5 }}>
                    Email Used to Raise the Query
                  </label>
                  <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                    onKeyDown={e => e.key==="Enter" && lookup()}
                    placeholder="you@cag.gov.in" style={inputSt}
                    onFocus={e => e.target.style.borderColor="var(--brown)"}
                    onBlur={e => e.target.style.borderColor="var(--cream-dark)"} />
                </div>
                <button onClick={() => lookup()} disabled={busy} style={{
                  width:"100%", padding:"12px", background:"var(--brown)", color:"#fff", border:"none",
                  borderRadius:8, fontSize:14, fontWeight:700, letterSpacing:.4, cursor:"pointer", fontFamily:"inherit",
                  opacity: busy ? .7 : 1,
                }}>
                  {busy ? "Checking…" : "Check Status"}
                </button>
                <div style={{ marginTop:14, fontSize:11.5, color:"var(--text-muted)", lineHeight:1.6 }}>
                  <i className="ti ti-info-circle" style={{ marginRight:5 }} aria-hidden="true" />
                  Don't have your ticket number? Check the confirmation email sent to you when the query was submitted.
                </div>
              </>
            ) : (
              <div>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 }}>
                  <div style={{ fontSize:13, fontWeight:700, color:"var(--text-mid)" }}>
                    Ticket <span style={{ color:"var(--brown)" }}>{result.ticket_number}</span>
                  </div>
                  <span style={{
                    padding:"5px 12px", borderRadius:20, fontSize:11.5, fontWeight:700,
                    background: statusStyle(result.status).bg, color: statusStyle(result.status).fg,
                    border:`1px solid ${statusStyle(result.status).border}`,
                  }}>
                    {result.status}
                  </span>
                </div>

                <div style={{ display:"flex", flexDirection:"column", gap:10, marginBottom:18 }}>
                  <Row label="Group / Category" value={result.ind_as || "—"} />
                  <Row label="Currently With" value={result.group_name || "—"} />
                  <Row label="Submitted On" value={result.submitted_at ? new Date(result.submitted_at).toLocaleString("en-IN") : "—"} />
                  {result.status === "Meeting Scheduled" && (
                    <>
                      <Row label="Meeting Date" value={result.meeting_date || "—"} />
                      <Row label="Meeting Time" value={result.meeting_time_slot || "—"} />
                    </>
                  )}
                  {result.status === "Resolved" && (
                    <Row label="Resolved On" value={result.resolved_on || "—"} />
                  )}
                </div>

                {/* Final Solution (only when Resolved) */}
                {result.status === "Resolved" && (
                  result.final_solution ? (
                    <div style={{ background:"#f0fdf4", border:"1px solid #86efac", borderRadius:8,
                      padding:"14px 16px", marginBottom:16 }}>
                      <div style={{ fontSize:11, fontWeight:800, color:"#166534", textTransform:"uppercase",
                        letterSpacing:.6, marginBottom:8, display:"flex", alignItems:"center", gap:6 }}>
                        <i className="ti ti-circle-check" aria-hidden="true" /> Final Solution
                      </div>
                      <div style={{ fontSize:13.5, color:"#14532d", lineHeight:1.7, whiteSpace:"pre-wrap" }}>
                        {result.final_solution}
                      </div>
                      {Array.isArray(result.solution_documents) && result.solution_documents.length > 0 && (
                        <div style={{ marginTop:12, borderTop:"1px solid #bbf7d0", paddingTop:10 }}>
                          <div style={{ fontSize:11, fontWeight:700, color:"#166534", marginBottom:6 }}>
                            Resolution document{result.solution_documents.length > 1 ? "s" : ""}
                          </div>
                          <div style={{ display:"flex", flexWrap:"wrap", gap:8 }}>
                            {result.solution_documents.map((d,idx)=>(
                              <a key={idx} href={d.path} target="_blank" rel="noopener noreferrer"
                                style={{ display:"inline-flex", alignItems:"center", gap:6, fontSize:12.5, fontWeight:600,
                                  textDecoration:"none", color:"#166534", background:"#fff",
                                  border:"1px solid #86efac", borderRadius:6, padding:"7px 12px" }}>
                                <i className="ti ti-download" style={{ fontSize:14 }} aria-hidden="true" />
                                {d.name}
                              </a>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div style={{ background:"#f0fdf4", border:"1px solid #86efac", borderRadius:8,
                      padding:"12px 14px", fontSize:12.5, color:"#166534", marginBottom:16 }}>
                      <i className="ti ti-circle-check" style={{ marginRight:6 }} aria-hidden="true" />
                      Your query has been resolved. Full resolution details were sent to your registered email.
                      {Array.isArray(result.solution_documents) && result.solution_documents.length > 0 && (
                        <div style={{ display:"flex", flexWrap:"wrap", gap:8, marginTop:10 }}>
                          {result.solution_documents.map((d,idx)=>(
                            <a key={idx} href={d.path} target="_blank" rel="noopener noreferrer"
                              style={{ display:"inline-flex", alignItems:"center", gap:6, fontSize:12.5, fontWeight:600,
                                textDecoration:"none", color:"#166534", background:"#fff",
                                border:"1px solid #86efac", borderRadius:6, padding:"7px 12px" }}>
                              <i className="ti ti-download" style={{ fontSize:14 }} aria-hidden="true" />
                              {d.name}
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                )}

                {/* Query Journey */}
                {Array.isArray(result.timeline) && result.timeline.length > 0 && (
                  <div style={{ marginBottom:18 }}>
                    <div style={{ fontSize:11, fontWeight:800, color:"var(--brown)", textTransform:"uppercase",
                      letterSpacing:.8, marginBottom:12, borderBottom:"1px solid var(--cream-dark)", paddingBottom:6 }}>
                      Query Journey
                    </div>
                    <div style={{ position:"relative", paddingLeft:6 }}>
                      <div style={{ position:"absolute", left:11, top:4, bottom:6, width:2, background:"var(--cream-dark)" }} />
                      {result.timeline.map((e, i) => {
                        const c = EVT_COLOR[e.event_type] || "#94a3b8";
                        return (
                          <div key={i} style={{ position:"relative", paddingLeft:28, marginBottom:14 }}>
                            <div style={{ position:"absolute", left:5, top:2, width:12, height:12, borderRadius:"50%",
                              background:"#fff", border:`3px solid ${c}` }} />
                            <div style={{ fontSize:13, fontWeight:700, color:"var(--text)" }}>
                              {e.event_label || e.event_type}
                            </div>
                            {(e.from_value || e.to_value) && (
                              <div style={{ fontSize:12, color:"var(--text-muted)", marginTop:1 }}>
                                {e.from_value ? `${e.from_value} → ` : ""}<span style={{ color:c, fontWeight:600 }}>{e.to_value}</span>
                              </div>
                            )}
                            <div style={{ fontSize:11, color:"var(--text-muted)", marginTop:2 }}>
                              {e.actor_name ? `${e.actor_name} · ` : ""}{fmtWhen(e.event_at)}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Reopen: request under review */}
                {result.reopen_pending && (
                  <div style={{ background:"#fff7ed", border:"1px solid #fdba74", borderRadius:8,
                    padding:"12px 14px", fontSize:12.5, color:"#9a3412", marginBottom:16 }}>
                    <i className="ti ti-clock-hour-4" style={{ marginRight:6 }} aria-hidden="true" />
                    Your request to reopen this query has been received and is under review by the team. You will be
                    notified by email once a decision is taken.
                  </div>
                )}

                {/* Reopen: previous request was rejected */}
                {!result.reopen_pending && result.reopen_request?.status === "rejected" && (
                  <div style={{ background:"#fef2f2", border:"1px solid #fca5a5", borderRadius:8,
                    padding:"12px 14px", fontSize:12.5, color:"#991b1b", marginBottom:16 }}>
                    <div style={{ fontWeight:700, marginBottom:4 }}>
                      <i className="ti ti-circle-x" style={{ marginRight:6 }} aria-hidden="true" />
                      Your earlier reopen request was not accepted.
                    </div>
                    {result.reopen_request.decisionReason && (
                      <div style={{ whiteSpace:"pre-wrap" }}><strong>Reason:</strong> {result.reopen_request.decisionReason}</div>
                    )}
                  </div>
                )}

                {/* Reopen: request form / trigger */}
                {result.can_request_reopen && (
                  <div style={{ marginBottom:16 }}>
                    {!showReopen ? (
                      <button onClick={() => { setShowReopen(true); setReopenMsg(""); }} style={{
                        width:"100%", padding:"11px", background:"#fff", color:"var(--brown)",
                        border:`1.5px solid ${GOLD}`, borderRadius:8, fontSize:13, fontWeight:700,
                        cursor:"pointer", fontFamily:"inherit", display:"flex", alignItems:"center", justifyContent:"center", gap:6,
                      }}>
                        <i className="ti ti-refresh" aria-hidden="true" /> Request to Reopen this Query
                      </button>
                    ) : (
                      <div style={{ background:"#fffdf5", border:`1px solid ${GOLD}`, borderRadius:8, padding:"14px 16px" }}>
                        <div style={{ fontSize:12.5, fontWeight:700, color:"var(--brown)", marginBottom:8 }}>
                          Request to Reopen
                        </div>
                        {reopenMsg && (
                          <div style={{ background:"#fdecea", border:"1px solid #f5c6cb", color:"#a12622",
                            padding:"8px 12px", borderRadius:6, marginBottom:10, fontSize:12.5 }}>
                            {reopenMsg}
                          </div>
                        )}
                        <label style={{ display:"block", fontSize:12, fontWeight:600, color:"var(--text-mid)", marginBottom:5 }}>
                          Reason for reopening <span style={{ color:"#dc2626" }}>*</span>
                        </label>
                        <textarea value={reopenReason} onChange={e => setReopenReason(e.target.value)} rows={4}
                          placeholder="Explain why this query should be reopened…"
                          style={{ ...inputSt, resize:"vertical", marginBottom:10 }} />
                        <label style={{ display:"block", fontSize:12, fontWeight:600, color:"var(--text-mid)", marginBottom:5 }}>
                          Attach documents (optional, up to 5)
                        </label>
                        <input type="file" multiple
                          onChange={e => setReopenFiles(Array.from(e.target.files || []).slice(0, 5))}
                          style={{ fontSize:12, marginBottom:6, width:"100%" }} />
                        {reopenFiles.length > 0 && (
                          <div style={{ fontSize:11.5, color:"var(--text-muted)", marginBottom:10 }}>
                            {reopenFiles.length} file(s) selected: {reopenFiles.map(f => f.name).join(", ")}
                          </div>
                        )}
                        <div style={{ display:"flex", gap:8, marginTop:6 }}>
                          <button onClick={submitReopen} disabled={reopenBusy} style={{
                            flex:1, padding:"10px", background:"var(--brown)", color:"#fff", border:"none",
                            borderRadius:8, fontSize:13, fontWeight:700, cursor:"pointer", fontFamily:"inherit",
                            opacity: reopenBusy ? .7 : 1,
                          }}>
                            {reopenBusy ? "Submitting…" : "Submit Reopen Request"}
                          </button>
                          <button onClick={() => { setShowReopen(false); setReopenReason(""); setReopenFiles([]); setReopenMsg(""); }}
                            disabled={reopenBusy} style={{
                              padding:"10px 16px", background:"var(--cream)", color:"var(--brown)",
                              border:"1px solid var(--cream-dark)", borderRadius:8, fontSize:13, fontWeight:700,
                              cursor:"pointer", fontFamily:"inherit",
                            }}>
                            Cancel
                          </button>
                        </div>
                        <div style={{ marginTop:10, fontSize:11, color:"var(--text-muted)", lineHeight:1.5 }}>
                          Executable and script files cannot be attached for security reasons.
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <button onClick={() => { setResult(null); setTicket(""); setEmail(""); setShowReopen(false); setReopenReason(""); setReopenFiles([]); setReopenMsg(""); }} style={{
                  width:"100%", padding:"10px", background:"var(--cream)", color:"var(--brown)",
                  border:"1px solid var(--cream-dark)", borderRadius:8, fontSize:13, fontWeight:700,
                  cursor:"pointer", fontFamily:"inherit",
                }}>
                  Check Another Ticket
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      <Foot />
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div style={{ display:"flex", justifyContent:"space-between", fontSize:13,
      padding:"9px 0", borderBottom:"1px solid var(--cream-mid)" }}>
      <span style={{ color:"var(--text-muted)", fontWeight:600 }}>{label}</span>
      <span style={{ color:"var(--text)", fontWeight:600, textAlign:"right" }}>{value}</span>
    </div>
  );
}
