/** A small price line without axes: green if it ends higher than it began. */
export function PriceChart({ values, height = 60 }: { values: number[]; height?: number }) {
  if (values.length < 2) return null;
  const w = 320, min = Math.min(...values), max = Math.max(...values), span = max - min || 1, color = values.at(-1)! >= values[0]! ? "var(--pos)" : "var(--neg)";
  const pts = values.map((v, i) => `${((i / (values.length - 1)) * w).toFixed(1)},${(height - 3 - ((v - min) / span) * (height - 6)).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${height}`} width="100%" height={height} preserveAspectRatio="none" role="img" aria-label="Price">
      <polygon points={`0,${height} ${pts} ${w},${height}`} fill={color} opacity=".1" /><polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
