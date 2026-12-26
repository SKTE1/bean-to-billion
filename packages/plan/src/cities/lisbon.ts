import { ellipse, lineDist, smooth, toXZ, uv } from "../geom";
import { along, clearRects, corners, lanes, rect, rectUV, refit } from "../refit";
import type { CitySpec, GroundKind, PlanDraft, PropKind, Vec } from "../types";

/*
 * Lisbon: dense and low, red roofs on hills above a wide river. The old town is a wedge that points at the viewer with
 * the river on both sides of it: the arcaded square and its arch on the left bank, the lanes of the old quarter and the
 * cruise ships on the right bank, the castle on its hill above them. The avenue climbs from the wave-patterned square to
 * the park with the clipped hedges. To the left the coast goes in steps: marina, red bridge, riverside tower; at the far
 * right lies the one small glass quarter.
 * Quays and squares follow the street grid; the numbers below are the edges of the blocks this seed gives.
 */
const at = (x: number, z: number): Vec => uv(x, z);

/** Quays of the town, from the left edge of the map to the right one, and the green far bank. */
const QUAY: Vec[] = [
  [-44, 52], [-15.2, 52], [-14.6, 51.4], [-14.6, 39.6], [-13.9, 38.9], [0.2, 38.9], [0.8, 38.3], [0.8, 27], [1.5, 26.3], [37.1, 26.3], [37.8, 25.6],
  [37.8, -11.6], [38.5, -12.3], [45.7, -12.3], [46.4, -13], [46.4, -62], [120, -62], [120, 60],
];
const FAR: Vec[] = smooth([[66, 69], [30, 68], [4, 67.5], [-13, 65.5], [-25, 62], [-35, 57], [-44, 51.5], [-52, 46.5], [-60, 40], [-66, 36]], false, 4);

/** The castle hill, and the oval street around it that touches the straight streets on three sides. */
const HILL: Vec = [11.75, 0];
const AROUND: Vec[] = ellipse(HILL, 6.25, 7.6, 0, 32);
/** Tram street that winds up through the old quarter. */
const WINDING: Vec[] = smooth([[28, 14.6], [28.7, 12.4], [31.3, 10.4], [32.6, 7.6], [31.2, 4.6], [28.8, 2.6], [28, -0.2]], false, 3);

/** Curved avenues of the later town: one climbs on from the roundabout, one swings from the old quarter to the forest. */
const CLIMB: Vec[] = smooth([[-28.2, 8.4], [-25.4, 0], [-19, -7.7], [-13, -14.5], [-11.2, -23], [-13, -34], [-14.4, -46], [-13.4, -64]], false, 3);
const SWING: Vec[] = smooth([[28, -7.7], [27.9, -14], [25.4, -19.5], [18, -25.5], [8, -30], [-2, -33.4], [-13, -34], [-25, -33], [-36, -28], [-44.5, -18.5], [-49.6, -7.7]], false, 3);

/** Blocks of the avenue between the wave square and the roundabout. */
const AVENUE: [number, number][] = [[-1.85, 5.06], [-9.5, -3.55], [-17.27, -10.45], [-25.66, -18.22]];
const CIRCLE: Vec = [-29.4, 11.1];
/** Blocks of the old quarter with narrow lanes. */
const ALFAMA: Vec[] = [[31.6, 4], [31.6, 11.1], [24, -4], [16.9, -11.5], [31.6, -11.5], [9.5, -11.5], [24, 11.1]];

function finish(d: PlanDraft): void {
  const put = (kind: PropKind, x: number, z: number, rot = 0, s = 1, seed = d.rand.next()) => d.props.push({ kind, x, z, rot, s, seed });
  const area = (poly: Vec[], ground: GroundKind, lift = 0.085) => d.areas.push({ poly, ground, lift });
  const row = (kind: PropKind, a: Vec, b: Vec, step: number, s = 1, rot = 0) => along([a, b], 0, step, (x, z) => put(kind, x, z, rot, s * d.rand.range(0.92, 1.08)));

  // The avenue: a carriageway between two green strips with trees, benches and kiosks.
  clearRects(d, [rect(-32.13, 8.06, 5.06, 14.13)]);
  for (const [x0, x1] of AVENUE) for (const [z0, z1] of [[8.2, 9.85], [12.35, 14]] as const) {
    area(corners(rect(x0 + 0.15, z0, x1 - 0.15, z1)), "grass");
    row("tree", [x0 + 0.1, z0 + 0.4], [x1 - 0.1, z0 + 0.4], 1.18, 0.86);
    row("tree2", [x0 + 0.7, z1 - 0.4], [x1 - 0.2, z1 - 0.4], 1.3, 0.84);
    put("bench", (x0 + x1) / 2 - 1, (z0 + z1) / 2); put("flowers", (x0 + x1) / 2 + 1.2, (z0 + z1) / 2, 0, 1.2);
  }
  put("x_kiosk", -6.5, 13.2, 0, 0.8); put("x_kiosk", -21.8, 13.2, 0, 0.8); put("x_obelisk", 3.9, 11.1);
  // The roundabout at its end.
  const ring = d.blocks.find((b) => Math.abs(b.x - CIRCLE[0]) < 1 && Math.abs(b.z - CIRCLE[1]) < 1);
  if (ring) Object.assign(ring, { w: 0.5, d: 0.5, pattern: "plaza" });
  area(ellipse(CIRCLE, 2.35, 2.35), "grass"); put("x_pombal", CIRCLE[0], CIRCLE[1]);
  for (let i = 0; i < 12; i++) put(i % 3 ? "flowers" : "tree", CIRCLE[0] + Math.cos(i * 0.5236) * 1.9, CIRCLE[1] + Math.sin(i * 0.5236) * 1.9, 0, i % 3 ? 1.1 : 0.7);

  // The castle hill has a round foot with a street around it; its ground follows that street.
  area(ellipse(HILL, 5.3, 6.6), "grass", 0.112);
  refit(d, { trees: ["tree", "tree2", "bush"], ground: (b) => (b.district === "old_town" ? "plaza" : "lawn") });
  lanes(d, (b) => (b.pattern !== "plots" || b.z > 10) && ALFAMA.some(([x, z]) => Math.abs(b.x - x) < 1.5 && Math.abs(b.z - z) < 1.5), [2, 4]);
  const free = (x: number, z: number) => !d.lots.some((l) => Math.abs(l.x - x) < l.w / 2 + 0.22 && Math.abs(l.z - z) < l.d / 2 + 0.22) && !d.roads.some((r) => r.kind !== "path" && lineDist(x, z, r.pts) < r.width / 2 + 0.22);
  // Houses make room for the winding tram street; trees and lamps line it.
  for (let i = d.lots.length - 1; i >= 0; i--) { const l = d.lots[i]!, q = lineDist(l.x, l.z, WINDING); if (q < 1.15 && q < 0.72 + Math.min(l.w, l.d) / 2) d.lots.splice(i, 1); }
  for (const s of [-1, 1]) along(WINDING, s * 0.95, 1.5, (x, z, _dir, k) => { if (free(x, z)) put(k % 2 ? "x_jacaranda" : "lamp", x, z, 0, 0.8); });

  // No large plain halls around the first view; shops under tile roofs instead.
  for (const l of d.lots) if (l.form === "hall" && Math.hypot(l.x - 14, l.z - 10) < 28) { l.form = "block"; l.floors = 3 + (l.seed > 0.5 ? 1 : 0); }
  // Warm pools of light on the squares, at the foot of the hill and along the curved avenues.
  for (const x of [23.4, 31.7]) for (const z of [18.8, 21.7, 24.6]) put("lamp", x, z);
  for (const x of [26.2, 28.95]) put("lamp", x, 18);
  for (const x of [6.6, 9.5, 12.4]) for (const z of [8.5, 13.7]) if (x !== 12.4 || z > 9) put("lamp", x, z);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; put(i % 2 ? "lamp" : "tree2", HILL[0] + Math.cos(a) * 5.12, HILL[1] + Math.sin(a) * 6.25, 0, 0.8); }
  for (const l of [CLIMB, SWING]) for (const s of [-1, 1]) along(l, s * 1.12, 2.1, (x, z, _dir, k) => { if (k % 3 && free(x, z)) put(k % 3 === 1 ? "tree" : "x_jacaranda", x, z, 0, 0.78); });
  // River square: arcades and the king on his horse belong to the square, the arch is the monument.
  put("x_praca", 27.57, 21.2); put("x_columns", 27.57, 26.3);
  put("x_rossio", 9.52, 11.1); put("x_lift", 12.2, 9);
  put("x_hedges", -41.5, 10.7);
  put("x_church", 24, 3.6); put("x_pantheon", 31.6, -4.2); put("x_basilica", -6.5, 23.8); put("x_bandstand", -14.6, 23.4);
  put("x_viewpoint", 24, -11.5); put("x_funicular", -6.5, 17.8);
  put("x_aqueduct", -58, 17.8);
  // West: monastery with its garden, monument of the voyages, marina with a small lighthouse.
  put("x_monastery", -25.2, 44.4); put("x_voyages", -15.7, 50.9);
  for (const [k, z] of [29.4, 32.2, 35].entries()) {
    put("x_pontoon", 0.8, z);
    for (let i = 0; i < 7; i++) for (const q of [-1, 1]) if (d.rand.chance(0.86)) put(i % 3 === 1 ? "boat" : "sailboat", 2 + i * 0.86, z + q * 0.62, q > 0 ? 0 : Math.PI, 0.72 + ((i + k) % 3) * 0.05);
  }
  put("x_lighthouse", 9.3, 36.9);
  // Town quay: lawn, trees, kiosks and the ferry pier.
  row("tree", [2.6, 22.1], [19.4, 22.1], 1.55, 0.82); row("lamp", [2, 25.6], [20, 25.6], 3.1);
  for (const [i, x] of [4, 8.6, 13.2, 17.4].entries()) { put(i % 2 ? "x_kiosk" : "umbrella", x, 25.1); put("umbrella", x + 0.8, 25.2); put("bench", x + 2, 25.7, Math.PI); }
  put("x_pier", 11, 26.3); put("x_ferry", 11.4, 28.9, Math.PI / 2); put("x_ferry", 5, 47.5, 2.3); put("x_ferry", ...toXZ([0.5, 39.5]), 2.1);
  for (let i = 0; i < 9; i++) { put(i % 2 ? "flowers" : "bush", 2.6 + i * 2, 23.5, 0, 1.1); if (i % 3 === 1) put("bench", 3.4 + i * 2, 23.2); }
  // Right bank: trees, cruise ship, container quay.
  row("tree", [35.75, 25.4], [35.75, 1], 1.7, 0.84); row("lamp", [37.2, 25], [37.2, -11], 3.2);
  put("ship", 40.1, 9.5, 0, 1.75); put("ship", 39.6, -4.6, Math.PI, 1.15);
  for (let i = 0; i < 9; i++) put("container", 35.9 + (i % 2) * 0.55, -1.2 - i * 0.95);
  for (const z of [-2.4, -5.6, -8.6]) put("crane", 37.1, z, Math.PI / 2, 1);
  // Promenades of the west.
  row("tree", [-1.4, 28.6], [-1.4, 34.6], 1.5, 0.82); row("palm", [-13, 36.7], [-4.4, 36.7], 1.5, 0.95); row("lamp", [-13, 38.3], [-4.2, 38.3], 2.6);
  row("tree", [-16.9, 39.6], [-16.9, 47.8], 1.5, 0.84); row("palm", [-34, 49.9], [-19, 49.9], 1.7, 1); row("lamp", [-33, 51.4], [-18, 51.4], 2.6);
  // Glass quarter: lift line along the water, aquarium in the basin, sail-shaped tower, station with white steel trees.
  put("x_ocean", 42.2, -9.3); put("x_mast", 45, -14.2); put("x_cable", 45.3, -25); put("x_sails", 39, -25.7); put("x_station", 31.6, -25.7);
  row("palm", [36, -13.7], [42.4, -13.7], 1.6, 1); row("tree2", [44.2, -17], [44.2, -36], 1.8, 0.9);
  // North: bullring and stadium.
  put("x_bullring", -6.5, -25.7); put("x_stadium", -21.9, -40.4);
  // Far bank: the white statue on its hill, a village on the water and the end of the bridge.
  put("x_christ", ...toXZ([-41.5, 60]));
  for (const [i, [u, v]] of ([[-31, 60.6], [-29, 62], [-27.2, 62.8], [-29.6, 63.8], [-25, 64], [-22.6, 64.6], [-33, 62.6], [-8, 67.8], [-5.6, 68.6], [14, 69.2], [16.4, 69]] as const).entries()) put("x_cottage", ...toXZ([u, v]), i % 2 ? Math.PI / 2 : 0, 1);
  put("x_pier", ...toXZ([-20, 63.7]), Math.PI * 0.75);
  // Jacarandas bloom between the green trees of the streets.
  for (const p of d.props) if ((p.kind === "tree" || p.kind === "tree2") && p.seed < 0.11) { p.kind = "x_jacaranda"; p.s *= 0.95; }
}

export const lisbon: CitySpec = {
  city: "lisbon", arenaAt: 6.4,
  seed: 7101,
  w: 116, h: 140,
  start: [5, 20],
  grid: { x: [5.2, 7.6], z: [5, 6.8], street: 0.95, avenueEvery: 4, avenue: 1.7, offset: [-2.7, 0] },
  water: [{ kind: "sea", poly: [...QUAY.map(([x, z]) => at(x, z)), ...FAR], smooth: false }],
  // Low everywhere; only the blocks by the basin at the right carry towers.
  zones: [
    { district: "old_town", at: [12, 20], r: 1.2, floors: [3, 5], mix: { perimeter: 8, plaza: 0.6, plots: 0.8 } },
    { district: "shopping", at: [-15, 5], r: 1.4, floors: [3, 5], mix: { perimeter: 7, mall: 1.1, plaza: 0.6, plots: 0.9 } },
    { district: "business", at: [44, 6], r: 0.62, floors: [8, 17], mix: { towers: 7, plots: 0.8, plaza: 0.5 } },
    { district: "business", at: [38, -24], r: 1.06, floors: [3, 5], mix: { perimeter: 5, rows: 2, mall: 0.8, plots: 1, park: 0.4 } },
    { district: "university", at: [2, -37], r: 1.2, floors: [2, 4], mix: { perimeter: 4.5, campus: 2, park: 0.6, plots: 0.9 } },
    { district: "residential", at: [-43, 1], r: 1.15, floors: [2, 4], mix: { perimeter: 4.5, garden: 2.4, rows: 1.6, park: 0.6, plots: 0.9 } },
  ],
  parks: [
    { poly: rectUV(-49.14, 0.85, -33.83, 20.6), smooth: false, trees: 62, species: ["tree", "tree2", "cypress"], paths: [[at(-48.6, 5.6), at(-34.2, 5.6)], [at(-48.6, 15.8), at(-34.2, 15.8)]], name: "Park" },
    { poly: rectUV(-84, -8.2, -50.09, 14.13), smooth: false, ground: "forest", trees: 62, species: ["pine", "tree", "tree2", "pine"], paths: [[at(-70, 6), at(-62, 2), at(-55, 5), at(-50.4, 3)]] },
    { poly: rectUV(-72, 15.08, -50.09, 20.6), smooth: false, trees: 20, species: ["tree", "cypress", "bush"] },
    { poly: rectUV(-17.27, 21.55, -10.45, 26.8), smooth: false, trees: 46, species: ["tree", "palm", "tree2"], pond: { at: at(-12.6, 24.9), rx: 1.3, ry: 0.85 } },
    { poly: rectUV(-25.66, -28.45, -18.22, -15.76), smooth: false, trees: 40, species: ["tree", "tree2"], pond: { at: at(-21.9, -22), rx: 1.8, ry: 3 }, paths: [[at(-25, -28), at(-24.6, -22), at(-25, -16.2)], [at(-19, -28), at(-19.2, -22), at(-18.9, -16.2)]] },
    { poly: [...FAR, [-66, 76], [66, 76]], smooth: false, ground: "forest", trees: 110, species: ["pine", "tree", "pine", "bush"], paths: [[[-3, 69.2], [-14, 67.6], [-26, 64.6], [-36, 60.2], [-41, 57.4]]] },
  ],
  areas: [
    { poly: rectUV(20.81, 15.08, 34.34, 26.3), ground: "plaza", lift: 0.075, name: "River square" },
    { poly: rectUV(6.01, 8.06, 13.04, 14.13), ground: "plaza", lift: 0.075, name: "Wave square" },
    { poly: rectUV(-48.4, 6.5, -34.4, 14.9), ground: "grass", lift: 0.1 },
    // Town quay and promenades: open ground, so that the water stays in sight.
    { poly: rectUV(0.95, 21.55, 19.86, 24.4), ground: "lawn", lift: 0.075 }, { poly: rectUV(0.95, 24.4, 19.86, 26.3), ground: "plaza", lift: 0.07 },
    { poly: rectUV(35.29, -11, 37.8, 26.3), ground: "plaza", lift: 0.07 }, { poly: rectUV(35.29, -14.81, 46.4, -12.3), ground: "plaza", lift: 0.07 }, { poly: rectUV(43.7, -60, 46.4, -14.81), ground: "lawn", lift: 0.07 },
    { poly: rectUV(-1.85, 21.55, 0.8, 38.9), ground: "plaza", lift: 0.07 }, { poly: rectUV(-14.6, 36.06, -3.8, 38.9), ground: "plaza", lift: 0.07 },
    { poly: rectUV(-17.27, 36.06, -14.6, 52), ground: "plaza", lift: 0.07 }, { poly: rectUV(-46, 49.18, -14.6, 52), ground: "plaza", lift: 0.07 },
    { poly: rectUV(-32.13, 42.19, -18.22, 48.23), ground: "lawn", lift: 0.08 },
    // Churches, viewpoints, arenas and the station stand free.
    { poly: rectUV(20.81, 0.85, 27.17, 7.11), ground: "plaza", lift: 0.075 }, { poly: rectUV(28.87, -7.25, 34.34, -0.85), ground: "grass", lift: 0.075 },
    { poly: rectUV(-9.5, 21.55, -3.55, 26.8), ground: "plaza", lift: 0.075 }, { poly: rectUV(20.81, -14.81, 27.17, -8.2), ground: "grass", lift: 0.075 },
    { poly: rectUV(-9.5, 15.08, -3.55, 20.6), ground: "grass", lift: 0.075 }, { poly: rectUV(28.87, -28.45, 34.34, -22.88), ground: "plaza", lift: 0.075 },
    { poly: rectUV(35.29, -28.45, 42.75, -22.88), ground: "plaza", lift: 0.075 },
    { poly: rectUV(-9.5, -28.45, -3.55, -22.88), ground: "plaza", lift: 0.075 }, { poly: rectUV(-25.66, -43.68, -18.22, -37.08), ground: "plaza", lift: 0.075 },
  ],
  boulevards: [{ pts: [at(5.06, 11.1), at(-26.6, 11.1)], width: 1.9, smooth: false },
    { pts: [...AROUND, AROUND[0]!].map(([x, z]) => at(x, z)), width: 1.05, smooth: false }, { pts: WINDING.map(([x, z]) => at(x, z)), width: 1, kind: "tram", smooth: false },
    ...[CLIMB, SWING].map((l) => ({ pts: l.map(([x, z]) => at(x, z)), width: 1.7, smooth: false })),
  ],
  landmarks: [
    { id: "triumph_arch", at: at(27.57, 16.35), rot: 0, w: 13.2, d: 2.3, ground: "plaza", margin: 0.1 },
    { id: "castle_hill", at: at(...HILL), rot: 0, w: 9, d: 9.6, ground: "grass", margin: 0 },
    { id: "belem_tower", at: at(-20.6, 54.7), rot: 0, w: 3.4, d: 4.2, onWater: true, margin: 0.4 },
  ],
  bridges: [{ a: at(-2.7, 37.4), b: at(-2.7, 71.2), width: 1.7, style: "suspension", name: "Red bridge" }],
  streetTree: "tree",
  boatLanes: [
    [[-66, 31], [-42, 40], [-14, 49], [14, 57], [38, 46], [66, 24]], [[66, 42], [32, 62], [-4, 60], [-28, 54], [-60, 34]], [[4, 48], [-6, 55], [-18, 61.5]],
  ],
  props: [
    { kind: "sailboat", at: [-3, 45], rot: 0.4, s: 1.1 }, { kind: "sailboat", at: [0.5, 48.5], rot: 0.9 }, { kind: "sailboat", at: [14, 50], rot: 2.4, s: 1.15 }, { kind: "sailboat", at: [22, 46], rot: 0.7 },
    { kind: "sailboat", at: [30, 52], rot: 0.3, s: 1.2 }, { kind: "sailboat", at: [36, 41], rot: 1.1 }, { kind: "sailboat", at: [44, 46], rot: 0.5, s: 1.1 }, { kind: "sailboat", at: [50, 36], rot: 2 }, { kind: "sailboat", at: [-22, 40], rot: 1.3 },
    { kind: "sailboat", at: [-36, 32], rot: 0.2 }, { kind: "boat", at: [-14, 38], rot: 1, s: 1.1 }, { kind: "boat", at: [18, 60], rot: 2.2, s: 1.1 }, { kind: "ship", at: [33, 58], rot: 2.1, s: 1.3 },
  ],
  finish,
};
