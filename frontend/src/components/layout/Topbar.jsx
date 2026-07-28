import { useAuth } from "../../context/AuthContext";

const MEETING_LINKS = {
  "Group I":    "https://teams.meeting.group1",
  "Group II":   "https://teams.meeting.group2",
  "Group III":  "https://teams.meeting.group3",
  "Group IV":   "https://teams.meeting.group4",
  "Group V":    "https://teams.meeting.group5",
  "Group VI":   "https://teams.meeting.group6",
  "Group VII":  "https://teams.meeting.group7",
  "Group VIII": "https://teams.meeting.group8",
};

export default function Topbar() {
  const { user, isAdmin, logout } = useAuth();
  const meetingLink = MEETING_LINKS[user];

  return (
    <div style={{
      background:"var(--navy)", padding:"0 28px", height:60,
      display:"flex", alignItems:"center", justifyContent:"space-between",
      flexShrink:0, boxShadow:"0 2px 12px rgba(0,0,0,.2)",
    }}>
      <div style={{ fontFamily:"Syne,sans-serif", fontSize:20, fontWeight:800,
        color:"#fff", letterSpacing:2 }}>
        PRAT<span style={{ color:"var(--accent)" }}>IT</span>
      </div>
      <div style={{ display:"flex", alignItems:"center", gap:16 }}>
        <div style={{ display:"flex", alignItems:"center", gap:8,
          color:"rgba(255,255,255,.8)", fontSize:14 }}>
          <span className="material-icons-round" style={{ fontSize:18, color:"rgba(255,255,255,.4)" }}>
            account_circle
          </span>
          {user}
          <span style={{
            background: isAdmin ? "var(--accent)" : "var(--blue)",
            color: isAdmin ? "var(--navy)" : "#fff",
            padding:"4px 12px", borderRadius:99, fontSize:12, fontWeight:600,
          }}>
            {isAdmin ? "Admin" : user}
          </span>
        </div>
        {!isAdmin && meetingLink && (
          <a href={meetingLink} target="_blank" rel="noreferrer" style={{
            padding:"7px 16px", background:"#4f46e5", color:"#fff",
            borderRadius:8, fontSize:13, fontWeight:600, textDecoration:"none",
            display:"flex", alignItems:"center", gap:6,
          }}>
            <span className="material-icons-round" style={{ fontSize:16 }}>video_call</span>
            Start Meeting
          </a>
        )}
        <button onClick={logout} style={{
          background:"rgba(255,255,255,.08)", border:"1px solid rgba(255,255,255,.15)",
          color:"rgba(255,255,255,.7)", padding:"6px 14px", borderRadius:6,
          cursor:"pointer", fontSize:13,
        }}>
          Sign Out
        </button>
      </div>
    </div>
  );
}
