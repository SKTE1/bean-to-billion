import { useEffect, useMemo, useRef, type ReactElement } from "react";
import { IsoAwning, IsoBox, IsoBuilding, IsoTile, iso } from "@b2b/art";
import { chainDef, urgentCount, type DistrictKind, type GameState } from "@b2b/engine";
import type { Place } from "../store";

// ───────────────────────── City layout ─────────────────────────
// 5×5 blocks of 3×3 lots, separated by 1-tile roads → 20×20 tiles, with water around.
const BLOCKS = 5;
const STEP = 4; // 3 lots + 1 road
const SIZE = BLOCKS * STEP;

type Zone = DistrictKind | "park";
const ZONES: Zone[][] = [
  ["shopping", "shopping", "business", "business", "residential"],
  ["university", "old_town", "old_town", "business", "residential"],
  ["university", "old_town", "park", "business", "residential"],
  ["residential", "shopping", "shopping", "old_town", "residential"],
  ["residential", "residential", "university", "residential", "park"],
];

/** Fixed landmark lots: [blockX, blockY, cellX, cellY]. */
const LANDMARKS: Record<"office" | "bank" | "exchange" | "hub" | "fund" | "law" | "dining" | "property" | "hotels" | "ai", [number, number, number, number]> = {
  office: [2, 1, 1, 1],
  bank: [3, 0, 0, 2],
  exchange: [2, 0, 1, 1],
  hub: [0, 1, 1, 1],
  fund: [2, 2, 2, 0],
  law: [2, 2, 0, 2],
  dining: [2, 2, 2, 2],
  property: [2, 2, 0, 0],
  hotels: [2, 1, 2, 0],
  ai: [1, 1, 2, 2],
};

const PALETTE: Record<DistrictKind, { walls: string[]; h: [number, number] }> = {
  business: { walls: ["#bcd3e6", "#a9c1d9", "#d6dde5", "#8fb0cf", "#c9d6e2"], h: [40, 96] },
  old_town: { walls: ["#efe2cf", "#e6c9a8", "#d9a98a", "#f2ebe0", "#c98f6b"], h: [14, 30] },
  shopping: { walls: ["#f5f1ea", "#e8eef2", "#f3e3d3", "#dfe7ec"], h: [16, 34] },
  university: { walls: ["#c9806a", "#b8735f", "#d9a08a", "#e8d2c0"], h: [16, 32] },
  residential: { walls: ["#f1e6d8", "#e7d3bf", "#f6efe6", "#d9c3ad", "#efe9e1"], h: [10, 22] },
};

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return h;
}

/** Lot each address was given this session (city|zone|address → lot index). */
const LOT_MEMO = new Map<string, number>();

interface Pin { key: string; x: number; y: number; z: number; icon: string; tone: "dark" | "light" | "gold" | "locked" | "land"; badge?: number; label?: string; place: Place }

function districtOfBlock(game: GameState, city: string, zone: Zone) {
  return Object.values(game.districts).find((d) => d.city === city && d.kind === zone);
}

/** Builds all static scenery + pins for the map. */
function buildScene(game: GameState, city: string) {
  const ground: ReactElement[] = [];
  const things: { key: string; depth: number; node: ReactElement }[] = [];
  const pins: Pin[] = [];
  const signs: { key: string; x: number; y: number; color: string; letter: string }[] = [];

  // Water + land
  ground.push(<IsoTile key="water" x={-4} y={-4} w={SIZE + 8} d={SIZE + 8} fill="#86cfe6" />);
  ground.push(<IsoTile key="land" x={-0.6} y={-0.6} w={SIZE + 0.2} d={SIZE + 0.2} fill="#d9dbd6" />);
  // Roads
  for (let i = 0; i <= BLOCKS; i++) {
    const r = i * STEP - 1;
    if (r >= 0) {
      ground.push(<IsoTile key={`rx${i}`} x={r} y={-0.6} w={1} d={SIZE + 0.2} fill="#6d727a" />);
      ground.push(<IsoTile key={`ry${i}`} x={-0.6} y={r} w={SIZE + 0.2} d={1} fill="#6d727a" />);
    }
  }
  // Lane markings
  for (let i = 1; i < BLOCKS; i++) {
    const r = i * STEP - 0.5;
    for (let t = 0; t < SIZE; t += 1.2) {
      const [a, b] = iso(r, t), [c, d] = iso(r, t + 0.5);
      ground.push(<line key={`lx${i}-${t}`} x1={a} y1={b} x2={c} y2={d} stroke="#c9ccd1" strokeWidth="0.8" />);
      const [e, f] = iso(t, r), [g, h] = iso(t + 0.5, r);
      ground.push(<line key={`ly${i}-${t}`} x1={e} y1={f} x2={g} y2={h} stroke="#c9ccd1" strokeWidth="0.8" />);
    }
  }

  const ownedByDistrict = new Map<string, string[]>();
  for (const b of Object.values(game.buildings ?? {})) if (b.city === city && b.status !== "sold" && b.status !== "premises") ownedByDistrict.set(b.districtId, [...(ownedByDistrict.get(b.districtId) ?? []), b.id]);
  const hotelsByDistrict = new Map<string, string[]>();
  for (const h of Object.values(game.hotels ?? {})) if (h.city === city && h.status !== "closed") hotelsByDistrict.set(h.districtId, [...(hotelsByDistrict.get(h.districtId) ?? []), h.id]);
  const forSaleByDistrict = new Map<string, string[]>();
  for (const l of game.property?.listings ?? []) if (l.city === city) forSaleByDistrict.set(l.districtId, [...(forSaleByDistrict.get(l.districtId) ?? []), l.id]);
  const restaurantsByDistrict = new Map<string, string[]>();
  for (const r of Object.values(game.restaurants ?? {})) if (r.city === city && r.status !== "closed") restaurantsByDistrict.set(r.districtId, [...(restaurantsByDistrict.get(r.districtId) ?? []), r.id]);
  const shopsByDistrict = new Map<string, string[]>();
  for (const s of Object.values(game.shops)) if (s.city === city) shopsByDistrict.set(s.districtId, [...(shopsByDistrict.get(s.districtId) ?? []), s.id]);
  const landByDistrict = new Map<string, string[]>();
  for (const p of game.landPlots) if (p.city === city) landByDistrict.set(p.districtId, [...(landByDistrict.get(p.districtId) ?? []), p.id]);
  const listingsByDistrict = new Map<string, string[]>();
  for (const l of game.listings) if (l.city === city) listingsByDistrict.set(l.districtId, [...(listingsByDistrict.get(l.districtId) ?? []), l.id]);

  // Lots per district (excluding landmark lots), stable order.
  const lots = new Map<Zone, [number, number][]>();
  const landmarkAt = new Map<string, keyof typeof LANDMARKS>();
  for (const [k, [bx, by, cx, cy]] of Object.entries(LANDMARKS)) landmarkAt.set(`${bx * STEP + cx},${by * STEP + cy}`, k as keyof typeof LANDMARKS);

  for (let by = 0; by < BLOCKS; by++) {
    for (let bx = 0; bx < BLOCKS; bx++) {
      const zone = ZONES[by]![bx]!;
      const ox = bx * STEP, oy = by * STEP;
      ground.push(<IsoTile key={`blk${bx}${by}`} x={ox - 0.05} y={oy - 0.05} w={3.1} d={3.1} fill={zone === "park" ? "#a7d48f" : "#eceee9"} />);
      for (let cy = 0; cy < 3; cy++) for (let cx = 0; cx < 3; cx++) {
        const x = ox + cx, y = oy + cy;
        if (landmarkAt.has(`${x},${y}`)) continue;
        if (zone === "park") {
          if (hash(`tree${x},${y}`) % 3 !== 0) {
            const [tx, ty] = iso(x + 0.5, y + 0.5);
            things.push({ key: `t${x}${y}`, depth: x + y + 1, node: (
              <g key={`t${x}${y}`}><rect x={tx - 1} y={ty - 8} width="2" height="8" fill="#7a5a3c" /><circle cx={tx} cy={ty - 12} r={6} fill="#5fae5a" /><circle cx={tx - 2} cy={ty - 14} r={3} fill="#7cc46f" /></g>
            ) });
          }
          continue;
        }
        lots.set(zone, [...(lots.get(zone) ?? []), [x, y]]);
      }
    }
  }

  for (const [zone, zoneLots] of lots) {
    if (zone === "park") continue;
    const d = districtOfBlock(game, city, zone);
    const taken = new Set<number>();
    const probe = (key: string) => {
      let i = hash(key) % zoneLots.length;
      for (let n = 0; n < zoneLots.length && taken.has(i); n++) i = (i + 1) % zoneLots.length;
      taken.add(i);
      return i;
    };
    // Everything with a street address keeps its lot: a listing that becomes your shop, or land
    // that becomes a building or hotel, stays where it was. Lots are claimed by address, sorted,
    // and remembered for the session so a new arrival never pushes an existing one aside.
    const addrOf = new Map<string, string>();
    if (d) {
      for (const id of shopsByDistrict.get(d.id) ?? []) addrOf.set(id, game.shops[id]!.address);
      for (const id of restaurantsByDistrict.get(d.id) ?? []) addrOf.set(id, game.restaurants![id]!.address);
      for (const id of ownedByDistrict.get(d.id) ?? []) addrOf.set(id, game.buildings![id]!.address);
      for (const id of hotelsByDistrict.get(d.id) ?? []) addrOf.set(id, game.hotels![id]!.address);
      for (const id of forSaleByDistrict.get(d.id) ?? []) addrOf.set(id, game.property!.listings.find((l) => l.id === id)!.address);
      for (const id of listingsByDistrict.get(d.id) ?? []) addrOf.set(id, game.listings.find((l) => l.id === id)!.address);
      for (const id of landByDistrict.get(d.id) ?? []) addrOf.set(id, game.landPlots.find((l) => l.id === id)!.address);
    }
    const lotOfAddr = new Map<string, number>();
    const memoKey = (a: string) => `${city}|${zone}|${a}`;
    const addrs = [...new Set(addrOf.values())].sort();
    for (const a of addrs) {
      const m = LOT_MEMO.get(memoKey(a));
      if (m !== undefined && m < zoneLots.length && !taken.has(m)) { taken.add(m); lotOfAddr.set(a, m); }
    }
    for (const a of addrs) if (!lotOfAddr.has(a) && taken.size < zoneLots.length) { const i = probe(a); lotOfAddr.set(a, i); LOT_MEMO.set(memoKey(a), i); }
    const claim = (id: string) => {
      const a = addrOf.get(id);
      const i = a !== undefined ? lotOfAddr.get(a) ?? probe(id) : probe(id);
      return zoneLots[i]!;
    };
    for (const shopId of d ? shopsByDistrict.get(d.id) ?? [] : []) {
      const shop = game.shops[shopId]!;
      const [x, y] = claim(shopId);
      things.push({ key: shopId, depth: x + y + 1, node: (
        <g key={shopId}>
          <IsoBuilding x={x + 0.1} y={y + 0.1} w={0.8} d={0.8} h={16} color="#fbf6ee" roof="#7a4a2e" glass="#bfe0f0" />
          <IsoAwning x={x + 0.1} y={y + 0.1} w={0.8} d={0.8} z={6} color="#e5604d" />
        </g>
      ) });
      const k = shop.history.at(-1);
      const issues = (k && k.stockoutRate > 0.05 ? 1 : 0) + (k && k.utilization > 0.95 ? 1 : 0) + (shop.staff.some((b) => b.morale < 0.4) ? 1 : 0);
      pins.push({ key: `p${shopId}`, x: x + 0.5, y: y + 0.5, z: 22, icon: "☕", tone: "dark", badge: issues || undefined, label: shop.status === "open" ? undefined : "soon", place: { kind: "shop", shopId } });
    }
    for (const rid of d ? restaurantsByDistrict.get(d.id) ?? [] : []) {
      const r = game.restaurants![rid]!;
      const [x, y] = claim(rid);
      things.push({ key: rid, depth: x + y + 1, node: (
        <g key={rid}>
          <IsoBuilding x={x + 0.06} y={y + 0.06} w={0.88} d={0.88} h={20} color="#f6efe4" roof="#5a2a30" glass="#f3d9a0" />
          <IsoAwning x={x + 0.06} y={y + 0.06} w={0.88} d={0.88} z={7} color="#8c2f39" />
        </g>
      ) });
      const k = r.history.at(-1);
      pins.push({ key: `p${rid}`, x: x + 0.5, y: y + 0.5, z: 26, icon: "🍽️", tone: "dark", badge: k && k.profit < 0 ? 1 : undefined, label: r.status === "open" ? undefined : "soon", place: { kind: "restaurant", restaurantId: rid } });
    }
    for (const bid of d ? ownedByDistrict.get(d.id) ?? [] : []) {
      const b = game.buildings![bid]!;
      const [x, y] = claim(bid);
      const h = b.status === "land" ? 2 : b.status === "building" ? 14 + b.floors * 2 : 18 + Math.min(40, b.floors * 4);
      const col = b.kind === "office" ? "#a9c1d9" : b.kind === "mall" ? "#e7c6a3" : "#d9cbb8";
      things.push({ key: bid, depth: x + y + 1, node: (
        <g key={bid}>
          <IsoTile x={x + 0.06} y={y + 0.06} w={0.88} d={0.88} fill="#d8c3a0" />
          {b.status !== "land" && (b.status === "building" ? <IsoBox x={x + 0.1} y={y + 0.1} w={0.8} d={0.8} h={h} color="#c9c3b8" /> : <IsoBuilding x={x + 0.1} y={y + 0.1} w={0.8} d={0.8} h={h} color={col} windows={b.kind === "office" ? "band" : "grid"} />)}
          {b.status !== "land" && <IsoBox x={x + 0.05} y={y + 0.05} w={0.9} d={0.9} h={2} z={h} color="#4a6fa5" />}
        </g>
      ) });
      const icon = b.status === "land" || b.status === "building" ? "🏗️" : b.kind === "office" ? "🏢" : b.kind === "mall" ? "🛍️" : b.kind === "retail" ? "🔑" : "🏘️";
      pins.push({ key: `p${bid}`, x: x + 0.5, y: y + 0.5, z: h + 10, icon, tone: "dark", label: b.status === "building" ? "building" : b.forSale ? "for sale" : undefined, place: { kind: "building", buildingId: bid } });
    }
    for (const hid of d ? hotelsByDistrict.get(d.id) ?? [] : []) {
      const ho = game.hotels![hid]!;
      const [x, y] = claim(hid);
      const hh = ho.status === "land" ? 2 : ho.status === "building" ? 12 + ho.floors * 2 : 20 + Math.min(44, ho.floors * 4);
      things.push({ key: hid, depth: x + y + 1, node: (
        <g key={hid}>
          <IsoTile x={x + 0.06} y={y + 0.06} w={0.88} d={0.88} fill="#d8c3a0" />
          {ho.status !== "land" && (ho.status === "building" ? <IsoBox x={x + 0.1} y={y + 0.1} w={0.8} d={0.8} h={hh} color="#c9c3b8" /> : <IsoBuilding x={x + 0.1} y={y + 0.1} w={0.8} d={0.8} h={hh} color="#e9dcc4" floorH={6} />)}
          {ho.status !== "land" && <IsoBox x={x + 0.05} y={y + 0.05} w={0.9} d={0.9} h={3} z={hh} color="#3f6fb5" />}
        </g>
      ) });
      const k = ho.history.at(-1);
      pins.push({ key: `p${hid}`, x: x + 0.5, y: y + 0.5, z: hh + 10, icon: ho.status === "open" ? "🏨" : "🏗️", tone: "dark", badge: k && k.profit < 0 ? 1 : undefined, label: ho.status === "building" ? "building" : ho.status === "land" ? "design" : undefined, place: { kind: "hotel", hotelId: hid } });
    }
    for (const lid of d ? forSaleByDistrict.get(d.id) ?? [] : []) {
      const [x, y] = claim(lid);
      things.push({ key: lid, depth: x + y + 1, node: <IsoBuilding key={lid} x={x + 0.1} y={y + 0.1} w={0.8} d={0.8} h={30} color="#e4e1dc" /> });
      pins.push({ key: `p${lid}`, x: x + 0.5, y: y + 0.5, z: 40, icon: "🏷️", tone: "light", place: { kind: "buildingListing", listingId: lid } });
    }
    for (const lid of d ? listingsByDistrict.get(d.id) ?? [] : []) {
      const l = game.listings.find((x) => x.id === lid)!;
      const [x, y] = claim(lid);
      things.push({ key: lid, depth: x + y + 1, node: <IsoBuilding key={lid} x={x + 0.1} y={y + 0.1} w={0.8} d={0.8} h={12} color="#e9e9ec" glass="#d4d8de" /> });
      pins.push({ key: `p${lid}`, x: x + 0.5, y: y + 0.5, z: 18, icon: "🔑", tone: l.prime ? "gold" : "light", place: { kind: "lease", listingId: lid } });
    }
    for (const pid of d ? landByDistrict.get(d.id) ?? [] : []) {
      const [x, y] = claim(pid);
      const [cx, cy] = iso(x + 0.5, y + 0.5);
      things.push({ key: pid, depth: x + y + 1, node: (
        <g key={pid}>
          <IsoTile x={x + 0.06} y={y + 0.06} w={0.88} d={0.88} fill="#d8c3a0" />
          <IsoTile x={x + 0.2} y={y + 0.2} w={0.6} d={0.6} fill="#c9b08a" />
          <rect x={cx - 1} y={cy - 16} width="2" height="16" fill="#f5c84c" />
          <rect x={cx - 1} y={cy - 16} width="12" height="2" fill="#f5c84c" />
        </g>
      ) });
      pins.push({ key: `p${pid}`, x: x + 0.5, y: y + 0.5, z: 22, icon: "🏗️", tone: "land", place: { kind: "plot", plotId: pid } });
    }
    // Rival chain cafés take whatever lots are still free.
    for (const chain of Object.values(game.rivalChains ?? {})) {
      if (chain.status !== "active" || !d) continue;
      const color = chainDef(chain.id)?.color ?? "#777";
      for (const st of chain.stores) {
        if (st.districtId !== d.id || taken.size >= zoneLots.length) continue;
        const [x, y] = claim(st.id);
        things.push({ key: st.id, depth: x + y + 1, node: (
          <g key={st.id}>
            <IsoBuilding x={x + 0.12} y={y + 0.12} w={0.76} d={0.76} h={14} color="#f2f0ec" />
            <IsoAwning x={x + 0.12} y={y + 0.12} w={0.76} d={0.76} z={6} color={color} />
          </g>
        ) });
        signs.push({ key: st.id, x: x + 0.5, y: y + 0.5, color, letter: chain.name[0]! });
      }
    }
    const pal = PALETTE[zone];
    zoneLots.forEach(([x, y], i) => {
      if (taken.has(i)) return;
      const h = hash(`${city}:${x},${y}`);
      if (h % 9 === 0) {
        const [tx, ty] = iso(x + 0.5, y + 0.5);
        things.push({ key: `g${x}${y}`, depth: x + y + 1, node: <g key={`g${x}${y}`}><IsoTile x={x + 0.1} y={y + 0.1} w={0.8} d={0.8} fill="#b6dba0" /><circle cx={tx} cy={ty - 9} r={5} fill="#5fae5a" /></g> });
        return;
      }
      const height = pal.h[0] + (h % (pal.h[1] - pal.h[0]));
      const wall = pal.walls[h % pal.walls.length]!;
      const node = zone === "residential"
        ? <g key={`b${x}${y}`}><IsoBuilding x={x + 0.12} y={y + 0.12} w={0.76} d={0.76} h={height} color={wall} roof={["#b5533c", "#8a5a44", "#6b6f78"][h % 3]!} /></g>
        : zone === "shopping"
          ? <g key={`b${x}${y}`}><IsoBuilding x={x + 0.1} y={y + 0.1} w={0.8} d={0.8} h={height} color={wall} /><IsoAwning x={x + 0.1} y={y + 0.1} w={0.8} d={0.8} z={5} color={["#e5604d", "#4fb395", "#f5c84c", "#7cc4e8"][h % 4]!} /></g>
          : <IsoBuilding key={`b${x}${y}`} x={x + 0.1} y={y + 0.1} w={0.8} d={0.8} h={height} color={wall} windows={zone === "business" ? "band" : "grid"} floorH={zone === "business" ? 6 : 7} roof={zone === "old_town" ? "#b5533c" : undefined} />;
      things.push({ key: `b${x}${y}`, depth: x + y + 1, node });
    });
  }

  // Landmarks
  const lm = (k: keyof typeof LANDMARKS) => { const [bx, by, cx, cy] = LANDMARKS[k]; return [bx * STEP + cx, by * STEP + cy] as const; };
  const pending = game.pendingEvents.length + urgentCount(game) + (game.proposals?.length ?? 0);
  {
    const [x, y] = lm("office");
    things.push({ key: "office", depth: x + y + 1, node: <g key="office"><IsoBuilding x={x + 0.05} y={y + 0.05} w={0.9} d={0.9} h={34} color="#f4f4f5" windows="band" glass="#7fa6c9" roof="#111113" /></g> });
    const rented = (game.offices?.[city as keyof GameState["offices"]]?.floors.length ?? 0) > 0;
    const isHq = city === (game.hqCity ?? game.startCity);
    pins.push({ key: "pOffice", x: x + 0.5, y: y + 0.5, z: 46, icon: "🏢", tone: rented ? "dark" : "light", badge: pending || undefined, label: rented ? (isHq ? "Head office" : "Regional office") : "Offices to let", place: { kind: "office", dept: rented || isHq ? "desk" : "floors" } });
  }
  {
    const [x, y] = lm("bank");
    things.push({ key: "bank", depth: x + y + 1, node: <g key="bank"><IsoBuilding x={x + 0.05} y={y + 0.05} w={0.9} d={0.9} h={22} color="#efe9dc" /><IsoBox x={x} y={y} w={1} d={1} h={5} z={22} color="#c8b88f" /></g> });
    pins.push({ key: "pBank", x: x + 0.5, y: y + 0.5, z: 36, icon: "🏦", tone: "light", label: "Bank", place: { kind: "bank" } });
  }

  {
    const [x, y] = lm("exchange");
    things.push({ key: "exchange", depth: x + y + 1, node: <g key="exchange"><IsoBuilding x={x + 0.05} y={y + 0.05} w={0.9} d={0.9} h={28} color="#e7e2d6" /><IsoBox x={x} y={y} w={1} d={1} h={4} z={28} color="#9a9488" /></g> });
    pins.push({ key: "pExchange", x: x + 0.5, y: y + 0.5, z: 40, icon: "📈", tone: "light", label: "Exchange", place: { kind: "exchange" } });
  }
  {
    const [x, y] = lm("hub");
    things.push({ key: "hub", depth: x + y + 1, node: <IsoBuilding key="hub" x={x + 0.1} y={y + 0.1} w={0.8} d={0.8} h={20} color="#d9e8dc" windows="band" /> });
    pins.push({ key: "pHub", x: x + 0.5, y: y + 0.5, z: 32, icon: "🚀", tone: "light", label: "Startup hub", badge: Object.values(game.startups ?? {}).filter((x) => x.status === "active" && x.board.meeting && (x.shareholders[game.holdingId] ?? 0) / x.sharesOutstanding >= 0.1).length || undefined, place: { kind: "hub" } });
  }

  if (!game.fundHouse || game.fundHouse.city === city) {
    const [x, y] = lm("fund");
    const mine = !!game.fundHouse;
    things.push({ key: "fund", depth: x + y + 1, node: <g key="fund"><IsoBuilding x={x + 0.1} y={y + 0.1} w={0.8} d={0.8} h={30} color={mine ? "#2f3d55" : "#dfe4ea"} /><IsoBox x={x + 0.1} y={y + 0.1} w={0.8} d={0.8} h={3} z={30} color="#c9a227" /></g> });
    pins.push({ key: "pFund", x: x + 0.5, y: y + 0.5, z: 42, icon: "💼", tone: mine ? "dark" : "light", label: mine ? "Fund house" : "Fund offices", place: { kind: "funds" } });
  }

  if (city === (game.dining ? game.entities[game.dining.companyId]?.hqCity ?? city : game.hqCity ?? game.startCity)) {
    const [x, y] = lm("dining");
    const mine = !!game.dining;
    things.push({ key: "dining", depth: x + y + 1, node: <g key="dining"><IsoBuilding x={x + 0.1} y={y + 0.1} w={0.8} d={0.8} h={26} color={mine ? "#8c2f39" : "#eadcd0"} /><IsoBox x={x + 0.05} y={y + 0.05} w={0.9} d={0.9} h={3} z={26} color="#f6efe4" /></g> });
    pins.push({ key: "pDining", x: x + 0.5, y: y + 0.5, z: 38, icon: "🍽️", tone: mine ? "dark" : "light", badge: (game.bids ?? []).filter((b) => b.kind === "dining").length || undefined, label: mine ? "Restaurant group" : "Restaurants", place: { kind: "dining" } });
  }
  if (city === (game.property ? game.entities[game.property.companyId]?.hqCity ?? city : game.hqCity ?? game.startCity)) {
    const [x, y] = lm("property");
    const mine = !!game.property;
    things.push({ key: "property", depth: x + y + 1, node: <g key="property"><IsoBuilding x={x + 0.1} y={y + 0.1} w={0.8} d={0.8} h={34} color={mine ? "#4a6fa5" : "#dfe6ef"} /><IsoBox x={x + 0.05} y={y + 0.05} w={0.9} d={0.9} h={3} z={34} color="#f2f4f7" /></g> });
    pins.push({ key: "pProperty", x: x + 0.5, y: y + 0.5, z: 46, icon: "🏢", tone: mine ? "dark" : "light", badge: (game.bids ?? []).filter((b) => b.kind === "property").length || undefined, label: mine ? "Properties" : "Property", place: { kind: "property" } });
  }
  if (city === (game.hotelGroup ? game.entities[game.hotelGroup.companyId]?.hqCity ?? city : game.hqCity ?? game.startCity)) {
    const [x, y] = lm("hotels");
    const mine = !!game.hotelGroup;
    things.push({ key: "hotelsHq", depth: x + y + 1, node: <g key="hotelsHq"><IsoBuilding x={x + 0.1} y={y + 0.1} w={0.8} d={0.8} h={40} color={mine ? "#3f6fb5" : "#e6e9f2"} /><IsoBox x={x + 0.05} y={y + 0.05} w={0.9} d={0.9} h={3} z={40} color="#f4f1ea" /></g> });
    pins.push({ key: "pHotels", x: x + 0.5, y: y + 0.5, z: 52, icon: "🏨", tone: mine ? "dark" : "light", badge: (game.bids ?? []).filter((b) => b.kind === "hotels").length || undefined, label: mine ? "Hotel group" : "Hotels", place: { kind: "hotels" } });
  }
  if (city === (game.ai ? game.entities[game.ai.companyId]?.hqCity ?? city : game.hqCity ?? game.startCity)) {
    const [x, y] = lm("ai");
    const mine = !!game.ai;
    const badge = game.ai ? game.ai.deals.filter((d) => d.status === "offer").length + (game.bids ?? []).filter((b) => b.kind === "ai").length : 0;
    things.push({ key: "aiLab", depth: x + y + 1, node: <g key="aiLab"><IsoBuilding x={x + 0.1} y={y + 0.1} w={0.8} d={0.8} h={28} color={mine ? "#5b3fb0" : "#e4e0f0"} /><IsoBox x={x + 0.2} y={y + 0.2} w={0.6} d={0.6} h={8} z={28} color={mine ? "#7a5fd0" : "#f0edf7"} /></g> });
    pins.push({ key: "pAi", x: x + 0.5, y: y + 0.5, z: 46, icon: "🤖", tone: mine ? "dark" : "light", badge: badge || undefined, label: mine ? "AI lab" : "AI", place: { kind: "ai" } });
  }
  if (city === (game.hqCity ?? game.startCity)) {
    const [x, y] = lm("law");
    const waiting = (game.legal?.suits ?? []).filter((s) => s.status === "open").length;
    things.push({ key: "law", depth: x + y + 1, node: <g key="law"><IsoBuilding x={x + 0.1} y={y + 0.1} w={0.8} d={0.8} h={24} color="#ece3f3" /><IsoBox x={x + 0.05} y={y + 0.05} w={0.9} d={0.9} h={4} z={24} color="#6b5b95" /></g> });
    pins.push({ key: "pLaw", x: x + 0.5, y: y + 0.5, z: 36, icon: "⚖️", tone: "light", badge: waiting || undefined, label: "Law & insurance", place: { kind: "law" } });
  }

  things.sort((a, b) => a.depth - b.depth);
  pins.sort((a, b) => a.x + a.y - (b.x + b.y));
  return { ground, things, pins, signs };
}

// ───────────────────────── View with pan & pinch zoom ─────────────────────────

const [MIN_X] = iso(-4, SIZE + 4);
const [MAX_X] = iso(SIZE + 4, -4);
const [, MIN_Y] = iso(-4, -4);
const [, MAX_Y] = iso(SIZE + 4, SIZE + 4);
const VB_W = MAX_X - MIN_X;
const VB_H = MAX_Y - MIN_Y + 110;

export function CityView({ game, city, onOpen }: { game: GameState; city: string; onOpen: (p: Place) => void }) {
  const scene = useMemo(() => buildScene(game, city), [game, city]);
  const host = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const view = useRef({ x: 0, y: 0, s: 1, ready: false });
  const moved = useRef(false);

  useEffect(() => {
    const el = host.current, content = inner.current;
    if (!el || !content) return;
    const v = view.current;
    const apply = () => {
      const w = el.clientWidth, h = el.clientHeight;
      const cw = VB_W * v.s, ch = VB_H * v.s;
      v.x = Math.min(40, Math.max(w - cw - 40, v.x));
      v.y = Math.min(120, Math.max(h - ch - 120, v.y));
      content.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.s})`;
    };
    if (!v.ready) {
      // Start zoomed in on the old town / head office, slightly right of centre so the business district peeks in.
      v.s = 1.35;
      const [fx] = iso(9.5, 6.5);
      const [, fy] = iso(8, 8, 20);
      v.x = el.clientWidth / 2 - (fx - MIN_X) * v.s;
      v.y = el.clientHeight / 2 - (fy - (MIN_Y - 110)) * v.s;
      v.ready = true;
    }
    apply();

    const pts = new Map<number, { x: number; y: number }>();
    let start = { x: 0, y: 0, vx: 0, vy: 0, dist: 0, s: 1, mx: 0, my: 0 };
    const reset = () => {
      const p = [...pts.values()];
      if (p.length === 1) start = { ...start, x: p[0]!.x, y: p[0]!.y, vx: v.x, vy: v.y };
      if (p.length === 2) {
        const [a, b] = p as [{ x: number; y: number }, { x: number; y: number }];
        start = { ...start, dist: Math.hypot(a.x - b.x, a.y - b.y), s: v.s, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, vx: v.x, vy: v.y };
      }
    };
    const down = (e: PointerEvent) => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved.current = false; reset(); };
    const move = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const p = [...pts.values()];
      if (p.length === 1) {
        const dx = p[0]!.x - start.x, dy = p[0]!.y - start.y;
        if (Math.hypot(dx, dy) > 6) moved.current = true;
        v.x = start.vx + dx; v.y = start.vy + dy;
      } else if (p.length === 2) {
        moved.current = true;
        const [a, b] = p as [{ x: number; y: number }, { x: number; y: number }];
        const s = Math.min(3, Math.max(0.4, start.s * Math.hypot(a.x - b.x, a.y - b.y) / start.dist));
        const rect = el.getBoundingClientRect();
        const mx = start.mx - rect.left, my = start.my - rect.top;
        v.x = mx - ((mx - start.vx) * s) / start.s;
        v.y = my - ((my - start.vy) * s) / start.s;
        v.s = s;
      }
      apply();
    };
    const up = (e: PointerEvent) => { pts.delete(e.pointerId); reset(); };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left, my = e.clientY - rect.top;
      const s = Math.min(3, Math.max(0.4, v.s * (e.deltaY < 0 ? 1.1 : 0.9)));
      v.x = mx - ((mx - v.x) * s) / v.s;
      v.y = my - ((my - v.y) * s) / v.s;
      v.s = s;
      apply();
    };
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("resize", apply);
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
      window.removeEventListener("resize", apply);
    };
  }, []);

  const tap = (p: Place) => { if (!moved.current) onOpen(p); };

  return (
    <div className="cityview" ref={host}>
      <div className="cityview-inner" ref={inner} style={{ width: VB_W, height: VB_H }}>
        <svg viewBox={`${MIN_X} ${MIN_Y - 110} ${VB_W} ${VB_H}`} width={VB_W} height={VB_H}>
          {scene.ground}
          {scene.things.map((t) => t.node)}
          {scene.signs.map((g) => {
            const [sx, sy] = iso(g.x, g.y);
            return (
              <g key={`sg${g.key}`} className="mappin" onClick={() => tap({ kind: "office", dept: "market" })} style={{ cursor: "pointer" }}>
                <circle cx={sx} cy={sy - 22} r={4.5} fill={g.color} stroke="#fff" strokeWidth="1" />
                <text x={sx} y={sy - 20.2} fontSize="5.5" fontWeight="800" textAnchor="middle" fill="#fff">{g.letter}</text>
              </g>
            );
          })}
          {scene.pins.map((p) => <MapPin key={p.key} pin={p} onTap={() => tap(p.place)} />)}
        </svg>
      </div>
    </div>
  );
}

/** Pins are drawn at 70% so they don't hide the buildings under them. */
const PIN_SCALE = 0.7;

const TONES = {
  dark: { bg: "#111113", fg: "#ffffff", ring: "#111113" },
  light: { bg: "#ffffff", fg: "#111113", ring: "#111113" },
  gold: { bg: "#f5c84c", fg: "#111113", ring: "#c99a1d" },
  locked: { bg: "#e4e4e7", fg: "#6e6e76", ring: "#a1a1aa" },
  land: { bg: "#fff4d6", fg: "#111113", ring: "#b08a3e" },
};

function MapPin({ pin, onTap }: { pin: Pin; onTap: () => void }) {
  const [px, py] = iso(pin.x, pin.y);
  const top = py - pin.z;
  const t = TONES[pin.tone];
  return (
    <g className="mappin" onClick={onTap} style={{ cursor: "pointer" }}>
      <ellipse cx={px} cy={py} rx={6} ry={3} fill="none" stroke={t.ring} strokeWidth="1.2" opacity="0.6" />
      <line x1={px} y1={top} x2={px} y2={py} stroke={t.ring} strokeWidth="1" opacity="0.8" />
      <g transform={`translate(${px} ${top}) scale(${PIN_SCALE}) translate(${-px} ${-top})`}>
      <rect x={px - 12} y={top - 26} width={24} height={24} rx={7} fill={t.bg} stroke={t.ring} strokeWidth="1.5" />
      <path d={`M ${px - 4} ${top - 2.5} L ${px} ${top + 3} L ${px + 4} ${top - 2.5} Z`} fill={t.bg} />
      <text x={px} y={top - 9} fontSize="13" textAnchor="middle" fill={t.fg}>{pin.icon}</text>
      {pin.tone === "locked" && <text x={px + 10} y={top - 20} fontSize="8">🔒</text>}
      {pin.badge ? (
        <g><circle cx={px + 11} cy={top - 25} r={6.5} fill="#e5484d" stroke="#fff" strokeWidth="1.5" /><text x={px + 11} y={top - 22} fontSize="8" fontWeight="800" textAnchor="middle" fill="#fff">{pin.badge}</text></g>
      ) : null}
      {pin.label && (
        <g>
          <rect x={px - pin.label.length * 2.7 - 5} y={top + 4} width={pin.label.length * 5.4 + 10} height={12} rx={6} fill="rgba(255,255,255,.92)" stroke="#d4d4d8" strokeWidth="0.6" />
          <text x={px} y={top + 12.5} fontSize="7.5" fontWeight="700" textAnchor="middle" fill="#3a3a40">{pin.label}</text>
        </g>
      )}
      </g>
    </g>
  );
}

