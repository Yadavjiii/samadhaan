import { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import api from "../../utils/api";

function timeAgo(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleString("en-IN", { day:"2-digit", month:"short", year:"numeric", hour:"2-digit", minute:"2-digit" });
}

export default function CommentsSection({ ticketId }) {
  const { user } = useAuth();
  const [comments, setComments] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState("");
  const [showAdd,  setShowAdd]  = useState(false);
  const [newText,  setNewText]  = useState("");
  const [files,    setFiles]    = useState([]);
  const [busy,     setBusy]     = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editText,  setEditText]  = useState("");

  async function load() {
    setLoading(true); setError("");
    try { const { data } = await api.get(`/api/tickets/${ticketId}/comments`); setComments(data); }
    catch (err) { setError(err?.response?.data?.error || "Could not load comments."); }
    finally { setLoading(false); }
  }
  useEffect(() => { if (ticketId) load(); }, [ticketId]);

  async function postComment() {
    if (!newText.trim() && files.length === 0) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("text", newText.trim());
      files.forEach(f => fd.append("attachments", f));
      await api.post(`/api/tickets/${ticketId}/comments`, fd, { headers: { "Content-Type": "multipart/form-data" } });
      setNewText(""); setFiles([]); setShowAdd(false);
      load();
    } catch (err) { setError(err?.response?.data?.error || "Could not post comment."); }
    finally { setBusy(false); }
  }

  function startEdit(c) { setEditingId(c.id); setEditText(c.text); }
  function cancelEdit() { setEditingId(null); setEditText(""); }

  async function saveEdit(commentId) {
    if (!editText.trim()) return;
    setBusy(true);
    try {
      await api.put(`/api/tickets/${ticketId}/comments/${commentId}`, { text: editText.trim() });
      cancelEdit();
      load();
    } catch (err) { setError(err?.response?.data?.error || "Could not update comment."); }
    finally { setBusy(false); }
  }

  const inputSt = { width:"100%", padding:"8px 10px", border:"1px solid var(--border)", borderRadius:4,
    fontSize:13, fontFamily:"inherit", boxSizing:"border-box", resize:"vertical" };

  return (
    <div style={{ marginBottom:16 }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8 }}>
        <label style={{ fontSize:11, fontWeight:700, color:"var(--text-mid)", textTransform:"uppercase", letterSpacing:.5 }}>
          Comments {comments.length > 0 && `(${comments.length})`}
        </label>
        <button type="button" onClick={() => setShowAdd(s => !s)}
          style={{ display:"flex", alignItems:"center", gap:5, padding:"4px 10px", borderRadius:4,
            border:"1px solid var(--brown)", background: showAdd ? "var(--brown)" : "#fff",
            color: showAdd ? "#fff" : "var(--brown)", fontSize:11.5, fontWeight:700, cursor:"pointer" }}>
          <i className="ti ti-message-circle-plus" style={{ fontSize:13 }} aria-hidden="true" />
          Add Comment
        </button>
      </div>

      {showAdd && (
        <div style={{ marginBottom:10 }}>
          <textarea value={newText} onChange={e=>setNewText(e.target.value)} rows={2}
            placeholder="Write a comment visible to everyone who can access this query..." style={inputSt} />
          <div style={{ display:"flex", alignItems:"center", gap:10, marginTop:6, flexWrap:"wrap" }}>
            <label style={{ display:"inline-flex", alignItems:"center", gap:5, padding:"5px 10px", borderRadius:4,
              border:"1px dashed var(--brown)", background:"#fff", color:"var(--brown)", fontSize:11.5,
              fontWeight:700, cursor:"pointer" }}>
              <i className="ti ti-paperclip" style={{ fontSize:14 }} aria-hidden="true" />
              Attach document
              <input type="file" multiple hidden
                onChange={e=>setFiles(prev=>[...prev, ...Array.from(e.target.files)].slice(0,5))} />
            </label>
            {files.length > 0 && (
              <span style={{ fontSize:11, color:"var(--text-muted)" }}>{files.length} file(s) selected</span>
            )}
          </div>
          {files.length > 0 && (
            <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginTop:6 }}>
              {files.map((f,idx)=>(
                <span key={idx} style={{ display:"inline-flex", alignItems:"center", gap:5, fontSize:11,
                  background:"var(--cream)", border:"1px solid var(--cream-dark)", borderRadius:99, padding:"2px 8px" }}>
                  <i className="ti ti-file" style={{ fontSize:12 }} aria-hidden="true" />
                  {f.name}
                  <i className="ti ti-x" style={{ fontSize:12, cursor:"pointer", color:"#b91c1c" }}
                    onClick={()=>setFiles(prev=>prev.filter((_,i)=>i!==idx))} aria-hidden="true" />
                </span>
              ))}
            </div>
          )}
          <div style={{ display:"flex", gap:8, marginTop:8 }}>
            <button type="button" onClick={postComment} disabled={busy || (!newText.trim() && files.length===0)}
              style={{ padding:"6px 14px", borderRadius:4, border:"none", background:"var(--brown)",
                color:"#fff", fontSize:12, fontWeight:700, cursor:"pointer", opacity:(busy||(!newText.trim()&&files.length===0))?.6:1 }}>
              {busy ? "Posting…" : "Post Comment"}
            </button>
            <button type="button" onClick={() => { setShowAdd(false); setNewText(""); setFiles([]); }}
              style={{ padding:"6px 14px", borderRadius:4, border:"1px solid var(--border)",
                background:"#fff", color:"var(--text-mid)", fontSize:12, cursor:"pointer" }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {error && <div style={{ fontSize:12, color:"#b91c1c", marginBottom:8 }}>{error}</div>}

      {loading ? (
        <div style={{ fontSize:12, color:"var(--text-muted)" }}>Loading comments…</div>
      ) : comments.length === 0 ? (
        <div style={{ fontSize:12, color:"var(--text-muted)", fontStyle:"italic" }}>No comments yet.</div>
      ) : (
        <div style={{ display:"flex", flexDirection:"column", gap:8, maxHeight:220, overflowY:"auto" }}>
          {comments.map(c => (
            <div key={c.id} style={{ background:"var(--cream)", border:"1px solid var(--cream-dark)",
              borderRadius:6, padding:"8px 12px" }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline", gap:8, marginBottom:4 }}>
                <div style={{ display:"flex", alignItems:"center", gap:6, flexWrap:"wrap" }}>
                  <span style={{ fontSize:12.5, fontWeight:700, color:"var(--brown)" }}>{c.authorName}</span>
                  {c.authorGroup && (
                    <span style={{ fontSize:10, padding:"1px 7px", borderRadius:99, fontWeight:700,
                      background:"#e0f2fe", color:"#0369a1" }}>{c.authorGroup}</span>
                  )}
                </div>
                <span style={{ fontSize:10.5, color:"var(--text-muted)", whiteSpace:"nowrap" }}>
                  {timeAgo(c.createdAt)}{c.edited ? " (edited)" : ""}
                </span>
              </div>

              {editingId === c.id ? (
                <div>
                  <textarea value={editText} onChange={e=>setEditText(e.target.value)} rows={2} style={inputSt} />
                  <div style={{ display:"flex", gap:8, marginTop:6 }}>
                    <button type="button" onClick={()=>saveEdit(c.id)} disabled={busy || !editText.trim()}
                      style={{ padding:"5px 12px", borderRadius:4, border:"none", background:"var(--brown)",
                        color:"#fff", fontSize:11.5, fontWeight:700, cursor:"pointer" }}>
                      Save
                    </button>
                    <button type="button" onClick={cancelEdit}
                      style={{ padding:"5px 12px", borderRadius:4, border:"1px solid var(--border)",
                        background:"#fff", color:"var(--text-mid)", fontSize:11.5, cursor:"pointer" }}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <div style={{ fontSize:12.5, color:"var(--text)", whiteSpace:"pre-wrap", lineHeight:1.5 }}>{c.text}</div>
                  {Array.isArray(c.attachments) && c.attachments.length > 0 && (
                    <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginTop:6 }}>
                      {c.attachments.map((a,idx)=>(
                        <a key={idx} href={a.path} target="_blank" rel="noopener noreferrer"
                          style={{ display:"inline-flex", alignItems:"center", gap:5, fontSize:11, fontWeight:600,
                            textDecoration:"none", color:"var(--brown)", background:"#fff",
                            border:"1px solid var(--cream-dark)", borderRadius:99, padding:"3px 10px" }}>
                          <i className="ti ti-paperclip" style={{ fontSize:12 }} aria-hidden="true" />
                          {a.name}
                        </a>
                      ))}
                    </div>
                  )}
                  {c.canEdit && (
                    <span onClick={()=>startEdit(c)}
                      style={{ fontSize:11, color:"var(--brown)", fontWeight:700, cursor:"pointer", display:"inline-block", marginTop:4 }}>
                      Edit
                    </span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
