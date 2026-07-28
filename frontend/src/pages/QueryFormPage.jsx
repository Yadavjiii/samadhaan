/*
 * SAMADHANAM Desk — CAG Help Desk Portal
 * Developed by CoEFA Hyderabad · Developer: Prateek Yadav, CoEFA Hyderabad
 * Copyright (c) 2026 Comptroller & Auditor General of India / CoEFA Hyderabad.
 * All rights reserved. See COPYRIGHT.txt.
 */
import { useEffect, useState } from "react";
import api from "../utils/api";
import samadhanamLogo from "../assets/samadhanam-logo.png";
import cagLogo    from "../assets/cag-logo.png";
import { Samadhanam, DevCredit } from "../components/ui";
import PublicHelpButton from "../components/PublicHelpButton";

const GOLD = "#c9a227";

export default function QueryFormPage() {
  const [fields, setFields] = useState(null);
  const [values, setValues] = useState({});
  const [files,  setFiles]  = useState([]);
  const [busy,   setBusy]   = useState(false);
  const [error,  setError]  = useState("");
  const [done,   setDone]   = useState(null);
  const [focus,  setFocus]  = useState("");

  // Email OTP verification state (any domain accepted; required before submit).
  const [emailOtpSent,   setEmailOtpSent]   = useState(false);
  const [emailVerified,  setEmailVerified]  = useState(false);
  const [emailOtpValue,  setEmailOtpValue]  = useState("");
  const [verifiedToken,  setVerifiedToken]  = useState("");
  const [otpBusy,        setOtpBusy]        = useState(false);
  const [otpError,       setOtpError]       = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setInterval(() => setResendCooldown(c => (c <= 1 ? 0 : c - 1)), 1000);
    return () => clearInterval(t);
  }, [resendCooldown]);

  async function sendEmailOtp(isResend = false) {
    setOtpError("");
    const email = values["email"];
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setOtpError("Please enter a valid email address first.");
      return;
    }
    setOtpBusy(true);
    try {
      await api.post(`/api/queries/email-otp/${isResend ? "resend" : "send"}`, { email });
      setEmailOtpSent(true);
      setResendCooldown(30);
    } catch (err) {
      setOtpError(err?.response?.data?.error || "Could not send OTP. Please try again.");
    } finally { setOtpBusy(false); }
  }

  async function verifyEmailOtp() {
    setOtpError("");
    setOtpBusy(true);
    try {
      const { data } = await api.post("/api/queries/email-otp/verify", {
        email: values["email"], otp: emailOtpValue,
      });
      setVerifiedToken(data.verifiedToken);
      setEmailVerified(true);
      setEmailOtpSent(false);
    } catch (err) {
      setOtpError(err?.response?.data?.error || "Incorrect OTP. Please try again.");
    } finally { setOtpBusy(false); }
  }

  function initValues(list) {
    const init = {};
    list.forEach(f => {
      if (f.field_type === "file" || f.field_type === "heading") return;
      init[f.field_key] = f.field_type === "checkbox" ? [] : "";
    });
    return init;
  }

  useEffect(() => {
    api.get("/api/queries/form")
      .then(({ data }) => { setFields(data); setValues(initValues(data)); })
      .catch(() => setError("Could not load the form. Please try again later."));
  }, []);

  const set = (k) => (e) => setValues({ ...values, [k]: e.target.value });
  const toggleCheck = (k, opt) => {
    const cur = values[k] || [];
    setValues({ ...values, [k]: cur.includes(opt) ? cur.filter(x => x !== opt) : [...cur, opt] });
  };

  async function submit() {
    setError("");
    for (const f of fields) {
      if (!f.required) continue;
      if (f.field_type === "file" || f.field_type === "heading") continue;
      const v = values[f.field_key];
      const empty = f.field_type === "checkbox" ? !(v && v.length) : !((v || "").trim());
      if (empty) { setError("Please fill all required fields, marked with *."); return; }
    }
    const hasEmailField = fields.some(f => f.field_type === "email");
    if (hasEmailField && !emailVerified) {
      setError("Please verify your email address before submitting the query.");
      return;
    }
    const mobileVal = values["mobile"];
    if (mobileVal && !/^\d{10}$/.test(mobileVal)) {
      setError("Mobile number must be exactly 10 digits.");
      return;
    }
    if (files.length > 5) { setError("You can upload at most 5 documents."); return; }

    const fd = new FormData();
    Object.entries(values).forEach(([k, v]) => {
      // office_other goes as a separate field; skip if office is not "Other"
      if (k.endsWith("_other")) {
        const parentKey = k.replace("_other","");
        if (values[parentKey] === "Other") fd.append("office_other", Array.isArray(v) ? v.join(", ") : v);
        return;
      }
      fd.append(k, Array.isArray(v) ? v.join(", ") : v);
    });
    files.forEach((f) => fd.append("documents", f));
    if (verifiedToken) fd.append("verifiedToken", verifiedToken);

    try {
      setBusy(true);
      const { data } = await api.post("/api/queries", fd);
      setDone(data);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err?.response?.data?.error || "Submission failed. Please try again.");
    } finally { setBusy(false); }
  }

  const inputBase = (key) => ({
    width: "100%", padding: "10px 12px", fontSize: 14, color: "var(--text)",
    background: "#fff", borderRadius: 6, fontFamily: "inherit", outline: "none",
    border: `1.5px solid ${focus === key ? "var(--brown)" : "var(--cream-dark)"}`,
    boxShadow: focus === key ? "0 0 0 3px rgba(11,36,71,.08)" : "none",
    transition: "border-color .15s, box-shadow .15s",
  });
  const fp = (k) => ({ onFocus: () => setFocus(k), onBlur: () => setFocus("") });

  // ---------- chrome ----------
  const GovBand = () => (
    <>
      <div style={{ background:"var(--cream)", borderBottom:"1px solid var(--border)",
        padding:"10px 20px", display:"flex", alignItems:"center", gap:14 }}>
        <img src={cagLogo} alt="Comptroller & Auditor General of India" style={{ height:52, width:52, objectFit:"contain" }} />
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ fontSize:12, fontWeight:700, color:"var(--brown)" }}>भारत के नियंत्रक एवं महालेखापरीक्षक</div>
          <div style={{ fontSize:14, fontWeight:700, color:"var(--text)" }}>Comptroller &amp; Auditor General of India</div>
        </div>
        

        <div style={{ textAlign:"right" }}>
          <Samadhanam size={18} />
          <div style={{ fontSize:9, color:"var(--brown-light)", marginTop:3 }}>CAG Help Desk · Query & Grievance Portal</div>
        </div>
      </div>
      <div style={{ background:"var(--brown)", padding:"7px 20px", display:"flex", justifyContent:"flex-end", alignItems:"center", gap:10 }}>
        <PublicHelpButton variant="bar" />
        <a href="/track"
          style={{ display:"inline-flex", alignItems:"center", gap:5,
            padding:"5px 14px", borderRadius:4, background:"rgba(255,255,255,.15)",
            border:"1px solid rgba(255,255,255,.3)", color:"#fff",
            fontSize:11, fontWeight:700, textDecoration:"none", letterSpacing:.3 }}>
          <i className="ti ti-search" aria-hidden="true" style={{ fontSize:13 }} />
          Query Track
        </a>
        <a href="/lms" target="_blank" rel="noopener noreferrer"
          style={{ display:"inline-flex", alignItems:"center", gap:5,
            padding:"5px 14px", borderRadius:4, background:"rgba(255,255,255,.15)",
            border:"1px solid rgba(255,255,255,.3)", color:"#fff",
            fontSize:11, fontWeight:700, textDecoration:"none", letterSpacing:.3 }}>
          <i className="ti ti-books" aria-hidden="true" style={{ fontSize:13 }} />
          Knowledge Corner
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

  const page = {
    minHeight:"100vh", display:"flex", flexDirection:"column",
    background:"linear-gradient(180deg, var(--cream) 0%, var(--bg) 60%)",
  };
  const body = { flex:1, padding:"26px 14px", display:"flex", justifyContent:"center" };
  const card = { background:"#fff", width:"100%", maxWidth:820, borderRadius:12,
    boxShadow:"0 6px 28px rgba(11,36,71,.14)", overflow:"hidden", animation:"fadeUp .35s ease" };

  // ---------- loading / error ----------
  if (error && !fields) return (
    <div style={page}><GovBand /><div style={body}>
      <div style={{ ...card, padding:28 }}><div style={errBox}>{error}</div></div>
    </div><Foot /></div>
  );
  if (!fields) return (
    <div style={page}><GovBand /><div style={body}>
      <div style={{ ...card, padding:40, textAlign:"center", color:"var(--text-muted)" }}>Loading form…</div>
    </div><Foot /></div>
  );

  // ---------- success ----------
  if (done) return (
    <div style={page}><GovBand /><div style={body}>
      <div style={{ ...card, padding:0 }}>
        <div style={{ background:"var(--success-bg)", borderBottom:"1px solid var(--success-bd)",
          padding:"30px 28px", textAlign:"center" }}>
          <div style={{ width:60, height:60, borderRadius:"50%", background:"var(--success)",
            display:"flex", alignItems:"center", justifyContent:"center", margin:"0 auto 14px" }}>
            <i className="ti ti-check" style={{ fontSize:32, color:"#fff" }} aria-hidden="true" />
          </div>
          <div style={{ fontSize:20, fontWeight:800, color:"var(--success)" }}>Query Submitted</div>
          <div style={{ fontSize:13, color:"var(--text-mid)", marginTop:4 }}>
            A confirmation email has been sent to you.
          </div>
        </div>
        <div style={{ padding:"24px 28px", textAlign:"center" }}>
          <div style={{ fontSize:11, color:"var(--text-muted)", textTransform:"uppercase", letterSpacing:1 }}>Your Ticket Number</div>
          <div style={{ fontSize:30, fontWeight:800, color:"var(--brown)", letterSpacing:1, margin:"6px 0 4px" }}>
            {done.ticketNumber}
          </div>
          <div style={{ fontSize:13, color:"var(--text-mid)" }}>Routed to <strong>{done.group}</strong></div>
          <div style={{ marginTop:14, padding:"10px 14px", background:"var(--cream)", borderRadius:6,
            fontSize:12, color:"var(--brown-light)", display:"inline-block" }}>
            <i className="ti ti-bookmark" style={{ marginRight:6 }} aria-hidden="true" />
            Save this number to track your query later.
          </div>
          <div>
            <button style={btn} onClick={() => { setValues(initValues(fields)); setFiles([]); setDone(null); }}>
              Submit another query
            </button>
          </div>
        </div>
      </div>
    </div><Foot /></div>
  );

  // ---------- form ----------
  return (
    <div style={page}><GovBand /><div style={body}>
      <div style={{ width:"100%", maxWidth:820 }}>
        {/* Hero banner */}
        <div className="qf-hero">
          <i className="ti ti-messages em" aria-hidden="true" />
          <h1>Raise a query</h1>
          <p>Submit your administrative query or grievance. It will be routed to the relevant group and tracked through to resolution.</p>
          <div className="qf-steps">
            <div className="qf-step"><i className="ti ti-forms" aria-hidden="true" />Fill in your details</div>
            <div className="qf-step"><i className="ti ti-mail-check" aria-hidden="true" />Verify your email</div>
            <div className="qf-step"><i className="ti ti-route" aria-hidden="true" />Routed to a group</div>
            <div className="qf-step"><i className="ti ti-ticket" aria-hidden="true" />Track by ticket number</div>
          </div>
        </div>

        {/* Form card */}
        <div className="qf-card">
          {error && <div style={errBox}><i className="ti ti-alert-circle" style={{ marginRight:6 }} aria-hidden="true" />{error}</div>}

          {fields.map((f) => {
            if (f.field_type === "heading") return (
              <div key={f.field_key} style={{ margin:"24px 0 12px", paddingLeft:10,
                borderLeft:`3px solid ${GOLD}` }}>
                <div style={{ fontSize:15, fontWeight:800, color:"var(--brown)" }}>{f.label}</div>
                {f.description && <div style={{ fontSize:12, color:"var(--text-muted)", marginTop:2 }}>{f.description}</div>}
              </div>
            );
            const k = f.field_key;
            return (
              <div key={k} style={{ marginBottom:16 }}>
                <label style={lbl}>
                  {f.label}{f.required && <span style={{ color:GOLD, marginLeft:3 }}>*</span>}
                </label>
                {f.description && <div style={{ fontSize:12, color:"var(--text-muted)", marginBottom:6 }}>{f.description}</div>}

                {f.field_type === "textarea" ? (
                  <textarea {...fp(k)} style={{ ...inputBase(k), minHeight:100, resize:"vertical" }}
                    value={values[k] || ""} onChange={set(k)} />
                ) : f.field_type === "office-select" ? (
                  <>
                    <select {...fp(k)} style={inputBase(k)} value={values[k] || ""} onChange={set(k)}>
                      <option value="">— Select your office —</option>
                      {f.options.map(o => <option key={o} value={o}>{o}</option>)}
                    </select>
                    {values[k] === "Other" && (
                      <input {...fp(k+"_other")} style={{ ...inputBase(k+"_other"), marginTop:8 }}
                        type="text" placeholder="Please specify your office name..."
                        value={values[k+"_other"] || ""}
                        onChange={e => setValues({ ...values, [k+"_other"]: e.target.value })} />
                    )}
                  </>
                ) : f.field_type === "select" ? (
                  <select {...fp(k)} style={inputBase(k)} value={values[k] || ""} onChange={set(k)}>
                    <option value="">— Select —</option>
                    {f.options.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                ) : f.field_type === "group-select" ? (
                  <select {...fp(k)} style={inputBase(k)} value={values[k] || ""} onChange={set(k)}>
                    <option value="">— Select the group / category —</option>
                    {f.options.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                ) : f.field_type === "radio" ? (
                  <div style={{ display:"flex", flexWrap:"wrap", gap:8 }}>
                    {f.options.map(o => {
                      const on = values[k] === o;
                      return (
                        <label key={o} style={chip(on)}>
                          <input type="radio" name={k} checked={on} style={{ accentColor:"var(--brown)" }}
                            onChange={() => setValues({ ...values, [k]: o })} /> {o}
                        </label>
                      );
                    })}
                  </div>
                ) : f.field_type === "checkbox" ? (
                  <div style={{ display:"flex", flexWrap:"wrap", gap:8 }}>
                    {f.options.map(o => {
                      const on = (values[k] || []).includes(o);
                      return (
                        <label key={o} style={chip(on)}>
                          <input type="checkbox" checked={on} style={{ accentColor:"var(--brown)" }}
                            onChange={() => toggleCheck(k, o)} /> {o}
                        </label>
                      );
                    })}
                  </div>
                ) : f.field_type === "file" ? (
                  <div>
                    <label style={{ display:"flex", alignItems:"center", gap:10, padding:"14px 16px",
                      border:`1.5px dashed var(--cream-dark)`, borderRadius:8, cursor:"pointer",
                      background:"var(--cream)", color:"var(--brown)", fontSize:13 }}>
                      <i className="ti ti-upload" style={{ fontSize:18 }} aria-hidden="true" />
                      <span>Click to attach documents (PDF, image, Word, Excel · max 5)</span>
                      <input type="file" multiple hidden
                        accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx"
                        onChange={(e) => setFiles(Array.from(e.target.files))} />
                    </label>
                    {files.length > 0 && (
                      <div style={{ marginTop:8, display:"flex", flexDirection:"column", gap:5 }}>
                        {files.map((file, i) => (
                          <div key={i} style={{ display:"flex", alignItems:"center", gap:8, fontSize:12,
                            color:"var(--text-mid)", background:"var(--cream)", padding:"6px 10px", borderRadius:5 }}>
                            <i className="ti ti-file" aria-hidden="true" />
                            <span style={{ flex:1, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{file.name}</span>
                            <i className="ti ti-x" style={{ cursor:"pointer" }} aria-hidden="true"
                              onClick={() => setFiles(files.filter((_, j) => j !== i))} />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : f.field_type === "email" ? (
                  <div>
                    <div style={{ display:"flex", gap:8 }}>
                      <input {...fp(k)} style={{ ...inputBase(k), flex:1 }} type="email"
                        readOnly={emailVerified}
                        value={values[k] || ""} onChange={set(k)} />
                      {!emailVerified ? (
                        <button type="button" onClick={() => sendEmailOtp(false)}
                          disabled={otpBusy || !values[k]}
                          style={{ ...btn, padding:"0 16px", fontSize:12, whiteSpace:"nowrap",
                            opacity:(otpBusy || !values[k]) ? .6 : 1 }}>
                          {otpBusy ? "Sending…" : emailOtpSent ? "Sent" : "Verify"}
                        </button>
                      ) : (
                        <span style={{ display:"flex", alignItems:"center", gap:5, color:"#15803d",
                          fontSize:12, fontWeight:700, padding:"0 10px", whiteSpace:"nowrap" }}>
                          <i className="ti ti-circle-check" aria-hidden="true" /> Verified
                        </span>
                      )}
                    </div>
                    {emailOtpSent && !emailVerified && (
                      <div style={{ marginTop:10, padding:12, background:"var(--cream)",
                        border:"1px solid var(--cream-dark)", borderRadius:8 }}>
                        <div style={{ fontSize:12, color:"var(--text-mid)", marginBottom:8 }}>
                          Enter the 6-digit OTP sent to <strong>{values[k]}</strong>
                        </div>
                        <div style={{ display:"flex", gap:8 }}>
                          <input value={emailOtpValue}
                            onChange={e => setEmailOtpValue(e.target.value.replace(/\D/g,"").slice(0,6))}
                            placeholder="6-digit OTP"
                            style={{ ...inputBase("emailOtpBox"), flex:1, letterSpacing:4, textAlign:"center" }} />
                          <button type="button" onClick={verifyEmailOtp}
                            disabled={otpBusy || emailOtpValue.length !== 6}
                            style={{ ...btn, padding:"0 16px", fontSize:12,
                              opacity:(otpBusy || emailOtpValue.length !== 6) ? .6 : 1 }}>
                            {otpBusy ? "Checking…" : "Confirm"}
                          </button>
                        </div>
                        <div style={{ marginTop:8, fontSize:12 }}>
                          {resendCooldown > 0 ? (
                            <span style={{ color:"var(--text-muted)" }}>Resend OTP in {resendCooldown}s</span>
                          ) : (
                            <span onClick={() => sendEmailOtp(true)}
                              style={{ color:"var(--brown)", cursor:"pointer", fontWeight:700 }}>
                              Resend OTP
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                    {otpError && <div style={{ marginTop:6, fontSize:12, color:"#b91c1c" }}>{otpError}</div>}
                  </div>
                ) : f.field_type === "tel" && k === "mobile" ? (
                  <>
                    <input {...fp(k)} style={inputBase(k)} type="tel" maxLength={10}
                      value={values[k] || ""}
                      onChange={e => setValues({ ...values, [k]: e.target.value.replace(/\D/g,"").slice(0,10) })} />
                    {values[k] && values[k].length !== 10 && (
                      <div style={{ marginTop:4, fontSize:11.5, color:"#b91c1c" }}>
                        Mobile number must be exactly 10 digits.
                      </div>
                    )}
                  </>
                ) : (
                  <input {...fp(k)} style={inputBase(k)}
                    type={f.field_type === "tel" ? "tel"
                      : f.field_type === "number" ? "number" : f.field_type === "date" ? "date"
                      : f.field_type === "time" ? "time" : "text"}
                    value={values[k] || ""} onChange={set(k)} />
                )}
              </div>
            );
          })}

          <button style={{ ...btn, width:"100%", marginTop:10, fontSize:15, padding:"13px",
            opacity: (busy || (fields.some(f => f.field_type === "email") && !emailVerified)) ? .6 : 1 }}
            disabled={busy || (fields.some(f => f.field_type === "email") && !emailVerified)} onClick={submit}>
            {busy ? "Submitting…" : "Submit Query"}
          </button>
          <div style={{ textAlign:"center", fontSize:11, color:"var(--text-muted)", marginTop:10 }}>
            <i className="ti ti-lock" style={{ marginRight:4 }} aria-hidden="true" />
            Your information is used only to respond to your query.
          </div>
        </div>
      </div>
    </div><Foot /></div>
  );
}

const lbl = { display:"block", fontSize:13, fontWeight:700, color:"var(--text-mid)", marginBottom:5 };
const btn = { padding:"11px 22px", background:"var(--brown)", color:"#fff", border:"none",
  borderRadius:8, fontSize:14, fontWeight:700, letterSpacing:.4, cursor:"pointer", fontFamily:"inherit" };
const errBox = { background:"#fdecea", border:"1px solid #f5c6cb", color:"#a12622",
  padding:"10px 14px", borderRadius:8, marginBottom:16, fontSize:13, display:"flex", alignItems:"center" };
const chip = (on) => ({ display:"inline-flex", alignItems:"center", gap:7, fontSize:13,
  padding:"8px 13px", borderRadius:20, cursor:"pointer",
  border:`1.5px solid ${on ? "var(--brown)" : "var(--cream-dark)"}`,
  background: on ? "var(--cream)" : "#fff", color: on ? "var(--brown)" : "var(--text-mid)",
  fontWeight: on ? 700 : 400 });
