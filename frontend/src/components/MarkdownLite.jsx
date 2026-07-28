// Minimal, safe markdown-subset renderer for Content Pages: no raw HTML injection,
// everything renders as real React elements. Supports:
//   # Heading, ## Subheading, **bold**, *italic*, [text](url), - bullets, 1. numbered lists,
//   blank-line-separated paragraphs.

function renderInline(text, keyPrefix) {
  // Split on **bold**, *italic*, and [text](url) without regex lookbehind (broad browser support).
  const tokens = [];
  let rest = text;
  let i = 0;
  const pattern = /(\*\*(.+?)\*\*)|(\*(.+?)\*)|(\[([^\]]+)\]\(([^)]+)\))/;
  while (rest.length) {
    const m = rest.match(pattern);
    if (!m) { tokens.push(rest); break; }
    if (m.index > 0) tokens.push(rest.slice(0, m.index));
    if (m[1]) tokens.push(<strong key={`${keyPrefix}-b${i++}`}>{m[2]}</strong>);
    else if (m[3]) tokens.push(<em key={`${keyPrefix}-i${i++}`}>{m[4]}</em>);
    else if (m[5]) tokens.push(
      <a key={`${keyPrefix}-l${i++}`} href={m[7]} target="_blank" rel="noopener noreferrer"
        style={{ color:"var(--brown)", fontWeight:600 }}>{m[6]}</a>
    );
    rest = rest.slice(m.index + m[0].length);
  }
  return tokens;
}

export default function MarkdownLite({ text }) {
  if (!text) return null;
  const lines = text.split("\n");
  const blocks = [];
  let list = null; // { type: 'ul'|'ol', items: [] }
  let para = [];

  function flushPara(key) {
    if (para.length) {
      blocks.push(<p key={`p${key}`} style={{ margin:"0 0 12px", lineHeight:1.7, color:"var(--text)" }}>
        {renderInline(para.join(" "), `p${key}`)}
      </p>);
      para = [];
    }
  }
  function flushList(key) {
    if (list) {
      const Tag = list.type;
      blocks.push(
        <Tag key={`l${key}`} style={{ margin:"0 0 12px", paddingLeft:22, lineHeight:1.7, color:"var(--text)" }}>
          {list.items.map((it, idx) => <li key={idx}>{renderInline(it, `li${key}-${idx}`)}</li>)}
        </Tag>
      );
      list = null;
    }
  }

  lines.forEach((raw, idx) => {
    const line = raw.trimEnd();
    if (!line.trim()) { flushPara(idx); flushList(idx); return; }

    const h1 = line.match(/^#\s+(.*)/);
    const h2 = line.match(/^##\s+(.*)/);
    const ul = line.match(/^[-*]\s+(.*)/);
    const ol = line.match(/^\d+\.\s+(.*)/);

    if (h1) { flushPara(idx); flushList(idx); blocks.push(<h2 key={idx} style={{ fontSize:19, fontWeight:800, color:"var(--brown)", margin:"18px 0 10px" }}>{renderInline(h1[1], `h${idx}`)}</h2>); }
    else if (h2) { flushPara(idx); flushList(idx); blocks.push(<h3 key={idx} style={{ fontSize:15.5, fontWeight:700, color:"var(--brown)", margin:"14px 0 8px" }}>{renderInline(h2[1], `h${idx}`)}</h3>); }
    else if (ul) { flushPara(idx); if (!list || list.type!=="ul") { flushList(idx); list = { type:"ul", items:[] }; } list.items.push(ul[1]); }
    else if (ol) { flushPara(idx); if (!list || list.type!=="ol") { flushList(idx); list = { type:"ol", items:[] }; } list.items.push(ol[1]); }
    else { flushList(idx); para.push(line); }
  });
  flushPara("end"); flushList("end");

  return <div>{blocks}</div>;
}
