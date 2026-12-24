import { inside, polyBox, segDist, smooth } from "../geom";
import type { CitySpec, Lot, PlanDraft, Road, Vec } from "../types";
import { along, at, bridgeGaps, freeSpots, greenGaps, keepOnly, put, rect } from "./dress";

/**
 * Paris: a calm carpet of cream blocks, all of one height. The river comes in from the right, splits around two islands,
 * bends in one generous curve and leaves on the left. Inside the bend stands the iron tower at its long lawn, with the
 * golden dome at the other end and the curved palace across the water. Above the river runs the great axis: glass pyramid,
 * palace garden, obelisk, tree-lined avenue, star square, and far away the only towers of the city around the open cube.
 * On top the white church on its hill, on the right a canal with a basin. Everything is written in world axes [x, z].
 */
const STAR = { x: -39.2, z: -14 }, TOWER = { x: -4.4, z: 23.4 }, HILL = { x: -23.9, z: -44.2 }, CUBE = { x: -73, z: -14 };
/** Middle of the river and its width. */
const RIVER: [number, number, number][] = [
  [88, -3, 5], [66, -2, 5], [53, 1, 6.4], [44, 1.5, 10.8], [34, 1.5, 11.6], [24, 1.5, 11.6], [14, 1.2, 8.6], [5, 0.7, 5.2], [-4, 2.6, 5], [-10.8, 8.8, 5],
  [-13.5, 18, 5], [-13.5, 30, 5], [-11.6, 42, 5], [-9.4, 55, 5.2], [-9.4, 84, 5.2],
];
/** A line beside the river: `side` 1 = right bank of the map (above), -1 = inside the bend. */
const bank = (side: 1 | -1, off: number): Vec[] => RIVER.map(([x, z, w], i) => {
  const a = RIVER[Math.max(0, i - 1)]!, b = RIVER[Math.min(RIVER.length - 1, i + 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = side * (w / 2 + off);
  return [x + ((b[1] - a[1]) / l) * -k, z + ((b[0] - a[0]) / l) * k];
});
const uvs = (pts: readonly Vec[]): Vec[] => pts.map(([x, z]) => at(x, z));
const ring = (x: number, z: number, r: number, n = 30): Vec[] => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * r, z + Math.sin((i / n) * Math.PI * 2) * r]);
const isle = (x0: number, x1: number, h: number): Vec[] => uvs([[x0, 1.5], [x0 + 1.4, 1.5 - h * 0.8], [x0 + 4, 1.5 - h], [x1 - 4, 1.5 - h], [x1 - 1.4, 1.5 - h * 0.8], [x1, 1.5], [x1 - 1.4, 1.5 + h * 0.8], [x1 - 4, 1.5 + h], [x0 + 4, 1.5 + h], [x0 + 1.4, 1.5 + h * 0.8]]);
const QUAY = 1.9;
/** Eight slanting avenues of the star; two more run along the streets, the axis has its own. */
const RAYS = [30, 60, 120, 150, 210, 240, 300, 330].map((g): [Vec, Vec] => {
  const a = (g * Math.PI) / 180, p = (r: number): Vec => [STAR.x + Math.cos(a) * r, STAR.z + Math.sin(a) * r];
  // They end in the first street behind the neighbourhood.
  const xs = [-61.8, -54, -23.9, -16.1], zs = [-36.1, -29, 1.5, 8.3];
  let r = 40;
  for (const x of xs) { const t = (x - STAR.x) / Math.cos(a); if (t > 16.5) r = Math.min(r, t); }
  for (const z of zs) { const t = (z - STAR.z) / Math.sin(a); if (t > 16.5) r = Math.min(r, t); }
  return [p(4.6), p(r)];
});

/** Keep only the parts of the straight streets that pass the test. */
function trim(d: PlanDraft, ok: (x: number, z: number, dx: number, dz: number) => boolean): void {
  const out: Road[] = [];
  for (const q of d.roads) {
    if ((q.kind !== "street" && q.kind !== "avenue") || q.pts.length !== 2) { out.push(q); continue; }
    const [a, b] = q.pts as [Vec, Vec], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
    let from = -1;
    for (let t = 0, step = 0.4; ; t = Math.min(l, t + step)) {
      // Far from the water nothing can change for a while.
      step = Math.abs(a[1] + 14) < 0.1 ? 0.4 : Math.max(0.4, d.shore(a[0] + dx * t, a[1] + dz * t) - 3.6);
      const good = ok(a[0] + dx * t, a[1] + dz * t, dx, dz), end = t >= l;
      if (good && from < 0) from = t;
      if ((!good || end) && from >= 0) { const e = good ? t : t - 0.4; if (e - from > 1.6) out.push({ ...q, pts: [[a[0] + dx * from, a[1] + dz * from], [a[0] + dx * e, a[1] + dz * e]] }); from = -1; }
      if (end) break;
    }
  }
  d.roads.length = 0; d.roads.push(...out);
}

/** Quick test: is a point closer to the line than `m`? */
const nearLine = (pts: readonly Vec[]) => {
  const segs = pts.slice(1).map((b, i) => { const a = pts[i]!; return { a, b, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, rx: Math.abs(a[0] - b[0]) / 2, rz: Math.abs(a[1] - b[1]) / 2 }; });
  return (x: number, z: number, m: number): boolean => { for (const s of segs) if (Math.abs(x - s.x) < s.rx + m && Math.abs(z - s.z) < s.rz + m && segDist(x, z, s.a, s.b).d < m) return true; return false; };
};
/** Quays, rings and slanting avenues: laid over the finished street grid (much faster than as boulevards of the spec). */
function curves(d: PlanDraft, quays: readonly Vec[][]): void {
  const lines: Road[] = [
    ...quays.map((pts): Road => ({ pts, width: 1.1, kind: "boulevard" })),
    { pts: ring(STAR.x, STAR.z, 4.75), width: 1.7, kind: "boulevard" }, { pts: ring(STAR.x, STAR.z, 11), width: 0.95, kind: "boulevard" },
    ...([-1, 1] as const).map((s): Road => ({ pts: [[STAR.x, STAR.z + s * 4.6], [STAR.x, STAR.z + s * 12.2]], width: 1.1, kind: "boulevard" })),
    ...RAYS.map((r): Road => ({ pts: r, width: 1.1, kind: "boulevard" })),
  ];
  const tests = lines.map((r) => ({ near: nearLine(r.pts), w: r.width / 2 }));
  const hit = (x: number, z: number, m: number) => tests.some((t) => t.near(x, z, t.w + m));
  keepOnly(d.lots, (l) => ![[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]].some(([i, k]) => hit(l.x + (i! * l.w) / 2, l.z + (k! * l.d) / 2, 0.45)));
  keepOnly(d.props, (p) => !hit(p.x, p.z, 0.05));
  const old = d.roads.filter((r) => r.kind === "boulevard").map((r) => ({ near: nearLine(r.pts), w: r.width / 2 }));
  const kept = d.areas.filter((a) => a.name !== "Star").map((a) => ({ a, q: polyBox(a.poly) }));
  for (const r of lines) for (const s of [1, -1]) along(r.pts, s * (r.width / 2 + 0.2), 1.6, (x, z) => {
    if (d.shore(x, z) > 0.3 && Math.abs(x - z) < 88 && Math.abs(x + z) < 108 && !hit(x, z, 0.1) && !old.some((t) => t.near(x, z, t.w + 0.1)) && !kept.some(({ a, q }) => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && inside(x, z, a.poly))
      && !d.lots.some((l) => Math.abs(l.x - x) < l.w / 2 + 0.08 && Math.abs(l.z - z) < l.d / 2 + 0.08)) put(d, "tree", x, z, 0, 0.62);
  });
  d.roads.push(...lines);
}

/** Does the line from p to q touch the block? */
const boxHit = (b: { x: number; z: number; w: number; d: number }, p: Vec, q: Vec): boolean => {
  const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.6);
  for (let i = 0; i <= n; i++) if (Math.abs(p[0] + ((q[0] - p[0]) * i) / n - b.x) < b.w / 2 && Math.abs(p[1] + ((q[1] - p[1]) * i) / n - b.z) < b.d / 2) return true;
  return false;
};

/** Houses in the corners that slanting avenues and the river left open: the city stays closed everywhere. */
function infill(d: PlanDraft): void {
  const S = 1.5, h = S / 2, curved = d.roads.filter((r) => r.kind === "boulevard").map((r) => ({ near: nearLine(r.pts), w: r.width / 2 }));
  const boxes = d.areas.map((a) => ({ a, q: polyBox(a.poly) }));
  let n = 0;
  for (const b of d.blocks) {
    if (b.pattern === "plaza" || b.pattern === "park" || b.pattern === "campus" || b.x < -52) continue;
    const lots = d.lots.filter((l) => Math.abs(l.x - b.x) < b.w / 2 && Math.abs(l.z - b.z) < b.d / 2);
    if (lots.reduce((a, l) => a + l.w * l.d, 0) > b.w * b.d * 0.5) continue;
    const reach = Math.max(b.w, b.d) / 2 + 2, roads = curved.filter((r) => r.near(b.x, b.z, reach * 1.5));
    const areas = boxes.filter(({ q }) => q.x0 < b.x + b.w / 2 && q.x1 > b.x - b.w / 2 && q.z0 < b.z + b.d / 2 && q.z1 > b.z - b.d / 2);
    const x1 = b.x + b.w / 2 - 0.32 - h, x0 = b.x - b.w / 2 + 0.32 + h, z1 = b.z + b.d / 2 - 0.32 - h, z0 = b.z - b.d / 2 + 0.32 + h;
    for (let z = z1; z >= z0 - 0.01; z -= 0.5) for (let x = x1; x >= x0 - 0.01; x -= 0.5) {
      if (z < z1 - 0.1 && z > z0 + 0.3 && x > x0 + 0.3 && x < x1 - 0.1 && !roads.some((r) => r.near(x, z, r.w + 2.2))) continue; // keep the yards
      if (lots.some((l) => Math.abs(l.x - x) < l.w / 2 + h - 0.01 && Math.abs(l.z - z) < l.d / 2 + h - 0.01)) continue;
      const pts = [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]): Vec => [x + i! * h, z + k! * h]);
      if (roads.some((r) => pts.some(([u, v]) => r.near(u, v, r.w + 0.5))) || areas.some(({ a }) => pts.some(([u, v]) => inside(u, v, a.poly))) || pts.some(([u, v]) => d.shore(u, v) < QUAY + 1)) continue;
      if (d.bridges.some((g) => segDist(x, z, g.a, g.b).d < g.width / 2 + 1.2) || d.landmarks.some((l) => Math.hypot(l.x - x, l.z - z) < l.w)) continue;
      const lot: Lot = { id: `fill.${n++}`, x, z, w: S - 0.02, d: S - 0.02, face: 0, district: b.district, size: "s", form: "row", floors: 5, seed: d.rand.next(), prime: 0.4, corner: true, play: false };
      lots.push(lot); d.lots.push(lot);
    }
  }
}

function finish(d: PlanDraft): void {
  const quays = ([1, -1] as const).map((s) => smooth(bank(s, QUAY), false, 5));
  const tests = quays.map(nearLine), nearQuay = (x: number, z: number) => tests.some((t) => t(x, z, 1.35));
  curves(d, quays);
  trim(d, (x, z, dx, dz) => {
    if (d.shore(x, z) < QUAY - 0.1) return false; // streets end at the quay road
    if (d.shore(x, z) < 3.5 && nearQuay(x, z) && (nearQuay(x + dx * 2.6, z + dz * 2.6) || nearQuay(x - dx * 2.6, z - dz * 2.6))) return false;
    return !(Math.abs(z + 14) < 0.1 && x < -9 && x > -72); // the great avenue replaces the street under it
  });
  // A little park that a slanting road or a quay runs through becomes an ordinary block again.
  const wide = d.roads.filter((q) => q.kind === "boulevard");
  for (const b of d.blocks) {
    if (b.pattern !== "park" || !wide.some((q) => q.pts.some((p, i) => i > 0 && boxHit(b, q.pts[i - 1]!, p)))) continue;
    const at0 = (x: number, z: number) => Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2;
    keepOnly(d.areas, (a) => !(a.lift === 0.09 && !a.name && a.poly.every(([x, z]) => at0(x, z))));
    keepOnly(d.roads, (q) => !(q.kind === "path" && q.pts.every(([x, z]) => at0(x, z))));
    keepOnly(d.props, (q) => !at0(q.x, q.z) || d.areas.some((a) => a.name && inside(q.x, q.z, a.poly))); b.pattern = "perimeter"; b.ground = "paving";
  }
  // Bridges: from quay to quay, or in two steps by way of an island.
  const span = (vertical: boolean, line: number, guess: number, e0 = QUAY, e1 = QUAY, width = 1.45) => {
    const wet = (t: number) => (vertical ? d.shore(line, t) : d.shore(t, line)) < 0;
    let a = guess, b = guess;
    while (wet(a - 0.1)) a -= 0.1;
    while (wet(b + 0.1)) b += 0.1;
    a -= e0; b += e1;
    d.bridges.push({ a: vertical ? [line, a] : [a, line], b: vertical ? [line, b] : [b, line], width, style: "stone" });
  };
  for (const x of [-1, 7.2, 53.0]) span(true, x, 1);
  for (const z of [15.5, 23.4, 30.4, 37.8, 53.1]) span(false, z, z > 45 ? -9.5 : -12.6);
  for (const x of [22.7, 30.1, 38.4]) { span(true, x, -2.9, QUAY, 0.9); span(true, x, 5.9, 0.9, QUAY); d.roads.push({ pts: [[x, -0.7], [x, 3.7]], width: 0.95, kind: "street" }); }
  span(false, 1.5, 34.7, 0.9, 0.9, 1);
  bridgeGaps(d, 7.4);

  // Houses on the islands, in two rows around a lane.
  let n = 0;
  const house = (x: number, z: number, w: number, dd: number, face: 0 | 2, corner: boolean) => d.lots.push({ id: `isle.${n++}`, x, z, w, d: dd, face, district: "old_town", size: "s", form: "row", floors: 4, seed: d.rand.next(), prime: 0.6, corner, play: false });
  for (const [x0, x1] of [[16.9, 21.9], [38.95, 43.4]] as const) for (const [z, f] of [[0.35, 2], [2.65, 0]] as const) { const k = 3, w = (x1 - x0) / k; for (let i = 0; i < k; i++) house(x0 + (i + 0.5) * w, z, w - 0.03, 1.7, f, i === 0 || i === k - 1); }
  for (const [x, z] of [[32.6, 1.6], [32, 0.2], [32, 2.9], [37.2, 0.6], [37.2, 2.5], [44.3, 1.5], [16.3, 1.5], [31.2, -0.5], [31.2, 3.6], [23.4, -0.7], [23.4, 3.7]] as const) put(d, "tree", x, z, 0, 0.7);
  for (const z of [0.4, 2.6]) put(d, "lamp", 31.1, z);

  // The star: twelve curved blocks between the avenues, a ring of trees behind them.
  for (let i = 0; i < 12; i++) put(d, "x_star_block", STAR.x, STAR.z, -((i + 0.5) / 12) * Math.PI * 2, i === 0 || i === 11 || i === 5 || i === 6 ? 1 : 2);
  for (let i = 0; i < 24; i++) { const a = ((i + 0.5) / 24) * Math.PI * 2; put(d, i % 2 ? "tree" : "lamp", STAR.x + Math.cos(a) * 3.45, STAR.z + Math.sin(a) * 3.45, 0, i % 2 ? 0.6 : 1); }
  d.areas.push({ poly: ring(STAR.x, STAR.z, 3.7).slice(1), ground: "cobble", lift: 0.096 });

  // The avenue: a second row of trees on both sides, and the square with the obelisk.
  put(d, "x_obelisk", -12.6, -14);
  for (const s of [-1, 1]) { put(d, "fountain", -12.6, -14 + s * 3.6, 0, 1.15); for (let i = 0; i < 4; i++) put(d, "lamp", -15 + i * 1.6, -14 + s * 1.9); }
  // Palaces and churches. The land for them is kept free in the spec.
  put(d, "x_louvre", 15, -14.4);
  put(d, "x_opera", -5, -33);
  put(d, "x_gold_dome", 26.6, 22.6);
  put(d, "x_pantheon", 34.3, 11.8);
  keepOnly(d.props, (p) => !(p.x > -24 && p.x < -18.4 && p.z > 21.7 && p.z < 25.1)); // the long pool
  put(d, "x_chaillot", -26.4, 23.4, Math.PI / 2);
  keepOnly(d.props, (p) => Math.hypot(p.x - HILL.x, p.z - HILL.z) > 6.4);
  put(d, "x_hill_church", HILL.x, HILL.z);
  put(d, "x_garden_palace", 37.9, 25.6);
  put(d, "x_cube", CUBE.x, CUBE.z, Math.PI / 2);
  put(d, "x_cliff", 3.4, -57.8);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { put(d, "flowers", 1.6 + i * 5, 23.4 + s * 2.6, 0, 1.4); put(d, "bench", 3.6 + i * 5, 23.4 + s * 3.7, s > 0 ? Math.PI : 0); }

  // Lamps along the park paths.
  for (const q of d.roads) if (q.kind === "path") along(q.pts, 0.42, 3.4, (x, z) => { if (d.shore(x, z) > 0.3) put(d, "lamp", x, z); });
  // The quays: bookstalls, advertising columns, tour boats.
  along(quays[1]!, 1.25, 2.3, (x, z, dir, k) => { if (k % 5 < 3 && d.shore(x, z) > 0.25 && !d.bridges.some((b) => segDist(x, z, b.a, b.b).d < 1.5)) put(d, "x_books", x, z, dir + Math.PI / 2); });
  for (const [x, z, r] of [[-11.9, 26.8, 0], [-11.9, 20.2, 0], [-15.2, 34.2, 0.1], [10.6, 2.8, 1.45], [2.4, -0.3, 1.6], [48.4, -1.6, 1.5]] as const) put(d, "x_tourboat", x, z, r);
  for (const [x, z] of [[42.9, -19], [41, -23.6], [43, -25.4]] as const) put(d, "x_barge", x, z);

  infill(d);
  keepOnly(d.props, (p) => p.kind.startsWith("x_") || !d.lots.some((l) => l.play === false && Math.abs(l.x - p.x) < l.w / 2 + 0.08 && Math.abs(l.z - p.z) < l.d / 2 + 0.08));
  // Round corner towers on the blocks: those plots stay as they are.
  for (const b of d.blocks) {
    if (b.pattern !== "perimeter" || d.rand.chance(0.45)) continue;
    const l = d.lots.find((q) => q.face === 0 && q.corner && q.form === "row" && Math.abs(q.x + q.w / 2 - (b.x + b.w / 2 - 0.32)) < 0.08 && Math.abs(q.z + q.d / 2 - (b.z + b.d / 2 - 0.32)) < 0.08);
    if (!l) continue;
    l.play = false; put(d, "x_corner", l.x + l.w / 2 - 0.3, l.z + l.d / 2 - 0.3, 0, l.floors);
  }
  // Trim the skyline: even everywhere, and the tall ones only in the far quarter.
  for (const l of d.lots) {
    if (l.form === "tower" && l.x > -54) { l.form = "block"; l.floors = 5; }
    if (l.form === "tower" && l.seed > 0.6) l.floors += Math.round(l.seed * 9);
    if (l.form === "hall" && l.district !== "business" && l.seed < 0.85) { l.form = "block"; l.floors = 5; }
    if (l.form === "block" && l.x > -54) { l.floors = Math.max(5, Math.min(6, l.floors)); l.form = "row"; l.corner = true; }
  }
  // Long curves in short pieces: the tests for free ground are much quicker that way.
  const open = d.blocks.filter((b) => d.lots.reduce((n, l) => (Math.abs(l.x - b.x) < b.w / 2 && Math.abs(l.z - b.z) < b.d / 2 ? n + l.w * l.d : n), 0) < b.w * b.d * 0.52);
  const view: PlanDraft = { ...d, blocks: open, roads: d.roads.flatMap((r) => (r.kind === "boulevard" && r.pts.length > 5 ? Array.from({ length: Math.ceil((r.pts.length - 1) / 4) }, (_, i): Road => ({ ...r, pts: r.pts.slice(i * 4, i * 4 + 5) })) : [r])) };
  greenGaps(view, ["tree", "tree", "tree2"], 0.42);
  // Advertising columns and newspaper kiosks on the wide pavements.
  const free = freeSpots(view);
  for (const b of d.blocks) if (d.rand.chance(0.3)) { const x = b.x + b.w / 2 - 0.1, z = b.z + b.d / 2 - 0.1; if (free(x - 0.35, z - 0.0, -0.2)) put(d, "x_column", x - 0.12, z - 0.12); }
}

export const paris: CitySpec = {
  city: "paris",
  seed: 7106,
  w: 114, h: 142,
  start: [-16.5, 9.5],
  grid: { x: [6, 7.2], z: [5.8, 7], street: 0.9, avenueEvery: 4, avenue: 1.6, offset: [-1, -14] },
  water: [
    { kind: "river", pts: uvs(RIVER.map(([x, z]): Vec => [x, z])), width: RIVER.map((p) => p[2]) },
    { kind: "river", pts: uvs([[42, 0], [42, -30], [42, -70]]), width: 2.2 },
    { kind: "sea", poly: rect(39.5, -27.4, 44.5, -16), smooth: false },
  ],
  islands: [
    { poly: isle(15.4, 33.8, 2.85), ground: "plaza", build: false },
    { poly: isle(35.6, 45.2, 2.6), ground: "plaza", build: false },
  ],
  zones: [
    { district: "old_town", at: at(28, -16), r: 1.35, floors: [5, 5.3], mix: { perimeter: 10, plaza: 0.6 } },
    { district: "old_town", at: at(12, 16), r: 1.05, floors: [5, 5.3], mix: { perimeter: 10, plaza: 0.5 } },
    { district: "shopping", at: at(-6, -30), r: 1.15, floors: [5, 5.4], mix: { perimeter: 9, mall: 0.6, plaza: 0.4 } },
    { district: "shopping", at: at(6, 38), r: 1, floors: [5, 5.4], mix: { perimeter: 9, mall: 0.5, plaza: 0.5 } },
    { district: "business", at: [-42, -60], r: 1.05, floors: [9, 24], mix: { towers: 8, plaza: 0.7 } },
    { district: "business", at: at(-24, -27), r: 0.75, floors: [5, 5.6], mix: { perimeter: 7, plots: 1.5, plaza: 0.4 } },
    { district: "university", at: at(47, 17), r: 1.45, floors: [5, 5.3], mix: { perimeter: 8, campus: 1.4, park: 0.4 } },
    { district: "residential", at: at(24, 50), r: 1.4, floors: [5, 5.2], mix: { perimeter: 10, park: 0.7 } },
    { district: "residential", at: at(-28, 6), r: 1.1, floors: [5, 5.3], mix: { perimeter: 10, park: 0.4 } },
    { district: "residential", at: at(14, -46), r: 1.2, floors: [5, 5.2], mix: { perimeter: 10, park: 0.6 } },
    { district: "residential", at: at(-28, 42), r: 0.9, floors: [5, 5.2], mix: { perimeter: 9, park: 0.7 } },
    { district: "residential", at: at(56, 44), r: 1, floors: [4.8, 5.2], mix: { perimeter: 9, park: 0.8 } },
    { district: "residential", at: at(62, -14), r: 0.9, floors: [4.8, 5.2], mix: { perimeter: 9, park: 0.8 } },
  ],
  parks: [
    // The long lawn of the tower, up to the golden dome.
    { at: at(6.8, 23), w: 31, d: 14, ground: "grass", trees: 74, species: ["tree", "tree", "tree2"], name: "Tower lawn",
      paths: [[at(-0.6, 21.1), at(10, 21.1), at(22.2, 21.1)], [at(-0.6, 25.7), at(10, 25.7), at(22.2, 25.7)], [at(7.2, 16.3), at(7.2, 30)], [at(14.6, 16.3), at(14.6, 30)]] },
    // The palace garden with its round ponds.
    { at: at(-1, -14), w: 16.3, d: 15.2, ground: "grass", trees: 120, species: ["tree", "tree2"], name: "Palace garden",
      paths: [[at(-9, -14), at(-1, -14), at(7, -14)], [at(-1, -20.7), at(-1, -14), at(-1, -7)], [at(-8.6, -20.4), at(-1, -14), at(6.6, -7.4)], [at(-8.6, -7.4), at(-1, -14), at(6.6, -20.4)]], pond: { at: at(-1, -14), rx: 1.7, ry: 1.7 }, extras: [{ kind: "x_jet", at: at(-1, -14) }] },
    // The hill: stairs and lawns below the white church.
    { fit: true, poly: rect(-30, -50, -17, -30), smooth: false, trees: 95, species: ["tree", "tree2", "tree"], name: "The hill", paths: [[at(-23.9, -29.4), at(-23.9, -37)], [at(-30.8, -33), at(-23.9, -34.5), at(-16.6, -33)]] },
    // The garden with the eight-sided pond.
    { fit: true, poly: rect(31, 24, 45, 37), smooth: false, trees: 110, species: ["tree", "tree", "tree2"], name: "Left bank garden", paths: [[at(37.9, 26.5), at(37.9, 30.6), at(37.9, 37.2)], [at(30.9, 30.6), at(37.9, 30.6), at(45, 30.6)], [at(31.4, 37), at(37.9, 30.6), at(44.6, 37)]], pond: { at: at(37.9, 30.6), rx: 1.8, ry: 1.8 }, extras: [{ kind: "x_jet", at: at(37.9, 30.6) }] },
    // Gardens of the curved palace, down to the water.
    { poly: rect(-23.4, 17, -19.3, 29.8), smooth: false, trees: 60, species: ["tree", "tree2"], name: "Fountain garden", paths: [[at(-23.3, 20.6), at(-19.4, 20.6)], [at(-23.3, 26.2), at(-19.4, 26.2)]] },
    // Woods in the west with a long lake, a rocky park in the north east.
    { fit: true, poly: [[-62, -22], [-44, -22], [-37, -8], [-37, 12], [-42, 22], [-62, 24]], trees: 125, species: ["tree", "tree2", "tree", "pine"], ground: "forest", paths: [[[-60, -14], [-46, -8], [-39, 4]], [[-40, -14], [-44, 2], [-52, 14], [-58, 18]]], pond: { at: [-49, 3], rx: 2.6, ry: 6.4, turn: 0.3 } },
    { fit: true, poly: rect(-8, -64, 14, -51), smooth: false, trees: 105, species: ["tree", "tree2", "pine"], name: "Rock park", paths: [[at(-8.4, -52.4), at(-1, -53.2), at(8, -52.2), at(14, -56)], [at(-7, -63), at(-3, -57), at(-1, -53.2)]], pond: { at: at(3.4, -57.8), rx: 4.4, ry: 3 } },
    { fit: true, poly: rect(47, 54, 68, 70), smooth: false, trees: 105, species: ["tree", "tree2", "pine"], paths: [[at(46, 60.6), at(56, 60), at(68, 62)], [at(53, 54), at(55, 62), at(53, 70)]], pond: { at: at(60, 57), rx: 3, ry: 2 } },
    { fit: true, poly: rect(16, 62, 30, 76), smooth: false, trees: 115, species: ["tree", "tree2"], paths: [[at(15, 68), at(30, 68)], [at(22.7, 61), at(22.7, 76)]] },
    { fit: true, poly: rect(60, -28, 76, -12), smooth: false, trees: 105, species: ["tree", "tree2", "pine"], paths: [[at(60, -20), at(76, -20)]] },
  ],
  areas: [
    { poly: uvs(ring(STAR.x, STAR.z, 11.85, 20).slice(1)), ground: "paving", lift: 0.055, name: "Star" },
    { poly: rect(-15.7, -20.6, -9.6, -7.4), ground: "plaza", lift: 0.085, name: "Obelisk square" },
    { poly: rect(8, -20.9, 22.1, -6.9), ground: "plaza", lift: 0.085, name: "Palace court" },
    { poly: rect(-8.6, -35.6, -1.9, -29.5), ground: "plaza", lift: 0.085, name: "Opera square" },
    { poly: rect(23.2, 16.4, 29.2, 29.9), ground: "plaza", lift: 0.085, name: "Dome court" },
    { poly: rect(31, 8.9, 37.9, 15), ground: "plaza", lift: 0.085 },
    { poly: rect(-30.3, 16.4, -23.4, 29.9), ground: "plaza", lift: 0.085 },
    { poly: rect(-78, -20.8, -69.6, -7.2), ground: "plaza", lift: 0.085 },
  ],
  boulevards: [
    { pts: uvs([[-15.7, -14], [-34.6, -14]]), width: 2.7, smooth: false },
    { pts: uvs([[-43.8, -14], [-69.6, -14]]), width: 2.1, smooth: false },
  ],
  landmarks: [
    { id: "iron_tower", at: at(TOWER.x, TOWER.z), w: 7, d: 7, ground: "grass", margin: 0.4 },
    { id: "star_arch", at: at(STAR.x, STAR.z), rot: Math.PI / 2, w: 4.2, d: 2.4, ground: "cobble", margin: 0.1 },
    { id: "cathedral", at: at(26.35, 1.5), rot: Math.PI / 2, w: 4, d: 6.2, ground: "plaza", margin: 0.05 },
  ],
  streetTree: "tree",
  boatLanes: [uvs(RIVER.slice(6).map(([x, z]): Vec => [x, z])), uvs([[62, -1.6], [51, 1.4], [46.6, 5], [40, 6], [28, 6], [17, 5], [9, 1.6]])],
  finish,
};
