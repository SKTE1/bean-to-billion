import { inside, lineDist, segDist, smooth, toXZ, uv } from "../geom";
import type { CitySpec, Lot, PlanDraft, PropKind, Vec } from "../types";
import { along, at, clear, freeSpots, greenGaps, keepOnly, put, rect, spot, square, take } from "./dress";

/**
 * New York: the long island runs up the screen from its point at the lower left to the upper right, between two rivers.
 * Its avenues follow the shore, narrow streets cross them, and one slanting avenue cuts through everything. Two skylines
 * rise from brick streets: the point with the harbour and the statue in front of it, and the middle below the big park.
 * Low brownstone streets lie across the right river, over the stone bridge.
 */

const HUDSON: [number, number, number][] = [[-49, -76, 14], [-49, -40, 14], [-49, -8, 14], [-49.4, 12, 14.4], [-54, 34, 24]];
const EAST: [number, number, number][] = [[21, -96, 11], [16.6, -74, 12], [14, -52, 13.6], [13.4, -30, 13.6], [14.8, -12, 12.8], [16, 2, 12.4], [13.6, 15, 12.4], [11, 29, 13]];
/** Shore of the point, then the far shore of the harbour. */
const HARBOUR: Vec[] = [[-46, 10], [-41, 21.6], [-31, 32.6], [-20, 39], [-10, 40.8], [-1.6, 37.6], [4, 30], [10, 22], [17.6, 27], [22, 39], [26, 50], [35, 61], [42, 76], [44, 104], [-10, 124], [-66, 110], [-92, 66], [-78, 34], [-57, 22]].map(([x, z]) => at(x!, z!));
/** The slanting avenue. */
const BROADWAY: Vec[] = smooth([at(-34.4, -92), at(-33.8, -62), at(-31, -40), at(-26.4, -27), at(-20.4, -12), at(-15.6, 0), at(-14, 12), at(-14.4, 24), at(-13, 35)], false, 3);
/** Middle of the tallest tower. */
const EMPIRE: Vec = [-7.36, -8.45];

/**
 * Close the gaps on the island: blocks that the slanting avenue or the shore left half empty are cut again into plots,
 * smaller and smaller until they fit. The two skylines get this everywhere, so that tower stands beside tower.
 */
function infill(d: PlanDraft): void {
  const r = d.rand, ways = d.roads.filter((q) => q.kind === "boulevard");
  const parts = d.areas.map((a) => ({ poly: a.poly, x0: Math.min(...a.poly.map((q) => q[0])), x1: Math.max(...a.poly.map((q) => q[0])), z0: Math.min(...a.poly.map((q) => q[1])), z1: Math.max(...a.poly.map((q) => q[1])) }));
  const fits = (x0: number, z0: number, x1: number, z1: number): boolean => {
    const near = parts.filter((a) => a.x1 > x0 && a.x0 < x1 && a.z1 > z0 && a.z0 < z1);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
      const x = x0 + ((x1 - x0) * i) / 4, z = z0 + ((z1 - z0) * j) / 4;
      if (d.shore(x, z) < 0.8 || ways.some((w) => lineDist(x, z, w.pts) < w.width / 2 + 0.3)) return false;
      if (near.some((a) => inside(x, z, a.poly)) || d.bridges.some((b) => segDist(x, z, b.a, b.b).d < b.width / 2 + 0.3)) return false;
      if (d.landmarks.some((l) => l.rot === 0 && Math.abs(x - l.x) < l.w / 2 + 0.3 && Math.abs(z - l.z) < l.d / 2 + 0.3)) return false;
    }
    return !near.some((a) => a.poly.some(([x, z]) => x > x0 && x < x1 && z > z0 && z < z1));
  };
  d.blocks.forEach((b, i) => {
    if (b.x < -43 || b.x > 9.5 || b.z < -76 || b.pattern === "park" || b.pattern === "plaza" || b.pattern === "campus") return;
    const mine = d.lots.filter((l) => Math.abs(l.x - b.x) < b.w / 2 && Math.abs(l.z - b.z) < b.d / 2), city = b.district === "business";
    if (!city && mine.reduce((a, l) => a + l.w * l.d, 0) > b.w * b.d * 0.42) return;
    const X0 = b.x - b.w / 2 + 0.28, X1 = b.x + b.w / 2 - 0.28, Z0 = b.z - b.d / 2 + 0.28, Z1 = b.z + b.d / 2 - 0.28;
    keepOnly(d.lots, (l) => !mine.includes(l));
    let n = 0;
    const big = i % 2 === 0 || b.district === "shopping" || (city && b.z < 0 && i % 3 !== 0);
    const cut = (x0: number, z0: number, x1: number, z1: number, max: number): void => {
      const w = x1 - x0, h = z1 - z0;
      if (Math.max(w, h) <= max && fits(x0, z0, x1, z1)) {
        const m = Math.min(w, h) - 0.12, front = z1 > Z1 - 0.1, right = x1 > X1 - 0.1;
        const face = front ? 0 : right ? 1 : city ? 0 : z0 < Z0 + 0.1 ? 2 : 3;
        d.lots.push({ id: `n${i}.${n++}`, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: w - 0.12, d: h - 0.12, face, district: b.district, form: city && m > 1.25 ? "tower" : m > 1.9 ? "block" : "row",
          floors: city ? 12 : r.int(5, 8), size: m >= 2.2 ? "l" : m >= 1.65 ? "m" : "s", seed: r.next(), corner: (front || z0 < Z0 + 0.1) && (right || x0 < X0 + 0.1), prime: city ? 0.7 : 0.45, play: face <= 1 && m >= 1.1 });
        return;
      }
      const at = r.range(0.44, 0.56), next = big && Math.max(w, h) > 4.2 ? max : 2.5;
      if (Math.max(w, h) < 2.3) return;
      if (w >= h) { cut(x0, z0, x0 + w * at, z1, next); cut(x0 + w * at, z0, x1, z1, next); } else { cut(x0, z0, x1, z0 + h * at, next); cut(x0, z0 + h * at, x1, z1, next); }
    };
    cut(X0, Z0, X1, Z1, big ? 4.2 : 2.5);
  });
}

function finish(d: PlanDraft): void {
  const r = d.rand;
  const on = (kind: PropKind, name: string, rot = 0, s = 1) => { const q = spot(d, name); put(d, kind, q.x, q.z, rot, s); return q; };
  const big = d.landmarks.find((l) => l.id === "empire_tower")!, way = BROADWAY.map(toXZ);

  infill(d);
  // Skylines: tall in the middle, lower where they would hide a park, the big tower or the streets behind them.
  const tall = (l: Lot) => l.district === "business" && l.form === "tower";
  for (const l of d.lots) if (l.district === "business") {
    if (l.form !== "tower") { l.floors = r.int(6, 11); continue; }
    const mid = Math.hypot(l.x + 15, l.z + 19) / 19, point = Math.hypot(l.x + 14, l.z - 25) / 17, t = Math.max(0, 1 - Math.min(mid, point));
    const front = Math.hypot(l.x - big.x, l.z - big.z), before = l.x + l.z > big.x + big.z;
    let max = Math.min(l.w, l.d) < 1.5 ? 20 : 36;
    if (front < 9.5 && before) max = 10; else if (front < 6) max = 20;
    if (l.z > 34) max = Math.min(max, 18); else if (l.z > 29) max = Math.min(max, 28);
    l.floors = Math.round(Math.max(8, Math.min(max * r.range(0.85, 1), 15 + 27 * t * r.range(0.7, 1.25))));
  }

  // Towers that everybody knows by their tops.
  const tower = (kind: PropKind, x: number, z: number) => { const l = take(d, x, z, 1.9); clear(d, l.x, l.z, 0.04); put(d, kind, l.x, l.z, 0, Math.min(l.w, l.d) / 2.6); };
  tower("x_deco", 2.5, -27); tower("x_slant", -6, -24); tower("x_pencil", -13, -29); tower("x_pencil", -21, -29.4); tower("x_yard", -38, -13); tower("x_yard", -38, -19); tower("x_crown", -14.6, -19);
  tower("x_spike", -30, 23); tower("x_crown", -8, 23); tower("x_deco2", 0, 28); tower("x_deco2", -18, 32);
  const wedge = take(d, -17.4, -3.4, 1.2); clear(d, wedge.x, wedge.z, 0.1); put(d, "x_flatiron", wedge.x, wedge.z, 0, 1);
  on("x_station", "Station"); on("x_arch", "Arch square"); on("x_fort", "Fort"); on("x_spiral", "Spiral"); on("x_globe", "Globe"); on("x_ballpark", "Ballpark"); on("x_pools", "Pools");

  // The square of lights: screens on all sides, red steps in the middle.
  const sq = spot(d, "Lights");
  keepOnly(d.props, (p) => !(Math.abs(p.x - sq.x) < sq.w / 2 && Math.abs(p.z - sq.z) < sq.d / 2));
  put(d, "x_steps", sq.x + 0.2, sq.z - sq.d * 0.24, 0, 0.9);
  for (let k = 0; k < 14; k++) { const x = sq.x + r.range(-0.44, 0.44) * sq.w, z = sq.z + r.range(-0.05, 0.42) * sq.d; if (lineDist(x, z, way) > 1.1) put(d, k % 3 ? "umbrella" : "x_hotdog", x, z, 0, 0.9); }
  for (const l of d.lots.filter((q) => Math.abs(q.x - sq.x) < sq.w / 2 + 4.4 && Math.abs(q.z - sq.z) < sq.d / 2 + 4.6)) {
    const behind = l.x + l.z < sq.x + sq.z;
    if (!behind) { l.floors = Math.min(l.floors, 5); if (l.form === "tower") l.form = "block"; continue; }
    clear(d, l.x, l.z, 0.05); put(d, "x_screens", l.x, l.z, 0, Math.min(1.25, Math.min(l.w, l.d) / 2.6));
  }

  // Street trees belong to the quiet quarters; the canyons keep a few.
  const inTown = (p: { x: number; z: number }) => p.x > -43 && p.x < 9;
  keepOnly(d.props, (p) => p.kind !== "tree" || p.s > 0.63 || p.s < 0.61 || r.chance(!inTown(p) ? 0.55 : p.z > -30 ? 0.24 : 0.5));
  keepOnly(d.props, (p) => !(p.kind === "tree" && lineDist(p.x, p.z, way) < 1.2 && p.z > -34));

  // A garden on the old elevated railway.
  for (let z = -7.5; z < 13; z += 3) { clear(d, -38.4, z, 0.55); put(d, "x_highline", -38.4, z, 0, 1); }

  // Piers around the island and across the water; every one a little different.
  const pier = (x: number, z: number, rot: number, s: number, kind: PropKind = "x_pier") => put(d, kind, x, z, rot, s);
  for (const z of [-58, -47, -36, -30.4, -25, -16, -10.6, -5, 8, 13.4]) pier(-42.2, z, -Math.PI / 2, r.range(0.85, 1.15));
  pier(-42.4, 1.6, -Math.PI / 2, 1, "x_tulip"); pier(-42.2, -20.4, -Math.PI / 2, 1.15, "x_carrier");
  for (const z of [-20, -4, 4]) pier(z < -10 ? 8.2 : 9.6, z, Math.PI / 2, 0.62);
  for (const [x, z] of [[19.4, 24], [20.6, 29.6], [22.2, 35], [23.8, 40.4]] as const) pier(x, z, -Math.PI / 2, 0.9);
  for (const z of [-34, -20, -6, 6]) pier(-55.8, z, Math.PI / 2, 0.8);
  put(d, "ship", -46.6, -27.8, Math.PI / 2, 1.15);

  // Steel bridges stand on ordinary bridges of the plan.
  put(d, "x_steel", 15.9, 1.2, 0, 1); put(d, "x_truss", 13.4, -33.4, 0, 1);
  put(d, "x_lighthouse", 13.8, -50.6); 

  greenGaps(d, ["tree", "tree2", "tree"], 0.3);
  // The point: a park along the water with a view of the statue.
  const free = freeSpots(d);
  for (let k = 0; k < 90; k++) { const x = r.range(-32, 5), z = r.range(28, 41), s = d.shore(x, z); if (s > 0.6 && s < 2.4 && free(x, z, 0.2)) put(d, k % 6 ? "tree" : "bench", x, z, k % 6 ? 0 : Math.PI / 4, k % 6 ? r.range(0.6, 0.85) : 1); }
  along(smooth(EAST.map(([x, z]) => [x, z] as Vec), false, 10), 0, 2.2, (x, z, _dir, k) => { for (const side of [-1, 1]) for (let t = 5; t < 9; t += 0.15) { const px = x + side * t, s = d.shore(px, z); if (s < 0.45) continue; if (s < 0.8 && free(px, z, 0.12)) put(d, k % 3 ? "tree" : "lamp", px, z, 0, k % 3 ? 0.6 : 1); break; } });

  // Harbour life: orange ferries, yellow water taxis, sails around the statue.
  for (const [x, z, a] of [[-4, 50, 0.5], [16.4, 46, 2.6]] as const) put(d, "x_ferry", x, z, a);
  for (const [x, z, a] of [[1, 43.4, 2.2], [15, 9.4, 0.1], [12.4, 24, 0.4], [-49, 3, 0.1], [14.6, -14, 0.1]] as const) put(d, "x_water_taxi", x, z, a);
  for (const [x, z] of [[-14, 50], [-18, 46], [-9, 58], [20, 58], [3, 66], [-48, 34], [-46, 24], [-30, 48], [14, 70], [-51, -30]] as const) put(d, "sailboat", x, z, r.range(0, 6), 1.05);
  let n = 0;
  for (const l of d.lots) if (l.corner && l.face === 0 && inTown(l) && r.chance(0.16)) put(d, n++ % 3 ? "x_hotdog" : "x_steam", l.x + l.w / 2 - 0.1, l.z + l.d / 2 + (n % 3 ? 0.2 : 0.62));
  for (const l of d.lots) if (tall(l)) l.prime = Math.min(1, l.prime + 0.1);
}

export const new_york: CitySpec = {
  city: "new_york", arenas: 3,
  seed: 7110,
  w: 124, h: 150,
  start: uv(-4.9, 32.6),
  // Avenues along the island, a wide cross street now and then; the first one runs onto the stone bridge.
  grid: { x: [5.9, 7], z: [4.1, 4.7], street: 0.82, avenueEvery: 1, crossEvery: 6, avenue: 1.4, offset: [-3.6, 15] },
  water: [
    { kind: "river", pts: HUDSON.map(([x, z]) => at(x, z)), width: HUDSON.map((p) => p[2]) },
    { kind: "river", pts: EAST.map(([x, z]) => at(x, z)), width: EAST.map((p) => p[2]) },
    { kind: "sea", poly: HARBOUR },
    // Lakes of the big park.
    { kind: "river", pts: [at(-24.6, -44.6), at(-22, -42.2), at(-18.8, -44.2), at(-16.2, -42)], width: [1.8, 3, 2, 1.6] },
    { kind: "lake", at: at(-18.6, -60), rx: 4.6, ry: 3.4 },
  ],
  islands: [
    { poly: Array.from({ length: 14 }, (_, i) => at(9.6 + Math.cos((i / 14) * Math.PI * 2) * 5.5, 51.6 + Math.sin((i / 14) * Math.PI * 2) * 5.5)), ground: "grass" },
    { poly: [at(13.4, -53), at(14.7, -50), at(14.7, -30), at(13.4, -26), at(12.1, -30), at(12.1, -50)], ground: "grass" },
  ],
  zones: [
    { district: "business", at: at(-16, -18), r: 18.5, floors: [12, 40], mix: { towers: 8, plaza: 0.35, plots: 0.8 } },
    { district: "business", at: at(-12, 26), r: 16, floors: [11, 38], mix: { towers: 9, plaza: 0.3, plots: 0.6 } },
    { district: "old_town", at: at(-29, 5), r: 15.5, floors: [5, 7], mix: { perimeter: 9, park: 0.5, plaza: 0.3, plots: 0.9 } },
    { district: "shopping", at: at(0, 5), r: 13.4, floors: [5, 8], mix: { perimeter: 7, mall: 1.4, plots: 2, plaza: 0.3 } },
    { district: "shopping", at: at(-1, -40), r: 13, floors: [6, 11], mix: { perimeter: 6, rows: 2, plots: 2 } },
    { district: "university", at: at(-35, -50), r: 14, floors: [6, 10], mix: { perimeter: 6, rows: 2, plots: 1 } },
    { district: "university", at: at(-18, -84), r: 16, floors: [5, 7], mix: { perimeter: 6, campus: 2, plots: 1, park: 0.5 } },
    { district: "residential", at: at(5, -66), r: 11, floors: [5, 9], mix: { perimeter: 7, rows: 2, plots: 0.8 } },
    { district: "residential", at: at(36, 16), r: 24, floors: [2.4, 4], mix: { perimeter: 10, park: 0.35, garden: 0.5, plots: 0.8 } },
    { district: "residential", at: at(38, -28), r: 20, floors: [2, 4], mix: { perimeter: 7, garden: 1.5, park: 0.35, plots: 0.9 } },
    { district: "residential", at: at(-66, -8), r: 24, floors: [2, 4], mix: { perimeter: 6, garden: 2, park: 0.5, plots: 0.8 } },
    { district: "old_town", at: at(28, 24), r: 13, floors: [4, 6], mix: { perimeter: 8, plots: 0.8 } },
  ],
  parks: [
    { at: at(-18.9, -53), w: 15.6, d: 42, trees: 32, species: ["tree", "tree2", "tree"], name: "Big park",
      paths: [[at(-25.8, -33), at(-20, -36.4), at(-16, -39), at(-13.4, -46), at(-13.4, -54), at(-13.6, -63), at(-18, -67), at(-24, -73)], [at(-12, -33.4), at(-17, -34.8), at(-23.6, -38), at(-25.4, -46), at(-24.4, -54), at(-24, -63), at(-18, -67)], [at(-12, -48), at(-16, -49.4), at(-21, -48.6), at(-26, -51)], [at(-12, -40), at(-15, -40.4), at(-20, -39.6), at(-26, -40.6)]],
      extras: [{ kind: "boat", at: at(-21.6, -42.6), rot: 1 }, { kind: "boat", at: at(-18.4, -44), rot: 2.4 }, { kind: "fountain", at: at(-17.6, -40), s: 0.9 }, { kind: "x_castle", at: at(-19.6, -52) }, { kind: "x_carousel", at: at(-23.6, -46.6) }, { kind: "pitch", at: at(-16, -71), rot: Math.PI / 2, s: 0.5 }, { kind: "pitch", at: at(-21.4, -70), rot: Math.PI / 2, s: 0.5 }] },
    { at: at(56, 34), w: 19, d: 16, trees: 40, name: "Hill park", paths: [[at(47, 28), at(54, 33), at(64, 38)], [at(50, 41), at(56, 35), at(58, 27)]], pond: { at: at(58, 38), rx: 3, ry: 1.7, turn: 0.5 } },
    { at: at(40, -44), w: 14, d: 12, trees: 34, name: "East park", paths: [[at(34, -44), at(40, -43), at(46, -46)]] },
    { at: at(-66, -33), w: 15, d: 18, trees: 60, ground: "forest", name: "Cliffs" },
    square(-22.9, -19, 6.4, 4.4, "plaza", "Lights"), square(0.4, -19, 6.4, 4.4, "plaza", "Station"), square(-22.9, 1.9, 6.4, 4.4, "grass", "Arch square", 34),
    square(-22.9, 23, 6.4, 4.4, "plaza", "Pools", 24), square(40, -36, 6.4, 8, "plaza", "Ballpark"),
  ],
  areas: [
    { poly: rect(-10, -57.4, -6.4, -54), ground: "plaza", lift: 0.07, name: "Spiral" }, { poly: rect(-17, 34.6, -13, 38.4), ground: "lawn", lift: 0.07, name: "Fort" },
    { poly: rect(37.6, -46, 42.4, -41.6), ground: "plaza", lift: 0.09, name: "Globe" },
  ],
  boulevards: [{ pts: BROADWAY, width: 1.35, smooth: false }],
  bridges: [
    { a: at(8.6, 1.2), b: at(23.4, 1.2), width: 1.4, style: "flat", snap: true }, { a: at(5.4, -33.4), b: at(21.6, -33.4), width: 1.3, style: "flat", snap: true },
    { a: at(9.6, -72), b: at(24, -72), width: 1.2, style: "arch", snap: true },
  ],
  landmarks: [
    { id: "liberty_statue", at: at(9.6, 51.6), rot: Math.PI / 4, w: 7, d: 7, ground: "grass", margin: 0 },
    { id: "empire_tower", at: at(EMPIRE[0], EMPIRE[1]), w: 5, d: 3.4, ground: "plaza", margin: 0.3 },
    { id: "brooklyn_bridge", at: at(13.7, 15), w: 30, d: 3, margin: 0.05, onWater: true },
  ],
  boatLanes: [EAST.map(([x, z]) => at(x + 1.6, z)), EAST.map(([x, z]) => at(x - 1.8, z)).reverse(), HUDSON.map(([x, z]) => at(x - 1.5, z)), HUDSON.map(([x, z]) => at(x + 1, z)).reverse(), [at(-6, 46), at(0, 58), at(12, 66), at(24, 68)], [at(-50, 40), at(-30, 48), at(-8, 45), at(12, 36), at(14, 26)]],
  finish,
};
