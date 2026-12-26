import { ellipse, hash2, inside, polyBox, smooth, toXZ, uv } from "../geom";
import type { CitySpec, Lot, PlanDraft, PropKind, Vec } from "../types";
import { cutStreet, fillGaps, keepOnly, put } from "./quayside";

/*
 * Dubai seen from the desert's opposite side: from the sea. The coast runs from the upper left to the lower right with the
 * gulf below it, one very wide road follows it all the way, tall glass on its far side, low white town and beaches on the
 * near side. In the middle the needle tower with its lake, right in front of it the sail hotel on an islet; the palm island
 * to the left, the creek with the sand-coloured old quarter further up, the marina at the lower right, dunes along the top.
 * Places are easier to read along the coast here: `g(x, z)` turns world axes into screen axes.
 */
const g = (x: number, z: number): Vec => uv(x, z);

/** The wide road. */
const ROAD = 5.5, ROAD_W = 3.2;
const COAST: Vec[] = smooth([[-112, 30], [-84, 28.6], [-66, 26.6], [-54, 25.4], [-44, 25.2], [-32, 25], [-22, 25], [-14, 24.6], [-8.6, 22], [-3.6, 18.4], [4, 17.4], [15.8, 17.3], [26, 17.6], [32.4, 20.4], [37, 26], [44, 28.2], [54, 28.6], [66, 28.4], [80, 28.6], [94, 29], [114, 30]], false, 5);
const coastAt = (x: number): number => { for (let i = 1; i < COAST.length; i++) { const a = COAST[i - 1]!, b = COAST[i]!; if (x <= b[0]) return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); } return 27; };
/** Strip of the coast between two places, from `inland` units behind the water line into the sea. */
const strip = (x0: number, x1: number, inland: number): Vec[] => {
  const n = Math.round((x1 - x0) / 2), xs = Array.from({ length: n + 1 }, (_, i) => x0 + ((x1 - x0) * i) / n), end = (x: number) => Math.min(1, Math.min(x - x0, x1 - x) / 2.4) ** 0.5 * inland;
  return [...xs.map((x) => g(x, coastAt(x) + 0.5)), ...xs.reverse().map((x) => g(x, coastAt(x) - end(x)))];
};

// ── The palm island: trunk along z, eight fronds on each side, a broken crescent around it ──
const PALM = { x: -14, from: 19.6, top: 53.4, half: 1.35, mid: 42.4, r: 17 };
const FROND = [8.2, 10.4, 11.7, 12.1, 11.6, 10.4, 8.2, 5.4].map((len, k) => ({ len, z: 30.6 + k * 2.82, a: -0.14 + k * 0.158 }));
/** Point on a frond: `t` along it, `o` across. */
const onFrond = (side: number, k: number, t: number, o: number): Vec => {
  const f = FROND[k]!, a = f.a - (t / f.len) ** 2 * 0.1, c = Math.cos(a), s = Math.sin(a);
  return [PALM.x + side * (PALM.half - 0.4 + c * t - s * o), f.z + s * t + c * o];
};
function palmOutline(): Vec[] {
  const w = 0.82, right: Vec[] = [[PALM.x + PALM.half + 0.2, PALM.from]];
  FROND.forEach((f, k) => {
    for (const q of [0.4, 0.5 * f.len, f.len - w]) right.push(onFrond(1, k, q, -w));
    for (const q of [-0.75, 0, 0.75]) right.push(onFrond(1, k, f.len - w + Math.cos(q) * w, Math.sin(q) * w));
    for (const q of [f.len - w, 0.5 * f.len, 0.4]) right.push(onFrond(1, k, q, w));
  });
  right.push([PALM.x + 1.3, PALM.top], [PALM.x + 0.6, PALM.top + 0.8]);
  return [...right, ...right.map(([x, z]): Vec => [2 * PALM.x - x, z]).reverse()].map(([x, z]) => g(x, z));
}
const crescent = (a0: number, a1: number): Vec[] => {
  const n = 9, at = (r: number, i: number): Vec => { const t = i / n, a = a0 + (a1 - a0) * t, e = r > PALM.r ? -1 : 1, k = Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 0.25; return g(PALM.x + Math.cos(a) * (PALM.r + (r - PALM.r) * Math.max(0.35, k)), PALM.mid + Math.sin(a) * (PALM.r + (r - PALM.r) * Math.max(0.35, k)) + e * 0); };
  return [...Array.from({ length: n + 1 }, (_, i) => at(PALM.r + 1, i)), ...Array.from({ length: n + 1 }, (_, i) => at(PALM.r - 1, n - i))];
};
const CRESCENTS: [number, number][] = [[-0.42, 0.72], [0.86, Math.PI - 0.86], [Math.PI - 0.72, Math.PI + 0.42]];

/** A handful of private sand islands further out. */
const ISLES: [number, number, number, number][] = [[20, 47, 1.5, 1.1], [24.4, 50.4, 1.8, 1.2], [18.6, 52, 1.3, 1.6], [28.6, 46.8, 1.2, 1.4], [24, 55.8, 1.7, 1.1], [30, 53.4, 1.4, 1.4], [33.4, 49.4, 1.5, 1], [29.6, 58.6, 1.5, 1.2]];

const SAIL: Vec = [15.8, 24.2], WHEEL: Vec = [53, 35.4], NEEDLE: Vec = [-8, -9.3], LAKE: Vec = [-4.6, -1.3], FRAME: Vec = [27, -20];

const at = (d: PlanDraft, kind: PropKind, x: number, z: number, rot = 0, s = 1) => put(d, kind, x, z, rot, s);
function clear(d: PlanDraft, x: number, z: number, r: number): void {
  keepOnly(d.lots, (l) => Math.hypot(Math.max(0, Math.abs(l.x - x) - l.w / 2), Math.max(0, Math.abs(l.z - z) - l.d / 2)) > r);
  keepOnly(d.props, (p) => Math.hypot(p.x - x, p.z - z) > r + 0.25);
}
/** A sight takes the place of the nearest big lot. */
function instead(d: PlanDraft, kind: PropKind, x: number, z: number, min = 2.4, size = 3, rot = 0): void {
  let best: Lot | undefined, bd = Infinity;
  for (const l of d.lots) { const q = Math.hypot(l.x - x, l.z - z); if (Math.min(l.w, l.d) >= min && q < bd) { bd = q; best = l; } }
  if (!best) return;
  d.lots.splice(d.lots.indexOf(best), 1); at(d, kind, best.x, best.z, rot, Math.min(best.w, best.d) / size);
}

/** Tall and slender on the far side of the road, mostly low on the near side so that the road can be seen. */
function wideRoad(d: PlanDraft): void {
  const fresh: Lot[] = [], gone = new Set<Lot>();
  const tower = (x: number, z: number, w: number, dd: number, floors: number, prime: number) => {
    if (d.shore(x - w / 2, z + dd / 2) < 0.7 || d.shore(x + w / 2, z + dd / 2) < 0.7) return;
    fresh.push({ id: `r${fresh.length}`, x, z, w, d: dd, face: 0, district: "business", form: "tower", floors: Math.round(floors), size: Math.min(w, dd) >= 2.2 ? "l" : "m", seed: hash2(Math.round(x * 31), Math.round(z * 37)), prime, corner: false, play: true });
  };
  for (const b of d.blocks) {
    const front = Math.abs(b.z + b.d / 2 - (ROAD - ROAD_W / 2)) < 0.1, near = Math.abs(b.z - b.d / 2 - (ROAD + ROAD_W / 2)) < 0.1, quay = b.x > 39 && b.x < 66;
    if (b.x < -28 || b.x > 82 || b.pattern === "park" || !(front || (near && quay))) continue;
    for (const l of d.lots) if (Math.abs(l.x - b.x) < b.w / 2 && Math.abs(l.z - b.z) < b.d / 2) gone.add(l);
    const n = Math.max(2, Math.round((b.w - 0.6) / 2.75)), step = (b.w - 0.5) / n, k = quay ? 0.9 : 0.35 + 0.65 * Math.max(0, 1 - Math.abs(b.x - 14) / 40), w = Math.min(2.45, step - 0.35);
    for (let i = 0; i < n; i++) {
      const x = b.x + (i - (n - 1) / 2) * step, q = hash2(Math.round(x * 7), 5), r = hash2(Math.round(x * 7), 9);
      if (near) { tower(x, ROAD + ROAD_W / 2 + 0.7 + 1.2, w, 2.3, 11 + q * 13, 0.6); continue; }
      tower(x, b.z + b.d / 2 - 0.4 - 1.12, w, 2.24, 8 + k * (6 + q * 15), 0.5 + q * 0.4); tower(x, b.z - b.d / 2 + 0.4 + 1.12, w, 2.24, 5 + k * (3 + r * 11), 0.4);
    }
  }
  // Hotels at the end of the marina island; its last street ends there.
  cutStreet(d, "x", 61.2, 13, 30); cutStreet(d, "z", 18.9, 57, 68);
  tower(57.6, 21.9, 2.4, 2.4, 9, 0.5); tower(60.7, 21.5, 2.45, 2.4, 13, 0.5); tower(63.6, 20.8, 2.3, 2.3, 10, 0.5);
  for (const l of d.lots) if (l.x > 55.4 && l.x < 67 && l.z > 16 && l.z < 27) gone.add(l);
  for (const [x, z, s] of [[59, 18.3, 0.8], [62.4, 18.2, 0.8]] as const) at(d, "x_bed", x, z, 0, s);
  keepOnly(d.lots, (l) => !gone.has(l)); d.lots.push(...fresh);
  for (const l of d.lots) {
    if (l.id[0] === "r") continue;
    const u = uv(l.x, l.z)[0], big = Math.min(l.w, l.d) >= 1.7, near = l.z > ROAD && l.z < ROAD + 6.4;
    if (near && l.x > -30 && l.x < 82) {
      if (l.z - l.d / 2 < ROAD + 2.3) { const cut = ROAD + 2.3 - (l.z - l.d / 2); l.z += cut / 2; l.d -= cut; }
      if (big && l.seed > 0.62 && Math.abs(u) > 10) { l.form = "tower"; l.floors = Math.round(8 + l.seed * 9); } else if (l.form === "tower") { l.form = "block"; l.floors = 2 + Math.round(l.seed * 2); }
    } else if (big && l.z < -1 && l.z > -21 && l.x > -30 && l.x < 40 && l.district !== "residential" && l.district !== "old_town" && l.seed > 0.4 && l.play) { l.form = "tower"; l.floors = Math.round(7 + l.seed * 11); }
    if (l.form === "tower") for (const a of ["w", "d"] as const) if (l[a] > 2.75) l[a] = 2.3 + l.seed * 0.45;
    // Big plain halls do not belong next to the sights.
    if (l.form === "hall" && Math.abs(u) < 15) { l.form = "block"; l.floors = 2 + Math.round(l.seed * 2); }
  }
  // The elevated railway along the near side, its pillars never on a crossing street.
  const zs = ROAD + ROAD_W / 2 + 0.17;
  keepOnly(d.props, (p) => p.z < zs - 0.35 || p.z > zs + 0.35 || uv(p.x, p.z)[0] < -75);
  const cross = d.roads.filter((r) => (r.kind === "street" || r.kind === "avenue") && r.pts[0]![0] === r.pts[1]![0]).map((r) => [r.pts[0]![0], r.width / 2 + 0.15] as const);
  for (let x = -94; x <= 94; x += 4) {
    const u = uv(x, zs)[0]; if (Math.abs(u) > 66) continue;
    at(d, "x_rail", x, zs, 0, 1);
    for (const o of [-1, 1]) if (d.shore(x + o, zs) > 0.4 && !cross.some(([c, w]) => Math.abs(c - x - o) < w)) at(d, "x_pier", x + o, zs);
  }
  // A planted strip in the middle keeps the two directions apart.
  for (let x = -94; x <= 94; x += 1.5) if (d.shore(x, ROAD) > 1.6 && Math.abs(uv(x, ROAD)[0]) < 66 && !cross.some(([c, w]) => Math.abs(c - x) < w + 0.85)) at(d, "x_median", x, ROAD);
  for (const x of [-58, -20, 13, 33, 58]) at(d, "x_station", x, zs);
  at(d, "x_metro", 2.4, zs); at(d, "x_metro", -48, zs); at(d, "x_metro", 46, zs);
}

function palmIsland(d: PlanDraft): void {
  for (const side of [1, -1]) FROND.forEach((f, k) => {
    for (let t = 1.7, i = 0; t < f.len - 0.5; t += 0.98, i++) {
      const [x, z] = onFrond(side, k, t, 0), [x2, z2] = onFrond(side, k, t + 0.2, 0), rot = Math.atan2(-(z2 - z), x2 - x);
      at(d, "x_villa", x, z, side < 0 ? rot + Math.PI : rot, 0.8);
      const [px, pz] = onFrond(side, k, t + 0.49, i % 2 ? 0.42 : -0.42); at(d, "palm", px, pz, 0, 0.62);
      if (i % 3 === 1) { const [jx, jz] = onFrond(side, k, t + 0.3, 1.25); if (d.shore(jx, jz) < -0.1) at(d, "x_jetty", jx, jz, rot, 0.8); }
    }
  });
  for (let z = 25; z < PALM.top - 1; z += 1.7) for (const s of [-1, 1]) at(d, Math.round(z * 10) % 3 ? "palm" : "lamp", PALM.x + s * 1.02, z, 0, 0.75);
  at(d, "x_atlantis", PALM.x, PALM.mid + PALM.r, 0);
  for (const [a0, a1] of CRESCENTS) { const n = Math.round((a1 - a0) * 13); for (let i = 1; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n, x = PALM.x + Math.cos(a) * PALM.r, z = PALM.mid + Math.sin(a) * PALM.r; if (Math.abs(x - PALM.x) < 3) continue; at(d, i % 3 ? "palm" : "x_villa", x, z, -a + Math.PI / 2, i % 3 ? 0.85 : 1); } }
  ISLES.forEach(([x, z, rx], i) => { at(d, "x_villa", x, z, i, 0.9); for (const q of [0.4, 2, 3.9, 5.2]) at(d, "palm", x + Math.cos(q + i) * rx * 0.62, z + Math.sin(q + i) * rx * 0.5, 0, 0.7); });
}

/** Parasols, loungers and palms on the beaches. */
function beaches(d: PlanDraft): void {
  for (const [x0, x1] of [[-2, 32], [41, 63], [72, 88]] as const) for (let x = x0 + 1; x < x1 - 1; x += 0.92) {
    if (Math.abs(x + 0.15 - SAIL[0]) < 1.15 || Math.abs(x + 0.15 - WHEEL[0]) < 1.05) continue;
    const c = coastAt(x); for (const o of [0.85, 1.6, 2.3]) { const q = hash2(Math.round(x * 31), Math.round(o * 77)); if (q < 0.6 && d.shore(x, c - o) > 0.4) at(d, q < 0.42 ? "umbrella" : "x_lounger", x + q * 0.4, c - o, 0.2); }
    if (Math.round(x * 100) % 3 === 0) at(d, "palm", x, c - 2.7, 0, 1.05);
  }
}

function boats(d: PlanDraft): void {
  const free = (x: number, z: number, m: number) => { const s = d.shore(x, z); return s < -m; };
  // Dhows moored along the creek, small ferries in the middle.
  const bends: Vec[] = [[-34, -26], [-31.4, -16], [-32, -5], [-37.4, 5.5], [-42, 15], [-43, 24]];
  for (let z = -23, i = 0; z < 24; z += 1.95, i++) {
    if (Math.abs(z - ROAD) < 3 || d.bridges.some((b) => Math.abs(b.a[1] - z) < 1.7 && b.a[0] < -25)) continue;
    const k = Math.max(1, bends.findIndex((q) => q[1] > z)), [ax, az] = bends[k - 1]!, [bx, bz] = bends[k]!, mid = ax + ((bx - ax) * (z - az)) / (bz - az), rot = Math.atan2(bx - ax, bz - az);
    for (const s of [-1, 1]) {
      let x = mid; while (d.shore(x, z) < 0 && Math.abs(x - mid) < 5) x += s * 0.1;
      const q = hash2(i * 5 + 1, s + 3); if (q < 0.72) at(d, "x_dhow", x - s * 0.55, z, s > 0 ? rot : rot + Math.PI, 0.82);
      const px = x + s * 1; if (d.shore(px, z) > 0.75 && !d.lots.some((l) => Math.abs(l.x - px) < l.w / 2 + 0.3 && Math.abs(l.z - z) < l.d / 2 + 0.3)) at(d, i % 3 === 2 ? "lamp" : "palm", px, z, 0, 0.9);
    }
  }
  for (const [x, z] of [[-42.4, 16], [-40.6, 12.4], [-35.4, 0.8], [-31, -7.2], [-30.4, -16]] as const) if (free(x, z, 0.5)) at(d, "x_abra", x, z, 0.4 + x);
  // Yachts in the marina, bow to the quay.
  for (let x = 41; x < 64; x += 1.05) for (const [z, r] of [[12.75, Math.PI], [15.3, 0]] as const) if (hash2(Math.round(x * 9), Math.round(z)) < 0.8 && free(x, z, 0.35)) at(d, "x_yacht", x, z, r, 0.8 + hash2(Math.round(x * 5), 3) * 0.45);
  for (const [x, z, s] of [[2, 24, 1.5], [10, 33, 1.1], [27, 27, 1.5], [38, 32, 1.3], [44, 41, 1.6], [12, 42, 1.2], [36, 40, 1.1], [64, 34, 1.4], [-34, 33, 1.3], [-50, 34, 1.2]] as const) if (free(x, z, 0.8)) at(d, "x_yacht", x, z, 0.8 + x * 0.7, s);
  for (const [x, z] of [[8, 25], [13, 30], [25.6, 31], [33, 34], [6, 38], [42, 34], [-1, 27], [50, 44], [70, 36]] as const) if (free(x, z, 0.8)) at(d, "sailboat", x, z, x, 1.15);
  for (const [x, z] of [[-60, 36], [-40, 62], [38, 62]] as const) if (free(x, z, 1)) at(d, "x_dhow", x, z, 1.2 + x, 1.25);
}

/** Palm alleys, round lawns and a waterfront bazaar around the lake. */
function downtown(d: PlanDraft): void {
  const a = d.areas.find((q) => q.name === "Downtown"); if (!a) return;
  const b = polyBox(a.poly), ok = (x: number, z: number) => d.shore(x, z) > 0.9 && Math.hypot(x - NEEDLE[0], z - NEEDLE[1]) > 4.4;
  for (const o of [0.6, 1.75]) for (let t = 0; t < 1; t += 1.35 / (b.x1 - b.x0 + b.z1 - b.z0)) for (const s of [0, 1]) {
    const L = (b.x1 - b.x0 + b.z1 - b.z0) * t, w = b.x1 - b.x0, x = L < w ? b.x0 + Math.max(o, Math.min(w - o, L)) : s ? b.x0 + o : b.x1 - o, z = L < w ? (s ? b.z0 + o : b.z1 - o) : b.z0 + Math.max(o, Math.min(b.z1 - b.z0 - o, L - w));
    if (ok(x, z) && !d.props.some((p) => Math.hypot(p.x - x, p.z - z) < 0.8)) at(d, Math.round(t * 60 + o) % 6 === 2 ? "lamp" : "palm", x, z, 0, 0.95);
  }
  const beds: [number, number, number][] = [[b.x0 + 3.1, b.z1 - 2.9, 1], [b.x1 - 2.9, b.z0 + 3.2, 1.15], [b.x0 + 2.8, -2.4, 0.75], [b.x1 - 2.6, b.z0 + 7.2, 0.8]];
  for (const [x, z, s] of beds) { keepOnly(d.props, (p) => Math.hypot(p.x - x, p.z - z) > 1.6 * s); at(d, "x_bed", x, z, 0, s); }
  clear(d, b.x1 - 2.4, b.z1 - 2.6, 1.7); at(d, "x_souk", b.x1 - 2.4, b.z1 - 2.6, 0, 0.95);
  const [lu, lv] = uv(...LAKE); for (let i = 0; i < 26; i++) { const q = (i / 26) * Math.PI * 2, [x, z] = toXZ([lu + Math.cos(q) * 6.5, lv + Math.sin(q) * 4.35]); if (ok(x, z) && inside(x, z, a.poly) && !d.props.some((p) => Math.hypot(p.x - x, p.z - z) < (p.kind === "x_bed" ? 1.7 * p.s : 0.5)) && !d.props.some((p) => p.kind === "x_souk" && Math.hypot(p.x - x, p.z - z) < 1.9)) at(d, i % 3 ? (i % 3 === 1 ? "lamp" : "umbrella") : "palm", x, z, 0, 0.9); }
}

function sights(d: PlanDraft): void {
  downtown(d);
  const [lx, lz] = LAKE; at(d, "x_fountain", lx, lz, Math.PI / 4, 1.12);
  // Flagship towers and the silver ring on its green hill.
  instead(d, "x_ring", 4.4, 2.4, 2.3, 3, Math.PI / 4);
  instead(d, "x_twins", 20, 2, 2.2); instead(d, "x_twist", 44, 9.4, 2.2); instead(d, "x_ball", 31, 2, 2.2); instead(d, "x_ball", -20, 2, 2.2); instead(d, "x_twist", 11.6, -4, 2.2); instead(d, "x_twins", 56, 2, 2.2); instead(d, "x_twist", -20, -4, 2.2); instead(d, "x_ball", 50, 9.4, 2.2); instead(d, "x_twins", -9, -18, 2.2);
  instead(d, "x_mosque", 5, 10.4, 2.3); instead(d, "x_mosque", -53, 4, 2.3); instead(d, "x_mosque", 74, -10, 2.3); instead(d, "x_mosque", -20, -30, 2.3); instead(d, "x_mosque", 40, -30, 2.3);
  // The souk: shaded lanes by the creek.
  for (const [x, z] of [[-49.6, 14], [-49.6, 10], [-41, -14]] as const) instead(d, "x_souk", x, z, 1.9);
  at(d, "x_wheel", WHEEL[0], WHEEL[1], Math.PI / 4);
  for (let i = 0; i < 9; i++) { const q = hash2(i, 77), a = i * 0.7; at(d, "x_flamingo", -33.4 + Math.cos(a) * 4.3 + q, -36 + Math.sin(a) * 2.9 + q * 0.5, i); }
  for (const s of [-1, 1]) for (const k of [2.6, 3.8, 5]) at(d, "palm", SAIL[0] + s * 0.95, SAIL[1] - k, 0, 0.9);
}

/** Dunes, camels, a camp and a few lonely shrubs. */
function desert(d: PlanDraft): void {
  const area = d.areas.find((a) => a.name === "Desert"); if (!area) return;
  const b = polyBox(area.poly), dunes: [number, number, number][] = [];
  const camp: Vec = [3, -58], camels: Vec[] = Array.from({ length: 7 }, (_, i) => [-26 + i * 0.95, -63.4 - Math.sin(i * 0.6) * 0.5]);
  for (let x = Math.max(b.x0, -40); x < 96; x += 5) for (let z = b.z1 - 1.5; z > -98; z -= 4.4) {
    const q = hash2(Math.round(x * 3), Math.round(z * 5)), px = x + q * 2.4, pz = z + ((q * 7) % 1) * 1.8, [u, v] = uv(px, pz), s = 1.3 + ((q * 13) % 1) * 1.1;
    if (Math.abs(u) > 64 || v < -76 || q > 0.84 || !inside(px, pz, area.poly) || !inside(px + 2.2, pz + 1.7, area.poly) || !inside(px - 2.2, pz + 1.7, area.poly)) continue;
    if (Math.hypot(px - camp[0], pz - camp[1]) < 4.4 || camels.some((c) => Math.hypot(px - c[0], pz - c[1]) < 2.7)) continue;
    dunes.push([px, pz, s]);
  }
  keepOnly(d.props, (p) => !inside(p.x, p.z, area.poly) || dunes.every(([x, z, s]) => Math.hypot(p.x - x, p.z - z) > 2 * s));
  for (const [x, z, s] of dunes) at(d, "x_dune", x, z, 0.5 + s * 0.4, s);
  at(d, "x_camp", camp[0], camp[1], 0.4); camels.forEach(([x, z], i) => at(d, "x_camel", x, z, Math.PI / 2 + Math.sin(i) * 0.15, i ? 1 : 1.1));
}

function finish(d: PlanDraft): void {
  wideRoad(d);
  // Palms and dry shade trees instead of leafy ones; gardens on sand.
  for (const p of d.props) if (p.kind === "tree" || p.kind === "tree2") { p.kind = p.seed < 0.74 ? "palm" : p.seed < 0.88 ? "tree" : "bush"; if (p.kind === "palm") p.s = Math.max(0.75, p.s); }
  for (const k of d.blocks) if ((k.ground === "lawn" && k.pattern !== "campus") || (k.pattern === "plots" && k.district !== "business" && k.district !== "shopping")) k.ground = "sand";
  const pools: [number, number, number][] = [];
  for (const l of d.lots) if (l.form === "villa" && l.seed < 0.5) { const x = l.x + (l.face ? 0 : l.w / 2 + 0.42), z = l.z + (l.face ? l.d / 2 + 0.42 : 0); if (d.shore(x, z) > 1 && !d.lots.some((o) => Math.abs(o.x - x) < o.w / 2 + 0.24 && Math.abs(o.z - z) < o.d / 2 + 0.24)) pools.push([x, z, l.face ? 0 : Math.PI / 2]); }
  keepOnly(d.props, (p) => !pools.some(([x, z]) => Math.abs(p.x - x) + Math.abs(p.z - z) < 0.55)); for (const [x, z, rot] of pools) at(d, "pool", x, z, rot, 0.6);
  sights(d); palmIsland(d); beaches(d); boats(d); desert(d);
  fillGaps(d, { green: ["palm", "bush", "palm", "tree"], paved: ["palm", "palm", "bench", "bush"], chance: 0.42 });
}

export const dubai: CitySpec = {
  city: "dubai", arenas: 3,
  seed: 7105,
  w: 120, h: 144,
  start: [-0.4, 1.4],
  grid: { x: [5.4, 6.8], z: [4.9, 5.9], street: 0.95, avenueEvery: 5, avenue: ROAD_W, crossEvery: 6, offset: [PALM.x, ROAD] },
  water: [
    { kind: "sea", poly: [...COAST.map(([x, z]) => g(x, z)), g(114, 150), g(-112, 150)], smooth: false },
    { kind: "river", pts: [g(-44, 36), g(-43, 26), g(-42, 15), g(-37.4, 5.5), g(-32, -5), g(-31.4, -16), g(-34, -26), g(-34, -36)], width: [6, 5.2, 4.6, 4.2, 4, 4, 4.4, 6] },
    { kind: "lake", at: g(-33, -36), rx: 5.2, ry: 4 },
    { kind: "river", pts: [g(37.4, 28), g(37.6, 20), g(41, 14.8), g(48, 14), g(57, 14), g(64, 14.8), g(67.6, 20), g(68, 30)], width: [3.4, 3.2, 3.8, 4, 4, 3.8, 3.2, 3.4] },
  ],
  islands: [
    { poly: palmOutline(), ground: "sand", smooth: false },
    ...CRESCENTS.map(([a, b]) => ({ poly: crescent(a, b), ground: "sand" as const, smooth: false })),
    ...ISLES.map(([x, z, rx, ry]) => ({ poly: ellipse(g(x, z), rx, ry, 0.6).filter((_, i) => i % 2 === 0), ground: "sand" as const, smooth: false })),
    { poly: ellipse(g(...SAIL), 3.7, 3.7), ground: "paving", smooth: false },
    { poly: ellipse(g(...WHEEL), 3.2, 3), ground: "paving", smooth: false },
  ],
  zones: [
    { district: "business", at: g(8, -3), r: 0.85, floors: [5, 11], mix: { towers: 9, perimeter: 2, plaza: 0.6, plots: 0.6 } },
    { district: "business", at: g(28, -3), r: 1, floors: [5, 10], mix: { towers: 9, perimeter: 2, plaza: 0.6, plots: 0.8 } },
    { district: "business", at: g(54, 1), r: 1.2, floors: [5, 10], mix: { towers: 9, perimeter: 2, plaza: 0.6, plots: 0.8 } },
    { district: "business", at: g(-22, -1), r: 0.62, floors: [4, 8], mix: { towers: 9, perimeter: 2, plaza: 0.6 } },
    { district: "shopping", at: g(8, 14), r: 0.75, floors: [2, 4], mix: { perimeter: 6, plaza: 0.9, plots: 1.6 } },
    { district: "shopping", at: g(-2, -23), r: 1.22, floors: [2, 5], mix: { perimeter: 5, mall: 0.8, plaza: 0.8, plots: 1.4 } },
    { district: "shopping", at: g(52, 21), r: 0.5, floors: [2, 4], mix: { perimeter: 5, plaza: 0.7 } },
    { district: "residential", at: g(29, 15), r: 0.62, floors: [1, 2], mix: { garden: 9 } },
    { district: "old_town", at: g(-54, 12), r: 1.15, floors: [1, 3], mix: { perimeter: 9, plaza: 0.6, plots: 0.5 } },
    { district: "old_town", at: g(-46, -14), r: 1, floors: [1, 3], mix: { perimeter: 9, plaza: 0.7, plots: 0.5 } },
    { district: "university", at: g(52, -22), r: 1.35, floors: [2, 3], mix: { campus: 2, perimeter: 4, plaza: 0.4, park: 0.5, plots: 3 } },
    { district: "residential", at: g(-78, -8), r: 1.1, floors: [1, 2], mix: { garden: 5, perimeter: 2, plaza: 0.3 } },
    { district: "residential", at: g(14, -33), r: 1, floors: [1, 2], mix: { garden: 8, park: 0.4, estate: 0.7, plots: 0.5 } },
    { district: "residential", at: g(-14, -36), r: 0.9, floors: [1, 2], mix: { garden: 8, perimeter: 1 } },
    { district: "residential", at: g(82, -12), r: 1.2, floors: [1, 2], mix: { garden: 8, estate: 0.7, park: 0.4, plots: 0.5 } },
    { district: "residential", at: g(84, 16), r: 1, floors: [1, 2], mix: { garden: 8, plaza: 0.3 } },
  ],
  parks: [
    { poly: [g(-14, -14), g(0, -14), g(0, 5.5), g(-14, 5.5)], smooth: false, fit: true, ground: "plaza", trees: 13, species: ["palm", "palm", "bush"], name: "Downtown", pond: { at: g(...LAKE), rx: 5.5, ry: 3.3, turn: 0 } },
    { poly: [g(19, -27), g(35, -27), g(35, -13), g(19, -13)], smooth: false, fit: true, trees: 76, species: ["palm", "palm", "tree", "bush", "flowers"], name: "Frame park", paths: [[g(16.4, -16.4), g(21, -17.4), g(28.8, -17.6), g(31.6, -14.4)]] },
    { poly: [g(-52, -60), g(-30, -56), g(0, -52), g(24, -53), g(26, -49), g(54, -46), g(54, -140), g(-52, -140)], smooth: false, fit: true, ground: "sand", trees: 3, species: ["bush", "palm", "bush"], name: "Desert" },
    { poly: [g(-29, -44), g(-42, -44), g(-42, -29), g(-26, -29), g(-26, -40)], smooth: false, fit: true, trees: 70, species: ["palm", "bush", "tree", "bush"], name: "Lagoon" },
    { poly: [g(-70, -14), g(-58, -14), g(-58, -26), g(-70, -26)], smooth: false, fit: true, trees: 84, species: ["palm", "palm", "tree", "bush"], name: "Oasis", pond: { at: g(-64, -20), rx: 2.6, ry: 1.6 } },
  ],
  areas: [
    ...([[-3.4, 33], [40, 64.6], [71, 90]] as const).map(([a, b]) => ({ poly: strip(a, b, 3.4), ground: "sand" as const, lift: 0.074, name: "Beach" })),
  ],
  boulevards: [
    { pts: [g(SAIL[0], 13.2), g(SAIL[0], 16.8)], width: 1.2, smooth: false }, { pts: [g(WHEEL[0], 24.4), g(WHEEL[0], 27.8)], width: 0.95, smooth: false },
    { pts: [g(PALM.x, 17), g(PALM.x, PALM.top - 0.8)], width: 1.2, smooth: false },
    ...([[-3, 32], [40, 64.6], [71, 90]] as const).map(([a, b]) => ({ pts: Array.from({ length: 13 }, (_, i) => { const x = a + ((b - a) * i) / 12; return g(x, coastAt(x) - 3.7); }), width: 0.8, kind: "promenade" as const, smooth: false })),
  ],
  bridges: [
    { a: g(-41.6, ROAD), b: g(-33.4, ROAD), width: ROAD_W, style: "flat", name: "Creek bridge" },
    { a: g(-36.4, -11.6), b: g(-28, -11.6), width: 1.2, style: "flat", snap: true },
    { a: g(-46.4, 17.4), b: g(-37.6, 17.4), width: 1.1, style: "stone", snap: true },
    { a: g(SAIL[0], 16.4), b: g(SAIL[0], 21.6), width: 1.3, style: "flat", name: "Causeway" },
    { a: g(WHEEL[0], 27.4), b: g(WHEEL[0], 33.4), width: 1.1, style: "flat" },
    { a: g(48, 11), b: g(48, 17), width: 1.1, style: "arch", snap: true }, { a: g(53, 11), b: g(53, 17), width: 1.1, style: "arch", snap: true },
  ],
  landmarks: [
    { id: "needle_tower", at: g(...NEEDLE), w: 7.4, d: 7.4, onWater: true, margin: 0 },
    { id: "sail_hotel", at: g(...SAIL), rot: Math.PI / 4 - 0.5, w: 6.6, d: 6.6, onWater: true, margin: -0.6 },
    { id: "golden_frame", at: g(...FRAME), rot: Math.PI / 4, w: 7, d: 5, onWater: true, margin: 0 },
  ],
  streetTree: "palm",
  boatLanes: [[g(-43, 44), g(-42.6, 24), g(-41.4, 14), g(-36.6, 4), g(-31.6, -6), g(-31, -18)], [g(-60, 44), g(-36, 50), g(-32, 64)], [g(90, 40), g(62, 40), g(44, 36), g(30, 34), g(12, 28), g(4, 34), g(8, 60)], [g(38, 32), g(37.6, 21), g(41, 14.4), g(52, 14), g(64, 14.6), g(67.6, 21), g(68, 34)], [g(80, 34), g(56, 47), g(36, 60)]],
  finish,
};
