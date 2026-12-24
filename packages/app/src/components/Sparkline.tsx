/** Tiny line chart with a zero baseline (values in any unit). */
export function Sparkline({ values, height = 56 }: { values: number[]; height?: number }) {
  if (values.length < 2) return null;
  const w = 320;
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const span = max - min || 1;
  const x = (i: number) => (i / (values.length - 1)) * w;
  const y = (v: number) => height - 4 - ((v - min) / span) * (height - 8);
  const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const last = values[values.length - 1]!;
  return (
    <svg viewBox={`0 0 ${w} ${height}`} width="100%" height={height} preserveAspectRatio="none" role="img" aria-label="Chart">
      <line x1="0" x2={w} y1={y(0)} y2={y(0)} stroke="var(--line)" strokeDasharray="4 4" />
      <polygon points={`0,${y(0)} ${pts} ${w},${y(0)}`} fill={last >= 0 ? "var(--pos)" : "var(--neg)"} opacity=".1" />
      <polyline points={pts} fill="none" stroke={last >= 0 ? "var(--pos)" : "var(--neg)"} strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
