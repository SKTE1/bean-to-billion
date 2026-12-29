import { useMemo, type ReactNode } from "react";
import { AIRPORTS, CITIES, kmBetween, type CityId } from "@b2b/engine";
import { EUROPE, WORLD } from "./worldLand";
import "../css/air.css";

/** Where a place lies on the flat map of `worldLand`. */
export const onMap = (lat: number, lon: number) => ({ x: ((lon + 528) % 360) / 0.36, y: ((74 - lat) / 0.36) * 1.18 });
const AT = Object.fromEntries((Object.keys(AIRPORTS) as CityId[]).map((c) => [c, onMap(...AIRPORTS[c].at)])) as Record<CityId, { x: number; y: number }>;
const NEAR = (Object.keys(AIRPORTS) as CityId[]).filter((c) => AT[c].x > 430 && AT[c].x < 490 && AT[c].y < 125);

const rad = Math.PI / 180;
/** The shortest way over the globe between two cities, drawn on the flat map. It may run on over the right or left edge. */
function wayOf(a: CityId, b: CityId): { x: number; y: number }[] {
  const v = ([lat, lon]: readonly [number, number]) => [Math.cos(lat * rad) * Math.cos(lon * rad), Math.cos(lat * rad) * Math.sin(lon * rad), Math.sin(lat * rad)] as const, p = v(AIRPORTS[a].at), q = v(AIRPORTS[b].at);
  const w = Math.acos(Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])), n = Math.max(6, Math.round(w * 22)), out: { x: number; y: number }[] = [];
  for (let i = 0; i <= n; i++) {
    const f = Math.sin(((n - i) / n) * w) / Math.sin(w), g = Math.sin((i / n) * w) / Math.sin(w), [x, y, z] = [f * p[0] + g * q[0], f * p[1] + g * q[1], f * p[2] + g * q[2]], at = onMap(Math.asin(z) / rad, Math.atan2(y, x) / rad), last = out.at(-1);
    if (last) { while (at.x - last.x > 500) at.x -= 1000; while (at.x - last.x < -500) at.x += 1000; }
    out.push(at);
  }
  return out;
}
const lineOf = (pts: { x: number; y: number }[], dx = 0) => pts.map((p, i) => `${i ? "L" : "M"}${(p.x + dx).toFixed(1)} ${p.y.toFixed(1)}`).join("");

/** `W` × `H` of the drawing, and the part that stays free from the bar at the top and the paper at the bottom. */
const W = 400, H = 250, FREE = [70, 196] as const;
interface View { k: number; x: number; y: number }
const fit = (pts: { x: number; y: number }[], pad: number, most: number, foot: number = FREE[1]): View => {
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], k = Math.min(most, (W - pad * 2) / Math.max(1, x1 - x0), (foot - FREE[0]) / Math.max(1, y1 - y0));
  return { k, x: W / 2 - ((x0 + x1) / 2) * k, y: (FREE[0] + foot) / 2 - ((y0 + y1) / 2) * k };
};
const VIEWS: Record<"world" | "europe", View> = { world: { k: 0.45, x: -38, y: 57 }, europe: fit(NEAR.map((c) => AT[c]), 58, 3, 168) };

export type LineTone = "good" | "loss" | "soon" | "idea";
export interface AirLine { id: string; a: CityId; b: CityId; tone: LineTone; planes: number }
export interface AirSpot { city: CityId; tone: "own" | "flown" | "home" | "other"; sale?: boolean }

/** A plane from above, nose to the right, ten long. */
const PLANE = "M5.4 0c0 .5-.6.8-1.4.8H1.5L-1 4.6h-1.2l1-3.8h-2.1L-4.4 2.1h-.8L-4.6 0l-.6-2.1h.8l1.1 1.3h2.1l-1-3.8H-1L1.5-.8H4c.8 0 1.4.3 1.4.8z";
const still = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The world with your routes and your planes on their way. `view`: the whole world, the west of Europe, or close around one route.
 * Labels stand next to cities that have room for one.
 */
export function AirMap({ lines, spots, view, color, second, onCity, label, children }: { lines: AirLine[]; spots: AirSpot[]; view: "world" | "europe" | { a: CityId; b: CityId }; color: string; second: string; onCity?: (c: CityId) => void; label: string; children?: ReactNode }) {
  const ways = useMemo(() => lines.map((l) => ({ ...l, pts: wayOf(l.a, l.b), km: kmBetween(l.a, l.b) })), [lines]), quiet = useMemo(still, []);
  const v = typeof view === "string" ? VIEWS[view] : fit(wayOf(view.a, view.b), 64, 3.2), close = v.k > 2.2, size = 1 / v.k, one = typeof view !== "string";
  // Never more planes than the map can carry nicely.
  const total = ways.reduce((x, w) => x + (w.tone === "idea" || w.tone === "soon" ? 0 : w.planes), 0), share = Math.min(1, 26 / Math.max(1, total));
  const show = spots.filter((s) => one ? s.city === view.a || s.city === view.b : view === "europe" ? NEAR.includes(s.city) : true);
  /** Over which edge of the map a way goes on, so that it is drawn at both ends. */
  const sides = (pts: { x: number }[]) => [0, ...(pts.some((p) => p.x > 1000) ? [-1000] : []), ...(pts.some((p) => p.x < 0) ? [1000] : [])];
  const at = (c: CityId) => {
    const end = one && c === view.b ? wayOf(view.a, view.b).at(-1)! : AT[c];
    return { x: end.x * v.k + v.x, y: end.y * v.k + v.y };
  };
  const move = { transform: `translate(${v.x.toFixed(1)}px,${v.y.toFixed(1)}px) scale(${v.k.toFixed(4)})` };
  return (
    <div className={`air-map ${close ? "close" : ""}`}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" role="img" aria-label={label}>
        <defs><linearGradient id="air-haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="air-haze" /><stop offset="1" className="air-haze out" /></linearGradient></defs>
        <g className="air-move" style={move}>
          <g className="air-far">{[0, 1000, -1000].map((dx) => <path key={dx} className="air-land" d={WORLD.d} transform={`translate(${dx}) scale(${WORLD.scale})`} />)}</g>
          <path className="air-land air-near" d={EUROPE.d} transform={`scale(${EUROPE.scale})`} />
          {ways.map((w) => sides(w.pts).map((dx) => <path key={`${w.id}${dx}`} className={`air-way ${w.tone}`} d={lineOf(w.pts, dx)} style={{ stroke: w.tone === "good" ? color : undefined, strokeWidth: w.tone === "idea" ? 2.2 : Math.min(4, 1.7 + w.planes * 0.12) }} />))}
          {ways.filter((w) => w.tone === "good" || w.tone === "loss").map((w) => {
            const n = Math.max(1, Math.min(one ? 4 : 5, Math.round(w.planes * share))), time = (one ? 9 : 7) + w.km / (one ? 1_300 : 620);
            return Array.from({ length: n }, (_, i) => {
              const back = i % 2 === 1, pts = back ? [...w.pts].reverse() : w.pts, mid = pts[Math.floor(pts.length / 2)]!, next = pts[Math.floor(pts.length / 2) + 1] ?? mid;
              return sides(w.pts).map((dx) => (
                <g key={`${w.id}${i}${dx}`} transform={quiet ? `translate(${mid.x + dx} ${mid.y}) rotate(${(Math.atan2(next.y - mid.y, next.x - mid.x) * 180) / Math.PI})` : undefined}>
                  <path className="air-plane" d={PLANE} transform={`scale(${(size * (one ? 1.9 : 1.35)).toFixed(3)})`} style={{ fill: second, stroke: color }} />
                  {!quiet && <animateMotion dur={`${time.toFixed(1)}s`} begin={`${(-time * ((i + 0.37 * (w.km % 7)) / n)).toFixed(1)}s`} repeatCount="indefinite" rotate="auto" path={lineOf(pts, dx)} />}
                </g>));
            });
          })}
        </g>
        <rect width={W} height="74" fill="url(#air-haze)" />
        {show.map((s) => {
          const p = at(s.city), near = view === "world" && NEAR.includes(s.city), up = s.city === "brussels" || s.city === "london", left = (s.city === "london" && view === "europe") || p.x > W - 92;
          return (
            <g key={s.city} className={`air-spot ${s.tone} ${s.sale ? "sale" : ""} ${near ? "small" : ""}`} style={{ transform: `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`, color }} {...(onCity && !near ? { role: "button", tabIndex: 0, "aria-label": CITIES[s.city].name, onClick: () => onCity(s.city), onKeyDown: (e: { key: string }) => { if (e.key === "Enter") onCity(s.city); } } : {})}>
              {!near && <circle className="hit" r="20" />}{s.sale && <circle className="ring" r="9" />}<circle className="dot" r={near ? 2.6 : s.tone === "own" ? 6.4 : 4.6} />{s.tone === "own" && !near && <path className="star" d="M0-3.6l1.1 2.3 2.5.3-1.8 1.7.4 2.5L0 2 -2.2 3.2l.4-2.5L-3.6-1l2.5-.3z" />}
              {!near && <text x={left ? -9 : up ? 8 : 9} y={up && !left ? -6 : 4} textAnchor={left ? "end" : "start"}>{CITIES[s.city].name}</text>}
            </g>);
        })}
      </svg>
      {children}
    </div>
  );
}
