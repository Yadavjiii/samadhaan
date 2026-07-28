import { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { StatusBadge } from "../ui";
import CommentsSection from "./CommentsSection";
import api from "../../utils/api";
import { useGroups } from "../../utils/useGroups";

const TIME_SLOTS = [
  "09:00 AM – 09:30 AM","09:30 AM – 10:00 AM","10:00 AM – 10:30 AM",
  "10:30 AM – 11:00 AM","11:00 AM – 11:30 AM","11:30 AM – 12:00 PM",
  "12:00 PM – 12:30 PM","12:30 PM – 01:00 PM","01:00 PM – 01:30 PM",
  "01:30 PM – 02:00 PM","02:00 PM – 02:30 PM","02:30 PM – 03:00 PM",
  "03:00 PM – 03:30 PM","03:30 PM – 04:00 PM","04:00 PM – 04:30 PM",
  "04:30 PM – 05:00 PM","05:00 PM – 05:30 PM","05:30 PM – 06:00 PM",
];

function getAvailableSlots(dateStr) {
  if (!dateStr) return TIME_SLOTS;
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,"0")}-${String(today.getDate()).padStart(2,"0")}`;
  if (dateStr !== todayStr) return TIME_SLOTS;
  return TIME_SLOTS.filter(slot => {
    const startPart = slot.split("–")[0].trim();
    const match = startPart.match(/(\d+):(\d+)\s(AM|PM)/);
    if (!match) return true;
    let h = parseInt(match[1]), m = parseInt(match[2]);
    if (match[3] === "PM" && h !== 12) h += 12;
    if (match[3] === "AM" && h === 12) h = 0;
    const slotTime = new Date(); slotTime.setHours(h, m, 0, 0);
    return slotTime > today;
  });
}

function calcWorkingDays(raisedDateStr) {
  if (!raisedDateStr) return "—";
  try {
    const [d, m, y] = raisedDateStr.split("-");
    const start = new Date(y, m-1, d); start.setHours(0,0,0,0);
    const end   = new Date();           end.setHours(0,0,0,0);
    let days = 0, cur = new Date(start);
    cur.setDate(cur.getDate()+1);
    while (cur <= end) { const dw = cur.getDay(); if (dw !== 0 && dw !== 6) days++; cur.setDate(cur.getDate()+1); }
    return Math.max(1, days);
  } catch { return "—"; }
}

// "Assign to Group" targets (the orange reassign box) now come from the live
// groups list (Manage -> Groups), filtered by the ticket's current group below.

export default function TicketModal({ ticket, members, onClose, onSaved }) {
  const { isAdmin, isCoefa, isHQ, isMSME, role, viewAllTickets, isEscalationTeam,
    editAllTickets, username, user, group: myGroup } = useAuth();
  const ALL_ASSIGNABLE_GROUPS = useGroups({ onlyKind: "querist" });
  const canReassignRole = isAdmin || viewAllTickets;
  const isMember    = role === "member";

  // Escalation targets are fetched live (members -> Higher Officials; Higher Officials ->
  // other officials + DGs). Adding a login in Manage makes it appear here automatically.
  const [targets, setTargets] = useState({ officials: [], dgs: [] });

  const [reassignGrp,      setReassignGrp]      = useState("");
  const [assignmentReason, setAssignmentReason]  = useState("");
  const [reassigning,      setReassigning]       = useState(false);
  const [remarks,          setRemarks]           = useState("");
  const [status,           setStatus]            = useState("Pending");
  const [assignedTo,       setAssignedTo]        = useState("");
  const [meetingDate,      setMeetingDate]       = useState("");
  const [meetingSlot,      setMeetingSlot]       = useState("");
  const [discussionBox,    setDiscussionBox]     = useState("");
  const [finalSolution,    setFinalSolution]     = useState("");
  const [solutionFiles,    setSolutionFiles]     = useState([]);   // Final Solution documents to attach
  const [escalateToGroup,  setEscalateToGroup]   = useState("");   // target group name
  const [escalateToLabel,  setEscalateToLabel]   = useState("");   // target display label
  const [escalationReason, setEscalationReason]  = useState("");
  const [saving,           setSaving]            = useState(false);
  const [reopening,        setReopening]         = useState(false);
  const [reopenReason,     setReopenReason]      = useState("");
  const [showReopenBox,    setShowReopenBox]      = useState(false);
  const [timelineData,     setTimelineData]      = useState([]);
  const [showTimeline,     setShowTimeline]      = useState(false);
  const [tlLoading,        setTlLoading]         = useState(false);
  const [reopenReqs,       setReopenReqs]        = useState([]);
  const [rejectingId,      setRejectingId]       = useState(null);
  const [rejectReason,     setRejectReason]      = useState("");
  const [rrBusy,           setRrBusy]            = useState(false);

  useEffect(() => {
    if (!ticket) return;
    setRemarks(ticket.remarks || "");
    setStatus(ticket.status   || "Pending");
    setAssignedTo(ticket.assignedTo || "");
    setDiscussionBox(ticket.discussionBox || "");
    setFinalSolution(ticket.finalSolution || "");
    setSolutionFiles([]);
    setEscalateToGroup("");
    setEscalateToLabel("");
    setEscalationReason(ticket.escalationReason || "");
    setAssignmentReason("");
    setReassignGrp("");
    api.get("/api/tickets/escalation-targets")
      .then(r => setTargets(r.data || { officials: [], dgs: [] }))
      .catch(() => setTargets({ officials: [], dgs: [] }));
    if (ticket.meetingDate) {
      const p = ticket.meetingDate.split("-");
      setMeetingDate(p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : "");
    } else {
      const today = new Date();
      setMeetingDate(`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,"0")}-${String(today.getDate()).padStart(2,"0")}`);
    }
    setMeetingSlot(ticket.meetingSlot || "");
    api.post(`/api/tickets/${ticket.id}/viewed`).catch(()=>{});
    loadReopenReqs();
  }, [ticket]);

  async function loadReopenReqs() {
    try {
      const res = await api.get(`/api/tickets/${ticket.id}/reopen-requests`);
      setReopenReqs(res.data || []);
    } catch { setReopenReqs([]); }
    setRejectingId(null); setRejectReason("");
  }

  async function acceptReopen(reqId) {
    setRrBusy(true);
    try {
      await api.put(`/api/tickets/${ticket.id}/reopen-requests/${reqId}/accept`);
      onSaved("Reopen request accepted. The query has been reopened and the querist notified.","success");
    } catch (err) {
      onSaved(err.response?.data?.error || "Could not accept the request","error");
    } finally { setRrBusy(false); }
  }

  async function rejectReopen(reqId) {
    if (!rejectReason.trim()) { onSaved("Please enter a reason for rejecting the request","error"); return; }
    setRrBusy(true);
    try {
      await api.put(`/api/tickets/${ticket.id}/reopen-requests/${reqId}/reject`, { reason: rejectReason.trim() });
      onSaved("Reopen request rejected. The querist has been notified with your reason.","success");
    } catch (err) {
      onSaved(err.response?.data?.error || "Could not reject the request","error");
    } finally { setRrBusy(false); }
  }

  async function loadTimeline() {
    setTlLoading(true);
    try {
      const res = await api.get(`/api/tickets/${ticket.id}/timeline`);
      setTimelineData(res.data || []); setShowTimeline(true);
    } catch { setTimelineData([]); setShowTimeline(true); }
    finally { setTlLoading(false); }
  }

  if (!ticket) return null;

  // Who can ACT on this ticket (mirrors backend canActOnTicket):
  //   "Edit all tickets" roles -> any ticket they can view
  //   Group Official           -> tickets in their own group
  //   Higher Official / DG     -> tickets escalated to THEIR group (shared by the group)
  const escalatedToMyGroup = !!(ticket.escalatedToGroup && myGroup && ticket.escalatedToGroup === myGroup);
  const canAct = editAllTickets ? true
    : isMember ? (ticket.group === myGroup)
    : escalatedToMyGroup;
  const canReassign = canReassignRole && canAct;
  const viewOnlyNotice = !canAct && !isMember; // escalation-tier viewing a ticket that isn't theirs

  const isResolved  = ticket.status === "Resolved" || ticket.status === "Not Relevant";
  // A non-reassign-capable user is frozen when the ticket is escalated away from their group
  const isEscalated = (ticket.status||"").startsWith("Escalated") && !canReassign;
  const isFrozen    = isResolved || isEscalated || !canAct;
  const showMeeting = status === "Meeting Scheduled";

  async function save() {
    if (status === "Meeting Scheduled" && !meetingSlot) { onSaved("Please select a Meeting Time Slot","error"); return; }
    if (status === "Meeting Scheduled" && !meetingDate)  { onSaved("Please select a Meeting Date","error"); return; }
    // A query cannot be marked Resolved without a Final Solution (it is emailed to the querist).
    if (status === "Resolved" && !finalSolution.trim()) { onSaved("Please enter the Final Solution before marking the query as Resolved","error"); return; }

    const payload = {
      remarks:      isAdmin ? null : remarks,
      assignedTo:   isAdmin ? null : assignedTo,
      meetingDate:  showMeeting ? meetingDate : "",
      meetingSlot:  showMeeting ? meetingSlot : "",
      discussionBox,
      finalSolution,
    };

    if (status === "Escalated") {
      if (!escalateToGroup) { onSaved("Please choose which group to escalate to","error"); return; }
      if (!escalationReason.trim()) { onSaved("Please enter a reason for escalation","error"); return; }
      payload.escalateToGroup = escalateToGroup;       // target group; backend sets the status
      payload.escalationReason = escalationReason;
    } else if (status === "Not Relevant") {
      if (!escalationReason.trim()) { onSaved("Please enter a reason -- it will be emailed to the querist","error"); return; }
      payload.status = "Not Relevant";
      payload.escalationReason = escalationReason;
    } else {
      payload.status = status;
    }

    setSaving(true);
    try {
      if (solutionFiles.length > 0) {
        // Multipart so the Final Solution documents ride along with the update.
        const fd = new FormData();
        Object.entries(payload).forEach(([k, v]) => { if (v !== null && v !== undefined) fd.append(k, v); });
        solutionFiles.forEach(f => fd.append("solutionDocs", f));
        await api.put(`/api/tickets/${ticket.id}`, fd, { headers: { "Content-Type": "multipart/form-data" } });
      } else {
        await api.put(`/api/tickets/${ticket.id}`, payload);
      }
      onSaved("Ticket updated successfully","success");
      onClose();
    } catch (err) {
      onSaved(err.response?.data?.error || "Update failed","error");
    } finally { setSaving(false); }
  }

  async function reassignToGroup() {
    if (!reassignGrp) { onSaved("Please choose a group","error"); return; }
    if (!assignmentReason.trim()) { onSaved("Please enter a reason for assigning to this group","error"); return; }
    setReassigning(true);
    try {
      await api.put(`/api/tickets/${ticket.id}/reassign-group`, { group: reassignGrp, assignmentReason });
      onSaved(`Query assigned to ${reassignGrp}. The group has been notified.`,"success");
      onClose();
    } catch (err) {
      onSaved(err.response?.data?.error || "Reassign failed","error");
    } finally { setReassigning(false); }
  }

  async function reopen() {
    setReopening(true);
    try {
      await api.put(`/api/tickets/${ticket.id}/reopen`, { reopenReason });
      onSaved("Ticket reopened and returned to Pending status.","success");
      onClose();
    } catch (err) {
      onSaved(err.response?.data?.error || "Reopen failed","error");
    } finally { setReopening(false); }
  }

  const inputSt = {
    width:"100%", padding:"8px 10px", border:"1px solid var(--cream-dark)", borderRadius:4,
    fontFamily:"inherit", fontSize:13, color:"var(--text)", background:"#fff", outline:"none", marginBottom:12,
  };

  function Field({ label, value, full }) {
    return (
      <div style={{ gridColumn: full ? "span 2" : "span 1" }}>
        <div style={{ fontSize:10, textTransform:"uppercase", letterSpacing:.8, color:"var(--brown)", marginBottom:3, fontWeight:700 }}>{label}</div>
        <div style={{ fontSize:13, color:"var(--text)" }}>{value || "—"}</div>
      </div>
    );
  }

  const evtColor = {
    submitted:"#1d4ed8", viewed:"#7c3aed", group_assigned:"#0369a1", member_assigned:"#0891b2",
    status_changed:"#92400e", escalated:"#dc2626", discussion_added:"#15803d", solution_added:"#15803d", resolved:"#15803d",
  };

  let statusBarContent = null;
  if (ticket.status === "Resolved") {
    statusBarContent = (
      <div style={{ display:"flex", gap:24, flexWrap:"wrap" }}>
        <div><div style={{ fontSize:10, color:"var(--text-muted)", textTransform:"uppercase", letterSpacing:.8 }}>Resolved On</div>
          <div style={{ fontSize:13, fontWeight:600, color:"var(--success)" }}>{ticket.resolvedOn||"—"}</div></div>
        <div><div style={{ fontSize:10, color:"var(--text-muted)", textTransform:"uppercase", letterSpacing:.8 }}>Resolution Time</div>
          <div style={{ fontSize:13, fontWeight:600, color:"var(--success)" }}>{ticket.resolutionDays ? `${ticket.resolutionDays} working day(s)` : "—"}</div></div>
      </div>
    );
  } else if ((ticket.status||"").startsWith("Escalated")) {
    const escColor = ticket.status.includes("CoEFA") ? "#7c3aed" : ticket.status.includes("PD-MSME") ? "#0369a1" : ticket.status.includes("Higher Officials") ? "#9333ea" : "#dc2626";
    statusBarContent = (
      <div>
        <div style={{ fontSize:13, fontWeight:600, color:escColor }}>
          <i className="ti ti-urgent" aria-hidden="true" /> {ticket.status}
        </div>
        {ticket.escalationReason && (
          <div style={{ marginTop:5, fontSize:12, color:"#666", fontStyle:"italic" }}>
            Reason: {ticket.escalationReason}
          </div>
        )}
      </div>
    );
  } else {
    const openFor = calcWorkingDays(ticket.raisedDate);
    statusBarContent = (
      <div><div style={{ fontSize:10, color:"var(--text-muted)", textTransform:"uppercase", letterSpacing:.8 }}>Open For</div>
        <div style={{ fontSize:13, fontWeight:600, color:"var(--warn)" }}>{openFor} working day(s)</div></div>
    );
  }

  return (
    <div onClick={e => e.target === e.currentTarget && onClose()} style={{
      position:"fixed", inset:0, background:"rgba(28,10,0,.5)",
      backdropFilter:"blur(3px)", zIndex:100,
      display:"flex", alignItems:"flex-start", justifyContent:"center",
      padding:"24px 16px", overflowY:"auto",
    }}>
      <div className="animate-fadeUp" style={{
        background:"var(--cream)", borderRadius:5, width:"100%", maxWidth:860,
        boxShadow:"0 10px 40px rgba(28,10,0,.3)", overflow:"hidden", border:"1px solid var(--border)",
      }}>
        {/* Header */}
        <div style={{ background:"var(--brown)", padding:"14px 22px", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
          <div>
            <div style={{ fontSize:15, fontWeight:700, color:"#fff" }}>{ticket.name}</div>
            <div style={{ fontSize:11, color:"rgba(255,255,255,.55)", marginTop:3, display:"flex", gap:10 }}>
              <span style={{ color:"var(--gold)", fontWeight:600 }}>{ticket.ticket}</span>
              <span>{ticket.group}</span>
              <span>{ticket.indAS}</span>
            </div>
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
            <button onClick={showTimeline ? ()=>setShowTimeline(false) : loadTimeline} disabled={tlLoading}
              style={{ padding:"5px 10px", borderRadius:4, border:"1px solid rgba(255,255,255,.3)",
                background:"rgba(255,255,255,.1)", color:"rgba(255,255,255,.85)", fontSize:11, cursor:"pointer",
                display:"flex", alignItems:"center", gap:5 }}>
              <i className="ti ti-timeline" style={{ fontSize:12 }} aria-hidden="true" />
              {tlLoading ? "Loading..." : showTimeline ? "Hide Timeline" : "Timeline"}
            </button>
            <StatusBadge status={ticket.status} />
            <button onClick={onClose} style={{ background:"rgba(255,255,255,.1)", border:"none",
              color:"rgba(255,255,255,.7)", width:28, height:28, borderRadius:4, cursor:"pointer",
              display:"flex", alignItems:"center", justifyContent:"center" }}>
              <i className="ti ti-x" style={{ fontSize:15 }} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div style={{ padding:22 }}>
          {/* Status bar */}
          <div style={{ background:"var(--cream-mid)", border:"1px solid var(--border)", borderRadius:4, padding:"10px 16px", marginBottom:14 }}>
            {statusBarContent}
          </div>

          {/* Querist reopen requests (only shown to the group that resolved the query) */}
          {reopenReqs.filter(r => r.status === "pending" && r.canAct).map(r => (
            <div key={r.id} style={{ background:"#fff7ed", border:"1px solid #fdba74", borderRadius:6, padding:"14px 16px", marginBottom:14 }}>
              <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:8 }}>
                <i className="ti ti-refresh-alert" style={{ color:"#c2410c", fontSize:16 }} aria-hidden="true" />
                <span style={{ fontSize:12.5, fontWeight:800, color:"#9a3412", textTransform:"uppercase", letterSpacing:.5 }}>
                  Reopen Request from Querist
                </span>
              </div>
              <div style={{ fontSize:12.5, color:"var(--text-mid)", marginBottom:6 }}>
                <strong>{r.requestedByName || "Querist"}</strong>
                {r.requestedByEmail ? ` (${r.requestedByEmail})` : ""} · {r.createdAt ? new Date(r.createdAt).toLocaleString("en-IN") : ""}
              </div>
              <div style={{ background:"#fff", border:"1px solid #fed7aa", borderRadius:4, padding:"10px 12px",
                fontSize:13, color:"var(--text)", lineHeight:1.6, whiteSpace:"pre-wrap", marginBottom:8 }}>
                {r.reason || "(no reason provided)"}
              </div>
              {r.documents?.length > 0 && (
                <div style={{ marginBottom:10 }}>
                  <div style={{ fontSize:11, fontWeight:700, color:"var(--text-muted)", marginBottom:4 }}>Attachments</div>
                  <div style={{ display:"flex", flexWrap:"wrap", gap:8 }}>
                    {r.documents.map((d, i) => (
                      <a key={i} href={`${import.meta.env.VITE_API_URL || ""}${d}`} target="_blank" rel="noopener noreferrer"
                        style={{ display:"inline-flex", alignItems:"center", gap:5, padding:"5px 10px",
                          background:"#fff", border:"1px solid var(--cream-dark)", borderRadius:4,
                          fontSize:11.5, color:"var(--brown)", textDecoration:"none", fontWeight:600 }}>
                        <i className="ti ti-paperclip" aria-hidden="true" /> {d.split("/").pop().replace(/^\d+_/, "")}
                      </a>
                    ))}
                  </div>
                </div>
              )}
              {r.canAct ? (
                rejectingId === r.id ? (
                  <div>
                    <textarea value={rejectReason} onChange={e => setRejectReason(e.target.value)} rows={3}
                      placeholder="Reason for rejecting (this will be emailed to the querist)…"
                      style={{ width:"100%", padding:"9px 11px", fontSize:13, borderRadius:6, fontFamily:"inherit",
                        border:"1.5px solid var(--cream-dark)", outline:"none", resize:"vertical", marginBottom:8 }} />
                    <div style={{ display:"flex", gap:8 }}>
                      <button onClick={() => rejectReopen(r.id)} disabled={rrBusy} style={{
                        padding:"8px 16px", background:"#c62828", color:"#fff", border:"none", borderRadius:6,
                        fontSize:12.5, fontWeight:700, cursor:"pointer", opacity: rrBusy ? .7 : 1 }}>
                        Confirm Reject
                      </button>
                      <button onClick={() => { setRejectingId(null); setRejectReason(""); }} disabled={rrBusy} style={{
                        padding:"8px 16px", background:"var(--cream)", color:"var(--brown)", border:"1px solid var(--cream-dark)",
                        borderRadius:6, fontSize:12.5, fontWeight:700, cursor:"pointer" }}>
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ display:"flex", gap:8 }}>
                    <button onClick={() => acceptReopen(r.id)} disabled={rrBusy} style={{
                      padding:"8px 18px", background:"#2e7d32", color:"#fff", border:"none", borderRadius:6,
                      fontSize:12.5, fontWeight:700, cursor:"pointer", opacity: rrBusy ? .7 : 1,
                      display:"flex", alignItems:"center", gap:5 }}>
                      <i className="ti ti-check" aria-hidden="true" /> Accept &amp; Reopen
                    </button>
                    <button onClick={() => { setRejectingId(r.id); setRejectReason(""); }} disabled={rrBusy} style={{
                      padding:"8px 18px", background:"#fff", color:"#c62828", border:"1.5px solid #f5c6cb", borderRadius:6,
                      fontSize:12.5, fontWeight:700, cursor:"pointer", display:"flex", alignItems:"center", gap:5 }}>
                      <i className="ti ti-x" aria-hidden="true" /> Reject
                    </button>
                  </div>
                )
              ) : (
                <div style={{ fontSize:11.5, color:"var(--text-muted)", fontStyle:"italic" }}>
                  Only the group that resolved this query can act on this request.
                </div>
              )}
            </div>
          ))}

          {/* Timeline */}
          {showTimeline && (
            <div style={{ background:"#fff", border:"1px solid var(--border)", borderRadius:4, padding:"14px 16px", marginBottom:14 }}>
              <div style={{ fontSize:10, fontWeight:700, color:"var(--brown)", textTransform:"uppercase", letterSpacing:1, marginBottom:12, borderBottom:"1px solid var(--cream-dark)", paddingBottom:6 }}>
                Query Lifecycle Timeline
              </div>
              {!timelineData.length
                ? <p style={{ color:"var(--text-muted)", fontSize:13 }}>No timeline events recorded yet.</p>
                : <div style={{ position:"relative", paddingLeft:20 }}>
                    <div style={{ position:"absolute", left:7, top:0, bottom:0, width:2, background:"var(--cream-dark)" }} />
                    {timelineData.map((e,i)=>(
                      <div key={i} style={{ position:"relative", marginBottom:14, paddingLeft:18 }}>
                        <div style={{ position:"absolute", left:-1, top:3, width:10, height:10, borderRadius:"50%",
                          background:evtColor[e.event_type]||"#999", border:"2px solid #fff", boxShadow:`0 0 0 2px ${evtColor[e.event_type]||"#999"}` }} />
                        <div style={{ fontSize:12, fontWeight:600, color:"var(--text)" }}>{e.event_label||e.event_type}</div>
                        {(e.from_value||e.to_value) && (
                          <div style={{ fontSize:11, color:"var(--text-muted)" }}>
                            {e.from_value&&<span>{e.from_value}</span>}
                            {e.from_value&&e.to_value&&<span style={{ margin:"0 6px" }}>→</span>}
                            {e.to_value&&<span style={{ fontWeight:600, color:"var(--brown)" }}>{e.to_value}</span>}
                          </div>
                        )}
                        {e.notes&&<div style={{ fontSize:11, fontStyle:"italic", color:"#666" }}>{e.notes}</div>}
                        <div style={{ fontSize:10, color:"var(--text-muted)", marginTop:2 }}>
                          {e.actor_name&&<span style={{ fontWeight:600, marginRight:6 }}>{e.actor_name}</span>}
                          {e.event_at&&<span>{new Date(e.event_at).toLocaleString("en-IN",{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",hour12:true})}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
              }
            </div>
          )}

          {/* Info grid */}
          <div style={{ background:"#fff", border:"1px solid var(--border)", borderRadius:4, padding:16, marginBottom:14 }}>
            <div style={{ fontSize:10, fontWeight:700, color:"var(--brown)", textTransform:"uppercase", letterSpacing:1, marginBottom:12, borderBottom:"1px solid var(--cream-dark)", paddingBottom:6 }}>
              Ticket Information
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"12px 24px" }}>
              <Field label="Raised Date"       value={ticket.raisedDate} />
              <Field label="Consultation Date" value={ticket.consultDate} />
              <Field label="Slot"              value={ticket.slot} />
              <Field label="Office"            value={ticket.office} />
              <Field label="Designation"       value={ticket.designation} />
              <Field label="Mobile"            value={ticket.mobile} />
              <Field label="Email"             value={ticket.email} />
              {ticket.altMobile && <Field label="Alternate Mobile" value={ticket.altMobile} />}
              {ticket.wing      && <Field label="Wing"             value={ticket.wing} />}
              <Field label="Company"           value={ticket.company} />
              <Field label="Year of Accounts"  value={ticket.year} />
              {ticket.meetingDate && <Field label="Meeting Date" value={ticket.meetingDate} />}
              {ticket.meetingSlot && <Field label="Meeting Time" value={ticket.meetingSlot} />}
              <div>
                <div style={{ fontSize:10, textTransform:"uppercase", letterSpacing:.8, color:"var(--brown)", marginBottom:5, fontWeight:700 }}>Mode of Solution</div>
                <span style={{ padding:"3px 10px", borderRadius:3, fontSize:11, fontWeight:600,
                  background: ticket.modeOfSolution==="Over Meeting" ? "var(--info-bg)" : ticket.modeOfSolution ? "var(--warn-bg)" : "var(--cream)",
                  color: ticket.modeOfSolution==="Over Meeting" ? "var(--info)" : ticket.modeOfSolution ? "var(--warn)" : "var(--text-muted)",
                  border:"0.5px solid var(--cream-dark)" }}>
                  {ticket.modeOfSolution || "Not yet determined"}
                </span>
              </div>
              {canReassign && ticket.assignedTo && <Field label="Assigned To" value={ticket.assignedTo} />}
              {ticket.lastUpdatedBy && <Field label="Last Updated By" value={ticket.lastUpdatedBy} />}
              {ticket.lastUpdatedOn && <Field label="Last Updated On" value={ticket.lastUpdatedOn} />}
            </div>
          </div>

          {/* Docs */}
          {ticket.docs?.length > 0 && (
            <div style={{ background:"#fff", border:"1px solid var(--border)", borderRadius:4, padding:"12px 16px", marginBottom:14 }}>
              <div style={{ fontSize:10, fontWeight:700, color:"var(--brown)", textTransform:"uppercase", letterSpacing:1, marginBottom:8 }}>Supporting Documents</div>
              {ticket.docs.map((link,i)=>(
                <a key={i} href={link} target="_blank" rel="noreferrer"
                  style={{ display:"block", color:"var(--info)", fontSize:12, textDecoration:"none", marginBottom:4 }}>
                  <i className="ti ti-paperclip" style={{ fontSize:13 }} aria-hidden="true" /> Document {i+1} ↗
                </a>
              ))}
            </div>
          )}

          {/* Query */}
          <div style={{ background:"#fff", border:"1px solid var(--border)", borderRadius:4, padding:"12px 16px", marginBottom:14 }}>
            <div style={{ fontSize:10, fontWeight:700, color:"var(--brown)", textTransform:"uppercase", letterSpacing:1, marginBottom:8 }}>Query</div>
            <p style={{ fontSize:13, lineHeight:1.7, color:"var(--text)", whiteSpace:"pre-wrap", wordBreak:"break-word", maxHeight:180, overflowY:"auto" }}>
              {ticket.query||"—"}
            </p>
          </div>

          {ticket.additional?.trim() && ticket.additional!=="undefined" && (
            <div style={{ background:"#fff", border:"1px solid var(--border)", borderRadius:4, padding:"12px 16px", marginBottom:14 }}>
              <div style={{ fontSize:10, fontWeight:700, color:"var(--brown)", textTransform:"uppercase", letterSpacing:1, marginBottom:8 }}>Additional Points</div>
              <p style={{ fontSize:13, lineHeight:1.7, color:"var(--text)", whiteSpace:"pre-wrap" }}>{ticket.additional}</p>
            </div>
          )}

          {ticket.extraAnswers && Object.keys(ticket.extraAnswers).length > 0 && (
            <div style={{ background:"#fff", border:"1px solid var(--border)", borderRadius:4, padding:"12px 16px", marginBottom:14 }}>
              <div style={{ fontSize:10, fontWeight:700, color:"var(--brown)", textTransform:"uppercase", letterSpacing:1, marginBottom:8 }}>Additional Information</div>
              {Object.entries(ticket.extraAnswers).map(([k,v])=>(
                <p key={k} style={{ fontSize:13, lineHeight:1.6, color:"var(--text)", margin:"0 0 6px", whiteSpace:"pre-wrap", wordBreak:"break-word" }}>
                  <strong>{k}:</strong> {String(v)}
                </p>
              ))}
            </div>
          )}

          {/* Actions */}
          <div style={{ background:"#fff", border:"1px solid var(--border)", borderRadius:4, padding:16 }}>
            <div style={{ fontSize:10, fontWeight:700, color:"var(--brown)", textTransform:"uppercase", letterSpacing:1, marginBottom:14, borderBottom:"1px solid var(--cream-dark)", paddingBottom:6 }}>
              Update Ticket
            </div>

            {viewOnlyNotice && (
              <div style={{ background:"#f1f5f9", border:"1px solid #cbd5e1", borderRadius:4, padding:"10px 14px", marginBottom:14, fontSize:12, color:"#475569" }}>
                <i className="ti ti-eye" aria-hidden="true" /> <strong>View only.</strong> This query hasn't been assigned or escalated to you, so it's shown for oversight only. You can act on it once it's assigned or escalated to you.
              </div>
            )}

            {/* Group members can no longer transfer a query directly to another group.
                If it was wrongly assigned, they escalate to CoEFA (below) with a reason,
                and CoEFA reassigns it to the correct group. */}
            {isMember && !isResolved && !isEscalated && (
              <div style={{ background:"#f0f9ff", border:"1px solid #bae6fd", borderRadius:4, padding:"10px 14px", marginBottom:14, fontSize:12, color:"#0369a1" }}>
                <i className="ti ti-info-circle" aria-hidden="true" /> Your group can resolve this query, or use <strong>Escalate Query</strong> below to send it to a Higher Official with a reason.
              </div>
            )}

            {/* Assign to Group (CoEFA / HQ / MSME / Admin) */}
            {canReassign && !isResolved && (
              <div style={{ background:"#fff7ed", border:"1px solid var(--warn-bd)", borderRadius:4, padding:"12px 14px", marginBottom:14 }}>
                <label style={{ fontSize:11, fontWeight:700, color:"var(--warn)", display:"block", marginBottom:3, textTransform:"uppercase", letterSpacing:.5 }}>
                  <i className="ti ti-arrow-right-circle" aria-hidden="true" /> Assign to Group
                </label>
                <div style={{ fontSize:11, color:"var(--text-muted)", marginBottom:8 }}>
                  Route this query to any group. They will be notified by email with the reason.
                </div>
                <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
                  <select value={reassignGrp} onChange={e=>setReassignGrp(e.target.value)}
                    style={{ ...inputSt, marginBottom:0, flex:"1 1 160px", minWidth:120 }}>
                    <option value="">— Select Group —</option>
                    {ALL_ASSIGNABLE_GROUPS.filter(g=>g!==ticket.group).map(g=><option key={g} value={g}>{g==="PD-MSME"?"PD (MSME), Hyderabad":g}</option>)}
                  </select>
                </div>
                {/* Assignment reason (required) */}
                <textarea value={assignmentReason} onChange={e=>setAssignmentReason(e.target.value)}
                  rows={2} placeholder="Reason for assigning to this group * (included in their notification email)..."
                  style={{ ...inputSt, marginTop:8, marginBottom:8, resize:"vertical", border:"1px solid #fde68a", background:"#fffbeb" }} />
                <button onClick={reassignToGroup} disabled={reassigning || !reassignGrp || !assignmentReason.trim()}
                  style={{ padding:"8px 16px", borderRadius:4, border:"none", background:"var(--warn)",
                    color:"#fff", fontSize:12, fontWeight:700, cursor:(reassigning||!reassignGrp||!assignmentReason.trim())?"not-allowed":"pointer",
                    opacity:(reassigning||!reassignGrp||!assignmentReason.trim())?.6:1 }}>
                  {reassigning ? "Assigning..." : "Assign & Notify"}
                </button>
              </div>
            )}

            {!isAdmin && (
              <>
                <label style={{ fontSize:11, fontWeight:700, color:"var(--text-mid)", display:"block", marginBottom:5, textTransform:"uppercase", letterSpacing:.5 }}>Assign To</label>
                <select value={assignedTo} onChange={e=>setAssignedTo(e.target.value)} disabled={isFrozen}
                  style={{ ...inputSt, opacity:isFrozen?.5:1 }}>
                  <option value="">— Unassigned —</option>
                  {members.map(m=><option key={m} value={m}>{m}</option>)}
                </select>
                <label style={{ fontSize:11, fontWeight:700, color:"var(--text-mid)", display:"block", marginBottom:5, textTransform:"uppercase", letterSpacing:.5 }}>Remarks</label>
                <textarea value={remarks} onChange={e=>setRemarks(e.target.value)} disabled={isFrozen} rows={2}
                  placeholder="Any additional remarks..." style={{ ...inputSt, resize:"vertical", opacity:isFrozen?.5:1 }} />
              </>
            )}

            <CommentsSection ticketId={ticket.id} />

            <label style={{ fontSize:11, fontWeight:700, color:"var(--text-mid)", display:"block", marginBottom:5, textTransform:"uppercase", letterSpacing:.5 }}>Discussion Box</label>
            <textarea value={discussionBox} onChange={e=>setDiscussionBox(e.target.value)} disabled={isFrozen} rows={3}
              placeholder="Add discussion notes..." style={{ ...inputSt, resize:"vertical", opacity:isFrozen?.5:1 }} />


            <label style={{ fontSize:11, fontWeight:700, color:"var(--text-mid)", display:"block", marginBottom:5, textTransform:"uppercase", letterSpacing:.5 }}>Status</label>
            <select value={status} onChange={e=>setStatus(e.target.value)} disabled={isFrozen}
              style={{ ...inputSt, opacity:isFrozen?.5:1 }}>
              <option>Pending</option>
              <option>Meeting Scheduled</option>
              <option value="Escalated">Escalate Query...</option>
              <option value="Not Relevant">Mark as Not Relevant</option>
              <option>Resolved</option>
            </select>

            {/* Final Solution -- opens only when Resolved is selected; text is required to resolve */}
            {status === "Resolved" && (
              <div style={{ background:"#f0fdf4", border:"1px solid #86efac", borderRadius:4, padding:"12px 14px", marginBottom:12 }}>
                <label style={{ fontSize:11, fontWeight:700, color:"#15803d", display:"block", marginBottom:5, textTransform:"uppercase", letterSpacing:.5 }}>
                  Final Solution * <span style={{ fontWeight:400, textTransform:"none", color:"#888" }}>(required -- emailed to the querist on resolution)</span>
                </label>
                <textarea value={finalSolution} onChange={e=>setFinalSolution(e.target.value)} disabled={isFrozen} rows={3}
                  placeholder="Enter final solution (sent to querist on resolution)..."
                  style={{ ...inputSt, marginBottom:8, resize:"vertical", opacity:isFrozen?.5:1 }} />

                {/* Final Solution documents: attached to the resolution email + shown on the Query Tracker */}
                {Array.isArray(ticket.solutionDocuments) && ticket.solutionDocuments.length > 0 && (
                  <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginBottom:8 }}>
                    {ticket.solutionDocuments.map((d,idx)=>(
                      <a key={idx} href={d.path} target="_blank" rel="noopener noreferrer"
                        style={{ display:"inline-flex", alignItems:"center", gap:5, fontSize:11, fontWeight:600,
                          textDecoration:"none", color:"#15803d", background:"#f0fdf4",
                          border:"1px solid #86efac", borderRadius:99, padding:"3px 10px" }}>
                        <i className="ti ti-file-check" style={{ fontSize:12 }} aria-hidden="true" />
                        {d.name}
                      </a>
                    ))}
                  </div>
                )}
                {!isFrozen && (
                  <div>
                    <div style={{ display:"flex", alignItems:"center", gap:10, flexWrap:"wrap" }}>
                      <label style={{ display:"inline-flex", alignItems:"center", gap:5, padding:"5px 10px", borderRadius:4,
                        border:"1px dashed var(--brown)", background:"#fff", color:"var(--brown)", fontSize:11.5,
                        fontWeight:700, cursor:"pointer" }}>
                        <i className="ti ti-paperclip" style={{ fontSize:14 }} aria-hidden="true" />
                        Attach solution document
                        <input type="file" multiple hidden
                          onChange={e=>setSolutionFiles(prev=>[...prev, ...Array.from(e.target.files)].slice(0,5))} />
                      </label>
                      <span style={{ fontSize:10.5, color:"var(--text-muted)" }}>
                        Emailed to the querist and shown on the Query Tracker
                      </span>
                    </div>
                    {solutionFiles.length > 0 && (
                      <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginTop:6 }}>
                        {solutionFiles.map((f,idx)=>(
                          <span key={idx} style={{ display:"inline-flex", alignItems:"center", gap:5, fontSize:11,
                            background:"var(--cream)", border:"1px solid var(--cream-dark)", borderRadius:99, padding:"2px 8px" }}>
                            <i className="ti ti-file" style={{ fontSize:12 }} aria-hidden="true" />
                            {f.name}
                            <i className="ti ti-x" style={{ fontSize:12, cursor:"pointer", color:"#b91c1c" }}
                              onClick={()=>setSolutionFiles(prev=>prev.filter((_,i)=>i!==idx))} aria-hidden="true" />
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Not Relevant -- reason required, sent to the querist by email */}
            {status === "Not Relevant" && !isFrozen && (
              <div style={{ background:"#f8fafc", border:"1px solid #cbd5e1", borderRadius:4, padding:"12px 14px", marginBottom:12 }}>
                <div style={{ fontSize:11, fontWeight:700, color:"#475569", marginBottom:10, textTransform:"uppercase", letterSpacing:.5 }}>
                  <i className="ti ti-info-circle" aria-hidden="true" /> Not Relevant
                </div>
                <div style={{ fontSize:11, color:"var(--text-muted)", marginBottom:8 }}>
                  This query will be closed as outside the scope of the Samadhanam Desk. The querist will be emailed the reason below.
                </div>
                <label style={{ fontSize:11, fontWeight:700, color:"var(--text-mid)", display:"block", marginBottom:5 }}>
                  Reason * <span style={{ fontWeight:400, color:"#888" }}>(included in the notification email to the querist)</span>
                </label>
                <textarea value={escalationReason} onChange={e=>setEscalationReason(e.target.value)} rows={3}
                  placeholder="Why is this query not relevant?"
                  style={{ ...inputSt, marginBottom:0, borderColor:"#cbd5e1", resize:"vertical" }} />
              </div>
            )}

            {/* Escalation details */}
            {status === "Escalated" && !isFrozen && (
              <div style={{ background:"#fff1f2", border:"1px solid #fca5a5", borderRadius:4, padding:"12px 14px", marginBottom:12 }}>
                <div style={{ fontSize:11, fontWeight:700, color:"#dc2626", marginBottom:10, textTransform:"uppercase", letterSpacing:.5 }}>
                  <i className="ti ti-alert-triangle" aria-hidden="true" /> Escalation Details
                </div>

                {(targets.officials.length === 0 && targets.dgs.length === 0) ? (
                  <div style={{ fontSize:12, color:"var(--text-muted)", marginBottom:10 }}>
                    No escalation targets are available for your role.
                  </div>
                ) : (
                  <>
                    {targets.officials.length > 0 && (
                      <>
                        <label style={{ fontSize:11, fontWeight:700, color:"var(--text-mid)", display:"block", marginBottom:6 }}>Escalate to a Higher Official *</label>
                        <div style={{ display:"flex", gap:8, marginBottom:12, flexWrap:"wrap" }}>
                          {targets.officials.map(t => (
                            <button key={t.group} onClick={()=>{ setEscalateToGroup(t.group); setEscalateToLabel(t.label); }}
                              style={{ padding:"7px 14px", borderRadius:4, border:"2px solid",
                                borderColor: escalateToGroup===t.group ? "#dc2626" : "#fca5a5",
                                background: escalateToGroup===t.group ? "#dc2626" : "#fff",
                                color: escalateToGroup===t.group ? "#fff" : "#dc2626",
                                fontSize:12, fontWeight:700, cursor:"pointer" }}>
                              {t.label}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                    {targets.dgs.length > 0 && (
                      <>
                        <label style={{ fontSize:11, fontWeight:700, color:"var(--text-mid)", display:"block", marginBottom:6 }}>Or escalate to a DG (Staff)</label>
                        <div style={{ display:"flex", gap:8, marginBottom:12, flexWrap:"wrap" }}>
                          {targets.dgs.map(t => (
                            <button key={t.group} onClick={()=>{ setEscalateToGroup(t.group); setEscalateToLabel(t.label); }}
                              style={{ padding:"7px 14px", borderRadius:4, border:"2px solid",
                                borderColor: escalateToGroup===t.group ? "#7c2d12" : "#fdba74",
                                background: escalateToGroup===t.group ? "#7c2d12" : "#fff",
                                color: escalateToGroup===t.group ? "#fff" : "#9a3412",
                                fontSize:12, fontWeight:700, cursor:"pointer" }}>
                              {t.label}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </>
                )}

                <label style={{ fontSize:11, fontWeight:700, color:"var(--text-mid)", display:"block", marginBottom:5 }}>
                  Reason for Escalation * <span style={{ fontWeight:400, color:"#888" }}>(included in the notification email)</span>
                </label>
                <textarea value={escalationReason} onChange={e=>setEscalationReason(e.target.value)} rows={3}
                  placeholder={escalateToLabel ? `Why are you escalating to ${escalateToLabel}?` : "Why are you escalating this query?"}
                  style={{ ...inputSt, marginBottom:0, borderColor:"#fca5a5", resize:"vertical" }} />
              </div>
            )}

            {/* Meeting date/slot */}
            {showMeeting && !isFrozen && (
              <div style={{ background:"var(--cream)", border:"1px solid var(--border)", borderRadius:4, padding:"12px 14px", marginBottom:12 }}>
                <label style={{ fontSize:11, fontWeight:700, color:"var(--brown)", display:"block", marginBottom:5, textTransform:"uppercase", letterSpacing:.5 }}>
                  Meeting Date <span style={{ color:"var(--warn)" }}>*</span>
                </label>
                <input type="date" value={meetingDate} onChange={e=>setMeetingDate(e.target.value)} style={{ ...inputSt }} />
                <label style={{ fontSize:11, fontWeight:700, color:"var(--brown)", display:"block", marginBottom:5, textTransform:"uppercase", letterSpacing:.5 }}>
                  Meeting Time Slot <span style={{ color:"var(--warn)" }}>*</span>
                </label>
                <select value={meetingSlot} onChange={e=>setMeetingSlot(e.target.value)} style={{ ...inputSt }}>
                  <option value="">— Select Time Slot —</option>
                  {getAvailableSlots(meetingDate).map(s=><option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            )}

            <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
              {(() => { const resolveBlocked = status === "Resolved" && !finalSolution.trim(); return (
              <button onClick={save} disabled={saving || isFrozen || resolveBlocked}
                title={resolveBlocked ? "Enter the Final Solution to mark this query Resolved" : undefined} style={{
                padding:"9px 20px", borderRadius:4, fontFamily:"inherit", fontSize:12, fontWeight:700,
                cursor:(saving||isFrozen||resolveBlocked)?"not-allowed":"pointer", border:"none", background:"var(--brown)", color:"#fff", letterSpacing:.5,
                display:"flex", alignItems:"center", gap:6, opacity:(saving||isFrozen||resolveBlocked)?.5:1,
              }}>
                <i className="ti ti-device-floppy" style={{ fontSize:14 }} aria-hidden="true" />
                {saving ? "Saving..." : "SAVE CHANGES"}
              </button>
              ); })()}
              <button onClick={onClose} style={{
                padding:"9px 20px", borderRadius:4, fontFamily:"inherit", fontSize:12, fontWeight:700,
                cursor:"pointer", border:"1px solid var(--cream-dark)", background:"transparent", color:"var(--text-mid)", letterSpacing:.5,
              }}>CANCEL</button>
            </div>

            {/* Issue 7: Reopen resolved or out-of-scope ticket */}
            {(ticket.status === "Resolved" || ticket.status === "Not Relevant") && canAct && (
              <div style={{ marginTop:14, borderTop:"1px solid var(--cream-dark)", paddingTop:14 }}>
                {!showReopenBox ? (
                  <button onClick={()=>setShowReopenBox(true)}
                    style={{ padding:"7px 16px", borderRadius:4, border:"1px solid #fbbf24",
                      background:"#fffbeb", color:"#92400e", fontSize:12, fontWeight:700, cursor:"pointer" }}>
                    <i className="ti ti-refresh" aria-hidden="true" /> Reopen this Query
                  </button>
                ) : (
                  <div style={{ background:"#fffbeb", border:"1px solid #fbbf24", borderRadius:4, padding:"12px 14px" }}>
                    <div style={{ fontSize:11, fontWeight:700, color:"#92400e", marginBottom:6, textTransform:"uppercase", letterSpacing:.5 }}>
                      <i className="ti ti-refresh" aria-hidden="true" /> Reopen Query
                    </div>
                    <div style={{ fontSize:11, color:"var(--text-muted)", marginBottom:8 }}>
                      The ticket will be restored to Pending status in the same group, with full history preserved.
                    </div>
                    <textarea value={reopenReason} onChange={e=>setReopenReason(e.target.value)}
                      rows={2} placeholder="Reason for reopening (e.g. querist seeks further clarification)..."
                      style={{ ...inputSt, border:"1px solid #fbbf24", background:"#fffbeb", marginBottom:8 }} />
                    <div style={{ display:"flex", gap:8 }}>
                      <button onClick={reopen} disabled={reopening}
                        style={{ padding:"7px 16px", borderRadius:4, border:"none",
                          background:"#92400e", color:"#fff", fontSize:12, fontWeight:700,
                          cursor:reopening?"not-allowed":"pointer", opacity:reopening?.6:1 }}>
                        {reopening ? "Reopening..." : "Confirm Reopen"}
                      </button>
                      <button onClick={()=>{ setShowReopenBox(false); setReopenReason(""); }}
                        style={{ padding:"7px 16px", borderRadius:4, border:"1px solid var(--cream-dark)",
                          background:"transparent", color:"var(--text-mid)", fontSize:12, fontWeight:700, cursor:"pointer" }}>
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
