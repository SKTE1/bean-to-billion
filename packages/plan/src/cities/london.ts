import { lineDist, polyBox, segDist, smooth, toXZ } from "../geom";
import type { CitySpec, PlanDraft, PropKind, Vec } from "../types";
import { along, at, bridgeGaps, clear, freeSpots, greenGaps, keepOnly, put, rect, spot, square, take } from "./dress";

/**
 * London: the map is turned so that north points to the upper right. The river swings through it in a big S: past the
 * parliament (its long front looks over the water), along the City with the cathedral and the glass towers, under the
 * bascule bridge and around the docks. Big parks at the left and the top, a canal behind them, terraces with garden
 * squares in between, and one curved shopping street from the northern park down to the square with the column.
 */

/** The river: middle and width, upstream to downstream. */
const RIVER: [x: number, z: number, width: number][] = [
  [-66, 36, 9], [-46, 41, 9.4], [-27, 46, 9.6], [-13, 48, 9.6], [-2, 44, 9], [1.6, 34, 8], [1.6, 21, 8], [4, 11, 8.6], [12, 4.6, 9.4],
  [25, 3.6, 10], [38, 4.6, 10.4], [48, 9, 11], [56, 15.5, 11], [63.5, 12.5, 11], [67, 2, 11], [69, -12, 11], [75, -34, 11],
];
const CANAL: Vec[] = [at(-55, -17), at(-46, -21), at(-40.5, -31), at(-37, -44), at(-27, -50), at(-14, -48.5), at(-3, -41), at(9, -37.5), at(23, -38), at(36, -33), at(45, -25), at(49, -18)];
/** The curved shopping street. */
const CURVE: Vec[] = [at(-21.5, -23), at(-21, -16.5), at(-18.6, -10), at(-13.6, -5.2), at(-8.2, -2.2), at(-6, 3.6)];
const river = (off: number): Vec[] => RIVER.map(([x, z], i) => { const a = RIVER[Math.max(0, i - 1)]!, b = RIVER[Math.min(RIVER.length - 1, i + 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]); return at(x - ((b[1] - a[1]) / l) * off, z + ((b[0] - a[0]) / l) * off); });

function finish(d: PlanDraft): void {
  const r = d.rand;
  // Buildings of their own on squares.
  const on = (kind: PropKind, name: string, rot = 0, s = 1, dx = 0, dz = 0) => { const q = spot(d, name); put(d, kind, q.x + dx, q.z + dz, rot, s); return q; };
  on("x_cathedral", "Cathedral"); on("x_castle", "Castle"); on("x_palace", "Palace", Math.PI / 2, 1, -0.6);
  on("x_power", "Power station"); on("x_gallery", "Gallery"); on("x_museum", "Museum"); on("x_station", "Station"); on("x_hall", "Hall"); on("x_oval", "Oval"); on("x_dome", "Dome");
  const sq = on("x_column", "Column");
  for (const s of [-1, 1]) put(d, "fountain", sq.x + s * sq.w * 0.3, sq.z + sq.d * 0.24, 0, 0.8);
  // Glass towers in odd shapes: the City, the point across the river, the docks.
  const tower = (kind: PropKind, x: number, z: number, s = 1) => { clear(d, x, z, 1.5 * s); put(d, kind, x, z, 0, s); };
  tower("x_gherkin", 25.4, -9.4); tower("x_wedge", 28.2, -13.6); tower("x_walkie", 25.2, -16.6); tower("x_lift", 28.2, -20.8); tower("x_slab", 25.2, -23.6, 0.9); tower("x_shard", 34.2, 13.2);
  tower("x_slab", 46.9, -13.9, 0.95); tower("x_canary", 50, -13.9); tower("x_slab", 54.2, -13.9, 0.95); tower("x_slab", 57.8, -13.9, 0.95); tower("x_slab", 47, -22.8, 0.9); tower("x_slab", 54.4, -22.8, 0.9); tower("x_slab", 54.3, -0.9, 0.85); tower("x_slab", 57.9, -0.6, 0.85);

  // Curved terraces on both sides of the shopping street, with gaps where streets cross.
  const curve = smooth(CURVE, false, 5).map(toXZ), street = d.roads.filter((q) => q.kind === "street" || q.kind === "avenue");
  const box = polyBox(curve);
  keepOnly(d.lots, (l) => { if (l.x < box.x0 - 6 || l.x > box.x1 + 6 || l.z < box.z0 - 6 || l.z > box.z1 + 6) return true; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]] as const) if (lineDist(l.x + (a * l.w) / 2, l.z + (b * l.d) / 2, curve) < 2.75) return false; return true; });
  for (const side of [-1, 1]) along(curve, side * 1.95, 1.42, (x, z, dir) => {
    if (street.some((q) => segDist(x, z, q.pts[0]!, q.pts[1]!).d < q.width / 2 + 0.72)) return;
    clear(d, x, z, 0.72); put(d, "x_terrace", x, z, dir + (side > 0 ? Math.PI / 2 : -Math.PI / 2));
  });
  const lights = take(d, -11.4, -6.6, 1.2); put(d, "x_lights", lights.x, lights.z, 0, Math.min(1.5, Math.min(lights.w, lights.d) / 1.7));

  bridgeGaps(d, 5);
  // Both banks: plane trees, lamps and benches.
  const line = smooth(RIVER.map(([x, z]) => [x, z] as Vec), false, 10), free = freeSpots(d);
  for (const side of [-1, 1]) for (let k = 0; k < 2; k++) along(line, side * 4, 0.7, (x, z, dir, i) => {
    if (i % (k ? 6 : 2)) return;
    // Slide outwards until the point lies on the quay.
    const nx = -Math.cos(dir) * side, nz = Math.sin(dir) * side;
    for (let t = 0; t < 3; t += 0.2) { const px = x + nx * t, pz = z + nz * t, s = d.shore(px, pz); if (s < 0.5) continue; if (s < 0.8 && free(px, pz, 0.12)) put(d, k ? "lamp" : "tree", px, pz, k ? dir + (side > 0 ? Math.PI / 2 : -Math.PI / 2) : 0, k ? 1 : r.range(0.55, 0.7)); break; }
  });
  greenGaps(d, ["tree", "tree", "tree2"], 0.5);

  // Boats on the canal, and what stands on London's street corners.
  along(smooth(CANAL, false).map(toXZ), 0.35, 5.6, (x, z, dir) => { if (d.shore(x, z) < -0.25 && !d.bridges.some((g) => segDist(x, z, g.a, g.b).d < 1.6)) put(d, "x_narrowboat", x, z, dir); });
  let n = 0;
  for (const l of d.lots) if (l.corner && l.face === 0 && r.chance(0.2)) put(d, n++ % 3 ? "x_phone" : "x_post", l.x + (l.w / 2 - 0.12), l.z + l.d / 2 + 0.2);
  // Embankment boats and the grey museum ship.
  put(d, "x_warship", 31, 6.6, Math.PI / 2 - 0.1); put(d, "x_clipper", 20, 2.4, Math.PI / 2 + 0.05); put(d, "x_clipper", 2.4, 28.5, Math.PI); put(d, "x_clipper", 57, 15, 1.9); put(d, "x_clipper", -30, 46.4, 1.3);
  put(d, "x_footbridge", 14.6, 4.3);
}

export const london: CitySpec = {
  city: "london",
  seed: 7108,
  w: 124, h: 142,
  start: at(-4.2, 15.6),
  // The first line of each direction runs exactly onto the bascule bridge and past the clock tower.
  grid: { x: [5.2, 7.8], z: [4.8, 6.8], street: 0.95, avenueEvery: 4, avenue: 1.6, offset: [38, 22.5] },
  water: [
    { kind: "river", pts: RIVER.map(([x, z]) => at(x, z)), width: RIVER.map((p) => p[2]) },
    { kind: "river", pts: CANAL, width: 1.75 },
    { kind: "lake", at: at(-56.5, -16.4), rx: 2.6, ry: 1.9 },
    // The bent lake in the big park and the boating lake in the northern one.
    { kind: "river", pts: [at(-51, -1.4), at(-46.6, -1), at(-43.6, 1.6), at(-39.4, 4.3), at(-32.8, 3.9)], width: [1.1, 2.2, 3.4, 3, 1.7] },
    { kind: "river", pts: [at(-35, -40), at(-33.4, -36), at(-34, -32), at(-30.4, -30.6)], width: [1.2, 2.6, 2.4, 1.4] },
    { kind: "river", pts: [at(-20.5, 18.6), at(-16, 17.8), at(-12, 19)], width: [1.2, 1.9, 1.3] },
    // Docks.
    { kind: "sea", poly: rect(46.5, -20, 60, -16.8), smooth: false }, { kind: "sea", poly: rect(47, -7.4, 58.5, -4.2), smooth: false },
    { kind: "sea", poly: rect(59, -19.2, 66, -17.6), smooth: false }, { kind: "sea", poly: rect(48.6, -5, 50.4, 6), smooth: false },
  ],
  zones: [
    { district: "old_town", at: at(-5, 6), r: 1.2, floors: [3, 5], mix: { perimeter: 8, plaza: 0.5, park: 0.5, plots: 1 } },
    { district: "old_town", at: at(17, 21), r: 0.85, floors: [2, 4], mix: { perimeter: 8, plaza: 0.5, park: 0.6, plots: 1, rows: 0.6 } },
    { district: "shopping", at: at(-21, -13), r: 1.1, floors: [4, 6], mix: { perimeter: 7, park: 0.8, mall: 1, plots: 1 } },
    { district: "business", at: at(27, -13), r: 1.42, floors: [4, 12], mix: { towers: 2.8, perimeter: 5, plaza: 0.2, plots: 1.6 } },
    { district: "business", at: at(54, -12), r: 0.72, floors: [8, 17], mix: { towers: 8, plaza: 0.7, plots: 0.6 } },
    { district: "university", at: at(6, -24), r: 1.05, floors: [3, 5], mix: { perimeter: 6, campus: 1.6, park: 1.5, plots: 1 } },
    { district: "residential", at: at(-48, 25), r: 1.1, floors: [3, 4], mix: { perimeter: 6, garden: 1, park: 1, plots: 0.8 } },
    { district: "residential", at: at(-8, -62), r: 1.1, floors: [2, 4], mix: { perimeter: 4, garden: 3, park: 0.8, plots: 0.8 } },
    { district: "residential", at: at(33, -48), r: 1.15, floors: [2, 4], mix: { perimeter: 5, garden: 2.4, park: 0.9, plots: 0.8, estate: 0.5 } },
    { district: "residential", at: at(14, 48), r: 1.15, floors: [2, 3], mix: { perimeter: 4, garden: 3.4, park: 0.7, plots: 0.8, estate: 0.5 } },
    { district: "residential", at: at(74, 14), r: 1.1, floors: [2, 4], mix: { perimeter: 5, garden: 2, park: 0.8, plots: 0.8 } },
  ],
  parks: [
    // Paths end at the streets around the park.
    { at: at(-42, 1), w: 31, d: 17, trees: 62, species: ["tree", "tree2", "tree"], name: "Big park", paths: [[at(-53.6, 7), at(-49, 5.6), at(-43, 7.6), at(-36, 8), at(-30, 5.6), at(-23.7, 3.4)], [at(-53.6, 1.6), at(-49.6, 2.6), at(-46, 6), at(-43.4, 9.2)], [at(-40, -3.1), at(-37, -1), at(-33, 1.2), at(-27, 0.4), at(-23.7, -0.6)], [at(-30, -3.1), at(-31, 1), at(-29.4, 6), at(-28, 9.2)]],
      extras: [{ kind: "boat", at: at(-42, 3), rot: 1 }, { kind: "boat", at: at(-39, 4.4), rot: 2.2 }, { kind: "boat", at: at(-45.4, 1), rot: 0.3 }, { kind: "x_bandstand", at: at(-33.4, -1.7) }] },
    { at: at(-27, -36), w: 21, d: 22, trees: 60, species: ["tree", "tree2", "tree"], name: "North park", paths: [[at(-37.9, -28.4), at(-29, -28), at(-22, -34), at(-16.2, -41)], [at(-25.6, -45.9), at(-26, -41), at(-26, -38.2)], [at(-25.2, -34), at(-23.4, -31), at(-22, -26.2)],
      Array.from({ length: 13 }, (_, i) => at(-26 + Math.cos((i / 6) * Math.PI) * 2.2, -36 + Math.sin((i / 6) * Math.PI) * 2.2))],
      extras: [{ kind: "x_bandstand", at: at(-26, -36) }, { kind: "boat", at: at(-33.6, -34), rot: 0.4 }, { kind: "hill", at: at(-33, -44), s: 0.42 }] },
    { at: at(-15.5, 18.6), w: 11, d: 6, trees: 34, name: "Palace park", paths: [[at(-22.1, 20.7), at(-15.5, 20.9), at(-9, 20.4)]] },
    { at: at(-19, 58.5), w: 13, d: 9, trees: 44, name: "River park", paths: [[at(-22.1, 62.8), at(-19, 62.2), at(-16.2, 63)]], pond: { at: at(-19.2, 59.6), rx: 1.8, ry: 1 } },
    { at: at(37, 43), w: 20, d: 15, trees: 46, name: "South park", paths: [[at(30.8, 41), at(35, 41.4), at(44.3, 38.6)], [at(39.4, 49.7), at(38.8, 44), at(39, 37)]], extras: [{ kind: "hill", at: at(35, 45.4), s: 0.7 }, { kind: "x_observatory", at: at(35, 45.4), s: 0.7 }] },
    { at: at(31, -52), w: 15, d: 13, trees: 46, name: "East park", paths: [[at(23.7, -50.4), at(31, -51.4), at(37.2, -49.4)]], pond: { at: at(32, -55), rx: 2.6, ry: 1.3 } },
    { at: at(-13, -78), w: 24, d: 13, trees: 60, ground: "forest", name: "Heath", paths: [[at(-22.1, -76.2), at(-13, -76.8), at(-2.3, -75.6)]], pond: { at: at(-10, -79), rx: 2.4, ry: 0.9, turn: 0.4 } },
    square(18.9, -7.8, 7.7, 6.3, "plaza", "Cathedral", 5), square(34, -7.8, 6.4, 6.3, "lawn", "Castle"), square(-24.4, 18.6, 6, 6, "plaza", "Palace"),
    square(-5, 56, 8, 7, "lawn", "Power station", 14), square(18.9, 13, 7.7, 5.6, "lawn", "Gallery", 9), square(1.8, -15, 6.2, 6.3, "plaza", "Museum"),
    square(9, -32, 7, 6, "plaza", "Station"), square(-45, 14.6, 6, 5, "lawn", "Hall", 14), square(11, 45, 8, 7, "lawn", "Oval"), square(-6, 8.6, 6, 5, "plaza", "Column"),
    square(58, 27, 8, 7, "plaza", "Dome"),
  ],
  areas: [{ poly: Array.from({ length: 10 }, (_, i) => at(10.1 + Math.cos((i / 5) * Math.PI) * 2.3, 17.2 + Math.sin((i / 5) * Math.PI) * 4)), smooth: true, ground: "lawn", lift: 0.065, name: "Wheel garden" }],
  boulevards: [{ pts: CURVE, width: 1.5 }],
  bridges: [
    { a: at(-34, 38.6), b: at(-34, 49.6), width: 1.3, style: "stone", snap: true }, { a: at(-20, 41.6), b: at(-20, 52.8), width: 1.3, style: "arch", snap: true },
    { a: at(-5.4, 39.4), b: at(6, 39.4), width: 1.3, style: "flat", snap: true }, { a: at(-3, 22.5), b: at(6.4, 22.5), width: 1.6, style: "stone", name: "Clock bridge" },
    { a: at(7.6, 1), b: at(7.6, 14), width: 1.3, style: "stone", snap: true }, { a: at(23.4, -2.4), b: at(23.4, 9.8), width: 1.5, style: "flat", snap: true },
    // The monument stands on an ordinary bridge, so that the traffic can use it.
    { a: at(38, -2.6), b: at(38, 11.6), width: 1.5, style: "flat", name: "Bascule bridge" },
  ],
  landmarks: [
    { id: "clock_tower", at: at(-5.3, 29.8), rot: Math.PI / 2, w: 11.6, d: 4.2, ground: "lawn", margin: 0.45 },
    { id: "tower_bridge", at: at(38, 4.5), rot: Math.PI / 2, w: 14.6, d: 3.2, margin: 0.1, onWater: true },
    { id: "river_wheel", at: at(7.1, 16.7), rot: 1.36, w: 7.4, d: 4, margin: 0.2, onWater: true },
  ],
  streetTree: "tree",
  boatLanes: [river(1.5), river(-1.5).reverse()],
  finish,
};
