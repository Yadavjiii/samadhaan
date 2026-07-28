import { createContext, useContext, useState, useEffect, useRef } from "react";
import api from "../utils/api";

const AuthContext = createContext(null);

// Idle-session security (applies once a real session is established via finalizeLogin).
const DEFAULT_IDLE_MINUTES = 30; // fallback if Site Settings hasn't loaded yet

export function AuthProvider({ children }) {
  const [user,    setUser]    = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isCoefa, setIsCoefa] = useState(false);
  const [isHQ,    setIsHQ]    = useState(false);
  const [isMSME,  setIsMSME]  = useState(false);
  const [group,   setGroup]   = useState("");
  const [role,    setRole]    = useState("");
  const [loading, setLoading] = useState(true);
  const [idleWarning, setIdleWarning] = useState(false);
  const [viewAllTickets,   setViewAllTickets]   = useState(false);
  const [canEditForm,      setCanEditForm]      = useState(false);
  const [isEscalationTeam, setIsEscalationTeam] = useState(false);
  const [homeLabel,        setHomeLabel]        = useState("");
  const [escalationTargets, setEscalationTargets] = useState([]);
  const [idleTimeoutMinutes, setIdleTimeoutMinutes] = useState(DEFAULT_IDLE_MINUTES);
  const [analyticsTabs, setAnalyticsTabs] = useState([]);
  const [username,      setUsername]      = useState("");
  const [canEditTickets, setCanEditTickets] = useState(true);
  const [editAllTickets, setEditAllTickets] = useState(false);
  const [seeAllMeetings, setSeeAllMeetings] = useState(false);
  const [viewAllReports, setViewAllReports] = useState(false);
  const [navHidden,     setNavHidden]     = useState([]);

  const idleTimers = useRef({ warn: null, logout: null });

  useEffect(() => {
    const token    = localStorage.getItem("samadhanam_token");
    const saved    = localStorage.getItem("samadhanam_user");
    const savedAdm = localStorage.getItem("samadhanam_admin");
    const savedGrp = localStorage.getItem("samadhanam_group");
    const savedRole= localStorage.getItem("samadhanam_role");
    if (token && saved) {
      api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
      setUser(saved);
      setIsAdmin(savedAdm === "true");
      setGroup(savedGrp || "");
      const r = savedRole || "";
      setRole(r);
      setIsCoefa(r === "coefa");
      setIsHQ(r === "hq");
      setIsMSME(r === "msme");
      setViewAllTickets(localStorage.getItem("samadhanam_view_all") === "true");
      setCanEditForm(localStorage.getItem("samadhanam_edit_form") === "true");
      setIsEscalationTeam(localStorage.getItem("samadhanam_escalation_team") === "true");
      setHomeLabel(localStorage.getItem("samadhanam_home_label") || "");
      try { setEscalationTargets(JSON.parse(localStorage.getItem("samadhanam_escalation_targets") || "[]")); }
      catch { setEscalationTargets([]); }
      setIdleTimeoutMinutes(parseInt(localStorage.getItem("samadhanam_idle_timeout")) || DEFAULT_IDLE_MINUTES);
      try { setAnalyticsTabs(JSON.parse(localStorage.getItem("samadhanam_analytics_tabs") || "[]")); }
      catch { setAnalyticsTabs([]); }
      setUsername(localStorage.getItem("samadhanam_username") || "");
      setCanEditTickets(localStorage.getItem("samadhanam_edit_tickets") !== "false");
      setEditAllTickets(localStorage.getItem("samadhanam_edit_all") === "true");
      setSeeAllMeetings(localStorage.getItem("samadhanam_see_all_meetings") === "true");
      setViewAllReports(localStorage.getItem("samadhanam_view_all_reports") === "true");
      try { setNavHidden(JSON.parse(localStorage.getItem("samadhanam_nav_hidden") || "[]")); }
      catch { setNavHidden([]); }
    }
    setLoading(false);
  }, []);

  function finalizeLogin(data) {
    const { token, user: u, isAdmin: adm, role: r, group: g,
      viewAllTickets: vat, canEditForm: cef, isEscalationTeam: iet, homeLabel: hl, escalationTargets: et,
      idleTimeoutMinutes: itm, analyticsTabs: at, username: un, canEditTickets: cet, navHidden: nh, editAllTickets: eat, seeAllMeetings: sam, viewAllReports: var_ } = data;
    api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
    localStorage.setItem("samadhanam_token", token);
    localStorage.setItem("samadhanam_user",  u);
    localStorage.setItem("samadhanam_admin", adm);
    localStorage.setItem("samadhanam_group", g || "");
    if (r) localStorage.setItem("samadhanam_role", r);
    localStorage.setItem("samadhanam_view_all", !!vat);
    localStorage.setItem("samadhanam_edit_form", !!cef);
    localStorage.setItem("samadhanam_escalation_team", !!iet);
    localStorage.setItem("samadhanam_home_label", hl || "");
    localStorage.setItem("samadhanam_escalation_targets", JSON.stringify(et || []));
    localStorage.setItem("samadhanam_idle_timeout", itm || DEFAULT_IDLE_MINUTES);
    localStorage.setItem("samadhanam_analytics_tabs", JSON.stringify(at || []));
    localStorage.setItem("samadhanam_username", un || "");
    localStorage.setItem("samadhanam_edit_tickets", cet === false ? "false" : "true");
    localStorage.setItem("samadhanam_edit_all", eat ? "true" : "false");
    localStorage.setItem("samadhanam_see_all_meetings", sam ? "true" : "false");
    localStorage.setItem("samadhanam_view_all_reports", var_ ? "true" : "false");
    localStorage.setItem("samadhanam_nav_hidden", JSON.stringify(nh || []));
    setUser(u); setIsAdmin(adm); setGroup(g || ""); setRole(r || "");
    setIsCoefa(r === "coefa");
    setIsHQ(r === "hq");
    setIsMSME(r === "msme");
    setViewAllTickets(!!vat); setCanEditForm(!!cef); setIsEscalationTeam(!!iet); setHomeLabel(hl || "");
    setEscalationTargets(et || []);
    setIdleTimeoutMinutes(itm || DEFAULT_IDLE_MINUTES);
    setAnalyticsTabs(at || []);
    setUsername(un || "");
    setCanEditTickets(cet === false ? false : true);
    setEditAllTickets(!!eat);
    setSeeAllMeetings(!!sam);
    setViewAllReports(!!var_);
    setNavHidden(nh || []);
    return { user: u, isAdmin: adm, group: g, role: r };
  }

  // Step 1: username + password. Returns { otpRequired, pendingToken, maskedEmail }
  // for Member/CoEFA/PD-MSME/HQ, or finalizes the session directly for Admin/Super Admin.
  async function login(username, password) {
    const res = await api.post("/api/auth/login", { username, password });
    if (res.data.otpRequired) {
      return { otpRequired: true, pendingToken: res.data.pendingToken, maskedEmail: res.data.maskedEmail };
    }
    return finalizeLogin(res.data);
  }

  // Step 2: OTP entry.
  async function verifyOtp(pendingToken, otp) {
    const res = await api.post("/api/auth/verify-otp", { pendingToken, otp });
    return finalizeLogin(res.data);
  }

  async function resendOtp(pendingToken) {
    await api.post("/api/auth/resend-otp", { pendingToken });
  }

  function logout() {
    clearIdleTimers();
    setIdleWarning(false);
    localStorage.removeItem("samadhanam_token");
    localStorage.removeItem("samadhanam_user");
    localStorage.removeItem("samadhanam_admin");
    localStorage.removeItem("samadhanam_group");
    localStorage.removeItem("samadhanam_role");
    localStorage.removeItem("samadhanam_view_all");
    localStorage.removeItem("samadhanam_edit_form");
    localStorage.removeItem("samadhanam_escalation_team");
    localStorage.removeItem("samadhanam_home_label");
    localStorage.removeItem("samadhanam_escalation_targets");
    localStorage.removeItem("samadhanam_idle_timeout");
    localStorage.removeItem("samadhanam_analytics_tabs");
    localStorage.removeItem("samadhanam_username");
    localStorage.removeItem("samadhanam_edit_tickets");
    localStorage.removeItem("samadhanam_edit_all");
    localStorage.removeItem("samadhanam_see_all_meetings");
    localStorage.removeItem("samadhanam_view_all_reports");
    localStorage.removeItem("samadhanam_nav_hidden");
    delete api.defaults.headers.common["Authorization"];
    setUser(null); setIsAdmin(false); setGroup(""); setRole(""); setIsCoefa(false); setIsHQ(false); setIsMSME(false);
    setViewAllTickets(false); setCanEditForm(false); setIsEscalationTeam(false); setHomeLabel("");
    setEscalationTargets([]); setIdleTimeoutMinutes(DEFAULT_IDLE_MINUTES); setAnalyticsTabs([]);
    setUsername(""); setCanEditTickets(true); setNavHidden([]); setEditAllTickets(false); setSeeAllMeetings(false); setViewAllReports(false);
  }

  function clearIdleTimers() {
    clearTimeout(idleTimers.current.warn);
    clearTimeout(idleTimers.current.logout);
  }
  function resetIdleTimers() {
    clearIdleTimers();
    setIdleWarning(false);
    const logoutMs = Math.max(1, idleTimeoutMinutes) * 60 * 1000;
    const warnMs   = Math.max(0, logoutMs - 5 * 60 * 1000); // warn 5 min before logout
    idleTimers.current.warn   = setTimeout(() => setIdleWarning(true), warnMs);
    idleTimers.current.logout = setTimeout(() => { logout(); }, logoutMs);
  }
  function staySignedIn() { resetIdleTimers(); }

  // Auto-logout on inactivity, once signed in. Runs for every role including Admin,
  // since idle timeout is a session-hygiene control independent of the 2FA requirement.
  useEffect(() => {
    if (!user) { clearIdleTimers(); return; }
    const events = ["mousemove", "keydown", "click", "scroll", "touchstart"];
    const handler = () => resetIdleTimers();
    events.forEach(e => window.addEventListener(e, handler));
    resetIdleTimers();
    return () => {
      events.forEach(e => window.removeEventListener(e, handler));
      clearIdleTimers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  return (
    <AuthContext.Provider value={{
      user, isAdmin, isCoefa, isHQ, isMSME, group, role, loading,
      login, verifyOtp, resendOtp, logout,
      idleWarning, staySignedIn,
      viewAllTickets, canEditForm, isEscalationTeam, homeLabel, escalationTargets, analyticsTabs,
      username, canEditTickets, navHidden, editAllTickets, seeAllMeetings, viewAllReports,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() { return useContext(AuthContext); }
