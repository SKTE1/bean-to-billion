/** One line of a chart; points are [x, y] with x rising. */
export interface Series { name: string; /** CSS colour, e.g. "var(--blue)". */ color: string; points: readonly (readonly [number, number])[] }

/** Small line chart that fills the width of its card. `format` writes the values, `label` the x axis. */
export function LineChart({ series, height = 140, format = (v) => String(v), label }: { series: Series[]; height?: number; format?: (v: number) => string; label?: (x: number) => string }) {
  const all = series.flatMap((s) => s.points), W = 340;
  if (all.length < 2) return null;
  const x0 = Math.min(...all.map((p) => p[0])), x1 = Math.max(...all.map((p) => p[0])), y0 = Math.min(...all.map((p) => p[1])), y1 = Math.max(...all.map((p) => p[1]));
  const X = (x: number) => 4 + ((x - x0) / (x1 - x0 || 1)) * (W - 52), Y = (y: number) => height - 22 - ((y - y0) / (y1 - y0 || 1)) * (height - 38);
  return (
    <svg className="linechart" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={series.map((s) => `${s.name}: ${format(s.points.at(-1)?.[1] ?? 0)}`).join(", ")}>
      {series.map((s) => <path key={s.name} d={s.points.map((p, i) => `${i ? "L" : "M"}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join("")} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />)}
      <text x={W - 2} y={14} textAnchor="end" fontSize={11} fill="var(--muted)">{format(y1)}</text>
      <text x={W - 2} y={height - 22} textAnchor="end" fontSize={11} fill="var(--muted)">{format(y0)}</text>
      {label && <><text x={4} y={height - 4} fontSize={11} fill="var(--muted)">{label(x0)}</text><text x={W - 48} y={height - 4} textAnchor="end" fontSize={11} fill="var(--muted)">{label(x1)}</text></>}
    </svg>
  );
}
