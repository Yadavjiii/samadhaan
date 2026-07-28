import { useState } from "react";
import api from "../utils/api";

// Read-only help contact popup for pre-login/public pages. Fetches from the
// public, unauthenticated /api/public-help endpoint (active contacts only).
export default function PublicHelpButton({ variant = "bar" }) {
  const [open,     setOpen]     = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState("");
  const [contacts, setContacts] = useState(null);

  async function openModal() {
    setOpen(true);
    if (contacts) return; // already loaded once
    setLoading(true); setError("");
    try {
      const { data } = await api.get("/api/public-help");
      setContacts(data);
    } catch {
      setError("Could not load help contacts right now.");
    } finally { setLoading(false); }
  }

  const groups = {};
  (contacts || []).forEach(c => { (groups[c.category || "General"] ||= []).push(c); });

  const barBtnStyle = {
    display:"inline-flex", alignItems:"center", gap:5,
    padding:"5px 14px", borderRadius:4, background:"rgba(255,255,255,.15)",
    border:"1px solid rgba(255,255,255,.3)", color:"#fff",
    fontSize:11, fontWeight:700, letterSpacing:.3, cursor:"pointer", fontFamily:"inherit",
  };
  const plainBtnStyle = {
    display:"inline-flex", alignItems:"center", gap:6,
    background:"none", border:"none", color:"var(--brown)",
    fontSize:12, fontWeight:700, cursor:"pointer", fontFamily:"inherit", padding:0,
  };

  return (
    <>
      <button type="button" onClick={openModal} style={variant === "bar" ? barBtnStyle : plainBtnStyle}>
        <i className="ti ti-headset" aria-hidden="true" style={{ fontSize: variant === "bar" ? 13 : 14 }} />
        Help
      </button>

      {open && (
        <div onClick={() => setOpen(false)} style={{ position:"fixed", inset:0, background:"rgba(26,10,0,.45)",
          display:"flex", alignItems:"center", justifyContent:"center", zIndex:2000, padding:20 }}>
          <div onClick={e => e.stopPropagation()} style={{ background:"#fff", borderRadius:8, width:"min(480px,96vw)",
            maxHeight:"82vh", display:"flex", flexDirection:"column", boxShadow:"0 10px 40px rgba(0,0,0,.3)" }}>
            <div style={{ background:"var(--brown)", color:"#fff", padding:"14px 20px",
              display:"flex", justifyContent:"space-between", alignItems:"center", borderRadius:"8px 8px 0 0" }}>
              <div style={{ fontSize:14, fontWeight:700, display:"flex", alignItems:"center", gap:8 }}>
                <i className="ti ti-headset" aria-hidden="true" /> Help &amp; Support
              </div>
              <button onClick={() => setOpen(false)} style={{ background:"rgba(255,255,255,.12)", border:"none",
                color:"#fff", width:26, height:26, borderRadius:4, cursor:"pointer", fontSize:15 }}>×</button>
            </div>

            <div style={{ padding:"18px 20px", overflowY:"auto" }}>
              {loading && <div style={{ fontSize:13, color:"var(--text-muted)", textAlign:"center", padding:20 }}>Loading…</div>}
              {error && <div style={{ fontSize:13, color:"#b91c1c", textAlign:"center", padding:20 }}>{error}</div>}
              {!loading && !error && contacts && !contacts.length && (
                <div style={{ fontSize:13, color:"var(--text-muted)", textAlign:"center", padding:20 }}>
                  No help contacts have been added yet.
                </div>
              )}
              {!loading && !error && Object.entries(groups).map(([cat, items]) => (
                <div key={cat} style={{ marginBottom:18 }}>
                  <div style={{ fontSize:11.5, fontWeight:700, color:"var(--brown)", textTransform:"uppercase",
                    letterSpacing:1, marginBottom:8 }}>{cat}</div>
                  <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
                    {items.map(c => (
                      <div key={c.id} style={{ background:"var(--cream)", border:"1px solid var(--cream-dark)",
                        borderRadius:6, padding:"10px 14px" }}>
                        {c.name && <div style={{ fontSize:13, fontWeight:700, color:"var(--text)" }}>{c.name}</div>}
                        {c.designation && <div style={{ fontSize:11, color:"var(--text-muted)", marginTop:1 }}>{c.designation}</div>}
                        <div style={{ marginTop:6, display:"flex", flexDirection:"column", gap:4 }}>
                          {c.email && (
                            <a href={`mailto:${c.email}`} style={{ display:"flex", alignItems:"center", gap:6,
                              fontSize:12, color:"var(--brown)", textDecoration:"none" }}>
                              <i className="ti ti-mail" aria-hidden="true" /> {c.email}
                            </a>
                          )}
                          {c.phone && (
                            <a href={`tel:${c.phone}`} style={{ display:"flex", alignItems:"center", gap:6,
                              fontSize:12, color:"var(--brown)", textDecoration:"none" }}>
                              <i className="ti ti-phone" aria-hidden="true" /> {c.phone}
                            </a>
                          )}
                          {c.notes && <div style={{ fontSize:11.5, color:"var(--text-mid)", marginTop:2 }}>{c.notes}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
