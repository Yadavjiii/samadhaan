// Shared Y-axis tick for horizontal (layout="vertical") bar charts.
//
// Problem it solves: recharts wraps long category labels (member names, group
// names, office names) onto 2-3 lines. With short row heights the wrapped lines
// of adjacent bars overlap and become unreadable. This tick forces every label
// onto a SINGLE line, truncates it with an ellipsis to fit the axis width, and
// exposes the full text as a native SVG tooltip (<title>) shown on hover.
//
// Usage:
//   <YAxis type="category" dataKey="name" width={120}
//          tick={<CategoryTick width={120} fontSize={11} />} />
//
// recharts injects x / y / payload via cloneElement; width & fontSize are the
// props we pass in and must match the YAxis `width` for a clean fit.

export default function CategoryTick(props) {
  const { x, y, payload, width = 110, fontSize = 11, fill = "#475569" } = props;
  const full = String(payload?.value ?? "");

  // Approx glyph width for the app font (~0.58em). Leave a small right gutter so
  // the text never touches the bars.
  const maxChars = Math.max(4, Math.floor((width - 10) / (fontSize * 0.58)));
  const label = full.length > maxChars ? full.slice(0, maxChars - 1).trimEnd() + "\u2026" : full;

  return (
    <g transform={`translate(${x},${y})`}>
      {/* native hover tooltip with the untruncated label */}
      <title>{full}</title>
      <text
        x={0}
        y={0}
        dy={4}
        textAnchor="end"
        fontSize={fontSize}
        fill={fill}
        className="cat-tick"
      >
        {label}
      </text>
    </g>
  );
}
