import type { ReactNode } from "react";
import type { BuildingKind, Concept, FacilityId, ModuleId, Tier } from "@b2b/engine";

/** Our own small drawings that grow along with what you design. All colours come from pages.css (`.draw`). */
const W = 360, H = 210, GROUND = 178;
type Extra = FacilityId | ModuleId;

const Tree = ({ x, y = GROUND, k = 1 }: { x: number; y?: number; k?: number }) => <g transform={`translate(${x} ${y}) scale(${k})`}><path d="M-1.6 0V-13H1.6V0z" className="d-wood" /><circle cy="-20" r="11" className="d-leaf" /><circle cx="-4" cy="-23" r="5" className="d-leaf2" /></g>;
const Awning = ({ x, w, y, two }: { x: number; w: number; y: number; two?: boolean }) => <g><path d={`M${x} ${y}h${w}l4 10h${-w - 8}z`} className={two ? "d-gold" : "d-accent"} />{Array.from({ length: Math.floor(w / 12) }, (_, i) => <path key={i} d={`M${x + 6 + i * 12} ${y}h6l1.4 10h-8z`} className="d-cream" />)}</g>;

/** A hotel or building from the street: width by its kind, one storey per floor, windows by quality, and every extra where you would see it. */
export function BuildingDrawing({ kind, floors, level, extras, stars, children }: {
  kind: "hotel" | BuildingKind; floors: number; /** 1..4: simple to luxury. */ level: number; extras: readonly Extra[]; stars?: number; /** Words in the corner. */ children?: ReactNode;
}) {
  const has = (x: Extra) => extras.includes(x), w = { hotel: 128, residential: 116, office: 104, mall: 214 }[kind], room = 138 - (has("bar") || has("green_roof") ? 10 : 0);
  const fh = Math.min(kind === "mall" ? 27 : 19, (room - 22) / Math.max(1, floors - 1 || 1)), x0 = (W - w) / 2, base = 22, top = GROUND - base - (floors - 1) * fh;
  const cols = kind === "mall" ? 9 : kind === "office" ? 7 : level >= 4 ? 5 : 6, gap = w / cols, glass = kind === "office" || kind === "mall";
  return (
    <figure className={`draw lv${level} k-${kind}`}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Drawing: ${floors} floors`}>
        <circle cx="306" cy="42" r="17" className="d-sun" />
        <path d="M24 60c0-9 13-11 17-4 6-5 17-1 16 6 7 1 7 10 0 10H27c-9 0-10-10-3-12zM236 34c0-6 9-8 12-3 5-3 12 0 11 5 5 1 5 7 0 7h-22c-7 0-7-7-1-9z" className="d-cloud" />
        <path d={`M0 ${GROUND}V132h26v-18h30v26h22v-34h34v44h136v-30h28v14h26v-34h30v22h28v56z`} className="d-far" />
        <path d={`M0 ${GROUND}h${W}v${H - GROUND}H0z`} className="d-ground" /><path d={`M0 ${GROUND + 15}h${W}v${H - GROUND - 15}H0z`} className="d-road" />
        <path d={`M8 ${GROUND + 23}h30m22 0h30m22 0h30m22 0h30m22 0h30m22 0h30m22 0h30`} className="d-mark" />
        <Tree x={34} k={1.1} /><Tree x={x0 - 26} k={0.8} />
        {has("meeting") || has("conference") ? <g><path d={`M${x0 + w - 1} ${GROUND}v-38h62v38z`} className="d-wall2" />{[0, 1, 2].map((i) => <rect key={i} x={x0 + w + 7 + i * 17} y={GROUND - 31} width="12" height="24" rx="1.5" className="d-win" />)}<path d={`M${x0 + w - 1} ${GROUND - 41}h66v4h-66z`} className="d-trim" /></g> : <><Tree x={x0 + w + 30} k={0.95} /><Tree x={332} k={1.15} /></>}
        {has("spa") && <g><path d={`M${x0 - 54} ${GROUND}v-26h55v26z`} className="d-wall2" /><path d={`M${x0 - 59} ${GROUND - 26}q32-17 60-17v17z`} className="d-teal" /><rect x={x0 - 45} y={GROUND - 19} width="34" height="19" rx="9" className="d-win" /></g>}
        {Array.from({ length: Math.max(0, floors - 1) }, (_, i) => {
          const y = GROUND - base - (i + 1) * fh;
          return <g key={i} className="d-floor">
            <rect x={x0} y={y} width={w} height={fh + 0.5} className="d-wall" />
            {Array.from({ length: cols }, (_, c) => { const lit = (c * 7 + i * 5) % 4 !== 0, ww = glass ? gap - 3 : gap * (level >= 3 ? 0.62 : 0.5), wh = fh * (glass ? 0.7 : 0.62); return <rect key={c} x={x0 + c * gap + (gap - ww) / 2} y={y + fh * 0.18} width={ww} height={wh} rx={kind === "hotel" && level >= 3 ? Math.min(3, ww / 3) : 1} className={lit ? "d-win" : "d-win d-off"} />; })}
            {!glass && level >= 2 && fh > 7 && Array.from({ length: cols }, (_, c) => (c + (level < 4 ? i : 0)) % 2 === 0 && <path key={c} d={`M${x0 + c * gap + 2} ${y + fh * 0.84}h${gap - 4}`} className="d-rail" />)}
            {level >= 3 && <path d={`M${x0 - 1} ${y}h${w + 2}`} className="d-line" />}
          </g>;
        })}
        <rect x={x0 - 2} y={GROUND - base} width={w + 4} height={base} className="d-wall2" />
        {Array.from({ length: Math.floor(w / 26) }, (_, i) => <rect key={i} x={x0 + 6 + i * ((w - 8) / Math.floor(w / 26))} y={GROUND - 15} width="17" height="13" rx="1.5" className="d-win" />)}
        <path d={`M${W / 2 - 9} ${GROUND}v-14a9 7 0 0 1 18 0v14z`} className="d-door" />
        {(has("restaurant") || has("food_court") || kind === "mall") && <Awning x={x0 + 3} w={36} y={GROUND - base} />}{(has("cafe") || kind === "mall") && <Awning x={x0 + w - 39} w={36} y={GROUND - base} two />}
        {has("concierge") && <path d={`M${W / 2 - 15} ${GROUND - 19}h30v3h-30zM${W / 2 - 14} ${GROUND - 16}h1.6v16h-1.6zM${W / 2 + 12.4} ${GROUND - 16}h1.6v16h-1.6z`} className="d-gold" />}
        {has("gym") && <g className="d-gymsign"><circle cx={x0 + w - 12} cy={GROUND - base - 1} r="8" className="d-teal" /><path d={`M${x0 + w - 17} ${GROUND - base - 1}h10m-9-3v6m8-6v6`} /></g>}
        {has("cinema") && <g><rect x={x0 + 52} y={GROUND - base - 15} width="42" height="14" rx="3" className="d-accent" />{[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} cx={x0 + 57 + i * 6.4} cy={GROUND - base - 8} r="1.8" className="d-bulb" />)}</g>}
        <path d={`M${x0 - 4} ${top - 4}h${w + 8}v5h${-w - 8}z`} className="d-trim" />
        {has("lift") && !has("bar") && <rect x={x0 + w - 30} y={top - 14} width="18" height="10" className="d-wall2" />}
        {has("green_roof") && <g><path d={`M${x0 + 2} ${top - 4}q6-9 12 0 6-11 13 0 6-8 12 0z`} className="d-leaf" />{[0, 1, 2].map((i) => <path key={i} d={`M${x0 + 46 + i * 15} ${top - 4}l5-9h9l-5 9z`} className="d-solar" />)}</g>}
        {has("bar") && <g>{[0, 1, 2].map((i) => <g key={i} transform={`translate(${x0 + 24 + i * ((w - 48) / 2)} ${top - 4})`}><path d="M-.7 0v-11H.7V0z" className="d-wood" /><path d="M-11-9Q0-20 11-9z" className={i % 2 ? "d-gold" : "d-accent"} /></g>)}<path d={`M${x0} ${top - 18}q${w / 4} 9 ${w / 2} 0t${w / 2} 0`} className="d-string" /></g>}
        {kind === "hotel" && stars && <g className="d-stars">{Array.from({ length: stars }, (_, i) => <path key={i} transform={`translate(${W / 2 + (i - (stars - 1) / 2) * 12} ${GROUND - base - 5}) scale(.5)`} d="M0-9l2.6 5.6 6.2.8-4.6 4.2 1.2 6L0 4.7l-5.4 2.9 1.2-6-4.6-4.2 6.2-.8z" />)}</g>}
        {has("pool") && <g><ellipse cx={x0 + w + 62} cy={GROUND + 6} rx="42" ry="8" className="d-cream" /><ellipse cx={x0 + w + 62} cy={GROUND + 6} rx="37" ry="5.8" className="d-water" /><path d={`M${x0 + w + 92} ${GROUND + 2}v-17`} className="d-line" /><path d={`M${x0 + w + 79} ${GROUND - 13}q13-13 26 0z`} className="d-accent" /></g>}
        {has("parking") && <g transform={`translate(${x0 - 58} ${GROUND + 11})`}><path d="M0 9V3l5-1 4-6h15l6 6 6 1v6z" className="d-teal" /><path d="M11-2h5v4H8zM18-2h5l4 4h-9z" className="d-cream" /><circle cx="8" cy="9" r="3.4" className="d-tyre" /><circle cx="28" cy="9" r="3.4" className="d-tyre" /></g>}
      </svg>
      {children && <figcaption>{children}</figcaption>}
    </figure>
  );
}

/** A restaurant from above: the kitchen by its size, the tables by the number of seats, the room by its finish. */
export function RoomDrawing({ concept, kitchen, decor, seats, children }: { concept: Concept; kitchen: Tier; decor: Tier; seats: number; children?: ReactNode }) {
  const per = concept === "bistro" ? 4 : concept === "brasserie" ? 4 : 2, n = Math.max(2, Math.min(40, Math.round(seats / per))), kw = 62 + kitchen * 16, room = W - kw - 34, rows = n > 24 ? 4 : n > 10 ? 3 : 2, cols = Math.ceil(n / rows);
  const dx = room / cols, dy = 150 / rows, r = Math.min(13, dx * 0.27, dy * 0.27), square = concept === "brasserie";
  return (
    <figure className={`draw floorplan dc${decor}`}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Floor plan with ${seats} seats`}>
        <rect x="12" y="14" width={W - 24} height="182" rx="10" className="r-wall" /><rect x={kw + 14} y="19" width={W - kw - 31} height="172" rx="6" className="r-floor" /><path d={`M17 25a6 6 0 0 1 6-6h${kw - 15}v172H23a6 6 0 0 1-6-6z`} className="r-tiles" />
        {decor > 1 && Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${kw + 14} ${38 + i * 19}h${W - kw - 31}`} className="r-plank" />)}
        {Array.from({ length: kitchen + 1 }, (_, i) => <g key={i} transform={`translate(24 ${28 + i * (154 / (kitchen + 1))})`}><rect width="26" height={134 / (kitchen + 1)} rx="3" className="r-steel" />{[0, 1].map((j) => <circle key={j} cx="13" cy={(134 / (kitchen + 1)) * (0.28 + j * 0.44)} r="6" className="r-hob" />)}</g>)}
        {kitchen > 1 && <rect x="62" y="52" width={kitchen === 3 ? 22 : 14} height="106" rx="3" className="r-steel" />}
        <rect x={kw + 4} y="62" width="11" height="86" rx="3" className="d-wood" />{[78, 105, 132].map((y) => <circle key={y} cx={kw + 9.5} cy={y} r="3.6" className="d-cream" />)}
        {Array.from({ length: n }, (_, i) => { const c = i % cols, w = Math.floor(i / cols), x = kw + 22 + dx * (c + 0.5), y = 30 + dy * (w + 0.5); return <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} className="r-table">
          {(per === 4 ? [[0, -1], [0, 1], [-1, 0], [1, 0]] : [[-1, 0], [1, 0]]).map(([a, b], j) => <circle key={j} cx={a! * r * 1.25} cy={b! * r * 1.25} r={r * 0.42} className="r-chair" />)}
          {square ? <rect x={-r * 0.95} y={-r * 0.95} width={r * 1.9} height={r * 1.9} rx="2.5" className="r-top" /> : <circle r={r} className="r-top" />}{decor === 3 && <circle r={r * 0.28} className="d-gold" />}</g>; })}
        {decor > 1 && [[W - 27, 30], [W - 27, 180], ...(decor === 3 ? [[kw + 26, 30], [kw + 26, 181]] : [])].map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r="8.5" className="d-leaf" /><circle cx={x! - 2} cy={y! - 2} r="4" className="d-leaf2" /></g>)}
      </svg>
      {children && <figcaption>{children}</figcaption>}
    </figure>
  );
}
