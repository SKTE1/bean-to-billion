import { useId } from "react";
import { LIVERIES, type PlaneId } from "@b2b/engine";
import "../css/air.css";

/** How long and high each kind is, where its engines hang and how big they are. */
const SHAPE: Record<PlaneId, { L: number; H: number; engines: [x: number, w: number, h: number][]; rear?: boolean; deck?: boolean; fin: number }> = {
  swift: { L: 128, H: 19, engines: [[-38, 25, 10]], rear: true, fin: 27 },
  merlin: { L: 158, H: 22, engines: [[14, 25, 14]], fin: 31 },
  heron: { L: 196, H: 25, engines: [[18, 34, 19]], fin: 36 },
  condor: { L: 206, H: 35, engines: [[36, 29, 16], [-2, 29, 16]], deck: true, fin: 40 },
};

/** One of your planes from the side, in your colours, with the nose to the right. */
export function PlaneArt({ type, livery, name, at }: { type: PlaneId; livery: string; name?: string; /** Inside another drawing: where, and how wide. */ at?: { x: number; y: number; w: number } }) {
  const id = useId().replace(/:/g, ""), c = LIVERIES.find((l) => l.id === livery) ?? LIVERIES[0]!, s = SHAPE[type], cy = 58 - s.H * 0.12, y0 = cy - s.H / 2, y1 = cy + s.H / 2, x0 = 120 - s.L / 2 + 6, x1 = 120 + s.L / 2 + 6, m = (x0 + x1) / 2;
  const body = `M${x0} ${y0 + s.H * 0.14}C${x0 + 6} ${y0} ${x0 + 14} ${y0} ${x0 + 28} ${y0}L${x1 - s.H * 1.55} ${y0}C${x1 - s.H * 0.6} ${y0} ${x1 - 3} ${y0 + s.H * 0.4} ${x1} ${y0 + s.H * 0.64}C${x1 - 2} ${y0 + s.H * 0.86} ${x1 - s.H * 0.5} ${y1} ${x1 - s.H * 1.4} ${y1}L${x0 + s.L * 0.34} ${y1}C${x0 + s.L * 0.2} ${y1} ${x0 + 9} ${y0 + s.H * 0.6} ${x0} ${y0 + s.H * 0.14}Z`;
  const rows = s.deck ? [0.24, 0.47] : [0.36], step = 6.2, first = x0 + s.L * 0.2, n = (i: number) => Math.floor((x1 - s.H * (i ? 1.05 : s.deck ? 1.9 : 1.35) - first) / step);
  return (
    <svg className="plane-art" viewBox="0 0 240 92" {...(at ? { x: at.x, y: at.y, width: at.w, height: (at.w * 92) / 240, "aria-hidden": true } : { role: "img", "aria-label": name ?? "Plane" })}>
      <defs><clipPath id={id}><path d={body} /></clipPath></defs>
      <ellipse cx={m} cy="86" rx={s.L * 0.42} ry="3.4" className="pa-shade" />
      {/* The fin, with the second colour on it. */}
      <path d={`M${x0 + 3} ${y0 + 3}L${x0 - 9} ${y0 - s.fin + 2}q-.6-2 1.6-2h12.4q2 0 3 1.8C${x0 + 17} ${y0 - s.fin * 0.45} ${x0 + 26} ${y0 - 3} ${x0 + 42} ${y0 + 2}Z`} fill={c.a} />
      <circle cx={x0 + 7.5} cy={y0 - s.fin * 0.5} r={s.fin * 0.17} fill={c.b} />
      {s.rear && s.engines.map(([x, w, h]) => <Engine key={x} x={m + x} y={y0 + 3} w={w} h={h} c={c} />)}
      <path d={body} fill="#fdfaf4" />
      <g clipPath={`url(#${id})`}>
        <path d={`M${x0 - 4} ${cy + s.H * 0.02}C${m - 20} ${cy + s.H * 0.08} ${m + 20} ${cy + s.H * 0.34} ${x1 + 4} ${cy + s.H * 0.2}V${y1 + 2}H${x0 - 4}Z`} fill={c.a} />
        <path d={`M${x0 - 4} ${cy + s.H * 0.02}C${m - 20} ${cy + s.H * 0.08} ${m + 20} ${cy + s.H * 0.34} ${x1 + 4} ${cy + s.H * 0.2}`} fill="none" stroke={c.b} strokeWidth="2.2" />
        <path d={`M${x0} ${y1 + 1}H${x1}`} stroke="rgba(30,20,40,.16)" strokeWidth={s.H * 0.34} />
        <path d={`M${x1 - s.H * 0.98} ${y0 + s.H * 0.24}h${s.H * 0.3}l${s.H * 0.24} ${s.H * 0.2}h-${s.H * 0.54}z`} fill="#33405c" />
      </g>
      {rows.map((r, i) => <g key={r} fill="#5a6d8c">{Array.from({ length: n(i) }, (_, k) => <rect key={k} x={first + k * step} y={y0 + s.H * r - 1.9} width="2.7" height="3.8" rx="1.2" />)}</g>)}
      <path d={`M${x0 + 12} ${y0 + s.H * 0.4}L${x0 - 9} ${y0 + s.H * 0.24}h-6.5l9 ${s.H * 0.24 + 2}z`} fill="#c9cfda" />
      {!s.rear && s.engines.map(([x, w, h], i) => <Engine key={x} x={m + x - w / 2} y={y1 + 1 + (i ? 1.5 : 0)} w={w} h={h} c={c} />)}
      {/* The wing comes towards you. */}
      <path d={`M${m + s.L * 0.13} ${y1 - s.H * 0.3}L${m - s.L * 0.18} ${y1 + 21}h-${s.L * 0.075}L${m - s.L * 0.12} ${y1 - s.H * 0.3}Z`} fill="#dfe4ec" /><path d={`M${m - s.L * 0.18} ${y1 + 21}h-${s.L * 0.075}l${s.L * 0.012}-4h${s.L * 0.085}z`} fill={c.a} /><path d={`M${m - s.L * 0.12} ${y1 - s.H * 0.3}L${m - s.L * 0.255} ${y1 + 21}h${s.L * 0.02}L${m - s.L * 0.075} ${y1 - s.H * 0.3}Z`} fill="#b9c1ce" />
    </svg>
  );
}
const Engine = ({ x, y, w, h, c }: { x: number; y: number; w: number; h: number; c: { a: string; b: string } }) => <g><path d={`M${x} ${y + h * 0.28}Q${x + w * 0.3} ${y} ${x + w * 0.62} ${y}H${x + w - 3}q3 0 3 3v${h - 6}q0 3-3 3H${x + w * 0.62}Q${x + w * 0.3} ${y + h} ${x} ${y + h * 0.72}z`} fill={c.b} /><path d={`M${x + w - 6} ${y}H${x + w - 3}q3 0 3 3v${h - 6}q0 3-3 3h-3z`} fill="#3a4257" /></g>;
