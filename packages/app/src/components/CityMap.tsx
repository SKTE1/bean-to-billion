import type { ReactElement } from "react";
import { IsoBox, IsoTile, iso } from "@b2b/art";
import type { DistrictKind, GameState, Listing, Shop } from "@b2b/engine";

const LAYOUT: Record<DistrictKind, [number, number]> = {
  shopping: [1, 0], university: [0, 1], old_town: [1, 1], business: [2, 1], residential: [1, 2],
};
const TINT: Record<DistrictKind, string> = {
  old_town: "#f1ebe1", business: "#e6eaf0", university: "#e7efe6", residential: "#eeeaf2", shopping: "#f3e9e2",
};
const BLOCK: Record<DistrictKind, [number, number]> = {
  old_town: [12, 26], business: [30, 70], university: [14, 30], residential: [10, 22], shopping: [16, 34],
};
const SPAN = 3.5; // tiles per district incl. road

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return h;
}

type Item = { key: string; x: number; y: number; node: ReactElement };

export function CityMap({ game, city, selected, onSelectDistrict, onListing, onShop }: {
  game: GameState;
  city: string;
  selected: string | null;
  onSelectDistrict: (id: string | null) => void;
  onListing: (l: Listing) => void;
  onShop: (s: Shop) => void;
}) {
  const districts = Object.values(game.districts).filter((d) => d.city === city);
  const items: Item[] = [];
  const tiles: ReactElement[] = [];
  const labels: ReactElement[] = [];

  for (const d of districts) {
    const [gx, gy] = LAYOUT[d.kind];
    const ox = gx * SPAN, oy = gy * SPAN;
    const isSel = selected === d.id;
    tiles.push(
      <g key={d.id} onClick={() => onSelectDistrict(isSel ? null : d.id)} style={{ cursor: "pointer" }}>
        <IsoTile x={ox} y={oy} w={3} d={3} fill={TINT[d.kind]} stroke={isSel ? "#111113" : "#dcdce0"} />
      </g>,
    );
    // Assign stable slots: shops first, then listings, then filler blocks.
    const taken = new Map<number, Item["node"]>();
    const place = (id: string): number => {
      let slot = hash(id) % 9;
      for (let i = 0; i < 9 && taken.has(slot); i++) slot = (slot + 1) % 9;
      return slot;
    };
    const slotXY = (slot: number): [number, number] => [ox + (slot % 3) + 0.12, oy + Math.floor(slot / 3) + 0.12];

    for (const s of Object.values(game.shops).filter((s) => s.districtId === d.id)) {
      const slot = place(s.id);
      const [x, y] = slotXY(slot);
      const node = (
        <g key={s.id} onClick={(e) => { e.stopPropagation(); onShop(s); }} style={{ cursor: "pointer" }}>
          <IsoBox x={x} y={y} w={0.76} d={0.76} h={16} color="#fbf6ee" />
          <IsoBox x={x} y={y + 0.68} w={0.76} d={0.1} h={4} z={10} color="#111113" />
          <circle cx={iso(x + 0.38, y + 0.38, 30)[0]} cy={iso(x + 0.38, y + 0.38, 30)[1]} r={6} fill="#111113" />
          <text x={iso(x + 0.38, y + 0.38, 30)[0]} y={iso(x + 0.38, y + 0.38, 30)[1] + 3} fontSize="8" textAnchor="middle" fill="#fff">☕</text>
        </g>
      );
      taken.set(slot, node);
      items.push({ key: s.id, x, y, node });
    }
    for (const l of game.listings.filter((l) => l.districtId === d.id)) {
      const slot = place(l.id);
      if (taken.has(slot)) continue;
      const [x, y] = slotXY(slot);
      const [px, py] = iso(x + 0.38, y + 0.38, 28);
      const node = (
        <g key={l.id} onClick={(e) => { e.stopPropagation(); onListing(l); }} style={{ cursor: "pointer" }}>
          <IsoBox x={x} y={y} w={0.76} d={0.76} h={12} color="#e4e4e7" />
          <line x1={px} y1={py + 4} x2={px} y2={py + 14} stroke="#111113" strokeWidth="1.5" />
          <circle cx={px} cy={py} r={7} fill={l.prime ? "#f5c84c" : "#111113"} stroke="#fff" strokeWidth="1.5" />
          <text x={px} y={py + 3} fontSize="8" fontWeight="700" textAnchor="middle" fill={l.prime ? "#111113" : "#fff"}>$</text>
        </g>
      );
      taken.set(slot, node);
      items.push({ key: l.id, x, y, node });
    }
    const [lo, hi] = BLOCK[d.kind];
    for (let slot = 0; slot < 9; slot++) {
      if (taken.has(slot)) continue;
      const h = hash(`${d.id}:${slot}`);
      if (h % 10 < 3) continue; // a little open space / parks
      const [x, y] = slotXY(slot);
      const height = lo + (h % (hi - lo));
      const grey = ["#d4d4d8", "#c8c8cd", "#dedee2", "#bfc0c6"][h % 4]!;
      items.push({ key: `${d.id}:${slot}`, x, y, node: <IsoBox key={`${d.id}:${slot}`} x={x} y={y} w={0.76} d={0.76} h={height} color={grey} /> });
    }
    const [lx, ly] = iso(ox + 1.5, oy + 3.25);
    labels.push(
      <g key={`lbl-${d.id}`} pointerEvents="none">
        <rect x={lx - d.name.length * 3.1 - 6} y={ly - 2} width={d.name.length * 6.2 + 12} height={15} rx={7.5} fill={isSel ? "#111113" : "#ffffff"} stroke="#dcdce0" />
        <text x={lx} y={ly + 9} fontSize="9.5" fontWeight="650" textAnchor="middle" fill={isSel ? "#fff" : "#3a3a40"}>{d.name}</text>
      </g>,
    );
  }

  items.sort((a, b) => a.x + a.y - (b.x + b.y));
  // Fit the view to the districts actually drawn (they form a plus shape).
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const d of districts) {
    const [gx, gy] = LAYOUT[d.kind];
    for (const [cx, cy] of [[0, 0], [3, 0], [0, 3], [3, 3]] as const) {
      const [px, py] = iso(gx * SPAN + cx, gy * SPAN + cy);
      minX = Math.min(minX, px); maxX = Math.max(maxX, px); minY = Math.min(minY, py); maxY = Math.max(maxY, py);
    }
  }
  const pad = 6;
  const vb = `${minX - pad * 7} ${minY - 70} ${maxX - minX + pad * 14} ${maxY - minY + 70 + 22}`;

  return (
    <svg className="citymap" viewBox={vb} width="100%" role="img" aria-label="City map" onClick={() => onSelectDistrict(null)}>
      {tiles}
      {items.map((i) => i.node)}
      {labels}
    </svg>
  );
}
