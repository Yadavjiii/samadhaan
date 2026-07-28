/*
 * SAMADHANAM Desk — CAG Help Desk Portal
 * Developed by CoEFA Hyderabad
 * Copyright (c) 2026 Comptroller & Auditor General of India / CoEFA Hyderabad.
 */
import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { Samadhanam, DevCredit } from "../components/ui";
import PublicHelpButton from "../components/PublicHelpButton";
import cagLogo from "../assets/cag-logo.png";
import samadhanamLogo from "../assets/samadhanam-logo.png";

export default function LoginPage() {
  const { login, verifyOtp, resendOtp } = useAuth();
  const [step,     setStep]     = useState("password");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otp,       setOtp]       = useState("");
  const [pendingToken, setPendingToken] = useState("");
  const [maskedEmail,  setMaskedEmail]  = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [error,    setError]    = useState("");
  const [loading,  setLoading]  = useState(false);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setInterval(() => setResendCooldown(c => (c <= 1 ? 0 : c - 1)), 1000);
    return () => clearInterval(t);
  }, [resendCooldown]);

  async function handleLogin() {
    setError("");
    if (!username || !password) { setError("Please enter your credentials"); return; }
    setLoading(true);
    try {
      const res = await login(username.trim(), password);
      if (res?.otpRequired) {
        setPendingToken(res.pendingToken);
        setMaskedEmail(res.maskedEmail || "");
        setStep("otp");
        setResendCooldown(30);
      }
    }
    catch (err) { setError(err.response?.data?.error || "Invalid username or password"); }
    finally { setLoading(false); }
  }

  async function handleVerify() {
    setError("");
    if (!otp || otp.length !== 6) { setError("Enter the 6-digit OTP"); return; }
    setLoading(true);
    try { await verifyOtp(pendingToken, otp); }
    catch (err) { setError(err.response?.data?.error || "Incorrect OTP. Please try again."); }
    finally { setLoading(false); }
  }

  async function handleResend() {
    if (resendCooldown > 0) return;
    setError("");
    try { await resendOtp(pendingToken); setResendCooldown(30); }
    catch (err) { setError(err.response?.data?.error || "Could not resend OTP."); }
  }

  function backToPassword() {
    setStep("password"); setOtp(""); setError(""); setPendingToken(""); setMaskedEmail("");
  }

  const errorBox = error && (
    <div style={{ marginTop:14, padding:"10px 12px", background:"var(--danger-bg)",
      border:"1px solid var(--danger-bd)", borderRadius:8, fontSize:12.5, color:"var(--danger)",
      display:"flex", alignItems:"center", gap:7 }}>
      <i className="ti ti-alert-circle" style={{ fontSize:15 }} aria-hidden="true" />
      {error}
    </div>
  );

  return (
    <div className="login-wrap">
      {/* Brand panel */}
      <div className="login-brand">
        <i className="ti ti-shield-check em" aria-hidden="true" />
        <div style={{ display:"flex", alignItems:"center", gap:12 }}>
          <img src={cagLogo} alt="" style={{ height:70, width:70, objectFit:"contain" }} />
          <div style={{ fontSize:18, color:"#CBD6E8", lineHeight:1.4 }}>
            भारत के नियंत्रक एवं महालेखापरीक्षक<br />
            <span style={{ color:"#fff", fontWeight:600 }}>Comptroller &amp; Auditor General of India</span>
          </div>
        </div>

        <div style={{ marginTop: 46 }}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
        }}
      >
        <img
          src={samadhanamLogo}
          alt="SAMADHANAM"
          style={{
            height: 150,
            width: 150,
            objectFit: "contain",
            background: "#fff",
            marginBottom: 16,
          }}
        />

        <div
          className="font-display"
          style={{
            fontSize: 34,
            fontWeight: 700,
            letterSpacing: 1,
            color: "#fff",
            lineHeight: 1,
          }}
        >
          CAG<span style={{ color: "var(--gold-light)" }}>-SAMADHAAN</span>
        </div>

        <div
          style={{
            color: "#B9C6DD",
            fontSize: 13,
            marginTop: 8,
            letterSpacing: 0.3,
          }}
        >
          CAG Help Desk &amp; Query Portal
        </div>
      </div>

      <p
        style={{
          color: "#CBD6E8",
          fontSize: 14,
          lineHeight: 1.75,
          marginTop: 22,
          maxWidth: 420,
          textAlign: "center",
          marginInline: "auto",
        }}
      >
        {/* Optional description here */}
      </p>
    </div>

        <div className="feats">
          {[
            ["ti-shield-lock",  "Secure Government Portal"],
            ["ti-ticket",       "Manage & Track Queries"],
            ["ti-video",        "Schedule Consultations"],
            ["ti-chart-bar",    "Smart Support | Speedy Solutions"],
          ].map(([icon, text]) => (
            <div className="feat" key={text}><i className={`ti ${icon}`} aria-hidden="true" />{text}</div>
          ))}
        </div>

        <div style={{ marginTop:34, display:"flex", alignItems:"center", gap:8 }}>
          <DevCredit dark size={11} />
          <span style={{ color:"rgba(255,255,255,.3)", fontSize:11 }}>·</span>
          <span style={{ color:"rgba(255,255,255,.4)", fontSize:11 }}>© {new Date().getFullYear()} CAG of India</span>
        </div>
      </div>

      {/* Form panel */}
      <div className="login-main">
        <div style={{ position:"absolute", top:20, right:24 }}><PublicHelpButton variant="bar" /></div>

        <div className="login-card">
          <div className="font-display" style={{ fontSize:24, fontWeight:700, color:"var(--brown)" }}>
            {step === "password" ? "Sign in" : "Verify your identity"}
          </div>
          <div style={{ fontSize:13, color:"var(--text-muted)", margin:"6px 0 26px" }}>
            {step === "password" ? "Authorized personnel only" : "One-time password sent to your email"}
          </div>

          {step === "password" ? (
            <>
              <div className="fld">
                <label>Username</label>
                <input value={username} onChange={e => setUsername(e.target.value)}
                  placeholder="name@cag.gov.in" autoComplete="off"
                  onKeyDown={e => e.key==="Enter" && handleLogin()} />
              </div>
              <div className="fld">
                <label>Password</label>
                <div style={{ position:"relative" }}>
                  <input type={showPassword ? "text" : "password"} value={password}
                    onChange={e => setPassword(e.target.value)}
                    onKeyDown={e => e.key==="Enter" && handleLogin()}
                    placeholder="Enter password" style={{ paddingRight:38 }} />
                  <i className={`ti ${showPassword ? "ti-eye-off" : "ti-eye"}`}
                    onClick={() => setShowPassword(s => !s)}
                    title={showPassword ? "Hide password" : "Show password"}
                    style={{ position:"absolute", right:12, top:"50%", transform:"translateY(-50%)",
                      fontSize:17, color:"var(--text-muted)", cursor:"pointer" }} />
                </div>
              </div>
              <button className="btn-block" onClick={handleLogin} disabled={loading}>
                {loading ? "Signing in…" : "Sign in"}
              </button>
              {errorBox}
              <div style={{ marginTop:18, padding:"11px 13px", background:"var(--cream)",
                border:"1px solid var(--border)", borderRadius:9, fontSize:12, color:"var(--brown-light)",
                display:"flex", alignItems:"center", gap:8 }}>
                <i className="ti ti-info-circle" style={{ fontSize:15 }} aria-hidden="true" />
                For login credentials, contact your system administrator.
              </div>
            </>
          ) : (
            <>
              <div style={{ marginBottom:16, fontSize:13, color:"var(--text-mid)", lineHeight:1.6 }}>
                <i className="ti ti-shield-lock" style={{ fontSize:15, marginRight:6, color:"var(--brown)" }} aria-hidden="true" />
                We've sent a 6-digit code to <strong>{maskedEmail || "your registered email"}</strong>.
              </div>
              <div className="fld">
                <label>Enter OTP</label>
                <input value={otp} maxLength={6}
                  onChange={e => setOtp(e.target.value.replace(/\D/g,"").slice(0,6))}
                  onKeyDown={e => e.key==="Enter" && handleVerify()}
                  placeholder="6-digit code"
                  style={{ letterSpacing:8, textAlign:"center", fontSize:18 }} />
              </div>
              <button className="btn-block" onClick={handleVerify} disabled={loading}>
                {loading ? "Verifying…" : "Verify and sign in"}
              </button>
              {errorBox}
              <div style={{ marginTop:16, display:"flex", justifyContent:"space-between", alignItems:"center", fontSize:12.5 }}>
                <span onClick={backToPassword} style={{ color:"var(--text-muted)", cursor:"pointer" }}>← Back</span>
                {resendCooldown > 0 ? (
                  <span style={{ color:"var(--text-muted)" }}>Resend in {resendCooldown}s</span>
                ) : (
                  <span onClick={handleResend} style={{ color:"var(--brown)", cursor:"pointer", fontWeight:600 }}>Resend OTP</span>
                )}
              </div>
            </>
          )}

          <div style={{ marginTop:30, textAlign:"center", fontSize:11, color:"var(--text-muted)" }}>
            <Samadhanam size={11} letterSpacing={1.2} /> · Secure sign-in
          </div>
        </div>
      </div>
    </div>
  );
}
