// LMS Knowledge Corner - view and download PDFs. Categories and documents are
// fully admin-managed from Manage -> Knowledge Corner, no hardcoded category list.
import { useState, useEffect } from "react";
import api from "../utils/api";

// A small, stable palette cycled across categories so each gets a consistent look
// without needing per-category configuration.
const PALETTE = [
  { bg:"#f0f9ff", border:"#bae6fd", fg:"#0369a1", chip:"#e0f2fe" },
  { bg:"#f0fdf4", border:"#bbf7d0", fg:"#15803d", chip:"#dcfce7" },
  { bg:"#fef9c3", border:"#fde68a", fg:"#a16207", chip:"#fef3c7" },
  { bg:"#fdf2f8", border:"#fbcfe8", fg:"#be185d", chip:"#fce7f3" },
  { bg:"#f5f3ff", border:"#ddd6fe", fg:"#6d28d9", chip:"#ede9fe" },
];
function colorFor(category, categories) {
  const idx = Math.max(0, categories.indexOf(category));
  return PALETTE[idx % PALETTE.length];
}

function DocCard({ doc, categories }) {
  const c = colorFor(doc.category, categories);
  const isLink = doc.type === "link";
  return (
    <div style={{ background:"#fff", border:"1px solid var(--border)", borderRadius:8,
      padding:"14px 16px", display:"flex", alignItems:"center", gap:12,
      boxShadow:"0 1px 4px rgba(0,0,0,.06)", transition:"box-shadow .15s" }}
      onMouseEnter={e=>e.currentTarget.style.boxShadow="var(--shadow-md)"}
      onMouseLeave={e=>e.currentTarget.style.boxShadow="0 1px 4px rgba(0,0,0,.06)"}>
      <div style={{ width:44, height:44, borderRadius:8, flexShrink:0,
        background: c.bg, border: `1px solid ${c.border}`,
        display:"flex", alignItems:"center", justifyContent:"center" }}>
        <i className={isLink ? "ti ti-external-link" : "ti ti-file-type-pdf"} style={{ fontSize:22, color: c.fg }} aria-hidden="true" />
      </div>
      <div style={{ flex:1, minWidth:0 }}>
        <div style={{ fontSize:13, fontWeight:700, color:"var(--text)",
          overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
          {doc.displayName}
        </div>
        <div style={{ display:"flex", gap:8, marginTop:3, alignItems:"center" }}>
          <span style={{ fontSize:10, padding:"1px 7px", borderRadius:99, fontWeight:700,
            background: c.chip, color: c.fg }}>
            {doc.category}
          </span>
          <span style={{ fontSize:10, color:"var(--text-muted)" }}>{isLink ? "Web Link" : `${doc.sizeKB} KB`}</span>
        </div>
      </div>
      <div style={{ display:"flex", gap:8, flexShrink:0 }}>
        <a href={doc.url} target="_blank" rel="noopener noreferrer"
          title={isLink ? "Open link in new tab" : "View in browser"}
          style={{ padding:"6px 11px", borderRadius:5, border:"1px solid var(--border)",
            background:"#fff", color:"var(--brown)", textDecoration:"none", fontSize:12,
            display:"flex", alignItems:"center", gap:4, fontWeight:600 }}>
          <i className={isLink ? "ti ti-external-link" : "ti ti-eye"} style={{ fontSize:13 }} aria-hidden="true" /> {isLink ? "Open" : "View"}
        </a>
        {!isLink && (
          <a href={doc.url} download title="Download PDF"
            style={{ padding:"6px 11px", borderRadius:5, border:"none",
              background:"var(--brown)", color:"#fff", textDecoration:"none", fontSize:12,
              display:"flex", alignItems:"center", gap:4, fontWeight:600 }}>
            <i className="ti ti-download" style={{ fontSize:13 }} aria-hidden="true" /> Save
          </a>
        )}
      </div>
    </div>
  );
}

export default function LmsPage() {
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);
  const [cat,     setCat]     = useState("All");
  const [search,  setSearch]  = useState("");
  const [error,   setError]   = useState("");

  useEffect(() => {
    api.get("/api/lms")
      .then(r => setData(r.data))
      .catch(() => setError("Could not load the Knowledge Corner. Please try again later."))
      .finally(() => setLoading(false));
  }, []);

  const allDocs = data?.documents || [];
  const categories = data?.categories || [];
  const filtered = allDocs.filter(d => {
    const matchCat = cat === "All" || d.category === cat;
    const matchSearch = !search || d.displayName.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  const inputSt = { padding:"8px 12px", borderRadius:6, border:"1px solid var(--border)",
    fontFamily:"inherit", fontSize:13, color:"var(--text)", background:"#fff", outline:"none", width:"100%" };

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom:22 }}>
        <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:4 }}>
          <div style={{ width:38, height:38, borderRadius:8, background:"var(--brown)",
            display:"flex", alignItems:"center", justifyContent:"center" }}>
            <i className="ti ti-books" style={{ fontSize:20, color:"#fff" }} aria-hidden="true" />
          </div>
          <div>
            <div style={{ fontSize:18, fontWeight:800, color:"var(--brown)" }}>Knowledge Corner</div>
            <div style={{ fontSize:11, color:"var(--text-muted)" }}>
              Reference documents and useful web links
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div style={{ color:"var(--text-muted)", padding:40, textAlign:"center" }}>
          Loading documents...
        </div>
      ) : error ? (
        <div style={{ color:"var(--danger)", padding:20 }}>{error}</div>
      ) : !allDocs.length ? (
        <div style={{ background:"#fff", border:"1px solid var(--border)", borderRadius:8,
          padding:"40px 28px", textAlign:"center", color:"var(--text-muted)" }}>
          <i className="ti ti-folder-open" style={{ fontSize:36, display:"block", marginBottom:12 }} aria-hidden="true" />
          <div style={{ fontSize:14, fontWeight:600 }}>Nothing here yet</div>
          <div style={{ fontSize:12, marginTop:6 }}>
            Documents and links can be added from Manage → Knowledge Corner.
          </div>
        </div>
      ) : (
        <>
          {/* Stats strip */}
          <div style={{ display:"flex", gap:12, flexWrap:"wrap", marginBottom:18 }}>
            <div style={{ background:"#fff", borderRadius:6, padding:"10px 16px",
              border:"1px solid var(--border)", display:"flex", flexDirection:"column" }}>
              <div style={{ fontSize:9.5, color:"var(--text-muted)", textTransform:"uppercase", letterSpacing:.6, marginBottom:2 }}>Total Entries</div>
              <div style={{ fontSize:20, fontWeight:800, color:"var(--brown)" }}>{allDocs.length}</div>
            </div>
            {categories.map(c => {
              const cc = colorFor(c, categories);
              return (
                <div key={c} style={{ background:"#fff", borderRadius:6, padding:"10px 16px",
                  border:"1px solid var(--border)", display:"flex", flexDirection:"column" }}>
                  <div style={{ fontSize:9.5, color:"var(--text-muted)", textTransform:"uppercase", letterSpacing:.6, marginBottom:2 }}>{c}</div>
                  <div style={{ fontSize:20, fontWeight:800, color:cc.fg }}>{allDocs.filter(d=>d.category===c).length}</div>
                </div>
              );
            })}
          </div>

          {/* Filters */}
          <div style={{ display:"flex", gap:10, marginBottom:18, flexWrap:"wrap" }}>
            <div style={{ flex:1, minWidth:200 }}>
              <input type="text" placeholder="Search by name..."
                value={search} onChange={e=>setSearch(e.target.value)} style={inputSt} />
            </div>
            <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
              {["All", ...categories].map(c=>(
                <button key={c} onClick={()=>setCat(c)}
                  style={{ padding:"8px 16px", borderRadius:6, fontSize:12, fontWeight:700,
                    border:"1px solid var(--border)", cursor:"pointer",
                    background: cat===c ? "var(--brown)" : "#fff",
                    color: cat===c ? "#fff" : "var(--text)" }}>
                  {c}
                </button>
              ))}
            </div>
          </div>

          {/* Results */}
          {!filtered.length ? (
            <div style={{ textAlign:"center", color:"var(--text-muted)", padding:40 }}>
              No documents match your search.
            </div>
          ) : (
            <>
              <div style={{ fontSize:11, color:"var(--text-muted)", marginBottom:12 }}>
                Showing {filtered.length} of {allDocs.length} entries
              </div>

              {(cat === "All" ? categories : [cat]).map(c => {
                const docsInCat = filtered.filter(d => d.category === c);
                if (!docsInCat.length) return null;
                const cc = colorFor(c, categories);
                return (
                  <div key={c}>
                    {cat === "All" && (
                      <div style={{ fontSize:12, fontWeight:700, color:cc.fg, textTransform:"uppercase",
                        letterSpacing:1, marginBottom:10, paddingBottom:6, borderBottom:`1px solid ${cc.border}` }}>
                        <i className="ti ti-book-2" aria-hidden="true" /> {c}
                      </div>
                    )}
                    <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(340px,1fr))", gap:10, marginBottom:22 }}>
                      {docsInCat.map(d=><DocCard key={d.id} doc={d} categories={categories} />)}
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </>
      )}
    </div>
  );
}
