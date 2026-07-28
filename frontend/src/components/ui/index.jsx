import { useEffect, useRef } from "react";
import coefaLogo from "../../assets/coefa-logo.jpg";

// ---- Branding ----
export const BRAND = {
  portal:    "SAMADHANAM",
  owner:     "Comptroller & Auditor General of India",
  dev:       "CoEFA Hyderabad",
  developer: "Prateek Yadav · CoEFA Hyderabad",
  year:      2026,
};

// SAMADHANAM wordmark with the trailing "AM" highlighted in gold.
export function Samadhanam({ size = 18, light = false, accent, letterSpacing = 1.5, weight = 800 }) {
  const base = light ? "#ffffff" : "var(--brown)";
  const it   = accent || "var(--gold)";
  return (
    <span style={{ fontWeight: weight, letterSpacing, fontSize: size, lineHeight: 1 }}>
      <span style={{ color: it }}>CAG-</span><span style={{ color: base }}>SAMADHAAN</span>
    </span>
  );
}

// "Developed by CoEFA Hyderabad" credit line, with the CoEFA logo.
export function DevCredit({ dark = false, logo = true, align = "center", size = 11 }) {
  const col  = dark ? "rgba(255,255,255,.65)" : "var(--text-muted)";
  const strong = dark ? "rgba(255,255,255,.9)" : "var(--brown)";
  return (
    <div style={{ display:"flex", alignItems:"center", justifyContent:align, gap:8, fontSize:size, color:col }}>
      {logo && (
        <img src={coefaLogo} alt="CoEFA Hyderabad"
          style={{ height:22, width:"auto", objectFit:"contain", borderRadius:3,
            background: dark ? "rgba(255,255,255,.06)" : "#fff", padding:1 }} />
      )}
      <span>Developed by <strong style={{ color: strong }}>Centre of Excellence for Financial Audit (CoEFA) Hyderabad</strong></span>
    </div>
  );
}

export function Spinner({ size = 28 }) {
  return (
    <div style={{
      width: size, height: size,
      border: "2.5px solid var(--cream-dark)",
      borderTopColor: "var(--brown)",
      borderRadius: "50%",
      animation: "spin .7s linear infinite",
      flexShrink: 0,
    }} />
  );
}

export function LoaderWrap({ text = "Loading..." }) {
  return (
    <div style={{ display:"flex", alignItems:"center", justifyContent:"center",
      padding:"60px", flexDirection:"column", gap:12, color:"var(--text-muted)", fontSize:13 }}>
      <Spinner /><span>{text}</span>
    </div>
  );
}

export function StatusBadge({ status }) {
  const styles = {
    "Pending":             { bg:"#fff7ed", color:"#c2410c", border:"#fed7aa" },
    "Meeting Scheduled":   { bg:"#eff6ff", color:"#1d4ed8", border:"#bfdbfe" },
    "Escalated to Admin":        { bg:"#fff1f2", color:"#dc2626", border:"#fca5a5" },
    "Escalated to CoEFA":        { bg:"#faf5ff", color:"#7c3aed", border:"#d8b4fe" },
    "Escalated to PD-MSME":      { bg:"#eff6ff", color:"#0369a1", border:"#bae6fd" },
    "Escalated to Higher Officials": { bg:"#fdf4ff", color:"#9333ea", border:"#e9d5ff" },
    "Not Relevant":    { bg:"#f1f5f9", color:"#475569", border:"#cbd5e1" },
    "Resolved":            { bg:"#f0fdf4", color:"#15803d", border:"#bbf7d0" },
  };
  const s = styles[status] || styles["Pending"];
  return (
    <span style={{ display:"inline-flex", alignItems:"center", gap:4,
      padding:"2px 8px", borderRadius:3, fontSize:10, fontWeight:600,
      background:s.bg, color:s.color, border:`0.5px solid ${s.border}` }}>
      <span style={{ width:4, height:4, borderRadius:"50%", background:"currentColor" }} />
      {status || "Pending"}
    </span>
  );
}

export function GroupBadge({ group }) {
  return (
    <span style={{ padding:"2px 8px", borderRadius:3, fontSize:10, fontWeight:600,
      background:"var(--cream)", color:"var(--brown)", border:"0.5px solid var(--cream-dark)" }}>
      {group}
    </span>
  );
}

export function AssignedBadge({ name }) {
  if (!name) return <span style={{ fontSize:12, color:"var(--text-muted)" }}>—</span>;
  return (
    <span style={{ padding:"2px 8px", borderRadius:3, fontSize:10, fontWeight:600,
      background:"#f0fdf4", color:"#15803d", border:"0.5px solid #bbf7d0" }}>{name}</span>
  );
}

export function StatCard({ num, label, variant = "default", icon }) {
  const tops = {
    default:  "var(--brown)",
    warn:     "#c2410c",
    blue:     "#1d4ed8",
    success:  "#15803d",
    escalate: "#f57c00",
  };
  const iconBgs = {
    default:"var(--cream)", warn:"#fff7ed", blue:"#eff6ff",
    success:"#f0fdf4", escalate:"#fff3e0",
  };
  const iconColors = {
    default:"var(--brown)", warn:"#c2410c", blue:"#1d4ed8",
    success:"#15803d", escalate:"#f57c00",
  };
  return (
    <div style={{ background:"#fff", borderRadius:"var(--radius)", padding:"14px 16px",
      border:"1px solid var(--border)", borderTop:`3px solid ${tops[variant]}`,
      boxShadow:"var(--shadow)" }}>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:8 }}>
        <div style={{ fontSize:9, color:"var(--text-muted)", textTransform:"uppercase",
          letterSpacing:.8, fontWeight:700 }}>{label}</div>
        {icon && (
          <div style={{ width:26, height:26, borderRadius:4, background:iconBgs[variant],
            display:"flex", alignItems:"center", justifyContent:"center" }}>
            <i className={`ti ${icon}`} style={{ fontSize:14, color:iconColors[variant] }} aria-hidden="true" />
          </div>
        )}
      </div>
      <div style={{ fontSize:26, fontWeight:700, color:"var(--text)", lineHeight:1 }}>{num}</div>
    </div>
  );
}

export function Toast({ message, type, onHide }) {
  const timerRef = useRef(null);
  useEffect(() => {
    if (message) { clearTimeout(timerRef.current); timerRef.current = setTimeout(onHide, 3500); }
    return () => clearTimeout(timerRef.current);
  }, [message]);
  return (
    <div style={{
      position:"fixed", bottom:24, right:24, background:"var(--brown-dark)", color:"#fff",
      padding:"11px 18px", borderRadius:5, fontSize:13, zIndex:999,
      display:"flex", alignItems:"center", gap:8,
      borderLeft:`3px solid ${type==="success"?"#15803d":"#ef4444"}`,
      transform: message?"translateY(0)":"translateY(20px)",
      opacity: message?1:0, transition:"all .3s",
      pointerEvents: message?"auto":"none",
      boxShadow:"0 4px 20px rgba(0,0,0,.2)",
    }}>
      <i className={`ti ${type==="success"?"ti-circle-check":"ti-circle-x"}`}
        style={{ fontSize:16, color:type==="success"?"#4ade80":"#f87171" }} aria-hidden="true" />
      {message}
    </div>
  );
}

export function EmptyState({ icon = "ti-inbox", text = "No records found" }) {
  return (
    <div style={{ textAlign:"center", padding:"60px 20px", color:"var(--text-muted)" }}>
      <i className={`ti ${icon}`} style={{ fontSize:44, opacity:.2, display:"block", marginBottom:12 }} aria-hidden="true" />
      <div style={{ fontSize:13 }}>{text}</div>
    </div>
  );
}
