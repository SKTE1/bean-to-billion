import type { ReactNode } from "react";
import { useApp, type Place } from "../../store";
import { usd0, usdShort } from "../../lib/format";
import { Icon } from "../../ui/Icon";

const sign = (v: number) => (Math.abs(v) < 50 ? "" : v < 0 ? "−" : "+");
export const signed = (v: number) => `${sign(v)}${usd0(Math.abs(v))}`;
/** Short for thousands and more, whole dollars below that. */
export const brief = (v: number) => (Math.abs(v) < 100_000 ? usd0(v) : usdShort(v));
export const signedShort = (v: number) => `${sign(v)}${brief(Math.abs(v))}`;
export const minus = (v: number) => `${v < 0 ? "−" : ""}${brief(Math.abs(v))}`;
export const tone = (v: number) => (v < 0 ? "neg" : v > 0 ? "pos" : "muted");
export const change = (x: number) => `${x < 0 ? "−" : "+"}${Math.abs(x * 100).toFixed(1)}%`;

/** Closes the report and opens a page of the game. */
export function useGoTo(): (p: Place) => void {
  const close = useApp((s) => s.closeWeekReport), open = useApp((s) => s.open);
  return (p) => { close(); open(p); };
}

/** A part of the report with its title. `i` = place in the row: later parts appear a moment later. */
export function Section({ title, note, i, children }: { title: string; note?: ReactNode; i: number; children: ReactNode }) {
  return (
    <section className="wr-sec" style={{ animationDelay: `${Math.min(i, 6) * 55}ms` }}>
      <header><h3>{title}</h3>{note && <span>{note}</span>}</header>
      {children}
    </section>
  );
}

/** Opens the rest of a list. */
export function Fold({ open, onClick, children }: { open: boolean; onClick: () => void; children: ReactNode }) {
  return <button className="wr-fold" aria-expanded={open} onClick={onClick}><span>{children}</span><Icon name={open ? "minus" : "plus"} size={17} /></button>;
}

/** The result of the last weeks as bars, this week in full colour. */
export function WeekBars({ points }: { points: { week: number; profit: number }[] }) {
  if (points.length < 3) return null;
  const W = 340, H = 74, hi = Math.max(0, ...points.map((p) => p.profit)), lo = Math.min(0, ...points.map((p) => p.profit)), k = (H - 4) / (hi - lo || 1), y0 = 2 + hi * k, step = W / points.length, w = Math.min(22, step * 0.66);
  return (
    <figure className="wr-bars">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Result of the last ${points.length} weeks, now ${usd0(points.at(-1)!.profit)}`}>
        <line x1={0} x2={W} y1={y0} y2={y0} />
        {points.map((p, i) => { const h = Math.max(3, Math.abs(p.profit) * k); return <rect key={p.week} className={`${p.profit < 0 ? "low" : ""} ${i === points.length - 1 ? "now" : ""}`} x={i * step + (step - w) / 2} y={p.profit < 0 ? y0 : y0 - h} width={w} height={h} rx={Math.min(5, h / 2)} />; })}
      </svg>
      <figcaption><span>{points.length} weeks</span><span>this week</span></figcaption>
    </figure>
  );
}

const WORD = ["", "a poor week", "a weak week", "a fair week", "a good week", "an excellent week"];
/** A mark from 1 to 5, in coffee beans. */
export function Beans({ mark, before }: { mark: number; before?: number | null }) {
  const d = before == null ? 0 : mark - before;
  return (
    <span className="wr-beans" role="img" aria-label={`${mark} of 5, ${WORD[mark]}${d ? `, ${d > 0 ? "better" : "worse"} than last week` : ""}`}>
      {d !== 0 && <i className={d > 0 ? "pos" : "neg"}><Icon name={d > 0 ? "up" : "down"} size={12} /></i>}
      {[1, 2, 3, 4, 5].map((n) => (
        <svg key={n} className={n <= mark ? "on" : ""} viewBox="0 0 12 16" width={10} height={13}><path d="M6 .8c3 0 4.9 3.2 4.9 7.2S9 15.2 6 15.2 1.1 12 1.1 8 3 .8 6 .8z" /><path className="cut" d="M6.8 1.5C4 5 8.3 9.5 5.2 14.5" /></svg>
      ))}
    </span>
  );
}
