import { useEffect, useState } from "react";
import api from "../utils/api";
import MarkdownLite from "../components/MarkdownLite";

export default function ContentPage({ slug }) {
  const [page,    setPage]    = useState(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState("");

  useEffect(() => {
    setLoading(true); setError(""); setPage(null);
    api.get(`/api/content-pages/${slug}`)
      .then(r => setPage(r.data))
      .catch(err => setError(err?.response?.data?.error || "Could not load this page."))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) return <div style={{ color:"var(--text-muted)", padding:40, textAlign:"center" }}>Loading…</div>;
  if (error)   return <div style={{ color:"var(--danger)", padding:20 }}>{error}</div>;
  if (!page)   return null;

  return (
    <div style={{ maxWidth:840 }}>
      <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:20 }}>
        <div style={{ width:38, height:38, borderRadius:8, background:"var(--brown)",
          display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
          <i className={`ti ti-${page.icon || "file-text"}`} style={{ fontSize:20, color:"#fff" }} aria-hidden="true" />
        </div>
        <div style={{ fontSize:18, fontWeight:800, color:"var(--brown)" }}>{page.title}</div>
      </div>
      <div style={{ background:"#fff", border:"1px solid var(--border)", borderRadius:8, padding:"24px 28px" }}>
        <MarkdownLite text={page.body} />
      </div>
    </div>
  );
}
