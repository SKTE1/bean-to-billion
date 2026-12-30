import { AIRFIELDS } from "./airfields";
import { townBlock, type Line } from "./edgetown";
import { Rand, hash2, inside, lineDist, polyBox, polyDist, segDist, uv, xz } from "./geom";
import { Raster, fill, siteOf, type Rect } from "./refit";
import type { Area, Block, Bounds, Bridge, GroundKind, Lot, Pattern, PlanCity, PlanDistrict, Prop, PropKind, Road, Vec, ZoneSpec } from "./types";

/**
 * Where the city ends. Its own street lines simply go on: first more of the same blocks, then houses with gardens, then
 * companies around the airport and the fields of the player, and at last farmland that fades away. It is made after
 * everything else and only adds what lies beyond the old edge, so that no place of the game ever moves.
 */
export interface Outskirts {
  /** -1 = beyond the upper edge of the map, 1 = beyond the lower one. */
  side: -1 | 1;
  /** Where the airport would like to lie along that edge (screen axis u). */
  u: number;
  /** The open land, and what the empty fields of the player look like. */
  land: GroundKind; meadow: GroundKind;
  /** What grows on the land; the same one twice comes twice as often. */
  fields: readonly GroundKind[];
  trees: readonly PropKind[];
  /** How far the coast moves along the edge for every unit further out. */
  bend?: number;
  /** The coast is a beach this wide. */
  beach?: number;
  /** The airport is an island in the sea, with a bridge. */
  sea?: true;
  /** Hills on the horizon. */
  hills?: true;
}
export const OUTSKIRTS: Record<PlanCity, Outskirts> = {
  lisbon: { side: -1, u: 6, land: "grass", meadow: "grass", fields: ["crop", "lawn", "dirt", "forest", "crop"], trees: ["tree", "cypress", "tree2"], hills: true },
  madrid: { side: -1, u: 27, land: "dirt", meadow: "grass", fields: ["crop", "crop", "dirt", "grass", "forest"], trees: ["tree2", "cypress"], hills: true },
  brussels: { side: -1, u: 16, land: "grass", meadow: "grass", fields: ["lawn", "crop", "grass", "forest", "lawn"], trees: ["tree", "tree2"] },
  osaka: { side: 1, u: -26, land: "grass", meadow: "grass", fields: ["lawn", "crop", "forest", "lawn"], trees: ["pine", "tree"], sea: true, bend: -0.2 },
  dubai: { side: -1, u: 12, land: "sand", meadow: "sand", fields: ["sand"], trees: ["palm"] },
  paris: { side: -1, u: -6, land: "grass", meadow: "grass", fields: ["lawn", "crop", "grass", "lawn", "forest"], trees: ["tree", "tree2"] },
  sydney: { side: -1, u: 8, land: "grass", meadow: "grass", fields: ["grass", "forest", "crop", "lawn"], trees: ["tree", "tree2", "pine"], hills: true },
  london: { side: 1, u: -8, land: "grass", meadow: "grass", fields: ["lawn", "lawn", "crop", "forest"], trees: ["tree", "tree2"] },
  los_angeles: { side: 1, u: 34, land: "sand", meadow: "grass", fields: ["grass", "dirt", "crop"], trees: ["palm"], bend: -0.85, beach: 3.4 },
  new_york: { side: 1, u: 14, land: "grass", meadow: "grass", fields: ["lawn", "grass", "forest", "grass"], trees: ["tree", "tree2", "pine"], bend: -0.25 },
};

/** The field for the power of a city: sun, wind and what splits atoms. */
export const ENERGY_FIELD = { w: 14, d: 11 } as const;
/** The field for a station or a spaceport, and the place in the sea where an island can rise. */
export const MEGA_FIELD = { w: 14, d: 11 } as const;
/** The field for a factory, which can grow twice. */
export const INDUSTRY_FIELD = { w: 14, d: 11 } as const;
export const ISLE = { w: 15, d: 13 } as const;

const S2 = Math.SQRT2;
/** Beyond the last field: how far a finger can still go, and how much land is drawn after that. On the other side of the city: how much more city. */
const REST = 4.5, HORIZON = 22, BACK = 9;
/** What lies further out than this belongs to the blocks at the edge: only something to look at. */
const LINE = 2.65;

type Zone = Pick<ZoneSpec, "district" | "mix" | "floors">;
export interface OutDraft {
  city: PlanCity; seed: number; w: number; h: number; edge: number; street: number; tree: PropKind;
  blocks: Block[]; areas: Area[]; roads: Road[]; bridges: Bridge[]; lots: Lot[]; props: Prop[]; boatLanes: Vec[][];
  landmarks: readonly { x: number; z: number; w: number; d: number }[];
  /** Houses of the last blocks of the city that stand beyond its old edge. */
  beyond: readonly Lot[];
  /** All street lines, also far outside. */
  xs: readonly Line[]; zs: readonly Line[];
  shore: (x: number, z: number) => number;
  zoneAt: (x: number, z: number) => Zone;
  /** Did the city itself decide what stands in a block with this middle and size? */
  known: (x: number, z: number, w: number, d: number) => boolean;
}
export interface Outer { bounds: Bounds; roam: Bounds; soft: readonly [number, number]; shore: (x: number, z: number) => number; airport: Lot; air: Lot; energy: Lot; mega: Lot; industry: Lot; isle?: Lot }

/** What a block between the street lines is for. `old` = the city made it; `none` = water or a park of the city. */
type Use = "old" | "none" | "coast" | "free" | "site" | "city" | "homes" | "works" | "green" | "land";
/** The blocks of a small centre outside the city: shops in a row, big shops, offices, and plots where a hotel fits. */
const CENTRE: readonly { pattern: Pattern; district: PlanDistrict; floors: number }[] = [
  { pattern: "plots", district: "business", floors: 4 }, { pattern: "perimeter", district: "shopping", floors: 2.6 }, { pattern: "mall", district: "shopping", floors: 2 }, { pattern: "plots", district: "residential", floors: 3.4 }, { pattern: "perimeter", district: "residential", floors: 2.4 },
];
interface Cell { i: number; j: number; x0: number; x1: number; z0: number; z1: number; x: number; z: number; u: number; k: number; back: number; wet: boolean; wild: boolean; use: Use; own?: string; /** Part of a small centre. */ centre?: (typeof CENTRE)[number] }
/** Some blocks together: from line `i0` to `i1`, and `j0` to `j1`. */
interface Span { name: string; i0: number; i1: number; j0: number; j1: number }

function filter<T>(xs: T[], keep: (x: T) => boolean): void { let n = 0; for (const x of xs) if (keep(x)) xs[n++] = x; xs.length = n; }
const box = (x0: number, z0: number, x1: number, z1: number): Vec[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

export function addOutskirts(d: OutDraft): Outer {
  const o = OUTSKIRTS[d.city], s = o.side, H = d.h / 2, W = d.w / 2, E = d.edge, r = new Rand(d.seed * 13 + 7), field = AIRFIELDS[d.city], { xs, zs } = d;
  /** How far beyond the old edge, on the side of the airport and on the other side. */
  const out = (x: number, z: number) => s * uv(x, z)[1] - H, behind = (x: number, z: number) => -s * uv(x, z)[1] - H;
  const at = (u: number, k: number): Vec => xz(u, s * (H + k));

  // ── Water: what crosses the old edge goes straight on, with a little life in it ──
  const bend = o.bend ?? 0, flat = 1 / Math.hypot(1, bend), old = d.shore, islands: { x: number; z: number; w: number; d: number }[] = [];
  const shift = (k: number) => (bend * k * k) / (k + 6) + Math.sin(k * 0.33) * Math.min(1, k * 0.2) * 1.1;
  /** How far inside the new land in the sea. */
  const isles = (x: number, z: number): number => {
    const m = 2.3, R = 2.8; let q = -Infinity;
    for (const i of islands) { const qx = Math.abs(x - i.x) - i.w / 2 - m + R, qz = Math.abs(z - i.z) - i.d / 2 - m + R; q = Math.max(q, R - Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) - Math.min(Math.max(qx, qz), 0)); }
    return q;
  };
  const shore = (x: number, z: number): number => {
    const k = out(x, z) - E, b = behind(x, z) - E;
    // Inside the old edge nothing moves, but the shallow water around new land goes on there.
    if (k <= 0 && b <= 0) { const q = old(x, z); return q < 0 && islands.length ? Math.max(q, Math.min(isles(x, z), -0.02)) : q; }
    const [u] = uv(x, z), [ex, ez] = k > 0 ? xz(u - shift(k), s * (H + E)) : xz(u, -s * (H + E));
    return Math.max(k > 0 ? old(ex, ez) * flat : old(ex, ez), isles(x, z));
  };

  // ── What crosses the edge: big parks stay as they are, a beach and its paths follow the coast, a boulevard runs on ──
  const crosses = (a: Area) => a.poly.some((p) => out(p[0], p[1]) > 3 || behind(p[0], p[1]) > 3) && a.poly.some((p) => out(p[0], p[1]) < 0 && behind(p[0], p[1]) < 0);
  const parks: { poly: Vec[]; ground: GroundKind; box: ReturnType<typeof polyBox> }[] = [];
  let sandy: Vec[] = [];
  if (o.beach) {
    const cut = (pts: readonly Vec[]) => pts.filter((p) => out(p[0], p[1]) <= E);
    // The part of an area on this side of the edge.
    const clip = (pts: readonly Vec[], k: number): Vec[] => pts.flatMap((p, i) => {
      const n = pts[(i + 1) % pts.length]!, a = out(p[0], p[1]) - k, b = out(n[0], n[1]) - k, t = a / (a - b);
      return [...(a <= 0 ? [p] : []), ...(a <= 0 !== b <= 0 ? [[p[0] + (n[0] - p[0]) * t, p[1] + (n[1] - p[1]) * t] as Vec] : [])];
    });
    const coast = (k: number): number => { const [u0, u1] = [-W, W]; let a = u0; for (let u = u0; u < u1; u += 0.25) { const p = at(u, k); if (shore(p[0], p[1]) < 0) a = u; else if (u - a > 3) break; } return a; };
    const line = (off: number): Vec[] => Array.from({ length: 34 }, (_, i) => { const k = E + 0.4 + i * 2; return at(coast(k) + off, k); });
    for (const a of d.areas) if (a.ground === "sand" && a.poly.length > 6 && crosses(a)) a.poly = clip(a.poly, E + 0.6);
    // What stood on the old beach beyond the edge goes with it.
    filter(d.props, (p) => out(p.x, p.z) < E || (p.kind.startsWith("x_") && p.kind !== "x_surf" && p.kind !== "x_surfer" && old(p.x, p.z) > 6) || (old(p.x, p.z) > 7.5 && p.kind !== "x_surf"));
    sandy = line(0); d.areas.push({ poly: [...line(o.beach / flat), ...line(-3).reverse()], ground: "sand", lift: 0.09 });
    for (const q of d.roads) if ((q.kind === "promenade" || q.kind === "path") && q.pts.length > 5 && q.pts.some((p) => out(p[0], p[1]) > E + 8)) { q.pts = cut(q.pts); if (q.kind === "promenade") q.pts.push(...line((o.beach + 0.4) / flat)); }
  }
  for (const a of d.areas) if ((a.name || a.poly.length > 6) && crosses(a) && !(o.beach && a.ground === "sand")) parks.push({ poly: a.poly, ground: a.ground, box: polyBox(a.poly) });
  const ways = d.roads.filter((q) => q.kind === "boulevard" || q.kind === "promenade" || q.kind === "tram");
  for (const q of [...ways]) if (q.kind === "boulevard") {
    const p = q.pts.at(-1)!, n = q.pts.at(-2)!, k = out(p[0], p[1]); if (k < 2 || q.pts.length < 2) continue;
    // Straight on until the last blocks, and there it ends on a round square.
    const l = Math.hypot(p[0] - n[0], p[1] - n[1]), far = 17 - k; if (far <= 0) continue;
    const e: Vec = [p[0] + ((p[0] - n[0]) / l) * far, p[1] + ((p[1] - n[1]) / l) * far]; q.pts.push(e);
    const ring = (R: number) => Array.from({ length: 21 }, (_, i): Vec => [e[0] + Math.cos((i / 20) * Math.PI * 2) * R, e[1] + Math.sin((i / 20) * Math.PI * 2) * R]);
    const circle: Road = { pts: ring(2.6), width: 1.5, kind: "boulevard" }; d.roads.push(circle); ways.push(circle);
    d.areas.push({ poly: ring(1.75).slice(0, -1), ground: "lawn", lift: 0.12 }); prop("fountain", e[0], e[1], 1.3);
    for (let i = 0; i < 10; i++) prop(i % 2 ? "bush" : "flowers", e[0] + Math.cos((i / 10) * Math.PI * 2) * 1.35, e[1] + Math.sin((i / 10) * Math.PI * 2) * 1.35, 0.9);
  }
  function prop(kind: PropKind, x: number, z: number, k = 1, rot = 0): void { d.props.push({ kind, x, z, rot, s: k, seed: hash2(Math.round(x * 97), Math.round(z * 89)) }); }
  const inPark = (x: number, z: number, m = 0) => parks.some((p) => p.ground !== "sand" && x > p.box.x0 - m && x < p.box.x1 + m && z > p.box.z0 - m && z < p.box.z1 + m && polyDist(x, z, p.poly) < m);
  const onWay = (x: number, z: number, m: number) => ways.some((q) => lineDist(x, z, q.pts) < q.width / 2 + m) || d.bridges.some((q) => segDist(x, z, q.a, q.b).d < q.width / 2 + m);

  // ── The blocks between the street lines ──
  const key = (i: number, j: number) => i * 4096 + j, cells = new Map<number, Cell>(), mine = new Set<number>();
  const find = (l: readonly Line[], x: number) => { let a = 0, b = l.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (l[m]!.at <= x) a = m; else b = m; } return a; };
  for (const b of d.blocks) mine.add(key(find(xs, b.x), find(zs, b.z)));
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) {
    const x0 = xs[i]!.at + xs[i]!.w / 2, x1 = xs[i + 1]!.at - xs[i + 1]!.w / 2, z0 = zs[j]!.at + zs[j]!.w / 2, z1 = zs[j + 1]!.at - zs[j + 1]!.w / 2, x = (x0 + x1) / 2, z = (z0 + z1) / 2, [u] = uv(x, z), k = out(x, z), back = behind(x, z);
    if (Math.abs(u) > W + 13 || k > 90 || back > BACK + 9 || (k < -16 && back < -16)) continue;
    const c: Cell = { i, j, x0, x1, z0, z1, x, z, u, k, back, wet: false, wild: false, use: "none" }; cells.set(key(i, j), c);
    if (mine.has(key(i, j))) { c.use = "old"; continue; }
    if (d.known(x, z, x1 - x0, z1 - z0)) continue;
    let low = Infinity, high = -Infinity; for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4; b++) { const q = shore(x0 + ((x1 - x0) * a) / 4, z0 + ((z1 - z0) * b) / 4); low = Math.min(low, q); high = Math.max(high, q); }
    if (high < 0.4) { c.use = high > -3 ? "coast" : "none"; continue; }
    c.wet = low < 1.3; c.use = inPark(x, z) ? "coast" : "free"; c.wild = parks.some((p) => p.ground === "sand" && inside(x, z, p.poly));
  }
  const cell = (i: number, j: number) => cells.get(key(i, j));

  // ── The airport and the fields of the player: some blocks together, as close to the city as they can be ──
  const spans: Span[] = [], spots: Record<string, { x: number; z: number; w: number; d: number }> = {};
  const near = (i: number, j: number) => { let m = 99; for (const q of spans) m = Math.min(m, Math.max(q.i0 - i, i - q.i1 + 1, q.j0 - j, j - q.j1 + 1, 0)); return m; };
  /** `lean` = the side of its blocks where the gate is: it lies against the street there. */
  const pick = (name: string, w: number, dd: number, lean: "back" | "right" | "mid", cost: (u: number, k: number) => number): boolean => {
    let best: Span | undefined, low = Infinity, spot = { x: 0, z: 0, w, d: dd }; const m = 0.45;
    for (let i0 = 1; i0 < xs.length - 2; i0++) {
      const X0 = xs[i0]!.at + xs[i0]!.w / 2; let i1 = i0 + 1; while (i1 < xs.length && xs[i1]!.at - xs[i1]!.w / 2 - X0 < w + 2 * m) i1++;
      if (i1 >= xs.length) break;
      for (let j0 = 1; j0 < zs.length - 2; j0++) {
        const Z0 = zs[j0]!.at + zs[j0]!.w / 2; let j1 = j0 + 1; while (j1 < zs.length && zs[j1]!.at - zs[j1]!.w / 2 - Z0 < dd + 2 * m) j1++;
        if (j1 >= zs.length) break;
        let ok = true; for (let i = i0; ok && i < i1; i++) for (let j = j0; ok && j < j1; j++) if (cell(i, j)?.use !== "free") ok = false;
        if (!ok) continue;
        const X1 = xs[i1]!.at - xs[i1]!.w / 2, Z1 = zs[j1]!.at - zs[j1]!.w / 2, x = lean === "right" ? X1 - m - w / 2 : (X0 + X1) / 2, z = lean === "back" ? Z0 + m + dd / 2 : (Z0 + Z1) / 2, [u] = uv(x, z), k = out(x, z), half = (w + dd) / 2 / S2;
        if (Math.abs(u) + half > W - 0.5 || k - half < 6.5) continue;
        for (let a = 0; ok && a <= 6; a++) for (let b = 0; ok && b <= 6; b++) { const p = x + (a / 6 - 0.5) * (w + 1.6), q = z + (b / 6 - 0.5) * (dd + 1.6); if (shore(p, q) < 1.1 || onWay(p, q, 0.9)) ok = false; }
        if (!ok) continue;
        let by = 99; for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) by = Math.min(by, near(i, j));
        const c = cost(u, k) + ((X1 - X0) * (Z1 - Z0) - w * dd) * 0.03 + (by <= 1 ? 16 : 0);
        if (c < low) { low = c; best = { name, i0, i1, j0, j1 }; spot = { x, z, w, d: dd }; }
      }
    }
    if (!best) return false;
    spans.push(best); spots[name] = spot;
    for (let i = best.i0; i < best.i1; i++) for (let j = best.j0; j < best.j1; j++) { const c = cell(i, j)!; c.use = "site"; c.own = name; }
    return true;
  };
  if (o.sea) {
    // Off the coast, behind a bridge that is simply the end of a street: it comes down behind the halls.
    let low = Infinity, bridge: Bridge | undefined;
    const { w, d: dd } = field, m = 2.3;
    for (const l of xs) {
      let last = NaN; for (let k = 0; k < 30; k += 0.2) { const z = (H + k) * S2 - l.at; if (shore(l.at, z) > 0.9) last = z; else if (!Number.isNaN(last)) break; }
      if (Number.isNaN(last) || out(l.at, last) > 24) continue;
      for (const gap of [3.4, 4.6, 6, 8, 9.5, 11, 13]) for (const off of [0.24, 0.4, 0.6, 0.76, 0.88]) {
        const ax = l.at + w * (off - 0.5) * -1, az = last + gap + m + dd / 2, [u] = uv(ax, az), k = out(ax, az), half = (w + dd) / 2 / S2;
        if (Math.abs(u) + half > W - 0.5 || k - half < 4) continue;
        let ok = true; for (let a = 0; ok && a <= 8; a++) for (let b = 0; ok && b <= 8; b++) if (shore(ax + (a / 8 - 0.5) * (w + 2 * m + 1.6), az + (b / 8 - 0.5) * (dd + 2 * m) + (b ? 1.2 : 0)) > -0.4) ok = false;
        const c = Math.abs(u - o.u) * 0.5 + k + gap; if (!ok || c >= low) continue;
        low = c; spots.airport = { x: ax, z: az, w, d: dd }; bridge = { a: [l.at, last], b: [l.at, az - dd / 2 - m + 0.9], width: 1.5, style: "flat", name: "Airport Bridge" };
      }
    }
    if (!bridge) throw new Error(`${d.city}: no room in the sea for the airport`);
    const a = spots.airport!; islands.push({ x: a.x, z: a.z, w, d: dd }); d.bridges.push(bridge);
    const x = bridge.b[0], z = a.z - dd / 2 - 1; d.roads.push({ pts: [bridge.b, [x, z]], width: 1.2, kind: "motorway" }, { pts: [[a.x - w / 2 + 1.5, z], [a.x + w / 2 - 2.2, z]], width: 1.2, kind: "motorway" });
  } else pick("airport", field.w, field.d, "back", (u, k) => Math.abs(u - o.u) * 0.8 + k * 1.1);
  const from = o.sea ? 20 : o.u;
  pick("industry", INDUSTRY_FIELD.w, INDUSTRY_FIELD.d, "right", (u, k) => Math.abs(u - from) * 0.25 + Math.abs(u) * 0.25 + k * 1.6);
  pick("energy", ENERGY_FIELD.w, ENERGY_FIELD.d, "mid", (u, k) => Math.abs(u) * 0.4 + k * 1.6);
  pick("mega", MEGA_FIELD.w, MEGA_FIELD.d, "mid", (u, k) => Math.abs(u) * 0.4 + k * 1.6);
  for (const n of ["airport", "industry", "energy", "mega"]) if (!spots[n]) throw new Error(`${d.city}: no room for ${n}`);
  const onField = (x: number, z: number, m: number) => Object.values(spots).some((f) => Math.abs(x - f.x) < f.w / 2 + m && Math.abs(z - f.z) < f.d / 2 + m);
  let end = 0; for (const f of Object.values(spots)) end = Math.max(end, out(f.x, f.z) + (f.w + f.d) / 2 / S2 + REST);

  // ── What the other blocks become: less and less city the further out, never along a straight line ──
  const spread = (u: number, k: number) => { const a = u / 13, b = k / 11, i = Math.floor(a), j = Math.floor(b), f = a - i, g = b - j, h = (p: number, q: number) => hash2(p + d.seed, q + 91) * 2 - 1, e = (t: number) => t * t * (3 - 2 * t); const p = h(i, j) + (h(i + 1, j) - h(i, j)) * e(f), q = h(i, j + 1) + (h(i + 1, j + 1) - h(i, j + 1)) * e(f); return p + (q - p) * e(g); };
  for (const c of cells.values()) if (c.use === "free") {
    const n = near(c.i, c.j), t = c.k + spread(c.u, c.k) * 7, dice = hash2(c.i * 31 + d.seed, c.j * 17 + 5);
    if (c.back > c.k) c.use = c.wild ? "land" : dice < 0.06 ? "green" : "city";
    else if (c.k > end + 3) c.use = "land";
    else if (n === 1) c.use = c.k > 11 && !c.wet && dice < 0.72 ? "works" : t < 13 && !c.wild ? "city" : "homes";
    else if (c.wild) c.use = n === 2 && dice < 0.35 ? "works" : "land";
    else if (t < 15) c.use = dice < 0.08 ? "green" : "city";
    else if (n === 2 && !c.wet && dice < 0.5) c.use = "works";
    else c.use = t < 25 ? (dice > 0.93 ? "green" : "homes") : t < 33 && dice < 0.4 ? "homes" : "land";
  }

  // ── Small centres of the outer quarter, the first one next to the airport: there the game has its big plots ──
  /** Can a finger bring this block under the free middle of the screen? */
  const within = (c: Cell) => c.k > 3 && c.k + (c.x1 - c.x0 + c.z1 - c.z0) / 2 / S2 < end - 1 && Math.abs(c.u) < W - 6;
  const gate = o.sea ? { x: at(o.u, 9)[0], z: at(o.u, 9)[1] } : { x: spots.airport!.x + spots.airport!.w / 2, z: spots.airport!.z - spots.airport!.d / 2 }, middles: { x: number; z: number }[] = [];
  const open = () => [...cells.values()].filter((c) => (c.use === "homes" || c.use === "works" || (c.use === "city" && c.k > 6)) && !c.centre && !c.wet && !c.wild && within(c) && Math.min(c.x1 - c.x0, c.z1 - c.z0) > 3.4);
  for (let n = 0; n < 4; n++) {
    const all = open(), far = (c: Cell, p: { x: number; z: number }) => Math.hypot(c.x - p.x, c.z - p.z), free = all.filter((c) => middles.every((p) => far(c, p) > 17)); if (!free.length) break;
    const cost = (c: Cell) => (n ? 0 : far(c, gate)) - all.filter((q) => far(q, c) < 9).length * 3 + c.k * 0.1, best = free.reduce((a, b) => (cost(b) < cost(a) ? b : a)); middles.push({ x: best.x, z: best.z });
    all.filter((c) => far(c, best) < 12).sort((a, b) => far(a, best) - far(b, best)).slice(0, CENTRE.length).forEach((c, i) => { c.use = "city"; c.centre = CENTRE[(i + n) % CENTRE.length]!; });
  }

  // ── Streets: along everything that is built, and a few of the wide ones go on through the fields ──
  const built = (c?: Cell) => !!c && c.use !== "none" && c.use !== "coast" && c.use !== "land" && c.use !== "free";
  const long = { x: new Set<number>(), z: new Set<number>() };
  for (const axis of ["x", "z"] as const) { const l = axis === "x" ? xs : zs; let last = -99; for (let i = 1; i + 1 < l.length; i++) if (l[i]!.w > d.street * 1.3 && l[i]!.at - last > 19 && (hash2(i + d.seed, axis === "x" ? 3 : 8) < 0.7)) { long[axis].add(i); last = l[i]!.at; } }
  /** Is there a street on line `i` between the cross lines `j` and `j + 1`? */
  const street = (axis: "x" | "z", i: number, j: number): boolean => {
    const a = axis === "x" ? cell(i - 1, j) : cell(j, i - 1), b = axis === "x" ? cell(i, j) : cell(j, i);
    if (a?.own && a.own === b?.own) return false;
    return built(a) || built(b) || (long[axis].has(i) && (a?.use === "land" || b?.use === "land"));
  };
  const runs: { axis: "x" | "z"; l: Line; from: number; to: number }[] = [];
  for (const axis of ["x", "z"] as const) {
    const ls = axis === "x" ? xs : zs, stops = axis === "x" ? zs : xs;
    ls.forEach((l, i) => {
      if (!i || i === ls.length - 1) return;
      const p = (t: number): Vec => (axis === "x" ? [l.at, t] : [t, l.at]), found: [number, number][] = [];
      for (let j = 0; j + 1 < stops.length; j++) {
        const a = stops[j]!.at, b = stops[j + 1]!.at, m = p((a + b) / 2);
        if ((out(m[0], m[1]) < 2 && behind(m[0], m[1]) < 2) || !street(axis, i, j)) continue;
        let start: number | null = null;
        for (let t = a; ; t = Math.min(b, t + 0.5)) {
          const [x, z] = p(t), ok = shore(x, z) > 0.3 && !inPark(x, z, 0.1);
          if (ok && start === null) start = t;
          if (start !== null && (!ok || t >= b)) { if (t - start > 0.6) found.push([start, ok ? t : t - 0.5]); start = null; }
          if (t >= b) break;
        }
      }
      if (!found.length) return;
      for (const [a, b] of found) { const q = runs.at(-1); if (q && q.l === l && a - q.to < 0.3) q.to = b; else runs.push({ axis, l, from: a, to: b }); }
      // Together with the piece that already lies in the city.
      const own = d.roads.filter((q) => (q.kind === "street" || q.kind === "avenue") && q.pts.length === 2 && q.pts.every((e) => Math.abs(e[axis === "x" ? 0 : 1] - l.at) < 0.01)), all = [...found, ...own.map((q): [number, number] => { const [e, f] = [q.pts[0]![axis === "x" ? 1 : 0], q.pts[1]![axis === "x" ? 1 : 0]]; return [Math.min(e, f), Math.max(e, f)]; })].sort((a, b) => a[0] - b[0]);
      filter(d.roads, (q) => !own.includes(q));
      const one: [number, number][] = []; for (const [a, b] of all) { const q = one.at(-1); if (q && a - q[1] < 0.3) q[1] = Math.max(q[1], b); else one.push([a, b]); }
      for (const [a, b] of one) d.roads.push({ pts: [p(a), p(b)], width: l.w, kind: l.w > d.street * 1.3 ? "avenue" : "street" });
    });
  }
  // Lamps, and trees along the avenues, only where something stands.
  for (const q of runs) {
    const cross = q.axis === "x" ? zs : xs, wide = q.l.w > d.street * 1.3;
    for (const side of [1, -1]) for (const [kind, step, off, k] of [["lamp", 4.2, 0.1, 1], ...(wide ? [[d.tree, 1.5, 0.16, 0.62]] : [])] as [PropKind, number, number, number][]) for (let t = q.from + step / 2, n = 0; t < q.to; t += step, n++) {
      const a = q.l.at + side * (q.l.w / 2 + off), [x, z] = q.axis === "x" ? [a, t] : [t, a], c = cell(find(xs, x), find(zs, z));
      if ((out(x, z) < E + 0.2 && behind(x, z) < E + 0.2) || !built(c) || (kind === "lamp" && n % 2 === (side > 0 ? 0 : 1)) || cross.some((e) => Math.abs(e.at - t) < e.w / 2 + 0.25) || shore(x, z) < 0.6 || onWay(x, z, 0.2)) continue;
      prop(kind, x, z, k, kind !== "lamp" ? 0 : q.axis === "x" ? (side > 0 ? 0 : Math.PI) : side > 0 ? -Math.PI / 2 : Math.PI / 2);
    }
  }

  // ── The blocks the city began: their last houses ──
  const grid = new Map<string, Lot[]>(), gridKey = (x: number, z: number) => `${Math.floor(x / 4)},${Math.floor(z / 4)}`;
  const note = (l: Lot) => { const k = gridKey(l.x, l.z), q = grid.get(k); if (q) q.push(l); else grid.set(k, [l]); };
  for (const l of d.lots) note(l);
  const taken = (x: number, z: number, w: number, dd: number) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const l of grid.get(gridKey(x + a * 4, z + b * 4)) ?? []) if (Math.abs(l.x - x) < (l.w + w) / 2 - 0.05 && Math.abs(l.z - z) < (l.d + dd) / 2 - 0.05) return true; return false; };
  for (const l of d.beyond) {
    const c = cell(find(xs, l.x), find(zs, l.z)); if (c?.use !== "old" || taken(l.x, l.z, l.w, l.d)) continue;
    if ([[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]].some(([a, b]) => { const x = l.x + (a! * l.w) / 2, z = l.z + (b! * l.d) / 2; return shore(x, z) < 0.75 || inPark(x, z, 0.15) || onWay(x, z, 0.45); })) continue;
    d.lots.push(l); note(l);
  }
  // What lies beyond the edge is no part of the old quarters. On the side of the airport it belongs to the outer one, elsewhere it is only something to look at.
  const usable = (l: Lot) => l.face <= 1 && Math.min(l.w, l.d) >= 1.1, reached = (l: Lot) => { const k = out(l.x, l.z), half = (l.w + l.d) / 2 / S2; return k + half < end - 3 && Math.abs(uv(l.x, l.z)[0]) + half < W - 2.5; };
  const settle = (l: Lot) => { if (out(l.x, l.z) > 0 && reached(l)) { delete l.edge; l.out = true; l.play = usable(l); } else { delete l.out; l.edge = true; l.play = false; } };
  for (const l of d.lots) if (!l.site && l.arena === undefined && Math.max(out(l.x, l.z), behind(l.x, l.z)) + (l.w + l.d) / 2 / S2 > LINE) settle(l);

  // ── New blocks ──
  let count = 0, name = ""; const look = { r, trees: o.trees, lawn: (o.land === "sand" || o.land === "dirt" ? "grass" : "lawn") as GroundKind, next: () => `${name}.${count++}` };
  const block = (c: Cell, ground: GroundKind, district: PlanDistrict, pattern: Pattern): Block => { const b: Block = { x: c.x, z: c.z, w: c.x1 - c.x0, d: c.z1 - c.z0, ground, district, pattern }; d.blocks.push(b); return b; };
  const raster = (c: Cell, m: number) => new Raster({ x0: c.x0 + m, x1: c.x1 - m, z0: c.z0 + m, z1: c.z1 - m }, 0.42, (x, z) => shore(x, z) < 0.95 || inPark(x, z, 0.3) || onWay(x, z, 0.62));
  const leaves = (g: Raster, q: Rect, dense: number) => { for (let x = q.x0 + 0.3; x < q.x1; x += 1.05) for (let z = q.z0 + 0.3; z < q.z1; z += 1.05) { const a = x + r.range(-0.15, 0.3), b = z + r.range(-0.15, 0.3); if (r.chance(dense) && g.free(a, b) && g.free(a - 0.25, b) && g.free(a, b - 0.25)) prop(r.chance(0.3) ? "bush" : r.pick(o.trees), a, b, r.range(0.6, 0.95)); } };
  for (const c of cells.values()) {
    if (c.use === "green") {
      const g = raster(c, 0.3); block(c, "lawn", "residential", "park"); d.areas.push({ poly: box(c.x0 + 0.1, c.z0 + 0.1, c.x1 - 0.1, c.z1 - 0.1), ground: "grass", lift: 0.09 });
      const pitch = g.blocked < 3 && r.chance(0.45), long = c.x1 - c.x0 > c.z1 - c.z0; if (pitch) prop("pitch", c.x, c.z, 0.62, long ? Math.PI / 2 : 0);
      leaves({ free: (x: number, z: number) => g.free(x, z) && !(pitch && Math.abs(x - c.x) < 2.1 && Math.abs(z - c.z) < 1.7) } as Raster, g.r, 0.5); continue;
    }
    if (c.use === "city") {
      const zone: Zone = c.centre ? { district: c.centre.district, floors: [c.centre.floors, c.centre.floors] } : d.zoneAt(c.x, c.z), t = c.centre ? 0 : Math.max(0, Math.min(1, (Math.max(c.k, c.back) - 5) / 20)), mix = zone.mix ?? {}, green = (mix.garden ?? 0) + (mix.estate ?? 0) > (mix.perimeter ?? 0) + (mix.rows ?? 0) || (!zone.mix && zone.district === "residential");
      const pattern: Pattern = c.centre ? c.centre.pattern : green ? (r.chance(0.14) ? "estate" : "garden") : r.chance(t * 0.5) ? "garden" : r.weighted({ perimeter: 7, rows: 1.2, estate: 0.7, plots: 0.6 });
      const f = zone.floors ?? [2, 4], b = block(c, pattern === "garden" || pattern === "estate" ? "lawn" : "paving", zone.district, pattern), site = siteOf(d, b, `edge${c.i}_${c.j}`, []), g = raster(c, 0.32), first = d.lots.length;
      site.floors = c.centre ? c.centre.floors : Math.max(1.4, Math.min(5, f[0] + (Math.min(f[1], 7) - f[0]) * 0.2) * (1 - t * 0.35)); site.prime = c.centre ? 0.45 : 0.15;
      for (let n = 0; n < 4; n++) { const q = g.biggest(1.25); if (!q || (q.x1 - q.x0) * (q.z1 - q.z0) < 2.2) break; fill(site, q); }
      for (const l of d.lots.slice(first)) settle(l);
      if (g.blocked > 2) leaves(g, g.r, 0.62); else if ((pattern === "perimeter" || pattern === "rows") && c.x1 - c.x0 > 5 && c.z1 - c.z0 > 4.6) for (let n = 0; n < 3; n++) prop("tree", c.x + r.range(-0.5, 0.5) * (c.x1 - c.x0 - 4.4), c.z + r.range(-0.5, 0.5) * (c.z1 - c.z0 - 4.2), r.range(0.55, 0.8));
      continue;
    }
    if (c.use !== "homes" && c.use !== "works") continue;
    const g = raster(c, 0.26), q = g.biggest(2.4); block(c, "paving", "residential", "estate");
    const works = c.use === "works" && !!q && q.x1 - q.x0 > 3.8 && q.z1 - q.z0 > 3.1;
    if (g.blocked > 2) d.areas.push({ poly: box(c.x0 + 0.26, c.z0 + 0.26, c.x1 - 0.26, c.z1 - 0.26), ground: look.lawn, lift: 0.078 });
    name = `town${c.i}_${c.j}`; count = 0; const first = d.lots.length;
    if (q) townBlock(d, look, works ? "works" : "homes", q.x0, q.z0, q.x1, q.z1);
    for (const l of d.lots.slice(first)) if (l.out) settle(l);
    if (g.blocked > 2) leaves(g, g.r, 0.5);
  }

  // ── Open land: every block that nobody builds on, up to the streets around it ──
  /** Land from line to line; where a street runs, it stops at the kerb, and the corners of a crossing stay free. */
  const plot = (i0: number, j0: number, i1: number, j1: number): { poly: Vec[]; r: Rect } => {
    const L = street("x", i0, j0), R = street("x", i1, j0), T = street("z", j0, i0), B = street("z", j1, i0), a = xs[i0]!, b = xs[i1]!, e = zs[j0]!, f = zs[j1]!;
    const x0 = a.at + (L ? a.w / 2 : 0), x1 = b.at - (R ? b.w / 2 : 0), z0 = e.at + (T ? e.w / 2 : 0), z1 = f.at - (B ? f.w / 2 : 0), poly: Vec[] = [];
    const corner = (open: boolean, busy: boolean, x: number, z: number, dx: number, dz: number, flip: boolean) => { if (!open || !busy) { poly.push([x, z]); return; } const p: Vec[] = [[x, z + dz], [x + dx, z + dz], [x + dx, z]]; poly.push(...(flip ? p.reverse() : p)); };
    corner(!L && !T, street("x", i0, j0 - 1) || street("z", j0, i0 - 1), x0, z0, a.w / 2, e.w / 2, false);
    corner(!R && !T, street("x", i1, j0 - 1) || street("z", j0, i1), x1, z0, -b.w / 2, e.w / 2, true);
    corner(!R && !B, street("x", i1, j1) || street("z", j1, i1), x1, z1, -b.w / 2, -f.w / 2, false);
    corner(!L && !B, street("x", i0, j1) || street("z", j1, i0 - 1), x0, z1, a.w / 2, -f.w / 2, true);
    return { poly, r: { x0, z0, x1, z1 } };
  };
  const clear = (x: number, z: number, m: number) => shore(x, z) > m + 0.5 && !onField(x, z, m) && !inPark(x, z, m) && !onWay(x, z, m) && !(o.beach && lineDist(x, z, sandy) < o.beach + 1.6 + m);
  const last = end + HORIZON;
  for (const q of spans) {
    const { poly, r: p } = plot(q.i0, q.j0, q.i1, q.j1); d.areas.push({ poly, ground: q.name === "airport" && o.meadow !== "sand" ? "lawn" : o.meadow, lift: 0.05 });
    // What is left over around it: trees and bushes along the streets.
    for (let x = p.x0 + 0.3; x < p.x1; x += r.range(0.8, 1.5)) for (const z of [p.z0 + 0.28, p.z1 - 0.3]) if (r.chance(0.8) && clear(x, z, 0.25)) prop(r.chance(0.45) ? "bush" : r.pick(o.trees), x, z, r.range(0.55, 0.85));
    for (let z = p.z0 + 0.9; z < p.z1 - 0.6; z += r.range(0.8, 1.5)) for (const x of [p.x0 + 0.28, p.x1 - 0.28]) if (r.chance(0.8) && clear(x, z, 0.25)) prop(r.chance(0.45) ? "bush" : r.pick(o.trees), x, z, r.range(0.55, 0.85));
    for (let x = p.x0 + 0.9; x < p.x1 - 0.9; x += 1.3) for (let z = p.z0 + 0.9; z < p.z1 - 0.9; z += 1.3) { const a = x + r.range(-0.4, 0.4), b = z + r.range(-0.4, 0.4); if (clear(a, b, 0.55) && r.chance(q.name === "airport" ? 0.16 : 0.4)) prop(r.chance(0.35) ? "bush" : r.pick(o.trees), a, b, r.range(0.6, 0.95)); }
  }
  if (o.sea) { const f = spots.airport!; d.areas.push({ poly: box(f.x - f.w / 2 - 3.2, f.z - f.d / 2 - 3.2, f.x + f.w / 2 + 3.2, f.z + f.d / 2 + 3.2), ground: "lawn", lift: 0.05 }); }
  let farm = 0;
  for (const c of cells.values()) {
    if (c.use !== "land" && c.use !== "coast") continue;
    if (c.k > last + 6) continue;
    const { poly, r: p } = plot(c.i, c.j, c.i + 1, c.j + 1), town = [cell(c.i - 1, c.j), cell(c.i + 1, c.j), cell(c.i, c.j - 1), cell(c.i, c.j + 1)].some(built);
    d.areas.push({ poly, ground: inPark(c.x, c.z) ? "grass" : o.land, lift: 0.05 });
    if (c.use === "coast") { if (inPark(c.x, c.z)) continue; for (let n = 0; n < 5; n++) { const x = r.range(p.x0, p.x1), z = r.range(p.z0, p.z1); if (clear(x, z, 0.3)) prop(r.pick(o.trees), x, z, r.range(0.6, 0.9)); } continue; }
    // Fields along the longer side of the block, with hedges between them.
    const X = p.x1 - p.x0, Z = p.z1 - p.z0, wide = X > Z, n = r.int(1, town ? 2 : 3), cuts = Array.from({ length: n + 1 }, (_, i) => (i === 0 ? 0 : i === n ? 1 : (i + r.range(-0.18, 0.18)) / n));
    for (let i = 0; i < n; i++) {
      const g = 0.16, x0 = (wide ? p.x0 + X * cuts[i]! : p.x0) + g, x1 = (wide ? p.x0 + X * cuts[i + 1]! : p.x1) - g, z0 = (wide ? p.z0 : p.z0 + Z * cuts[i]!) + g, z1 = (wide ? p.z1 : p.z0 + Z * cuts[i + 1]!) - g, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, tree = () => r.pick(o.trees);
      const parts = [0, 0.25, 0.5, 0.75, 1], whole = parts.every((a) => parts.every((b) => clear(x0 + (x1 - x0) * a, z0 + (z1 - z0) * b, 0.25)));
      if (!whole) { for (let q = 0; q < 9; q++) { const x = r.range(x0, x1), z = r.range(z0, z1); if (clear(x, z, 0.4) && r.chance(o.land === "sand" ? 0.2 : 0.6)) prop(r.chance(0.35) ? "bush" : tree(), x, z, r.range(0.6, 0.95)); } continue; }
      if (o.hills && c.k > end + 10 && r.chance(0.3)) { prop("hill", mx, mz, r.range(1, 1.7)); continue; }
      const kind = o.land !== "sand" && r.chance(Math.max(0, (c.k - end + 4) / 40)) ? "forest" : r.pick(o.fields);
      if (kind !== o.land) d.areas.push({ poly: box(x0, z0, x1, z1), ground: kind, lift: 0.066 });
      if (kind === "forest") { for (let q = 0, m = (x1 - x0) * (z1 - z0) * 0.42; q < m; q++) prop(tree(), r.range(x0 + 0.3, x1 - 0.3), r.range(z0 + 0.3, z1 - 0.3), r.range(0.75, 1.15)); continue; }
      if (kind === "sand") { if (d.city === "dubai" && !town && r.chance(0.4)) { prop("x_dune", mx, mz, r.range(0.55, 0.95), 0.6 + r.range(-0.3, 0.3)); continue; } if (r.chance(0.35)) for (let q = r.int(2, 5); q > 0; q--) prop(tree(), mx + r.range(-1, 1), mz + r.range(-1, 1), r.range(0.7, 1)); continue; }
      if (r.chance(0.6)) for (let x = x0 + 0.3; x < x1; x += r.range(0.7, 1.5)) prop(r.chance(0.5) ? "bush" : tree(), x, z0 - 0.06, r.range(0.55, 0.85));
      if (r.chance(0.35)) for (let z = z0 + 0.5; z < z1; z += r.range(0.7, 1.5)) prop(r.chance(0.5) ? "bush" : tree(), x1 + 0.05, z, r.range(0.55, 0.85));
      if (r.chance(0.14) && farm < 9 && x1 - x0 > 2.4 && z1 - z0 > 2.6) {
        farm++;
        const lot = (q: number, x: number, z: number, lw: number, ld: number, form: Lot["form"]) => d.lots.push({ id: `farm.${farm}.${q}`, x, z, w: lw, d: ld, face: 0, district: "residential", size: "s", form, floors: 1, seed: hash2(Math.round(x * 31), Math.round(z * 37)), prime: 0, corner: false, play: false, edge: true });
        lot(0, x0 + 1, z0 + 1, 1.5, 1.4, "villa"); if (x1 - x0 > 4.6) lot(1, x0 + 2.8, z0 + 0.95, 1.5, 1.1, "hall"); prop("tree", x0 + 0.6, z0 + 2.3, 0.9); prop("tree2", x0 + 2.1, z0 + 2.1, 0.8);
      } else if (kind === "dirt" && r.chance(0.6)) for (let x = x0 + 0.5; x < x1 - 0.2; x += 0.95) for (let z = z0 + 0.5; z < z1 - 0.2; z += 0.95) prop("bush", x, z, 0.75);
    }
  }
  // The part of a big park that lies beyond the old edge has trees too.
  for (const p of parks) if (p.ground !== "sand") for (let x = p.box.x0; x < p.box.x1; x += 1.7) for (let z = p.box.z0; z < p.box.z1; z += 1.7) { const a = x + r.range(0, 1.4), b = z + r.range(0, 1.4); if ((out(a, b) > E + 0.4 || behind(a, b) > E + 0.4) && polyDist(a, b, p.poly) < -0.5 && shore(a, b) > 0.6 && r.chance(0.55) && !d.roads.some((q) => q.kind === "path" && lineDist(a, b, q.pts) < 0.55)) prop(r.pick(o.trees), a, b, r.range(0.75, 1.2)); }

  // ── The sea: room for an island, as close to the city as it can be, and boats sail around it ──
  let isle: { x: number; z: number } | undefined, best = Infinity; const top = s < 0 ? -H - end : -H, low = s < 0 ? H : H + end;
  for (let u = -W + 13; u <= W - 13; u += 1) for (let v = top + 16; v <= low - 13; v += 1) {
    const [x, z] = xz(u, v), score = Math.abs(u) + Math.abs(v) * 0.75; if (score >= best) continue;
    let ok = true; for (let i = 0; ok && i <= 6; i++) for (let j = 0; ok && j <= 6; j++) if (shore(x + (i / 6 - 0.5) * (ISLE.w + 4), z + (j / 6 - 0.5) * (ISLE.d + 4)) > -0.6) ok = false;
    if (ok && !d.bridges.some((b) => lineDist(x, z, [b.a, b.b]) < 11)) { best = score; isle = { x, z }; }
  }
  for (const c of cells.values()) if (c.use === "none" && c.k > 6 && c.k < last && shore(c.x, c.z) < -2 && hash2(c.i + 7, c.j * 3) < 0.16) prop(hash2(c.i, c.j + 5) < 0.75 ? "sailboat" : "ship", c.x, c.z, r.range(0.8, 1.1), r.range(0, 6));
  if (isle) {
    const { x, z } = isle, R = 11.2, off = (p: Vec): Vec => { const l = Math.hypot(p[0] - x, p[1] - z) || 1; return l < R ? [x + ((p[0] - x) / l) * R, z + ((p[1] - z) / l) * R] : p; };
    for (let i = d.boatLanes.length - 1; i >= 0; i--) { const q = d.boatLanes[i]!.map(off); if (q.some((p, j) => p !== d.boatLanes[i]![j] && shore(p[0], p[1]) > -0.8)) d.boatLanes.splice(i, 1); else d.boatLanes[i] = q; }
    filter(d.props, (p) => !(Math.abs(p.x - x) < ISLE.w / 2 + 1.5 && Math.abs(p.z - z) < ISLE.d / 2 + 1.5));
  }
  const lot = (id: "airport" | "air" | "energy" | "mega" | "industry" | "isle", x: number, z: number, lw: number, ld: number, form: Lot["form"]): Lot => { const l: Lot = { id: `site.${id}`, x, z, w: lw, d: ld, face: 0, district: "residential", size: "l", form, floors: 1, seed: hash2(Math.round(x * 13), Math.round(z * 17)), prime: 0, corner: true, play: false, site: id }; d.lots.push(l); return l; };
  const place = (id: "airport" | "energy" | "mega" | "industry") => { const f = spots[id]!; return lot(id, f.x, f.z, f.w, f.d, "empty"); };
  const f = spots.airport!, airport = place("airport"), air = lot("air", f.x + f.w / 2 - 2.75, f.z - f.d / 2 + 2.35, 4.5, 3.3, "hall"), energy = place("energy"), mega = place("mega"), industry = place("industry"), island = isle && lot("isle", isle.x, isle.z, ISLE.w, ISLE.d, "empty");
  const span = (a: number, b: number): Bounds => { const v0 = s < 0 ? -H - a : -H - b, v1 = s < 0 ? H + b : H + a; return { u: 0, v: (v0 + v1) / 2, w: d.w, h: v1 - v0 }; };
  return { bounds: span(last, BACK), roam: span(end, 0), soft: s < 0 ? [12, 5] : [5, 12], shore, airport, air, energy, mega, industry, ...(island ? { isle: island } : {}) };
}
