import { AIRFIELDS } from "./airfields";
import { Rand, hash2, lineDist, polyArea, uv, xz } from "./geom";
import { CELL, gridLines, townBlock, townCorner, townRoads, type CellUse } from "./edgetown";
import type { Area, Block, Bounds, Bridge, GroundKind, Lot, PlanCity, Prop, PropKind, Road, Vec } from "./types";

/**
 * Outside the city: a motorway along the edge, a small town with factories around the airport, and fields. It is made after everything else and only adds
 * ground beyond the old edge, so that nothing in the city moves.
 */
export interface Outskirts {
  /** -1 = beyond the upper edge of the map, 1 = beyond the lower one. */
  side: -1 | 1;
  /** Where the airport lies along that edge (screen axis u). */
  u: number;
  land: GroundKind;
  /** What grows on the fields; the same one twice comes twice as often. */
  fields: readonly GroundKind[];
  trees: readonly PropKind[];
  /** The airport is an island in the sea, with a bridge. */
  sea?: true;
}
export const OUTSKIRTS: Record<PlanCity, Outskirts> = {
  lisbon: { side: -1, u: 6, land: "grass", fields: ["crop", "lawn", "dirt", "forest", "crop"], trees: ["tree", "cypress", "tree2"] },
  madrid: { side: -1, u: 27, land: "dirt", fields: ["crop", "crop", "dirt", "grass", "forest"], trees: ["tree2", "cypress"] },
  brussels: { side: -1, u: 16, land: "grass", fields: ["lawn", "crop", "grass", "forest", "lawn"], trees: ["tree", "tree2"] },
  osaka: { side: 1, u: -8, land: "lawn", fields: [], trees: ["pine"], sea: true },
  dubai: { side: -1, u: 12, land: "sand", fields: ["sand"], trees: ["palm"] },
  paris: { side: -1, u: -6, land: "grass", fields: ["crop", "crop", "lawn", "forest"], trees: ["tree", "tree2"] },
  sydney: { side: -1, u: 8, land: "grass", fields: ["grass", "forest", "crop", "lawn"], trees: ["tree", "tree2", "pine"] },
  london: { side: 1, u: -8, land: "grass", fields: ["lawn", "lawn", "crop", "forest"], trees: ["tree", "tree2"] },
  los_angeles: { side: 1, u: 38, land: "sand", fields: ["grass", "dirt", "crop"], trees: ["palm"] },
  new_york: { side: 1, u: 2, land: "grass", fields: ["lawn", "grass", "forest", "grass"], trees: ["tree", "tree2", "pine"] },
};

/** The field for the power of a city: sun, wind and what splits atoms. */
export const ENERGY_FIELD = { w: 14, d: 11 } as const;
/** The field for a station or a spaceport, and the place in the sea where an island can rise. */
export const MEGA_FIELD = { w: 14, d: 11 } as const;
/** The field for a factory, which can grow twice. */
export const INDUSTRY_FIELD = { w: 14, d: 11 } as const;
export const ISLE = { w: 15, d: 13 } as const;

/** How far outside the old edge the motorway runs, and half of what it takes. */
const RING = 4.2, HALF = 1.45;
const S2 = Math.SQRT2;

export interface OutDraft { city: PlanCity; seed: number; w: number; h: number; edge: number; blocks: Block[]; areas: Area[]; roads: Road[]; bridges: Bridge[]; lots: Lot[]; props: Prop[]; boatLanes: Vec[][]; shore: (x: number, z: number) => number }

function filter<T>(xs: T[], keep: (x: T) => boolean): void { let n = 0; for (const x of xs) if (keep(x)) xs[n++] = x; xs.length = n; }

export function addOutskirts(d: OutDraft): { bounds: Bounds; shore: (x: number, z: number) => number; airport: Lot; air: Lot; energy: Lot; mega: Lot; industry: Lot; isle?: Lot } {
  const o = OUTSKIRTS[d.city], s = o.side, H = d.h / 2, W = d.w / 2, r = new Rand(d.seed * 13 + 7), { w, d: dd } = AIRFIELDS[d.city];
  /** How far beyond the old edge. */
  const out = (x: number, z: number) => s * uv(x, z)[1] - H;
  const at = (u: number, k: number): Vec => xz(u, s * (H + k));
  const mid = RING + HALF + ((w + dd) / 2) / S2 + (o.sea ? 6.2 : 1), [ax, az] = at(o.u, mid), far = mid + (w + dd) / 2 / S2 + 9;
  // The map goes on beyond it, so that the buttons on the screen never hide the airport.
  let end = far + (s > 0 ? 9 : 6);
  const field = { x0: ax - w / 2, x1: ax + w / 2, z0: az - dd / 2, z1: az + dd / 2 };

  // ── Water: what crosses the old edge goes straight on, with a little life in it ──
  const quay = RING + HALF + 1.1, old = d.shore, islands = o.sea ? [{ x: ax, z: az, w, d: dd }] : [];
  /** How far inside the new land in the sea. */
  const isles = (x: number, z: number): number => {
    const m = 2.3, R = 2.8; let q = -Infinity;
    for (const i of islands) { const qx = Math.abs(x - i.x) - i.w / 2 - m + R, qz = Math.abs(z - i.z) - i.d / 2 - m + R; q = Math.max(q, R - Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) - Math.min(Math.max(qx, qz), 0)); }
    return q;
  };
  const shore = (x: number, z: number): number => {
    const k = out(x, z) - d.edge;
    // Inside the old edge nothing moves, but the shallow water around new land goes on there.
    if (k <= 0) { const q = old(x, z); return q < 0 && islands.length ? Math.max(q, Math.min(isles(x, z), -0.02)) : q; }
    const [u, v] = uv(x, z), [ex, ez] = xz(u + Math.sin(v * 0.33) * Math.min(1, k * 0.2) * 1.1, s * (H + d.edge));
    let q = old(ex, ez);
    if (o.sea) {
      q = Math.min(q, quay + Math.sin(u * 0.21) * 0.5 - (k + d.edge));
    }
    return Math.max(q, isles(x, z));
  };

  // ── The edge of the city: what would stand on the motorway goes, half blocks keep their inner part ──
  const line = RING - HALF - 0.1, reach = (l: { x: number; z: number; w: number; d: number }) => out(l.x, l.z) + (l.w + l.d) / 2 / S2;
  filter(d.lots, (l) => reach(l) < line);
  filter(d.props, (p) => out(p.x, p.z) + (p.kind === "hill" || p.kind === "x_dune" ? 3.6 * p.s : 0) < line - 0.2);
  const half = (poly: Vec[]): Vec[] => poly.flatMap((p, i): Vec[] => { const q = poly[(i + 1) % poly.length]!, a = out(p[0], p[1]) - line, b = out(q[0], q[1]) - line, t = a / (a - b); return [...(a <= 0 ? [p] : []), ...(a <= 0 !== b <= 0 ? [[p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t] as Vec] : [])]; });
  filter(d.blocks, (b) => {
    if (reach(b) < line) return true;
    const x = b.w / 2, z = b.d / 2, poly = half([[b.x - x, b.z - z], [b.x + x, b.z - z], [b.x + x, b.z + z], [b.x - x, b.z + z]]);
    if (poly.length > 2 && Math.abs(polyArea(poly)) > 1.2) d.areas.push({ poly, ground: b.ground, lift: 0.06 });
    return false;
  });
  for (const a of d.areas) if (a.poly.some((p) => out(p[0], p[1]) > line)) a.poly = half(a.poly);
  filter(d.areas, (a) => a.poly.length > 2);
  // Streets stop at the motorway, paths before it.
  for (const q of d.roads) {
    const end = q.kind === "path" || q.kind === "promenade" ? line : RING;
    if (!q.pts.some((p) => out(p[0], p[1]) > end)) continue;
    const cut = (a: Vec, b: Vec): Vec => { const i = out(a[0], a[1]) - end, j = out(b[0], b[1]) - end, t = i / (i - j); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
    const inner: Vec[] = [];
    q.pts.forEach((p, i) => { const a = q.pts[i - 1], on = out(p[0], p[1]) <= end; if (a && on !== out(a[0], a[1]) <= end) inner.push(cut(a, p)); if (on) inner.push(p); });
    q.pts = inner;
  }
  filter(d.roads, (q) => q.pts.length > 1);

  // ── The motorway, and the road to the airport behind the halls ──
  const dry = (x: number, z: number) => shore(x, z) > HALF - 0.2, ring: Vec[][] = [[]];
  for (let u = -W - 6; u <= W + 6; u += 1.5) { const p = at(u, RING); if (dry(p[0], p[1])) ring.at(-1)!.push(p); else if (ring.at(-1)!.length) ring.push([]); }
  for (const pts of ring) if (pts.length > 3) d.roads.push({ pts, width: 1.9, kind: "motorway" });
  const back = field.z0 - 1, cr = s * (H + RING) * S2;
  let way: Vec[];
  if (s > 0) {
    const x0 = cr - back;
    if (o.sea) {
      // The bridge leaves the motorway where it begins, straight to the road behind the halls.
      const from = ring.reduce((a, p) => (p.length > a.length ? p : a)).find((p) => shore(p[0], p[1] + 1) > 0.8)!, x = Math.max(field.x0 + 2, Math.min(field.x1 - 4, from[0]));
      let a = cr - x; while (shore(x, a) > 0.5) a += 0.2;
      let b = back - 0.4; while (shore(x, b) > 0.5) b -= 0.2;
      d.roads.push({ pts: [[x, cr - x], [x, a]], width: 1.2, kind: "motorway" }, { pts: [[x, b], [x, back]], width: 1.2, kind: "motorway" }); d.bridges.push({ a: [x, a], b: [x, b], width: 1.5, style: "flat", name: "Airport Bridge" });
      way = [[field.x0 + 1.5, back], [field.x1 - 2.2, back]];
    } else way = [[x0, back], [field.x1 + 1, back]];
  } else {
    const x = field.x1 + 1.3, R = 1.6;
    way = [[x, cr - x], [x, back + R], ...[0.25, 0.5, 0.75].map((t): Vec => [x - R + Math.cos((t * Math.PI) / 2) * R, back + R - Math.sin((t * Math.PI) / 2) * R]), [x - R, back], [field.x0 - 1, back]];
  }
  d.roads.push({ pts: way, width: 1.2, kind: "motorway" });

  // ── A net of streets around the airport: every field of the player takes two by two cells of it ──
  // Where the airport lies in the sea, the town stands on new land next to it, with a channel in between.
  const reachX = (W + end) / S2 + 16, xs = gridLines(field.x0 - 1, field.x1 + (s > 0 ? 1 : 1.3), CELL.x, ax - reachX, ax + reachX), zs = gridLines(back, field.z1 + 1, CELL.z, az - reachX, az + reachX);
  if (o.sea) {
    const x0 = field.x1 + 2.3 + 4.6, z1 = field.z0 - 9.5; xs.length = 0; for (let i = 0; i < 6; i++) xs.push(x0 + i * CELL.x); zs.length = 0; for (let j = -7; j <= 0; j++) zs.push(z1 + j * CELL.z);
    for (let j = 0; j + 1 < zs.length; j++) { let x1 = x0; for (const x of xs) if (out(x, zs[j + 1]!) < end - 13 && uv(x, zs[j + 1]!)[0] < W + 4) x1 = x; if (x1 > x0) islands.push({ x: (x0 + x1) / 2, z: zs[j + 1]! - 30, w: x1 - x0 - 1.8, d: 60 - 1.8 }); }
  }
  const use: CellUse[][] = [], own: (string | undefined)[][] = [];
  for (let i = 0; i + 1 < xs.length; i++) {
    use.push([]); own.push([]);
    for (let j = 0; j + 1 < zs.length; j++) {
      const x0 = xs[i]!, x1 = xs[i + 1]!, z0 = zs[j]!, z1 = zs[j + 1]!, at2 = [0, 0.25, 0.5, 0.75, 1].flatMap((a) => [0, 0.5, 1].map((b): Vec => [x0 + (x1 - x0) * a, z0 + (z1 - z0) * b]));
      const air = x0 > field.x0 - 1.5 && x1 < field.x1 + 1.5 && z0 > field.z0 - 1.5 && z1 < field.z1 + 1.5, ks = at2.map((p) => out(p[0], p[1]));
      use[i]!.push(air ? "site" : Math.min(...ks) > end + 5 || Math.max(...ks) < RING + HALF || at2.every((p) => Math.abs(uv(p[0], p[1])[0]) > W + 9) ? "none" : Math.min(...ks) < RING + HALF + 0.5 || at2.some((p) => shore(p[0], p[1]) < 1.2) ? "rest" : "farm");
      own[i]!.push(air ? "air" : undefined);
    }
  }
  /** Two by two free cells, as close to the city as they can be. */
  const quad = (name: string, w2: number, d2: number, cost: (u: number, k: number) => number): Vec | undefined => {
    let top: [number, number] | undefined, low = Infinity;
    for (let i = 0; i + 2 < xs.length; i++) for (let j = 0; j + 2 < zs.length; j++) {
      if ([0, 1].some((a) => [0, 1].some((b) => use[i + a]![j + b] !== "farm"))) continue;
      const x = (xs[i]! + xs[i + 2]!) / 2, z = (zs[j]! + zs[j + 2]!) / 2, [u] = uv(x, z), k = out(x, z), h2 = (w2 + d2) / 2 / S2;
      if (Math.abs(u) + h2 > W - 1 || k + h2 > far + 1 || way.some((p, n) => n && [0.2, 0.5, 0.8].some((q) => { const g = way[n - 1]!, X = g[0] + (p[0] - g[0]) * q, Z = g[1] + (p[1] - g[1]) * q; return X > xs[i]! + 0.5 && X < xs[i + 2]! - 0.5 && Z > zs[j]! + 0.5 && Z < zs[j + 2]! - 0.5; }))) continue;
      const c = cost(u, k); if (c < low) { low = c; top = [i, j]; }
    }
    if (!top) return undefined;
    for (const a of [0, 1]) for (const b of [0, 1]) { use[top[0] + a]![top[1] + b] = "site"; own[top[0] + a]![top[1] + b] = name; }
    return [(xs[top[0]]! + xs[top[0] + 2]!) / 2, (zs[top[1]]! + zs[top[1] + 2]!) / 2];
  };

  // ── The power field: the first dry place along the motorway that keeps away from the airport and its road ──
  const { w: ew, d: ed } = ENERGY_FIELD, half2 = (ew + ed) / 2 / S2, ek = o.sea ? quay + half2 - 1.4 : RING + HALF + half2 + 0.9;
  const taken = [{ x: ax, z: az, w, d: dd }];
  const fits = (u: number, wet = !!o.sea, k: number = ek): boolean => {
    const [x, z] = at(u, k), m = o.sea ? 5.4 : 1.6;
    if (taken.some((t) => Math.abs(x - t.x) < (t.w + ew) / 2 + m && Math.abs(z - t.z) < (t.d + ed) / 2 + m)) return false;
    for (const p of [-0.5, -0.25, 0, 0.25, 0.5]) for (const q of [-0.5, -0.25, 0, 0.25, 0.5]) { const X = x + p * (ew + 1.4), Z = z + q * (ed + 1.4); if (lineDist(X, Z, way) < 1 || (!wet && shore(X, Z) < 0.5) || d.bridges.some((b) => lineDist(X, Z, [b.a, b.b]) < 1.6)) return false; }
    return true;
  };
  let eu = 0, best = Infinity;
  const seek = (wet?: boolean) => { for (let u = -W + half2 + 1; u <= W - half2 - 1; u += 0.5) { const far = Math.abs(u - o.u) + Math.abs(u) * 0.4; if (far < best && fits(u, wet)) { best = far; eu = u; } } };
  const eq = quad("energy", ew, ed, (u, k) => Math.abs(u - o.u) * 0.6 + Math.abs(u) * 0.4 + k * 2);
  if (!eq) seek();
  // Only beach left: it gets some land of its own in the sea.
  const wet = !eq && (!!o.sea || best === Infinity); if (!eq && best === Infinity) seek(true);
  const [ex, ez] = eq ?? at(eu, ek);
  if (wet) islands.push({ x: ex, z: ez, w: ew - 1.6, d: ed - 1.6 });
  // One more for a station or a spaceport: along the motorway too, or a row further out.
  taken.push({ x: ex, z: ez, w: ew, d: ed });
  let mu = 0, mk = ek, near = Infinity;
  const look = (soaked?: boolean) => { for (let k = ek; k <= far - half2 + 3; k += 2) for (let u = -W + half2 + 1; u <= W - half2 - 1; u += 0.5) { const way2 = Math.abs(u) * 0.6 + (k - ek) * 1.4; if (way2 < near && fits(u, soaked, k)) { near = way2; mu = u; mk = k; } } };
  const mq = quad("mega", MEGA_FIELD.w, MEGA_FIELD.d, (u, k) => Math.abs(u) * 0.6 + k * 2);
  if (!mq) look();
  const soaked = !mq && (!!o.sea || near === Infinity); if (!mq && near === Infinity) look(true);
  const [mx, mz] = mq ?? at(mu, mk), { w: mw, d: md } = MEGA_FIELD;
  if (soaked) islands.push({ x: mx, z: mz, w: mw - 1.6, d: md - 1.6 });
  // And one for a factory, close to the others: that is where the companies stand.
  taken.push({ x: mx, z: mz, w: mw, d: md });
  let iu = 0, ik = ek, close = Infinity;
  const look3 = (soaked3?: boolean) => { for (let k = ek; k <= far - half2 + 3; k += 2) for (let u = -W + half2 + 1; u <= W - half2 - 1; u += 0.5) { const way3 = Math.abs(u) * 0.6 + (k - ek) * 1.4; if (way3 < close && fits(u, soaked3, k)) { close = way3; iu = u; ik = k; } } };
  const iq = quad("industry", INDUSTRY_FIELD.w, INDUSTRY_FIELD.d, (u, k) => Math.abs(u) * 0.6 + k * 2);
  if (!iq) look3();
  const soaked3 = !iq && (!!o.sea || close === Infinity), { w: iw, d: id } = INDUSTRY_FIELD, lane = iw / 2 + 1.1, gate = 4.15;
  // Only sea left: as close to the coast as it can be, where a straight road from the motorway comes past its gate. Next to an airport in the sea it lies behind a small bridge.
  if (soaked3) {
    let least = Infinity;
    for (let k = ek; k <= far - half2 + 3; k += 1) for (let u = -W + half2 + 1; u <= W - half2 - 1; u += 0.5) {
      const [x, z] = at(u, k), X = x + lane; if (!fits(u, true, k)) continue;
      if (o.sea) { const gap = field.x0 - 2.3 - (X + 1.2 + 2.3), c = Math.abs(gap - 3.6) * 3 + k; if (gap < 3 || z - id / 2 > field.z1 + 1 || z + gate < field.z1 - 1) continue; if (c < least) { least = c; iu = u; ik = k; } continue; }
      if (!dry(X, cr - X)) continue;
      let sea = 0, ok = true; for (let q = cr - X + 1.5; ok && q < z + gate; q += 0.5) { if (shore(X, q) < 0.6 && q < z - id / 2 - 1.5) sea += 0.5; if (lineDist(X, q, way) < 1.6 || taken.some((t) => Math.abs(X - t.x) < t.w / 2 + 1.4 && Math.abs(q - t.z) < t.d / 2 + 1.4)) ok = false; }
      const c = sea * 2 + Math.abs(u) * 0.3 + (k - ek) * 0.5; if (ok && c < least) { least = c; iu = u; ik = k; }
    }
    if (least === Infinity) look3(true);
  }
  const [fx, fz] = iq ?? at(iu, ik), pier: Vec[] = [];
  if (soaked3) {
    islands.push({ x: fx + 0.7, z: fz, w: iw - 0.2, d: id - 1.6 });
    const X = fx + lane, road = (...pts: Vec[]) => { d.roads.push({ pts, width: 1.2, kind: "motorway" }); }, wet3 = (x: number, z: number) => shore(x, z) < 0.75;
    let from: Vec;
    if (o.sea) {
      // Past the halls of the airport, along its side, and over.
      const x0 = field.x0 - 1.1, z = field.z1 - 0.2; let a = x0, b = X; while (!wet3(a, z)) a -= 0.1; while (!wet3(b, z)) b += 0.1;
      road([field.x0 + 1.5, back], [field.x0 + 0.4, back + 0.15], [x0 + 0.25, back + 0.9], [x0, back + 2], [x0, z], [a, z]); d.bridges.push({ a: [a, z], b: [b, z], width: 1.5, style: "flat", name: "Factory Bridge" });
      from = [b, z]; pier.push([x0, back], [x0, z], [a, z], from, [X, z]);
    } else {
      from = [X, cr - X]; pier.push(from);
      let a = cr - X + 1; while (a < fz && !wet3(X, a)) a += 0.1; let b = fz; while (b > a && !wet3(X, b)) b -= 0.1;
      // A crack of water is filled up, a real channel gets a bridge.
      if (b - a < 3) { const i = islands.at(-1)!, more = b - a + 1.5; i.z -= more / 2; i.d += more; } else { road(from, [X, a]); d.bridges.push({ a: [X, a], b: [X, b], width: 1.5, style: "flat", name: "Factory Bridge" }); from = [X, b]; }
    }
    const end3: Vec[] = [[X, fz + gate - 0.9], [X - 0.25, fz + gate - 0.25], [X - 0.9, fz + gate], [fx + iw / 2 - 0.4, fz + gate]];
    road(from, ...(o.sea ? [[X, from[1]] as Vec] : []), ...end3); pier.push(...end3);
  }
  // The fields too must scroll free from the bars on the screen.
  for (const [x, z] of [[ex, ez], [mx, mz], [fx, fz]] as const) end = Math.max(end, out(x, z) + (s > 0 ? 22.5 : 20.8));
  // Room in the sea for an island: as close to the city as it can be, and boats sail around it.
  let isle: { x: number; z: number } | undefined, best3 = Infinity; const top = s < 0 ? -H - far : -H, low = s < 0 ? H : H + far;
  for (let u = -W + 13; u <= W - 13; u += 1) for (let v = top + 16; v <= low - 13; v += 1) {
    const [x, z] = xz(u, v), score = Math.abs(u) + Math.abs(v) * 0.75; if (score >= best3) continue;
    let ok = true; for (let i = 0; ok && i <= 6; i++) for (let j = 0; ok && j <= 6; j++) if (shore(x + (i / 6 - 0.5) * (ISLE.w + 4), z + (j / 6 - 0.5) * (ISLE.d + 4)) > -0.6) ok = false;
    if (ok && !d.bridges.some((b) => lineDist(x, z, [b.a, b.b]) < 11)) { best3 = score; isle = { x, z }; }
  }

  const offPier = (x: number, z: number, m: number) => !pier.length || lineDist(x, z, pier) > 0.65 + m;
  // ── The town: houses next to the city, companies around the airport and the fields ──
  const near2 = (i: number, j: number) => { let m = 99; use.forEach((c, a) => c.forEach((q, b) => { if (q === "site") m = Math.min(m, Math.max(Math.abs(a - i), Math.abs(b - j))); })); return m; };
  const todo: [number, number, CellUse][] = [], loose = [...(eq ? [] : [{ x: ex, z: ez, w: ew, d: ed }]), ...(mq ? [] : [{ x: mx, z: mz, w: mw, d: md }]), ...(iq ? [] : [{ x: fx, z: fz, w: iw, d: id }])];
  // A field that found no room between the streets keeps the cells under it free.
  const under = (x0: number, z0: number, x1: number, z1: number, m: number) => loose.some((f) => x0 < f.x + f.w / 2 + m && x1 > f.x - f.w / 2 - m && z0 < f.z + f.d / 2 + m && z1 > f.z - f.d / 2 - m);
  use.forEach((c, i) => c.forEach((q, j) => { if (q !== "site" && under(xs[i]!, zs[j]!, xs[i + 1]!, zs[j + 1]!, 0.6)) c[j] = "none"; }));
  use.forEach((c, i) => c.forEach((q, j) => {
    if (q !== "farm") return;
    const [u] = uv((xs[i]! + xs[i + 1]!) / 2, (zs[j]! + zs[j + 1]!) / 2), k = out((xs[i]! + xs[i + 1]!) / 2, (zs[j]! + zs[j + 1]!) / 2), n = near2(i, j);
    if (Math.abs(u) > W + 5 || k > end + 3) return;
    if (k < RING + 13 && n <= 3) todo.push([i, j, "homes"]); else if (n <= 1 || (n === 2 && r.chance(0.5))) todo.push([i, j, "works"]); else if (n === 2) todo.push([i, j, "homes"]);
  }));
  for (const [i, j, q] of todo) use[i]![j] = q;
  // Here and there two companies stand back to back.
  use.forEach((c, i) => c.forEach((q, j) => { if (q === "works" && c[j + 1] === "works" && !own[i]![j] && r.chance(0.4)) own[i]![j] = own[i]![j + 1] = `pair.${i}.${j}`; }));
  const streets = townRoads({ xs, zs, use, own, ring: cr, side: s, way, free: (x, z) => shore(x, z) > 0.8 && out(x, z) > RING && !under(x, z, x, z, 1) && offPier(x, z, 1) });

  // ── Ground: open land up to the haze, the airfield, and fields between them ──
  const strip = (u0: number, u1: number, k0: number, k1: number): Vec[] => [at(u0, k0), at(u1, k0), at(u1, k1), at(u0, k1)];
  const box = (x0: number, z0: number, x1: number, z1: number): Vec[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  if (o.sea) d.areas.push({ poly: strip(-W - 9, W + 9, RING + HALF - 0.15, end), ground: "lawn", lift: 0.05 }, { poly: box(field.x0 - 3.2, field.z0 - 3.2, field.x1 + 3.2, field.z1 + 3.2), ground: "lawn", lift: 0.05 });
  else d.areas.push({ poly: strip(-W - 9, W + 9, RING + HALF - 0.15, end + 9), ground: o.land, lift: 0.05 });
  d.areas.push({ poly: box(field.x0, field.z0, field.x1, field.z1), ground: "lawn", lift: 0.07, name: "Airport" });
  if (wet) d.areas.push({ poly: box(ex - ew / 2 - 1.6, ez - ed / 2 - 1.6, ex + ew / 2 + 1.6, ez + ed / 2 + 1.6), ground: "lawn", lift: 0.05 });
  if (soaked) d.areas.push({ poly: box(mx - mw / 2 - 1.6, mz - md / 2 - 1.6, mx + mw / 2 + 1.6, mz + md / 2 + 1.6), ground: "lawn", lift: 0.05 });
  if (soaked3) d.areas.push({ poly: box(fx - iw / 2 - 1.6, fz - id / 2 - 1.6, fx + iw / 2 + 3, fz + id / 2 + 1.6), ground: "lawn", lift: 0.05 });
  const prop = (kind: PropKind, x: number, z: number, k = 1, rot = 0) => { d.props.push({ kind, x, z, rot, s: k, seed: hash2(Math.round(x * 97), Math.round(z * 89)) }); };
  const cell = (l: readonly number[], x: number) => { let i = 0; while (i + 1 < l.length && l[i + 1]! <= x) i++; return i; };
  const town = (x: number, z: number, m: number) => [-m, m].some((a) => [-m, m].some((b) => { const q = use[cell(xs, x + a)]?.[cell(zs, z + b)]; return q === "homes" || q === "works" || q === "site"; })) || streets.some((g) => lineDist(x, z, g.pts) < 0.6 + m);
  const clear = (x: number, z: number, m: number) => out(x, z) > RING + HALF + m && !(x > field.x0 - m && x < field.x1 + m && z > field.z0 - m && z < field.z1 + m) && !(Math.abs(x - ex) < ew / 2 + m && Math.abs(z - ez) < ed / 2 + m) && !(Math.abs(x - mx) < mw / 2 + m && Math.abs(z - mz) < md / 2 + m) && !(Math.abs(x - fx) < iw / 2 + m && Math.abs(z - fz) < id / 2 + m) && shore(x, z) > m + 0.4 && lineDist(x, z, way) > 0.65 + m && offPier(x, z, m) && !town(x, z, m);
  {
    d.roads.push(...streets);
    let count = 0; const look2 = { r, trees: o.trees, lawn: (o.land === "sand" || o.land === "dirt" ? "grass" : "lawn") as GroundKind, next: () => ++count };
    use.forEach((c, i) => c.forEach((q, j) => {
      if ((q !== "homes" && q !== "works") || (own[i]![j] && own[i]![j] === own[i]![j - 1])) return;
      townBlock(d, look2, q, xs[i]!, zs[j]!, xs[i + 1]!, zs[own[i]![j] && own[i]![j] === own[i]![j + 1] ? j + 2 : j + 1]!);
    }));
    use.forEach((c, i) => c.forEach((q, j) => {
      if (q !== "rest" || near2(i, j) > 3 || out((xs[i]! + xs[i + 1]!) / 2, (zs[j]! + zs[j + 1]!) / 2) > end) return;
      townCorner(d, look2, xs[i]!, zs[j]!, xs[i + 1]!, zs[j + 1]!, (x, z, m) => [-m, m].every((a) => [-m, m].every((b) => out(x + a, z + b) > RING + HALF + 0.35 && shore(x + a, z + b) > 1)) && lineDist(x, z, way) > 0.7 + m && offPier(x, z, m + 0.1) && !under(x, z, x, z, m) && streets.every((g) => lineDist(x, z, g.pts) > 0.65 + m));
      c[j] = "homes";
    }));
  }
  if (!o.sea) {
    const [cx, cz] = at(0, end / 2 + 4), R = (W + end) / S2 + 14, cols: number[] = [], rows: number[] = [];
    for (let x = cx - R; x < cx + R; x += r.range(4.4, 8.4)) cols.push(x);
    for (let z = cz - R; z < cz + R; z += r.range(3.6, 6.2)) rows.push(z);
    let farm = 0;
    for (let i = 0; i + 1 < cols.length; i++) for (let j = 0; j + 1 < rows.length; j++) {
      const x0 = cols[i]! + 0.22, x1 = cols[i + 1]! - 0.22, z0 = rows[j]! + 0.22, z1 = rows[j + 1]! - 0.22, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, k = out(mx, mz);
      if (k < RING || k > end + 9 || Math.abs(uv(mx, mz)[0]) > W + 9) continue;
      const parts = [0, 0.25, 0.5, 0.75, 1], whole = parts.every((a) => parts.every((b) => clear(x0 + (x1 - x0) * a, z0 + (z1 - z0) * b, 0.3))), tree = () => r.pick(o.trees);
      if (!whole) { // A corner that is left over: some trees.
        for (let n = 0; n < 8; n++) { const x = r.range(x0, x1), z = r.range(z0, z1); if (clear(x, z, 0.7) && r.chance(o.land === "sand" ? 0.12 : 0.5)) prop(r.chance(0.35) ? "bush" : tree(), x, z, r.range(0.6, 0.95)); }
        continue;
      }
      const g = r.pick(o.fields);
      if (g !== o.land) d.areas.push({ poly: box(x0, z0, x1, z1), ground: g, lift: 0.075 });
      if (g === "forest") { for (let n = 0, m = (x1 - x0) * (z1 - z0) * 0.42; n < m; n++) prop(tree(), r.range(x0 + 0.3, x1 - 0.3), r.range(z0 + 0.3, z1 - 0.3), r.range(0.75, 1.15)); continue; }
      if (g === "sand") { if (d.city === "dubai" && k > RING + 7 && r.chance(0.5)) { prop("x_dune", mx, mz, r.range(0.55, 0.95), 0.6 + r.range(-0.3, 0.3)); continue; } if (r.chance(0.3)) for (let n = r.int(2, 5); n > 0; n--) prop(tree(), mx + r.range(-1, 1), mz + r.range(-1, 1), r.range(0.7, 1)); continue; }
      // A row of trees or bushes along one side; here and there a farm, or an orchard in lines.
      if (r.chance(0.55)) for (let x = x0 + 0.3; x < x1; x += r.range(0.7, 1.5)) prop(r.chance(0.5) ? "bush" : tree(), x, z0 - 0.1, r.range(0.55, 0.85));
      if (r.chance(0.16) && farm < 9) {
        farm++;
        const lot = (n: number, x: number, z: number, lw: number, ld: number, form: Lot["form"]) => d.lots.push({ id: `farm.${farm}.${n}`, x, z, w: lw, d: ld, face: 0, district: "residential", size: "s", form, floors: 1, seed: hash2(Math.round(x * 31), Math.round(z * 37)), prime: 0, corner: false, play: false });
        lot(0, x0 + 1, z0 + 1, 1.5, 1.4, "villa"); if (x1 - x0 > 5) lot(1, x0 + 2.8, z0 + 0.95, 1.5, 1.1, "hall"); prop("tree", x0 + 0.6, z0 + 2.3, 0.9); prop("tree2", x0 + 3.9, z0 + 1.9, 0.8);
      } else if (g === "dirt" && r.chance(0.6)) for (let x = x0 + 0.5; x < x1 - 0.2; x += 0.95) for (let z = z0 + 0.5; z < z1 - 0.2; z += 0.95) prop("bush", x, z, 0.75);
    }
  } else {
    // A row of pines keeps the wind off, and ships pass by.
    for (let x = field.x0 - 0.6; x < field.x1 + 0.6; x += 1.5) prop("pine", x + r.range(-0.2, 0.2), field.z1 + 1.1, r.range(0.55, 0.75));
    if (!pier.length) for (let z = field.z0; z < field.z1; z += 1.6) prop("pine", field.x0 - 1.1, z + r.range(-0.2, 0.2), r.range(0.55, 0.75));
    for (const [u, k] of [[-34, 14], [-30, 30], [18, 13], [26, 26], [-46, 22], [40, 18]] as const) { const p = at(u, k); if (shore(p[0], p[1]) < -1.5) prop(r.chance(0.7) ? "sailboat" : "ship", p[0], p[1], r.range(0.8, 1.1), r.range(0, 6)); }
    d.boatLanes.push([at(-W, 31), at(-34, 32), at(-20, 37), at(-W, 42)], [at(W, end - 4), at(24, end - 6), at(4, end - 3)]);
  }
  if (isle) {
    const { x, z } = isle, R = 11.2, off = (p: Vec): Vec => { const l = Math.hypot(p[0] - x, p[1] - z) || 1; return l < R ? [x + ((p[0] - x) / l) * R, z + ((p[1] - z) / l) * R] : p; };
    for (let i = d.boatLanes.length - 1; i >= 0; i--) { const q = d.boatLanes[i]!.map(off); if (q.some((p, j) => p !== d.boatLanes[i]![j] && shore(p[0], p[1]) > -0.8)) d.boatLanes.splice(i, 1); else d.boatLanes[i] = q; }
    filter(d.props, (p) => !(Math.abs(p.x - x) < ISLE.w / 2 + 1.5 && Math.abs(p.z - z) < ISLE.d / 2 + 1.5));
  }
  const lot = (id: "airport" | "air" | "energy" | "mega" | "industry" | "isle", x: number, z: number, lw: number, ld: number, form: Lot["form"]): Lot => { const l: Lot = { id: `site.${id}`, x, z, w: lw, d: ld, face: 0, district: "residential", size: "l", form, floors: 1, seed: hash2(Math.round(x * 13), Math.round(z * 17)), prime: 0, corner: true, play: false, site: id }; d.lots.push(l); return l; };
  const airport = lot("airport", ax, az, w, dd, "empty"), air = lot("air", field.x1 - 2.75, field.z0 + 2.35, 4.5, 3.3, "hall"), energy = lot("energy", ex, ez, ew, ed, "empty"), mega = lot("mega", mx, mz, mw, md, "empty"), industry = lot("industry", fx, fz, iw, id, "empty"), island = isle && lot("isle", isle.x, isle.z, ISLE.w, ISLE.d, "empty");
  const v0 = s < 0 ? -H - end : -H, v1 = s < 0 ? H : H + end;
  return { bounds: { u: 0, v: (v0 + v1) / 2, w: d.w, h: v1 - v0 }, shore, airport, air, energy, mega, industry, ...(island ? { isle: island } : {}) };
}
