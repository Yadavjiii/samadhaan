/*
 * SAMADHANAM Desk — CAG Help Desk Portal Query Management Portal
 * Developed by CoEFA Hyderabad · Developer: Prateek Yadav, CoEFA Hyderabad
 * Copyright (c) 2026 Comptroller & Auditor General of India / CoEFA Hyderabad.
 * All rights reserved. See COPYRIGHT.txt.
 */
import { useState, useEffect } from "react";
import cagLogo    from "../../assets/cag-logo.png";
import samadhanamLogo from "../../assets/samadhanam-logo.png";
import { Samadhanam } from "../ui";

// true when the screen is phone-sized
function useIsMobile(bp = 720) {
  const get = () => (typeof window !== "undefined" ? window.innerWidth < bp : false);
  const [mobile, setMobile] = useState(get);
  useEffect(() => {
    const onResize = () => setMobile(get());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [bp]);
  return mobile;
}

export default function GovHeader() {
  const m = useIsMobile();

  return (
    <div style={{
      background: "var(--cream)", borderBottom: "1px solid var(--border)",
      padding: m ? "7px 14px" : "9px 30px",
      display: "flex", alignItems: "center", gap: m ? 10 : 18,
      flexWrap: m ? "wrap" : "nowrap",
    }}>
      {/* Official CAG identity */}
      <img src={cagLogo} alt="Comptroller & Auditor General of India"
        style={{ height: m ? 40 : 52, width: m ? 40 : 52, objectFit: "contain", flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: m ? 10 : 13, fontWeight: 700, color: "var(--brown)", marginBottom: 1 }}>
          भारत के नियंत्रक एवं महालेखापरीक्षक
        </div>
        <div className="font-display" style={{ fontSize: m ? 13 : 17, fontWeight: 700, color: "var(--brown)", letterSpacing: .2,
          lineHeight: 1.2 }}>
          Comptroller &amp; Auditor General of India
        </div>
        {!m && (
          <div style={{ fontSize: 10, color: "var(--brown-light)", marginTop: 1, letterSpacing: .4 }}>
            Supreme Audit Institution of India &nbsp;·&nbsp; Dedicated to Truth in Public Interest
          </div>
        )}
      </div>

      {/* Samadhanam Desk logo */}
      <img src={samadhanamLogo} alt="SAMADHANAM Desk"
        style={{ height: m ? 46 : 60, width: "auto", objectFit: "contain", flexShrink: 0 }} />

      {/* Portal wordmark — hidden on mobile to save space */}
      {!m && (
        <div style={{ flex: 1, textAlign: "right" }}>
          <Samadhanam size={22} />
          <div style={{ fontSize: 10, color: "var(--brown-light)", marginTop: 4, letterSpacing: .5 }}>
            CAG Help Desk & Query Portal
          </div>
        </div>
      )}
    </div>
  );
}
