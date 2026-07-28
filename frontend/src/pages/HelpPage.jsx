import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import api from "../utils/api";
import { LoaderWrap, Toast, EmptyState } from "../components/ui";
import HelpModal from "../components/admin/HelpModal";

export default function HelpPage() {
  const { role } = useAuth();
  const isSuperAdmin = role === "super_admin";
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null); // {contact} | {new:true}
  const [toast, setToast] = useState({ message:"", type:"success" });
  const show = (message,type="success") => setToast({ message, type });

  async function load() {
    setLoading(true);
    try { const res = await api.get("/api/help"); setContacts(res.data); }
    catch { show("Failed to load help contacts", "error"); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  async function del(id) {
    if (!window.confirm("Delete this help contact?")) return;
    try { await api.delete(`/api/help/${id}`); show("Contact deleted"); load(); }
    catch (e) { show(e.response?.data?.error || "Delete failed", "error"); }
  }

  // group by category
  const groups = {};
  contacts.forEach(c => { (groups[c.category || "General"] ||= []).push(c); });

  return (
    <div style={{ flex:1, overflowY:"auto", padding:"20px 28px" }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-end",
        marginBottom:16, paddingBottom:10, borderBottom:"2px solid var(--brown)" }}>
        <div>
          <div style={{ fontSize:16, fontWeight:700, color:"var(--brown)" }}>Help &amp; Support</div>
          <div style={{ fontSize:11, color:"var(--text-muted)", marginTop:2 }}>
            Contact details for assistance with the portal and your queries
          </div>
        </div>
        {isSuperAdmin && (
          <button onClick={()=>setModal({ new:true })} style={{ display:"inline-flex", alignItems:"center", gap:7,
            padding:"8px 16px", background:"var(--brown)", color:"#fff", border:"none", borderRadius:4,
            cursor:"pointer", fontSize:12, fontWeight:700 }}>
            <i className="ti ti-plus" aria-hidden="true" /> Add Contact
          </button>
        )}
      </div>

      {loading ? <LoaderWrap text="Loading..." /> :
        !contacts.length ? <EmptyState icon="ti-headset" text="No help contacts added yet" /> : (
        Object.entries(groups).map(([cat, items]) => (
          <div key={cat} style={{ marginBottom:22 }}>
            <div style={{ fontSize:12, fontWeight:700, color:"var(--brown)", textTransform:"uppercase",
              letterSpacing:1, marginBottom:10 }}>{cat}</div>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(280px,1fr))", gap:14 }}>
              {items.map(c => (
                <div key={c.id} style={{ background:"#fff", border:"1px solid var(--border)",
                  borderRadius:"var(--radius)", boxShadow:"var(--shadow)", padding:"14px 16px", position:"relative",
                  opacity: c.is_active ? 1 : .55 }}>
                  {isSuperAdmin && (
                    <div style={{ position:"absolute", top:10, right:10, display:"flex", gap:10 }}>
                      <i title="Edit" className="ti ti-edit" onClick={()=>setModal({ contact:c })}
                        style={{ cursor:"pointer", color:"var(--brown)", fontSize:15 }} aria-hidden="true" />
                      <i title="Delete" className="ti ti-trash" onClick={()=>del(c.id)}
                        style={{ cursor:"pointer", color:"var(--warn)", fontSize:15 }} aria-hidden="true" />
                    </div>
                  )}
                  {c.name && <div style={{ fontSize:14, fontWeight:700, color:"var(--text)" }}>{c.name}</div>}
                  {c.designation && <div style={{ fontSize:11, color:"var(--text-muted)", marginTop:1 }}>{c.designation}</div>}
                  <div style={{ marginTop:10, display:"flex", flexDirection:"column", gap:6 }}>
                    {c.email && (
                      <a href={`mailto:${c.email}`} style={{ display:"flex", alignItems:"center", gap:7,
                        fontSize:12, color:"var(--brown)", textDecoration:"none" }}>
                        <i className="ti ti-mail" aria-hidden="true" /> {c.email}
                      </a>
                    )}
                    {c.phone && (
                      <a href={`tel:${c.phone}`} style={{ display:"flex", alignItems:"center", gap:7,
                        fontSize:12, color:"var(--brown)", textDecoration:"none" }}>
                        <i className="ti ti-phone" aria-hidden="true" /> {c.phone}
                      </a>
                    )}
                  </div>
                  {c.notes && <div style={{ fontSize:12, color:"var(--text-mid)", marginTop:10, lineHeight:1.5 }}>{c.notes}</div>}
                  {isSuperAdmin && c.is_active !== 1 && (
                    <div style={{ fontSize:9, color:"var(--warn)", marginTop:8, fontWeight:700 }}>HIDDEN (inactive)</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))
      )}

      {modal && (
        <HelpModal contact={modal.contact} onClose={()=>setModal(null)}
          onSaved={(msg,type)=>{ show(msg,type); load(); }} />
      )}
      <Toast message={toast.message} type={toast.type} onHide={()=>setToast({ message:"", type:"success" })} />
    </div>
  );
}
