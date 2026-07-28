import { useState } from "react";

// Generic panel chrome for every chart on the Analytics tabs.
// `children` is the compact chart (rendered inline in the grid).
// `renderFull`, if provided, renders a larger version inside the modal;
// otherwise the compact chart is reused at a bigger height.
// `tableColumns` + `tableRows`, if provided, render a data table under the
// full chart inside the modal ("full detail" = chart + numbers together).
export default function ChartCard({
  title, subtitle, children, renderFull, tableColumns, tableRows, height = 260,
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="chart-card" style={{
      background:"#fff", borderRadius:8, border:"1px solid var(--border)",
      boxShadow:"var(--shadow)", padding:"16px 18px", display:"flex", flexDirection:"column",
    }}>
      <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", marginBottom:10, gap:8 }}>
        <div>
          <div style={{ fontSize:11, fontWeight:700, color:"var(--brown)", textTransform:"uppercase", letterSpacing:.8 }}>
            {title}
          </div>
          {subtitle && <div style={{ fontSize:10.5, color:"var(--text-muted)", marginTop:2 }}>{subtitle}</div>}
        </div>
        <button onClick={()=>setOpen(true)} title="View full detail" className="icon-btn"
          style={{ flexShrink:0, width:26, height:26, borderRadius:5, border:"1px solid var(--border)",
            background:"#fff", color:"var(--brown)", cursor:"pointer", display:"flex",
            alignItems:"center", justifyContent:"center" }}>
          <i className="ti ti-arrows-maximize" style={{ fontSize:13 }} aria-hidden="true" />
        </button>
      </div>

      <div style={{ width:"100%", height }}>
        {children}
      </div>

      {open && (
        <div onClick={()=>setOpen(false)} style={{
          position:"fixed", inset:0, background:"rgba(20,12,4,.55)", zIndex:1000,
          display:"flex", alignItems:"center", justifyContent:"center", padding:24,
        }}>
          <div onClick={e=>e.stopPropagation()} style={{
            background:"#fff", borderRadius:10, width:"min(980px, 100%)", maxHeight:"88vh",
            overflowY:"auto", boxShadow:"var(--shadow-lg)", padding:"22px 26px",
          }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:16 }}>
              <div>
                <div style={{ fontSize:15, fontWeight:700, color:"var(--brown)" }}>{title}</div>
                {subtitle && <div style={{ fontSize:11.5, color:"var(--text-muted)", marginTop:3 }}>{subtitle}</div>}
              </div>
              <button onClick={()=>setOpen(false)} style={{ width:28, height:28, borderRadius:6,
                border:"1px solid var(--border)", background:"#fff", color:"var(--brown)", cursor:"pointer" }}>
                <i className="ti ti-x" style={{ fontSize:14 }} aria-hidden="true" />
              </button>
            </div>

            <div style={{ width:"100%", height:420, marginBottom: (tableRows && tableRows.length) ? 22 : 0 }}>
              {renderFull ? renderFull() : children}
            </div>

            {tableColumns && tableRows && tableRows.length > 0 && (
              <div style={{ overflowX:"auto", border:"1px solid var(--border)", borderRadius:6 }}>
                <table style={{ width:"100%", borderCollapse:"collapse", fontSize:12 }}>
                  <thead>
                    <tr style={{ background:"var(--cream)" }}>
                      {tableColumns.map(c=>(
                        <th key={c.key} style={{ textAlign:c.align||"left", padding:"8px 12px",
                          fontWeight:700, color:"var(--brown)", borderBottom:"1px solid var(--border)",
                          whiteSpace:"nowrap" }}>{c.label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {tableRows.map((row,i)=>(
                      <tr key={i} style={{ borderBottom:"1px solid var(--cream-mid)", background:i%2===0?"#fff":"#fafaf8" }}>
                        {tableColumns.map(c=>(
                          <td key={c.key} style={{ padding:"7px 12px", textAlign:c.align||"left" }}>
                            {c.render ? c.render(row) : row[c.key]}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
