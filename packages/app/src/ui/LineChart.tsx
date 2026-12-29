import { useId, useState } from "react";

/** One line of a chart; points are [x, y] with x rising. */
export interface Series { name: string; /** CSS colour, e.g. "var(--blue)". */ color: string; points: readonly (readonly [number, number])[]; /** The value stays the same until it jumps (interest rates, prices). */ step?: boolean }

const W = 340, L = 4, TOP = 12;
/** Two to four round values that hold the data. */
function ticks(lo: number, hi: number): number[] {
  const raw = (hi - lo) / 3 || Math.abs(hi) / 3 || 1, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((v) => v >= raw - 1e-12)!;
  const out: number[] = [];
  for (let v = Math.floor(lo / step + 1e-9) * step; ; v += step) { out.push(Math.round(v / step) * step); if (v >= hi - step * 1e-6 || out.length > 6) break; }
  return out;
}

/**
 * Line chart that fills the width of its card. `format` writes the values, `label` the x axis.
 * Slide a finger over it (or use the arrow keys) to read every point. `from` keeps a value in view, for example 0.
 */
export function LineChart({ series, height = 140, format = (v) => String(v), label, from, room = 0, band }: { series: Series[]; height?: number; format?: (v: number) => string; label?: (x: number) => string; from?: number; /** Weeks in which something was different: a soft patch behind the line. */ band?: [number, number]; /** The axis covers at least this much, so that small changes look small. */ room?: number }) {
  const [at, setAt] = useState<number | null>(null), id = useId();
  const all = series.flatMap((s) => s.points);
  if (all.length < 2) return null;
  const x0 = Math.min(...all.map((p) => p[0])), x1 = Math.max(...all.map((p) => p[0])), ys = [...all.map((p) => p[1]), ...(from === undefined ? [] : [from])];
  const lo = Math.min(...ys), hi = Math.max(...ys), more = Math.max(0, room - (hi - lo)) / 2, low = lo >= 0 ? Math.max(0, lo - more) : lo - more;
  const grid = ticks(low, Math.max(hi + more, low + room)), y0 = Math.min(grid[0]!, ...ys), y1 = Math.max(grid.at(-1)!, ...ys);
  const R = W - 14 - Math.max(...grid.map((v) => format(v).length)) * 6.4, B = height - (label ? 22 : 8);
  const X = (x: number) => L + ((x - x0) / (x1 - x0 || 1)) * (R - L), Y = (y: number) => B - ((y - y0) / (y1 - y0 || 1)) * (B - TOP);
  const path = (s: Series) => s.points.map(([x, y], i) => (i ? (s.step ? `H${X(x).toFixed(1)}V${Y(y).toFixed(1)}` : `L${X(x).toFixed(1)} ${Y(y).toFixed(1)}`) : `M${X(x).toFixed(1)} ${Y(y).toFixed(1)}`)).join("");
  const near = (s: Series, x: number) => s.points.reduce((a, p) => (Math.abs(p[0] - x) < Math.abs(a[0] - x) ? p : a), s.points[0]!);
  const base = Math.max(y0, Math.min(y1, from ?? y0)), read = (e: React.PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(), f = (((e.clientX - r.left) / r.width) * W - L) / (R - L); setAt(near(series[0]!, x0 + Math.max(0, Math.min(1, f)) * (x1 - x0))[0]); };
  const step = (d: number) => { const xs = series[0]!.points.map((p) => p[0]), i = at === null ? xs.length - 1 : xs.indexOf(at); setAt(xs[Math.max(0, Math.min(xs.length - 1, i + d))]!); };
  const mid = label && x1 - x0 > 2 ? Math.round((x0 + x1) / 2) : null, shown = at ?? x1;
  return (
    <div className="lc">
      {series.length > 1 && <div className="lc-legend">{series.map((s) => <span key={s.name}><i style={{ background: s.color }} />{s.name}</span>)}</div>}
      <svg className="linechart" viewBox={`0 0 ${W} ${height}`} role="img" tabIndex={0} aria-label={`${label ? `${label(shown)}: ` : ""}${series.map((s) => `${s.name} ${format(near(s, shown)[1])}`).join(", ")}`}
        onPointerDown={read} onPointerMove={(e) => { if (e.pointerType === "mouse" || e.buttons) read(e); }} onPointerLeave={() => setAt(null)} onPointerUp={(e) => { if (e.pointerType !== "mouse") setAt(null); }} onPointerCancel={() => setAt(null)}
        onKeyDown={(e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); step(e.key === "ArrowLeft" ? -1 : 1); } }} onBlur={() => setAt(null)}>
        {series.length === 1 && <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={series[0]!.color} stopOpacity=".24" /><stop offset="1" stopColor={series[0]!.color} stopOpacity=".03" /></linearGradient></defs>}
        {band && band[1] > x0 && band[0] < x1 && <rect x={X(Math.max(x0, band[0]))} width={Math.max(3, X(Math.min(x1, band[1])) - X(Math.max(x0, band[0])))} y={TOP - 6} height={B - TOP + 6} rx={4} fill="var(--rose)" opacity=".16" />}
        {grid.map((v) => <g key={v}><line x1={L} x2={R} y1={Y(v)} y2={Y(v)} stroke="var(--line)" strokeWidth={v === from ? 1.6 : 1} /><text x={W - 2} y={Y(v) + 4} textAnchor="end" className="lc-t">{format(v)}</text></g>)}
        {series.length === 1 && <path d={`${path(series[0]!)}V${Y(base)}H${X(series[0]!.points[0]![0])}z`} fill={`url(#${id})`} />}
        {series.map((s) => <path key={s.name} d={path(s)} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />)}
        {at !== null && <line x1={X(at)} x2={X(at)} y1={TOP - 6} y2={B} stroke="var(--muted)" strokeWidth={1} />}
        {series.map((s) => { const p = near(s, shown); return <circle key={s.name} cx={X(p[0])} cy={Y(p[1])} r={4.5} fill={s.color} stroke="var(--surface)" strokeWidth={2} />; })}
        {label && <><text x={L} y={height - 5} className="lc-t">{label(x0)}</text>{mid !== null && <text x={X(mid)} y={height - 5} textAnchor="middle" className="lc-t">{label(mid)}</text>}<text x={R} y={height - 5} textAnchor="end" className="lc-t">{label(x1)}</text></>}
      </svg>
      {at !== null && <div className="lc-tip" style={{ left: `${Math.max(18, Math.min(74, (X(at) / W) * 100))}%` }}>{label && <small>{label(at)}</small>}{series.map((s) => <span key={s.name}>{series.length > 1 && <i style={{ background: s.color }} />}<b>{format(near(s, at)[1])}</b>{series.length > 1 && ` ${s.name}`}</span>)}</div>}
    </div>
  );
}
