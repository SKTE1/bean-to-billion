import type { ReactNode } from "react";
import { PRODUCTS, PRODUCT_IDS, factoriesOf, factorySpeed, type GameState, type ProductId } from "@b2b/engine";
import "../css/industry.css";

const GROUND = 82, n = (from: number, count: number, gap: number) => Array.from({ length: count }, (_, i) => from + i * gap);
const Smoke = ({ x, y }: { x: number; y: number }) => <g className="fa-smoke">{[0, 1, 2].map((i) => <circle key={i} cx={x + i * 3.2} cy={y - 4 - i * 5.5} r={3 + i * 1.4} style={{ animationDelay: `${i * -0.9}s` }} />)}</g>;
/** Steel and cement: ovens with a glow, a silo, and long chimneys. */
function Stone({ size, on }: { size: number; on: boolean }) {
  const k = [1, 3, 5][size - 1]!, w = 13, x0 = 60 - (k * 15 + 18) / 2;
  return <g>
    {n(x0 + 18, k, 15).map((x, i) => <g key={i}>{on && <Smoke x={x + w / 2 + 3} y={i % 2 ? 24 : 18} />}<path d={`M${x + 8} ${i % 2 ? 24 : 18}h5v40h-5z`} className="fa-brick" /><path d={`M${x + 8} ${i % 2 ? 24 : 18}h5v4h-5z`} className="fa-red" /><path d={`M${x} ${GROUND}V50q0-7 ${w / 2} -7t${w / 2} 7v${GROUND - 50}z`} className="fa-stone" /><path d={`M${x + 3} ${GROUND}v-11q0-4 3.500-4t3.500 4v11z`} className={on ? "fa-glow" : "fa-dark"} /></g>)}
    <path d={`M${x0} ${GROUND}V46l7.500-6 7.500 6v${GROUND - 46}z`} className="fa-grey" /><path d={`M${x0} 56h15M${x0} 67h15`} className="fa-line" />
    <path d={`M${x0 + 13} 52l${k * 15 + 2} 6v4l-${k * 15 + 2}-6z`} className="fa-belt" />
  </g>;
}
/** Goods: roofs like the teeth of a saw, and trucks at the doors. */
function Goods({ size, on }: { size: number; on: boolean }) {
  const k = [2, 4, 6][size - 1]!, w = 17, x0 = 60 - (k * w) / 2, h = 26;
  return <g>
    {on && <Smoke x={x0 + 9} y={30} />}<path d={`M${x0 + 5} ${GROUND}V31h6v51z`} className="fa-brick" />
    {n(x0, k, w).map((x, i) => <g key={i}><path d={`M${x} ${GROUND}V${GROUND - h}l${w} -11v${GROUND - (GROUND - h - 11)}z`} className={i % 2 ? "fa-green2" : "fa-green"} /><path d={`M${x + 2.500} ${GROUND - h + 1.500}l${w - 5}-7.200v6l-${w - 5} 3.500z`} className="fa-glass" /><path d={`M${x + 4} ${GROUND}v-11h9v11z`} className={i % 2 ? "fa-dark" : "fa-door"} /></g>)}
    <g transform={`translate(${x0 + k * w - 16} 71)`} className={on ? "fa-truck" : ""}><path d="M0 0h13v8H0z" fill="#fffaf0" /><path d="M13 3h5l2 3v2h-7z" className="fa-red" /><circle cx="4" cy="9.500" r="2" fill="#3a3440" /><circle cx="16" cy="9.500" r="2" fill="#3a3440" /></g>
  </g>;
}
/** Chips: white blocks without a speck of dust. */
function Chips({ size, on }: { size: number; on: boolean }) {
  const k = size, w = [44, 33, 32][size - 1]!, x0 = 60 - (k * (w + 3) - 3) / 2;
  return <g>{n(x0, k, w + 3).map((x, i) => { const h = 30 + ((i + size) % 2) * 9; return <g key={i}>
    <path d={`M${x} ${GROUND}V${GROUND - h}q0-3 3-3h${w - 6}q3 0 3 3v${h}z`} className="fa-white" /><path d={`M${x + 4} ${GROUND - h + 5}h${w - 8}v7h-${w - 8}z`} className={on ? "fa-violet lit" : "fa-violet"} /><path d={`M${x + 4} ${GROUND - 14}h${w - 8}v5h-${w - 8}z`} className="fa-violet2" />
    {n(x + 5, Math.floor((w - 8) / 8), 8).map((y, j) => <g key={j}><path d={`M${y} ${GROUND - h - 8}h5v5h-5z`} className="fa-grey" />{on && <circle className="fa-puff" cx={y + 2.500} cy={GROUND - h - 11} r="1.800" style={{ animationDelay: `${j * -0.6 - i * 0.3}s` }} />}</g>)}
  </g>; })}</g>;
}
/** Planes: round halls, and one that looks outside already. */
function Planes({ size, on }: { size: number; on: boolean }) {
  const k = size, w = [50, 37, 33][size - 1]!, x0 = 60 - (k * (w + 2) - 2) / 2;
  return <g>
    {n(x0, k, w + 2).map((x, i) => <g key={i}><path d={`M${x} ${GROUND}V60q${w / 2}-${size === 1 ? 40 : 34} ${w} 0v${GROUND - 60}z`} className={i % 2 ? "fa-blue2" : "fa-blue"} /><path d={`M${x + 4} ${GROUND}V63q${w / 2 - 4}-${size === 1 ? 26 : 20} ${w - 8} 0v${GROUND - 63}z`} className={on ? "fa-warm" : "fa-dark"} /></g>)}
    <g transform={`translate(${x0 + (k - 1) * (w + 2) + w / 2 - 14} 64)`}><path d="M2 8c0-3 3-4.500 7-4.500h13l5 4.500-5 3.500H9C5 11.500 2 11 2 8z" fill="#fffdf8" /><path d="M2 7-1-3h5l4 7zM12 8.500l-6 7h4l8-7z" className="fa-red" /><circle cx="9" cy="14" r="1.800" fill="#3a3440" /><circle cx="19" cy="13" r="1.600" fill="#3a3440" /></g>
  </g>;
}
const DRAW: Record<ProductId, (p: { size: number; on: boolean }) => ReactNode> = { stone: Stone, goods: Goods, chips: Chips, planes: Planes };
/** A factory from the front, at one of its three sizes. `state`: it works, it is being built, or it is only a plan. */
export function FactoryArt({ product, size, state = "on", at }: { product: ProductId; size: 1 | 2 | 3; state?: "on" | "off" | "site" | "plan"; /** Where it stands inside another drawing. */ at?: { x: number; y: number; width: number; height: number } }) {
  // A small one is drawn a bit closer, or you would hardly see it.
  const Draw = DRAW[product], w = [64, 88, 112][size - 1]!, h = 76;
  return <svg className={`fa ${state}`} viewBox={`${60 - w / 2} ${88 - h} ${w} ${h}`} preserveAspectRatio="xMidYMax meet" aria-hidden {...at}><Draw size={size} on={state === "on"} /><path d={`M${64 - w / 2} ${GROUND + 0.8}h${w - 8}`} className="fa-ground" />{state === "site" && <g className="fa-crane" transform={`translate(${w / 2 - 60} 6)`}><path d="M104 76V12M84 18h32M104 12l-18 6M104 12l12 6M88 18v14" /><path d="M84 32h8v6h-8z" className="fa-brick" stroke="none" /></g>}</svg>;
}
const LOAD: Record<ProductId, string> = { stone: "#b8a48c", goods: "#6fa873", chips: "#8e78c9", planes: "#6f9fcb" };

/** All four kinds side by side above one belt that carries what they make to your companies. What you don't have yet is a drawing in the sky. */
export function IndustryView({ game, onPick, children }: { game: GameState; onPick?: (p: ProductId) => void; children?: ReactNode }) {
  const all = PRODUCT_IDS.map((p) => { const l = factoriesOf(game, p), best = Math.max(0, ...l.map((f) => f.level)); return { p, best: best as 0 | 1 | 2 | 3, run: l.some((f) => factorySpeed(game, f) > 0), site: l.some((f) => f.works), any: l.length > 0 }; });
  const moves = all.some((x) => x.run);
  return (
    <div className={`in-view ${moves ? "go" : ""}`}>
      <svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMax slice" aria-hidden>
        <defs><linearGradient id="in-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="in-s1" /><stop offset="1" className="in-s2" /></linearGradient></defs>
        <rect width="400" height="250" fill="url(#in-sky)" /><circle cx="330" cy="52" r="17" className="in-sun" />
        <path className="in-cloud" d="M54 62c0-9 13-11 17-4 6-5 17-1 16 6 7 1 7 10 0 10H57c-9 0-10-10-3-12zM236 44c0-7 11-9 14-3 5-4 14-1 13 5 6 1 6 8 0 8h-25c-7 0-8-8-2-10z" />
        <path className="in-far" d="M0 162V128l34-20 42 24 38-30 52 32 46-26 50 28 44-22 44 26 50-18v40z" /><path className="in-land" d="M0 158h400v92H0z" />
        {moves && <><path className="in-belt" d="M0 184h400v11H0z" /><path className="in-roll" d="M4 189.500h392" /></>}
        {moves && <g className="in-load">{Array.from({ length: 10 }, (_, i) => { const on = all.filter((x) => x.run), l = LOAD[on[i % on.length]!.p]; return <g key={i} transform={`translate(${i * 60 - 120} 166)`}><rect width="20" height="18" rx="3" fill={l} /><path d="M10 0v18" stroke="rgba(255,255,255,.55)" strokeWidth="2.500" /></g>; })}</g>}
        <path className="in-road" d="M0 212h400v38H0z" />
      </svg>
      <div className="in-four">{all.map((x) => { const inner = <><FactoryArt product={x.p} size={(x.best || 1) as 1 | 2 | 3} state={x.site && !x.best ? "site" : x.best ? (x.run ? "on" : "off") : "plan"} /><b>{PRODUCT_LOOK[x.p].short}</b></>; return onPick ? <button key={x.p} className={x.any ? "" : "none"} onClick={() => onPick(x.p)} aria-label={PRODUCTS[x.p].name}>{inner}</button> : <span key={x.p} className={x.any ? "" : "none"}>{inner}</span>; })}</div>
      {children}
    </div>
  );
}
export const PRODUCT_LOOK: Record<ProductId, { icon: string; tone: "gold" | "green" | "violet" | "blue"; short: string }> = { stone: { icon: "crane", tone: "gold", short: "Steel" }, goods: { icon: "box", tone: "green", short: "Goods" }, chips: { icon: "chip", tone: "violet", short: "Chips" }, planes: { icon: "plane", tone: "blue", short: "Planes" } };
