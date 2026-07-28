import { useState, useEffect } from "react";
import api from "../../utils/api";
import { Spinner } from "../ui";
import { useGroups } from "../../utils/useGroups";

const STATUSES = ["Pending","Meeting Scheduled","Escalated to Admin","Resolved"];

const lbl = { fontSize:10, fontWeight:700, color:"var(--text-muted)", textTransform:"uppercase", letterSpacing:.5, marginBottom:3, display:"block" };
const inp = { width:"100%", padding:"7px 9px", fontSize:12, border:"1px solid var(--border)", borderRadius:4, background:"#fff", color:"var(--text)" };

// [field key, label, type]
const TEXT_FIELDS = [
  ["name","Querist Name","text"],
  ["designation","Designation","text"],
  ["office_name","Office","text"],
  ["company_name","Company","text"],
  ["ind_as","Category","text"],
  ["year_of_accounts","Year","text"],
  ["mobile_number","Mobile","text"],
  ["alternate_mobile","Alt Mobile","text"],
  ["email","Email","text"],
  ["select_wing","Wing","text"],
  ["assigned_to","Assigned To","text"],
  ["mode_of_solution","Mode of Solution","text"],
  ["slot","Slot","text"],
  ["meeting_time_slot","Meeting Slot","text"],
  ["consultation_date","Consultation Date","date"],
  ["meeting_date","Meeting Date","date"],
];
const AREA_FIELDS = [
  ["query_text","Query"],
  ["additional_points","Additional Points"],
  ["remarks","Remarks"],
  ["discussion_box","Discussion"],
  ["final_solution","Final Solution"],
];
const ALL_KEYS = [
  "name","designation","office_name","company_name","ind_as","year_of_accounts",
  "mobile_number","alternate_mobile","email","select_wing","assigned_to",
  "mode_of_solution","slot","meeting_time_slot","consultation_date","meeting_date",
  "group_name","status","query_text","additional_points","remarks","discussion_box","final_solution",
];

function dateVal(v) { return v ? String(v).slice(0,10) : ""; }

export default function QueryEditModal({ id, onClose, onSaved }) {
  const GROUPS = useGroups({ excludeHigher: true });
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [ticketNo, setTicketNo] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get(`/api/data/tickets/${id}`);
        const r = res.data;
        setTicketNo(r.ticket_number || "");
        const init = {};
        ALL_KEYS.forEach(k => {
          init[k] = (k === "consultation_date" || k === "meeting_date") ? dateVal(r[k]) : (r[k] ?? "");
        });
        setForm(init);
      } catch { onSaved("Failed to load query", "error"); onClose(); }
      finally { setLoading(false); }
    })();
  }, [id]);

  function set(k, v) { setForm(f => ({ ...f, [k]: v })); }

  async function save() {
    setSaving(true);
    try {
      await api.put(`/api/data/tickets/${id}`, form);
      onSaved("Query updated successfully", "success");
      onClose();
    } catch (e) { onSaved(e.response?.data?.error || "Update failed", "error"); }
    finally { setSaving(false); }
  }

  return (
    <div onClick={onClose} style={{ position:"fixed", inset:0, background:"rgba(26,10,0,.45)",
      display:"flex", alignItems:"center", justifyContent:"center", zIndex:800, padding:20 }}>
      <div onClick={e=>e.stopPropagation()} style={{ background:"#fff", borderRadius:6, width:"min(880px,96vw)",
        maxHeight:"92vh", display:"flex", flexDirection:"column", boxShadow:"0 10px 40px rgba(0,0,0,.3)" }}>
        {/* header */}
        <div style={{ background:"var(--brown)", color:"#fff", padding:"14px 20px",
          display:"flex", justifyContent:"space-between", alignItems:"center", borderRadius:"6px 6px 0 0" }}>
          <div>
            <div style={{ fontSize:14, fontWeight:700 }}>Edit Query</div>
            <div style={{ fontSize:11, opacity:.8 }}>{ticketNo}</div>
          </div>
          <button onClick={onClose} style={{ background:"rgba(255,255,255,.12)", border:"none",
            color:"#fff", width:28, height:28, borderRadius:4, cursor:"pointer", fontSize:16 }}>×</button>
        </div>

        {/* body */}
        <div style={{ padding:"18px 20px", overflowY:"auto" }}>
          {loading || !form ? (
            <div style={{ display:"flex", justifyContent:"center", padding:40 }}><Spinner /></div>
          ) : (
            <>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12, marginBottom:14 }}>
                <div>
                  <span style={lbl}>Status</span>
                  <select style={inp} value={form.status} onChange={e=>set("status", e.target.value)}>
                    {STATUSES.map(s=><option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <span style={lbl}>Group</span>
                  <select style={inp} value={form.group_name || ""} onChange={e=>set("group_name", e.target.value)}>
                    <option value="">—</option>
                    {GROUPS.map(g=><option key={g} value={g}>{g}</option>)}
                  </select>
                </div>
              </div>

              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
                {TEXT_FIELDS.map(([k,l,t])=>(
                  <div key={k}>
                    <span style={lbl}>{l}</span>
                    <input type={t} style={inp} value={form[k] || ""} onChange={e=>set(k, e.target.value)} />
                  </div>
                ))}
              </div>

              <div style={{ marginTop:14, display:"flex", flexDirection:"column", gap:12 }}>
                {AREA_FIELDS.map(([k,l])=>(
                  <div key={k}>
                    <span style={lbl}>{l}</span>
                    <textarea style={{ ...inp, minHeight:60, resize:"vertical", fontFamily:"inherit" }}
                      value={form[k] || ""} onChange={e=>set(k, e.target.value)} />
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* footer */}
        <div style={{ padding:"12px 20px", borderTop:"1px solid var(--border)", display:"flex", justifyContent:"flex-end", gap:8 }}>
          <button onClick={onClose} style={{ padding:"8px 18px", background:"#fff", color:"var(--text-mid)",
            border:"1px solid var(--border)", borderRadius:4, cursor:"pointer", fontSize:12, fontWeight:700 }}>CANCEL</button>
          <button onClick={save} disabled={saving || loading} style={{ padding:"8px 18px", background:"var(--brown)",
            color:"#fff", border:"none", borderRadius:4, cursor:saving?"wait":"pointer", fontSize:12, fontWeight:700, opacity:saving?.7:1 }}>
            {saving ? "SAVING..." : "SAVE CHANGES"}
          </button>
        </div>
      </div>
    </div>
  );
}
