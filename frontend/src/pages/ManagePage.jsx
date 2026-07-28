import { useState } from "react";
import UserManagement  from "../components/admin/UserManagement";
import IndAsRouting    from "../components/admin/IndAsRouting";
import RoleManagement  from "../components/admin/RoleManagement";
import GroupManagement from "../components/admin/GroupManagement";
import LmsManagement   from "../components/admin/LmsManagement";
import ContentPageManagement from "../components/admin/ContentPageManagement";
import SiteSettings    from "../components/admin/SiteSettings";

export default function ManagePage() {
  const [tab, setTab] = useState("users");
  const Tab = ({ id, label }) => (
    <div onClick={()=>setTab(id)} style={{
      padding:"8px 16px", fontSize:13, cursor:"pointer",
      color: tab===id ? "var(--brown)" : "var(--text-mid)",
      borderBottom: tab===id ? "2px solid var(--brown)" : "2px solid transparent",
      fontWeight: tab===id ? 700 : 400 }}>{label}</div>
  );
  return (
    <div style={{ flex:1, overflowY:"auto", padding:"20px 28px" }}>
      <div style={{ marginBottom:14, paddingBottom:10, borderBottom:"2px solid var(--brown)" }}>
        <div style={{ fontSize:16, fontWeight:700, color:"var(--brown)" }}>Super Admin · Manage</div>
        <div style={{ fontSize:11, color:"var(--text-muted)", marginTop:2 }}>
          Users, roles & permissions, groups, query routing, Knowledge Corner, and Content Pages, changes here apply immediately across the app
        </div>
      </div>
      <div style={{ display:"flex", gap:6, marginBottom:16, borderBottom:"1px solid var(--border)", flexWrap:"wrap" }}>
        <Tab id="users"   label="Users & Logins" />
        <Tab id="roles"   label="Roles & Permissions" />
        <Tab id="groups"  label="Groups" />
        <Tab id="routing" label="Category Routing" />
        <Tab id="lms"     label="Knowledge Corner" />
        <Tab id="pages"   label="Content Pages" />
        <Tab id="settings" label="Site Settings" />
      </div>
      {tab==="users"   && <UserManagement />}
      {tab==="roles"   && <RoleManagement />}
      {tab==="groups"  && <GroupManagement />}
      {tab==="routing" && <IndAsRouting />}
      {tab==="lms"     && <LmsManagement />}
      {tab==="pages"   && <ContentPageManagement />}
      {tab==="settings" && <SiteSettings />}
    </div>
  );
}
