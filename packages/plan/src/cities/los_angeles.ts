import { hash2, inside, lineDist, polyBox, polyDist, smooth, toXZ, uv } from "../geom";
import type { CitySpec, Lot, PlanDraft, PropKind, Vec } from "../types";
import { along, bridgeGaps } from "./dress";
import { addLot, clearLine, fillGaps, keepOnly, plots, put, streetLines } from "./quayside";

/*
 * Los Angeles seen from the ocean. A long bay with a very broad beach fills the lower left, with the pier in its middle.
 * Behind the boardwalk lie the canals and mile after mile of low pastel houses with palms; one small group of towers stands
 * far from the sea at the foot of the hills, the white city hall in front of it. Dry hills close the top, the observatory on
 * the nearest spur and white panels on the slope behind it. Two freeways cross on pillars at the right. Most places are
 * written along the street grid: g(x, z), x = lower right, z = lower left (towards the ocean).
 */
const g = (x: number, z: number): Vec => uv(x, z);
const line = (pts: readonly Vec[]): Vec[] => pts.map(([x, z]) => uv(x, z));

/** The water line from the rocky cape at the left to the south bay at the right. */
const COAST: Vec[] = [[-78, 74], [-62, 58], [-54, 53], [-46, 46], [-39, 35], [-31, 23.6], [-22, 14.4], [-11, 9.2], [2, 8], [14, 8], [24, 9.4], [34, 14.6], [46, 24], [58, 35], [72, 49], [100, 77]];
const shoreAt = (x: number): number => { for (let i = 1; i < COAST.length; i++) { const [a, p] = COAST[i - 1]!, [b, q] = COAST[i]!; if (x <= b) return p + ((q - p) * (x - a)) / (b - a); } return 77; };
/** The boardwalk follows the beach on the land side. */
const WALK: Vec[] = [[-36, 22.4], [-30, 14.6], [-22, 7], [-14, 2.6], [-6, 1.4], [4, 1.35], [13, 1.4], [21, 2.4], [28, 5.4], [36, 10.6], [44.4, 17]], SOUTH: Vec[] = [[53, 24], [62, 32.4], [74, 44.4], [90, 60]];
const beach = (walk: readonly Vec[], x0: number, x1: number): Vec[] => { const s = smooth(walk, false, 3), sea: Vec[] = []; for (let x = x1; x >= x0; x -= 6) sea.push([x, shoreAt(x) + 2.4]); return line([...s, ...sea]); };

const CANAL = -3.2, SIDE = 11.6;
/** Freeways on pillars: along the slope, and from the hills down to the coast. */
const EAST: Vec[] = smooth([[98, -13], [80, -19], [64, -23.6], [48, -28.6], [34, -31.4], [19.2, -31.9], [6, -31.9], [-5, -33], [-15, -38], [-24, -46], [-36, -60], [-44, -70]], false, 3);
const SOUTHWAY: Vec[] = smooth([[19.2, -7.4], [19.2, -14], [19.2, -24], [19.2, -31.9], [19.2, -42], [20.4, -52], [24, -64], [28, -76]], false, 2);
const KNOT: Vec = [19.2, -31.9];

export const OBSERVATORY = { x: -17.8, z: -12.6 }, SIGN = { x: -24.6, z: -21.4 };

/** Room for a sight of `r` units around: houses and small things go. */
function clear(d: PlanDraft, x: number, z: number, r: number): void {
  keepOnly(d.lots, (l) => Math.hypot(Math.max(0, Math.abs(l.x - x) - l.w / 2), Math.max(0, Math.abs(l.z - z) - l.d / 2)) > r);
  keepOnly(d.props, (p) => Math.hypot(p.x - x, p.z - z) > r + 0.2);
}
function sight(d: PlanDraft, kind: PropKind, x: number, z: number, r: number, rot = 0, s = 1): void { clear(d, x, z, r); put(d, kind, x, z, rot, s); }
/** A sight that takes the place of the nearest big lot. */
function instead(d: PlanDraft, kind: PropKind, x: number, z: number, min = 2.6, size = 3): void {
  let best: Lot | undefined, bd = Infinity;
  for (const l of d.lots) { const q = Math.hypot(l.x - x, l.z - z); if (Math.min(l.w, l.d) >= min && q < bd) { bd = q; best = l; } }
  if (best) { d.lots.splice(d.lots.indexOf(best), 1); put(d, kind, best.x, best.z, 0, Math.min(best.w, best.d) / size); }
}

/** One compact group of towers; everything else stays low. */
function skyline(d: PlanDraft): void {
  for (const l of d.lots) if (l.district === "business") {
    const far = Math.hypot(l.x + 0.5, (l.z + 21) * 1.05);
    if (far < 11 && Math.min(l.w, l.d) > 1.7) { l.form = "tower"; l.floors = Math.round(Math.max(6, 29 - far * 1.75 + (l.seed - 0.5) * 9)); } else if (l.form === "tower") l.form = "block", l.floors = 2 + Math.floor(l.seed * 3);
  }
}
/** Little houses with their doors on the water, a path and a jetty in front. */
function canals(d: PlanDraft): void {
  keepOnly(d.lots, (l) => !(l.x > -17.5 && l.x < 15 && l.z > -6 && l.z < -0.5));
  keepOnly(d.props, (p) => p.kind === "lamp" || !(p.x > -17.2 && p.x < 14.9 && p.z > -5.95 && p.z < -0.7));
  let n = 0;
  for (const [a, b] of [[-16.7, -10.4], [-8.5, -2.1], [-0.3, 6.1], [8.8, 14.5]] as const) for (const [z, dp] of [[-5.68 + 0.68, 1.36], [-0.98 - 0.6, 1.2]] as const)
    for (const [at, w] of plots(d, a, b, 1.35, 1.7)) {
      if (z < -3 && Math.abs(at - SIDE) < w / 2 + 0.95) continue;
      addLot(d, { id: `canal.${n++}`, x: at, z, w: w - 0.16, d: dp - 0.06, face: 0, district: "old_town", form: "row", floors: 1 + (hash2(n, 5) > 0.45 ? 1 : 0) + (hash2(n, 9) > 0.86 ? 1 : 0), prime: 0.6 });
    }
  for (let x = -16.4; x < 14.4; x += 1.75) { const q = hash2(Math.round(x * 10), 3); if (Math.abs(x + 9.4) < 1 || Math.abs(x + 1.2) < 1 || Math.abs(x - 7.5) < 1.4) continue; put(d, q > 0.5 ? "x_rowboat" : "x_duckboat", x, CANAL + (q > 0.3 ? 0.3 : -0.3), Math.PI / 2 + (q - 0.5) * 0.2, 0.8); if (Math.abs(x - SIDE) > 1.4) put(d, q > 0.6 ? "palm" : "flowers", x + 0.7, CANAL - 0.78, 0, 0.6); }
}

function onBeach(d: PlanDraft): void {
  for (const [walk, x0, x1] of [[WALK, -33, 43], [SOUTH, 55, 72]] as const) {
    const pts = smooth(walk, false, 5);
    let n = 0;
    for (let x = x0; x < x1; x += 1.05, n++) {
      const sea = shoreAt(x), slope = Math.atan2(shoreAt(x + 1) - shoreAt(x - 1), 2);
      let top = sea - 6; for (let i = 1; i < pts.length; i++) if (pts[i]![0] >= x) { const a = pts[i - 1]!, b = pts[i]!; top = a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0] || 1); break; }
      const pier = Math.abs(x - 7.5);
      // Lifeguard huts, nets, people and parasols near the water, open sand between.
      if (n % 9 === 4 && pier > 4) put(d, "x_hut", x, sea - 2.1, -slope, 1);
      if (n % 11 === 8 && pier > 5 && sea - top > 5) put(d, "x_volley", x, top + 2.1, -slope, 1);
      for (let k = 0; k < 3; k++) { const q = hash2(n * 7 + 3, k * 13 + 1), z = sea - 0.9 - k * 0.95 - q * 0.6; if (q < 0.5 && !(n % 9 === 4 && k > 0) && pier > 1.8 && z > top + 1.1) put(d, q < 0.2 ? "umbrella" : "x_towel", x + (q - 0.3) * 0.7, z, q * 12, 1); }
      // Surf.
      if (pier > 3.6) for (let k = 0; k < 3; k++) if (hash2(n, k + 40) > 0.42 + k * 0.16) { put(d, "x_surf", x, sea + 0.8 + k * 1.35, Math.PI / 2 - slope, 1.1 - k * 0.1); if (k === 2 && n % 2) put(d, "x_surfer", x, sea + 4.1, -slope); }
    }
    // Tall palms and lamps along the boardwalk; the bike path winds through the sand.
    along(pts, 0.82, 1.55, (x, z, dir, k) => { if (Math.abs(x - 7.5) > 1.8 && d.shore(x, z) > 1.6) put(d, k % 4 === 2 ? "lamp" : "palm", x, z, k % 4 === 2 ? dir + Math.PI / 2 : 0, k % 4 === 2 ? 1 : 1.05 + hash2(k, 7) * 0.35); });
    const bike: Vec[] = []; along(pts, 1.7, 1.2, (x, z, dir, k) => { const o = Math.sin(k * 0.55) * 0.42; bike.push([x - Math.cos(dir) * o, z + Math.sin(dir) * o]); });
    if (bike.length > 2) d.roads.push({ pts: smooth(bike, false, 3), width: 0.3, kind: "path" });
  }
  sight(d, "x_skate", 21.6, 4, 1.9); sight(d, "x_muscle", -4.4, 3.5, 1.5); sight(d, "x_volley", 15, 3.6, 0.9);
  for (const [x, z] of [[1.6, 2.35], [11.6, 2.35], [27, 3.6], [-12, 2.9]] as const) sight(d, "x_foodtruck", x, z, 0.5, 0);
}

/** Dry hills with ridges: the largest that fit between the park's edge, the freeway and their neighbours. */
function hills(d: PlanDraft): void {
  const area = d.areas.find((a) => a.name === "Hills")!, b = polyBox(area.poly), east = EAST;
  const placed: { x: number; z: number; r: number }[] = [{ ...OBSERVATORY, r: 4.7 }, { ...SIGN, r: 6.2 }];
  const cand: { x: number; z: number; r: number }[] = [];
  for (let x = b.x0; x < b.x1; x += 2.3) for (let z = b.z0; z < b.z1; z += 2.3) {
    const [u, v] = uv(x, z); if (Math.abs(u) > 68 || v < -74) continue;
    const e = -polyDist(x, z, area.poly) + 0.5; if (e < 2.2) continue;
    const r = Math.min(e, lineDist(x, z, east) - 1.3, 5.2 + hash2(Math.round(x * 3), Math.round(z * 5)) * 3.6);
    if (r > 2.2) cand.push({ x, z, r });
  }
  cand.sort((p, q) => q.r - p.r);
  for (const c of cand) if (placed.every((o) => Math.hypot(o.x - c.x, o.z - c.z) > (o.r + c.r) * 0.62)) { placed.push(c); put(d, "x_hill", c.x, c.z, 0, c.r / 4.4); }
  put(d, "x_signhill", SIGN.x, SIGN.z, Math.PI / 4, 6.2 / 4.4);
  keepOnly(d.props, (p) => p.kind.startsWith("x_") || !inside(p.x, p.z, area.poly) || placed.every((o) => Math.hypot(o.x - p.x, o.z - p.z) > o.r * 0.94));
  const bowl = placed.slice(2).filter((o) => { const [u, v] = uv(o.x, o.z); return u < -16 && u > -40 && v < -40; })[0];
  if (bowl) sight(d, "x_bowl", bowl.x + bowl.r * 0.78, bowl.z + bowl.r * 0.78, 1.6, Math.PI / 4);
}

/** Decks on pillars. A piece knows its length (`s`) and the heights of its two ends (packed in `seed`, in centimetres). */
function deck(d: PlanDraft, kind: PropKind, pts: readonly Vec[], height: (t: number) => number): void {
  let len = 0; const at = pts.map((p, i) => (i ? (len += Math.hypot(p[0] - pts[i - 1]![0], p[1] - pts[i - 1]![1])) : 0));
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1]!, [bx, bz] = pts[i]!, l = Math.hypot(bx - ax, bz - az), [u, v] = uv(ax, az);
    if (l < 0.05 || Math.abs(u) > 68 || Math.abs(v) > 73) continue;
    d.props.push({ kind, x: (ax + bx) / 2, z: (az + bz) / 2, rot: Math.atan2(bx - ax, bz - az), s: l, seed: Math.round(height(at[i - 1]!) * 100) + Math.round(height(at[i]!) * 100) / 1000 });
  }
}
const fine = (pts: readonly Vec[], step: number): Vec[] => { const o: Vec[] = [pts[0]!]; let c = 0; for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1]!, [bx, bz] = pts[i]!, l = Math.hypot(bx - ax, bz - az); while (c + step <= l) { c += step; o.push([ax + ((bx - ax) * c) / l, az + ((bz - az) * c) / l]); } c -= l; } return o; };
function freeways(d: PlanDraft): void {
  for (const w of [EAST, SOUTHWAY]) clearLine(d, w, 1.75);
  const [kx, kz] = KNOT;
  keepOnly(d.lots, (l) => Math.hypot(l.x - kx, l.z - kz) > 7.6 + Math.max(l.w, l.d) / 2);
  keepOnly(d.props, (p) => Math.hypot(p.x - kx, p.z - kz) > 7.3 || p.kind.startsWith("x_"));
  const south = fine(SOUTHWAY, 1.6), knotAt = 24.5;
  deck(d, "x_deck", fine(EAST, 1.6), () => 0.95);
  deck(d, "x_deck", south, (t) => Math.min(0.12 + t * 0.17, 0.95) + 1.05 * Math.max(0, 1 - Math.max(0, Math.abs(t - knotAt) - 2.6) / 6.5));
  // Four sweeping ramps and, on the ground between them, palms on lawns.
  for (let q = 0; q < 4; q++) {
    const s = q < 2 ? 1 : -1, t = q % 2 ? 1 : -1, R = 6.2;
    const pts = Array.from({ length: 11 }, (_, i): Vec => { const a = (i / 10) * (Math.PI / 2); return [kx + s * (R - Math.sin(a) * (R - 1.35)), kz + t * (1.35 + (R - 1.35) * (1 - Math.cos(a)))]; });
    deck(d, "x_ramp", pts, (l) => 0.95 + (l / 7.6) * 0.45);
    for (const [a, b] of [[4.9, 4.9], [4.1, 5.6], [5.6, 4.1], [2.4, 2.4], [3.3, 6.2]] as const) put(d, "palm", kx + s * a, kz + t * b, 0, 1.1 + hash2(q, a * 10) * 0.3);
    put(d, "bush", kx + s * 2.9, kz + t * 1.9, 0, 1.2); put(d, "bush", kx + s * 5.4, kz + t * 5.2, 0, 1.2);
  }
}

/** Palms in two rows along the streets, not only along the avenues. */
function palms(d: PlanDraft): void {
  const xs = streetLines(d, "x"), zs = streetLines(d, "z"), lamps = new Set(d.props.filter((p) => p.kind === "lamp").map((p) => `${Math.round(p.x * 1.4)},${Math.round(p.z * 1.4)}`));
  for (const r of d.roads.filter((q) => q.kind === "street" && q.pts.length === 2)) {
    const vertical = r.pts[0]![0] === r.pts[1]![0], cross = vertical ? zs : xs;
    for (const side of [-1, 1]) along(r.pts, side * (r.width / 2 + 0.17), 3.3, (x, z, _dir, k) => {
      const [u, v] = uv(x, z); if (Math.abs(u) > 65 || Math.abs(v) > 70) return;
      const t = vertical ? z : x; if (cross.some((l) => Math.abs(l.at - t) < l.w / 2 + 0.3) || lamps.has(`${Math.round(x * 1.4)},${Math.round(z * 1.4)}`) || d.shore(x, z) < 0.5) return;
      put(d, "palm", x, z, 0, 0.62 + hash2(k, Math.round(x * 5)) * 0.12);
    });
  }
}
/** A blue pool beside or in front of every second villa. */
function pools(d: PlanDraft): void {
  const add: Vec[] = [], cell = new Map<string, Lot[]>(), key = (x: number, z: number) => `${Math.floor(x / 4)},${Math.floor(z / 4)}`;
  for (const l of d.lots) { const k = key(l.x, l.z); (cell.get(k) ?? cell.set(k, []).get(k)!).push(l); }
  const near = (x: number, z: number) => [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((j) => cell.get(key(x + i * 4, z + j * 4)) ?? []));
  const xs = streetLines(d, "x"), zs = streetLines(d, "z");
  for (const l of d.lots) if (l.form === "villa" && l.seed < 0.62) for (const [x, z, r] of [[l.x + l.w / 2 + 0.44, l.z, Math.PI / 2], [l.x, l.z + l.d / 2 + 0.44, 0]] as const) {
    if (d.shore(x, z) < 1 || xs.some((q) => Math.abs(q.at - x) < q.w / 2 + 0.52) || zs.some((q) => Math.abs(q.at - z) < q.w / 2 + 0.52) || near(x, z).some((o) => Math.abs(o.x - x) < o.w / 2 + 0.33 && Math.abs(o.z - z) < o.d / 2 + 0.33)) continue;
    add.push([x, z]); d.props.push({ kind: "pool", x, z, rot: r, s: 0.66 + l.seed * 0.2, seed: l.seed }); break;
  }
  keepOnly(d.props, (p) => p.kind === "pool" || p.kind === "lamp" || !add.some(([x, z]) => Math.abs(p.x - x) < 0.5 && Math.abs(p.z - z) < 0.5));
}

function studio(d: PlanDraft): void {
  const b = polyBox(d.areas.find((a) => a.name === "Studio")!.poly), W = b.x1 - b.x0, D = b.z1 - b.z0;
  keepOnly(d.props, (p) => !(p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1));
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) put(d, "x_stage", b.x0 + ((i + 0.5) * W) / 3, b.z0 + 2.2 + j * 3.9, 0, 1);
  put(d, "x_watertower", b.x0 + 1.5, b.z1 - 3.4, 0, 1); put(d, "x_backlot", b.x0 + W * 0.56, b.z1 - 3, 0, 1); put(d, "x_gate", b.x0 + W * 0.2, b.z1 - 0.7, 0, 1);
  for (let x = b.x0 + 0.5; x < b.x1; x += 1.6) if (Math.abs(x - b.x0 - W * 0.2) > 1.7) put(d, "palm", x, b.z1 - 0.35, 0, 1);
  for (let z = b.z0 + 1; z < b.z1 - 1; z += 1.6) put(d, "palm", b.x1 - 0.35, z, 0, 0.9);
}
function stadium(d: PlanDraft): void {
  const b = polyBox(d.areas.find((a) => a.name === "Ballpark")!.poly), x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2;
  keepOnly(d.props, (p) => !(p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1)); put(d, "x_stadium", x, z - 0.4, Math.PI / 4, 1);
  for (let i = b.x0 + 0.6; i < b.x1; i += 1.5) for (const k of [b.z0 + 0.5, b.z1 - 0.5]) put(d, "palm", i, k, 0, 1.05);
  for (let k = b.z0 + 2; k < b.z1 - 1; k += 1.5) for (const i of [b.x0 + 0.5, b.x1 - 0.5]) put(d, "palm", i, k, 0, 1.05);
  for (let i = b.x0 + 1.4; i < b.x1 - 1; i += 0.42) for (let k = b.z0 + 1.3; k < b.z1 - 1; k += 1.05) if (Math.hypot(i - x, k - z + 0.4) > 5.4 && hash2(Math.round(i * 9), Math.round(k * 9)) < 0.62) put(d, "car", i, k, 0, 1);
}
function marina(d: PlanDraft): void {
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const x = 41.6 + i * 2.9; if (d.shore(x, -2.6 + s * 2.2) < -0.5) put(d, "x_dock", x, -2.4 + s * 2.4, s > 0 ? Math.PI : 0, 1); }
  put(d, "x_yacht", 47.8, 7, 0, 1.2);
}

/** Blocks that the freeway or the shore left half empty become parking lots with palms between the rows. */
function parking(d: PlanDraft): void {
  const areas = d.areas.map((a) => ({ poly: a.poly, box: polyBox(a.poly) })), things = d.props.filter((p) => p.kind.startsWith("x_") && p.kind !== "x_deck"), curves = d.roads.filter((r) => r.kind !== "street" && r.kind !== "avenue");
  for (const k of d.blocks) {
    if (k.pattern === "park" || k.pattern === "plaza" || k.district === "residential" || k.z > -0.5 && k.x > -36 && k.x < 16) continue;
    const here = d.lots.filter((l) => Math.abs(l.x - k.x) < k.w / 2 && Math.abs(l.z - k.z) < k.d / 2); let built = 0; for (const l of here) built += l.w * l.d;
    if (built > k.w * k.d * 0.36) continue;
    const near = curves.filter((r) => lineDist(k.x, k.z, r.pts) < 8), spots: Vec[] = [];
    for (let z = k.z - k.d / 2 + 0.75; z < k.z + k.d / 2 - 0.5; z += 1.15) for (let x = k.x - k.w / 2 + 0.6; x < k.x + k.w / 2 - 0.4; x += 0.44) {
      if (d.shore(x, z) < 1 || here.some((l) => Math.abs(l.x - x) < l.w / 2 + 0.35 && Math.abs(l.z - z) < l.d / 2 + 0.5) || near.some((r) => lineDist(x, z, r.pts) < r.width / 2 + 0.75) || areas.some((a) => x > a.box.x0 - 0.3 && x < a.box.x1 + 0.3 && z > a.box.z0 - 0.3 && z < a.box.z1 + 0.3 && inside(x, z, a.poly)) || things.some((p) => Math.hypot(p.x - x, p.z - z) < 2.9)) continue;
      spots.push([x, z]);
    }
    if (spots.length < 14) continue;
    k.ground = "asphalt"; keepOnly(d.props, (p) => p.kind !== "bush" && p.kind !== "tree" || Math.abs(p.x - k.x) > k.w / 2 || Math.abs(p.z - k.z) > k.d / 2);
    spots.forEach(([x, z], i) => { const q = hash2(Math.round(x * 31), Math.round(z * 37)); if (i % 7 === 3) put(d, "palm", x, z, 0, 0.8); else if (i % 7 !== 2 && i % 7 !== 4 && q < 0.66) put(d, "car", x, z, 0, 1); });
  }
}

function finish(d: PlanDraft): void {
  // Low plain halls become small blocks of shops.
  for (const l of d.lots) if (l.form === "hall" && l.seed < 0.86) { l.form = "block"; l.floors = l.seed < 0.45 ? 1 : 2; }
  skyline(d); canals(d); freeways(d); hills(d); studio(d); stadium(d); marina(d);
  sight(d, "x_concert", 11.6, -17.2, 2.75, 0);
  instead(d, "x_disc", 11.4, -24.4, 2.4); instead(d, "x_crown", -6.4, -17, 2.2); instead(d, "x_steptower", -1, -17, 2.2); instead(d, "x_theatre", -14, -3.4, 2.3); instead(d, "x_space", 60, -4, 2.4);
  for (const [x, z] of [[-54, 6], [30, -39], [58, -16]] as const) instead(d, "x_diner", x, z, 2.2);
  for (const [x, z] of [[62, -10], [64.6, -9.4], [66.4, -11.6]] as const) sight(d, "x_pump", x, z, 0.7, 0.4 + z);
  bridgeGaps(d, 2.6);
  onBeach(d); pools(d); palms(d);
  { const p = d.landmarks.length ? d.areas.find((a) => a.name === "Lake park") : undefined; if (p) { const b = polyBox(p.poly), x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2; for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; put(d, i % 3 ? "palm" : "tree", x + Math.cos(a) * (b.x1 - b.x0) * 0.43, z + Math.sin(a) * (b.z1 - b.z0) * 0.43, 0, 0.95); } put(d, "x_duckboat", 26.6, -17.2, 0.6, 0.9); put(d, "x_duckboat", 27.6, -16.7, 2.2, 0.9); } }
  parking(d);
  for (const k of d.blocks) if (k.ground === "paving" && k.district !== "business") { let built = 0; for (const l of d.lots) if (Math.abs(l.x - k.x) < k.w / 2 && Math.abs(l.z - k.z) < k.d / 2) built += l.w * l.d; if (built < k.w * k.d * 0.34) k.ground = "lawn"; }
  fillGaps(d, { green: ["palm", "bush", "tree", "bush", "palm", "tree"], paved: ["palm", "bush", "bench", "palm", "tree"], chance: 0.72 });
}

export const los_angeles: CitySpec = {
  city: "los_angeles", arenas: 3, arenaAt: 9.8,
  seed: 7109,
  w: 124, h: 134,
  start: [-1, -7],
  grid: { x: [6, 7.4], z: [5, 6.2], street: 1.1, avenueEvery: 3, avenue: 2, offset: [7.5, -7] },
  water: [
    { kind: "sea", poly: smooth(line([...COAST, [100, 110], [-78, 110]]), false, 5), smooth: false },
    { kind: "river", pts: line([[-16.4, CANAL], [-6, CANAL], [4, CANAL], [SIDE + 2.2, CANAL]]), width: 1.1 },
    { kind: "river", pts: line([[SIDE, CANAL], [SIDE, -8], [SIDE, -12.4]]), width: 1.1 },
    { kind: "sea", poly: line([[40.4, -5.6], [42, -7], [54, -7], [55.6, -5.4], [55.6, 1], [54, 2.6], [50, 3.2], [49.6, 14], [49.6, 34], [46.4, 34], [46, 14], [45.8, 3], [42, 2.4], [40.4, 1]]), smooth: true },
  ],
  zones: [
    { district: "business", at: g(-0.5, -21), r: 0.95, floors: [8, 24], mix: { towers: 9, plaza: 0.5, plots: 0.4 } },
    { district: "business", at: g(39, -20), r: 1.7, floors: [2, 4], mix: { perimeter: 6, plots: 1.5, rows: 3 } },
    { district: "old_town", at: g(0, -3), r: 1.05, floors: [1, 3], mix: { perimeter: 9, plaza: 0.2 } },
    { district: "old_town", at: g(30, -2), r: 2.1, floors: [1, 2], mix: { perimeter: 9, plots: 1.6 } },
    { district: "shopping", at: g(-14, -2), r: 0.8, floors: [1, 3], mix: { perimeter: 7, plots: 0.7, plaza: 0.4 } },
    { district: "shopping", at: g(-46, 0), r: 1.05, floors: [1, 3], mix: { perimeter: 6, plots: 1, plaza: 0.5, mall: 0.5 } },
    { district: "shopping", at: g(56, -8), r: 1.3, floors: [1, 3], mix: { perimeter: 6, plots: 1, plaza: 0.4, mall: 0.5 } },
    { district: "university", at: g(-52, 17), r: 1.55, floors: [2, 4], mix: { campus: 2.6, perimeter: 6, plots: 0.6 } },
    { district: "residential", at: g(70, 14), r: 1.5, floors: [1, 2], mix: { garden: 8, park: 0.4, perimeter: 0.8, plots: 0.4 } },
    { district: "residential", at: g(40, -42), r: 1.2, floors: [1, 2], mix: { garden: 8, park: 0.4, perimeter: 0.5, plots: 0.4 } },
    { district: "residential", at: g(10, -54), r: 0.8, floors: [1, 2], mix: { garden: 8, plots: 0.4 } },
    { district: "shopping", at: g(50, -38), r: 0.8, floors: [1, 3], mix: { perimeter: 6, plots: 1, plaza: 0.4 } },
    { district: "residential", at: g(-58, 38), r: 0.8, floors: [1, 2], mix: { garden: 8 } },
    { district: "residential", at: g(-32, 12), r: 0.5, floors: [1, 2], mix: { garden: 8 } },
  ],
  parks: [
    { poly: [[-72, -44], [-46, -46], [-28, -42], [-19, -30], g(-26.4, -6.5), g(-9.4, -6.5), g(-9.4, -29), [27, -47], [36, -55], [74, -55], [74, -82], [-72, -82]], smooth: false, fit: true, ground: "forest", trees: 40, species: ["bush", "tree", "bush", "cypress"], name: "Hills" },
    { at: g(27.2, -17.2), w: 7, d: 6.5, trees: 26, species: ["palm", "tree", "palm"], name: "Lake park", pond: { at: g(27, -17), rx: 2, ry: 1.3, turn: -Math.PI / 4 } },
    { at: g(-26.2, 0), w: 16, d: 14, ground: "paving", trees: 0, name: "Studio" },
    { at: g(7, -42.5), w: 16.4, d: 13.4, ground: "asphalt", trees: 0, name: "Ballpark" },
  ],
  areas: [
    { poly: beach(WALK, -37.4, 45.4), ground: "sand", lift: 0.09, name: "Beach" }, { poly: beach(SOUTH, 51.4, 92), ground: "sand", lift: 0.09, name: "South beach" },
    { poly: line([[6.3, 1.9], [8.7, 1.9], [8.7, 7.2], [6.3, 7.2]]), ground: "wood", lift: 0.1, name: "Pier walk" },
    { poly: Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2; return g(KNOT[0] + Math.cos(a) * 7.2, KNOT[1] + Math.sin(a) * 7.2); }), ground: "lawn", lift: 0.06, name: "Interchange" },
  ],
  boulevards: [
    { pts: smooth(line(WALK), false, 3), width: 1.2, kind: "promenade", smooth: false }, { pts: smooth(line(SOUTH), false, 3), width: 1.2, kind: "promenade", smooth: false },
    { pts: line(EAST), width: 2.3, smooth: false }, { pts: line(SOUTHWAY), width: 2.3, smooth: false },
    { pts: smooth(line([[-9.4, -7], [-14, -5.9], [-19, -8.4], [-28, -8.6], [-36, -10], [-45, -11], [-54, -7], [-62, 2], [-74, 18]]), false, 3), width: 1.9, smooth: false },
  ],
  landmarks: [
    { id: "observatory", at: g(OBSERVATORY.x, OBSERVATORY.z), rot: Math.PI / 4, w: 9, d: 9, onWater: true, margin: 0 },
    { id: "pier_wheel", at: g(7.5, 13.3), w: 6.4, d: 13, onWater: true, margin: 0 },
    { id: "city_hall", at: g(-5.3, -10.45), w: 7, d: 5, ground: "paving", margin: 0.1 },
  ],
  streetTree: "palm",
  boatLanes: [[[-9, 17], [-14, 24], [-30, 22], [-58, 8]], line([[47.8, 6], [48, 30], [34, 34], [4, 30], [-20, 34], [-50, 60]]), [[-60, 40], [-30, 50], [10, 62], [40, 70]]],
  finish,
};
