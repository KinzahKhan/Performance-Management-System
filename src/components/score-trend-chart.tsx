// Small single-series bar chart for a quarterly score trend (0-100 scale).
// No client JS needed — hover tooltip is a native SVG <title> element, and
// with at most 4 bars every point is directly labeled (fine at this scale;
// the "never label every point" rule targets dense series, not a 4-bar
// quarterly summary). Color: palette slot 1 (blue, #2a78d6) — single series,
// so no legend box is needed; the card heading names the series.
export function ScoreTrendChart({ data }: { data: { label: string; score: number }[] }) {
  if (data.length === 0) return null;

  const H = 120;
  const barW = 32;
  const gap = 24;
  const W = data.length * (barW + gap) + gap;

  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H + 34}`} preserveAspectRatio="xMinYMid meet" className="max-w-full">
      <line x1={0} y1={H} x2={W} y2={H} stroke="#e2e8f0" strokeWidth={1} />
      {data.map((d, i) => {
        const barH = Math.max((Math.max(0, Math.min(100, d.score)) / 100) * H, 3);
        const x = gap + i * (barW + gap);
        const y = H - barH;
        return (
          <g key={i}>
            <title>
              {d.label}: {d.score}/100
            </title>
            <rect x={x} y={y} width={barW} height={barH} rx={4} fill="#2a78d6" />
            <text x={x + barW / 2} y={y - 6} textAnchor="middle" fontSize="11" fontWeight="600" fill="#0f172a">
              {d.score}
            </text>
            <text x={x + barW / 2} y={H + 18} textAnchor="middle" fontSize="10" fill="#64748b">
              {d.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
