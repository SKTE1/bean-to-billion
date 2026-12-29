import type { ReactNode } from "react";
import { AIRPORTS, CITIES, blockName, placeOf, runs, type Block, type CityId, type GameState } from "@b2b/engine";
import { ART } from "./iconArt";
import { onMap } from "./AirMap";
import { WORLD } from "./worldLand";
import "../css/air.css";
import "../css/energy.css";

const W = 400, H = 250, V = { k: 0.45, x: -38, y: 57 };
const at = (lat: number, lon: number) => { const p = onMap(lat, lon); return { x: Math.max(14, Math.min(W - 14, p.x * V.k + V.x)), y: Math.min(208, Math.max(70, p.y * V.k + V.y)) }; };
const icon = (b: Block): keyof typeof ART => (b.state === "found" || b.state === "building" || b.state === "pumping" || b.state === "empty" ? "oil" : "drill");
const tone = (b: Block) => (b.state === "offer" ? "offer" : b.state === "pumping" ? (b.shut !== undefined || b.rest ? "still" : "pump") : b.state === "look" || b.state === "found" || b.state === "empty" ? "ask" : "busy");

/** The world with the places you drill, and a green dot for every city that runs on your sun, wind and atoms. */
export function EnergyMap({ game, onBlock, onCity, children }: { game: GameState; onBlock?: (id: string) => void; onCity?: (c: CityId) => void; children?: ReactNode }) {
  const a = game.energy, cities = (Object.keys(AIRPORTS) as CityId[]).filter((c) => a?.plants.some((p) => p.city === c)), order = { offer: 0, busy: 1, still: 2, pump: 3, ask: 4 };
  const spots = (a?.blocks ?? []).map((b) => ({ b, t: tone(b), p: at(...placeOf(b).at) })).sort((x, y) => order[x.t as keyof typeof order] - order[y.t as keyof typeof order]);
  // A name stands right or left of its place, or stays away when there is no room.
  const taken = spots.map(({ p }) => ({ l: p.x - 12, r: p.x + 12, t: p.y - 9, b: p.y + 9 })), side = new Map<string, "end" | "start" | undefined>();
  for (const { b, p } of [...spots].reverse()) {
    const w = blockName(b).length * 6.2, own = taken[spots.findIndex((x) => x.b === b)], free = (l: number) => l > 3 && l + w < W - 3 && taken.every((o) => o === own || o.r < l || o.l > l + w || o.b < p.y - 6 || o.t > p.y + 6);
    const way = free(p.x + 15) ? "start" : free(p.x - 15 - w) ? "end" : undefined, l = way === "end" ? p.x - 15 - w : p.x + 15;
    side.set(b.id, way); if (way) taken.push({ l, r: l + w, t: p.y - 6, b: p.y + 6 });
  }
  return (
    <div className="air-map en-map">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" role="img" aria-label="The world with your oil and your power">
        <g style={{ transform: `translate(${V.x}px,${V.y}px) scale(${V.k})` }}>{[0, 1000, -1000].map((dx) => <path key={dx} className="air-land" d={WORLD.d} transform={`translate(${dx}) scale(${WORLD.scale})`} />)}</g>
        <rect width={W} height="74" fill="url(#en-haze)" /><defs><linearGradient id="en-haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="air-haze" /><stop offset="1" className="air-haze out" /></linearGradient></defs>
        {cities.map((c) => { const p = at(...AIRPORTS[c].at), on = a!.plants.some((x) => x.city === c && runs(game, x)); return <g key={c} className={`en-city ${on ? "" : "soon"}`} style={{ transform: `translate(${p.x}px,${p.y}px)` }} {...(onCity ? { role: "button", tabIndex: 0, "aria-label": `Power in ${CITIES[c].name}`, onClick: () => onCity(c) } : {})}><circle className="hit" r="13" /><circle r="7" /><path d="M1.2-4.4-2.6.7H0l-1 3.8L2.8-.7H.2z" /></g>; })}
        {spots.map(({ b, t, p }) => <g key={b.id} className={`en-spot ${t}`} style={{ transform: `translate(${p.x}px,${p.y}px)` }} {...(onBlock ? { role: "button", tabIndex: 0, "aria-label": blockName(b), onClick: () => onBlock(b.id), onKeyDown: (e: { key: string }) => { if (e.key === "Enter") onBlock(b.id); } } : {})}>
          <circle className="hit" r="20" />{t === "ask" && <circle className="ring" r="12" />}<circle className="dot" r="11.5" /><g className="pic" transform="translate(-7.8 -7.8) scale(.65)">{[ART[icon(b)]].map((d: { b?: string; l?: string; d?: string }, i) => <g key={i}>{d.b && <path className="b" d={d.b} />}{d.l && <path className="l" d={d.l} />}{d.d && <path className="d" d={d.d} />}</g>)}</g>
          {side.get(b.id) && <text x={side.get(b.id) === "end" ? -15 : 15} y="4" textAnchor={side.get(b.id)}>{blockName(b)}</text>}</g>)}
      </svg>
      {children}
    </div>
  );
}
