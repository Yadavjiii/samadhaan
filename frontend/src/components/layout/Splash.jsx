import { useState, useEffect } from "react";
import samadhanamLogo from "../../assets/samadhanam-logo.png";

// Welcome screen: the logo appears large, then shrinks and lifts away to reveal
// the app. Shows once per browser session.
export default function Splash() {
  const [show, setShow] = useState(() => {
    try { return !sessionStorage.getItem("sam_splash_seen"); } catch { return true; }
  });
  const [hide, setHide] = useState(false);

  useEffect(() => {
    if (!show) return;
    const t1 = setTimeout(() => setHide(true), 3000);      // start shrink + fade
    const t2 = setTimeout(() => {
      setShow(false);
      try { sessionStorage.setItem("sam_splash_seen", "1"); } catch {}
    }, 2150);                                              // unmount after transition
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [show]);

  if (!show) return null;

  return (
    <div className={`splash${hide ? " hide" : ""}`} aria-hidden="true">
      <div className="splash-inner">
        <div className="splash-badge"><img src={samadhanamLogo} alt="" /></div>
        <div className="splash-wm">SAMADHAN<span>AM</span></div>
        <div className="splash-tag">CAG Help Desk · Query &amp; Grievance Portal</div>
      </div>
    </div>
  );
}
