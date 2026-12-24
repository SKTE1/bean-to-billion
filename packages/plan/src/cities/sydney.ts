import { hash2, inside, lineDist, polyBox, smooth, toXZ, uv } from "../geom";
import type { CitySpec, Lot, PlanDraft, PropKind, Vec } from "../types";
import { alongShore, fillGaps, keepOnly, put } from "./quayside";

/*
 * Sydney seen from the north shore, so south is up and the ocean lies on the left. The harbour runs across the map with a
 * cove for every bay: the opera house on its point, the ferry quay behind it, the arch bridge beside it, and above the
 * quay one tight group of glass towers. Botanic garden to the left, the entertainment harbour to the right, terraces
 * further up, red roofs in gardens around the coves below, surf beaches along the ocean. Places are in screen axes [u, v].
 */
const g = (x: number, z: number): Vec => uv(x, z);

/** The southern shore from right to left, the ocean coast downwards, the northern shore back to the right. */
const HARBOUR: Vec[] = [
  [72, -7], [58, -6], [51, -5], [47, -13], [43, -15], [41, -8], [38, -2], [32, -1.5], [30, -6], [29.6, -13],
  // Entertainment harbour.
  [28.6, -20], [28, -31], [25.4, -34], [22.6, -31], [22.2, -20], [20, -10], [15, -4.5], [9, -2.6], [5.2, -1.6], [2.4, -0.7], [1.1, 0.4], [-0.4, 0.9],
  // The quay between the bridge and the opera point, then the garden cove.
  [-3.6, -1.2], [-6.9, -4.3], [-8.7, -4], [-10.4, -2.1], [-9.6, 0.4], [-5.7, 4.2], [-1.4, 8.6], [0.4, 12], [-1.4, 15.4], [-5.5, 15.8], [-10.4, 11], [-14, 7], [-17.2, 2.8], [-20.8, 0.8], [-24, 2.8],
  [-25.6, 8], [-28.2, 12], [-31, 8], [-31.4, -2], [-33, -8], [-35.4, -7], [-36, 1], [-38.4, 6], [-41, 1], [-42.6, -6], [-45, -5], [-46, 4], [-47, 14], [-48.6, 23],
  // Ocean: south head, two surf beaches with rocks between them.
  [-51, 25.4], [-52.6, 20], [-52, 6], [-52.6, -6], [-50.4, -12], [-46.6, -17], [-45.6, -23], [-47.6, -29], [-52, -33], [-53, -39], [-50.4, -45], [-49, -50], [-51, -56], [-53, -64], [-54, -76], [-84, -78],
  [-84, 80], [-55, 78], [-52, 66], [-48.6, 58], [-48.4, 50], [-51, 44], [-53, 38], [-50.6, 32], [-46.4, 32.6],
  // Northern coves and points.
  [-44, 40], [-42.6, 50], [-39.6, 51], [-38.4, 42], [-36, 33], [-32, 27.4], [-28.6, 29], [-27, 38], [-25, 42], [-22.8, 38], [-21, 29], [-17, 25.6], [-13.6, 28], [-12, 36], [-9.4, 38.6], [-7.4, 35], [-5.6, 28],
  [-2, 24.4], [2.4, 21], [5.4, 14.4], [8.8, 9.6], [11.4, 9], [14, 12.4], [15.4, 20], [17.4, 23.4], [20, 20], [22, 12], [26, 8.6], [30, 10], [32.4, 18], [35, 21], [37.4, 16], [40, 10], [47, 8], [56, 8.6], [72, 8],
];

/** The two surf beaches: sand from the water line up to the promenade. */
const BONDI: Vec[] = [[-53, -10.2], [-49.6, -8.8], [-44.6, -13], [-42, -19.6], [-42.6, -26.6], [-45.6, -31.6], [-50.4, -34], [-54, -31], [-54, -18]];
const MANLY: Vec[] = [[-55, 69.6], [-49.4, 67], [-45.2, 59.6], [-44.9, 49.4], [-47.4, 43], [-52, 42], [-56, 52]];
const BONDI_WALK: Vec[] = [[-50.6, -7.8], [-47.4, -9.4], [-43.9, -13], [-41.4, -19.6], [-42, -27], [-45.2, -32.2], [-48.6, -34.6]];
const MANLY_WALK: Vec[] = [[-49.4, 68], [-47, 64.6], [-44.6, 59.6], [-44.2, 49.6], [-46.4, 43.4]];

export const OPERA = { u: -5.2, v: 9.9, rot: 1.5 };

/** Move a point of the opera house's own axes to the world. */
const byOpera = (x: number, z: number): Vec => { const [ox, oz] = toXZ([OPERA.u, OPERA.v]), c = Math.cos(OPERA.rot), s = Math.sin(OPERA.rot); return [ox + x * c + z * s, oz - x * s + z * c]; };

const wet = (d: PlanDraft, u: number, v: number, kind: PropKind, rot = 0, s = 1) => { const [x, z] = toXZ([u, v]); put(d, kind, x, z, rot, s); };

/** Room for a sight of `r` units around: houses and small things go. */
function clear(d: PlanDraft, x: number, z: number, r: number): void {
  keepOnly(d.lots, (l) => Math.hypot(Math.max(0, Math.abs(l.x - x) - l.w / 2), Math.max(0, Math.abs(l.z - z) - l.d / 2)) > r);
  keepOnly(d.props, (p) => Math.hypot(p.x - x, p.z - z) > r + 0.25);
}
function sight(d: PlanDraft, kind: PropKind, u: number, v: number, r: number, rot = 0, s = 1): void { const [x, z] = toXZ([u, v]); clear(d, x, z, r); put(d, kind, x, z, rot, s); }
/** A sight that takes the place of the nearest big lot. */
function instead(d: PlanDraft, kind: PropKind, u: number, v: number, min = 2.6, size = 3): void {
  const [x, z] = toXZ([u, v]); let best: Lot | undefined, bd = Infinity;
  for (const l of d.lots) { const q = Math.hypot(l.x - x, l.z - z); if (Math.min(l.w, l.d) >= min && q < bd) { bd = q; best = l; } }
  if (!best) return;
  d.lots.splice(d.lots.indexOf(best), 1); put(d, kind, best.x, best.z, 0, Math.min(best.w, best.d) / size);
}

/** Ferries at the round quay, moorings and sails in every cove, waves on the beaches. */
function harbour(d: PlanDraft): void {
  // Wharves of the ferry quay stick out into the cove, a ferry between each pair.
  for (const z of [2.95, 4.4, 5.85]) put(d, "x_wharf", -6.9, z, Math.PI / 2); put(d, "x_ferry", -6.6, 3.68, Math.PI / 2, 0.9); put(d, "x_ferry", -5.4, 5.12, -Math.PI / 2, 0.9);
  for (const [u, v, r] of [[4, 6.9, 2.2], [-12.4, 19, 0.9], [-20, 12, 2.6], [10, 1, 1.2], [36, 4, 1.9], [-40, 18, 0.7]] as const) wet(d, u, v, "x_ferry", r, 1.05);
  const sails: Vec[] = [];
  for (let u = -47; u < 57; u += 3.1) for (let v = -9; v < 48; v += 3.3) {
    const q = hash2(Math.round(u * 7), Math.round(v * 11)), p: Vec = [u + q * 2.2, v + ((q * 7) % 1) * 2.2], [x, z] = toXZ(p), s = d.shore(x, z);
    if (s > -1.1 || q > (s > -2.6 ? 0.62 : 0.3) || Math.abs(z) < 1.9 && x > -2 && x < 16) continue;
    if (Math.hypot(p[0] - OPERA.u, p[1] - OPERA.v) < 7.5 || (z > 0 && z < 8 && x < 3 && x > -9) || sails.some((o) => Math.hypot(o[0] - p[0], o[1] - p[1]) < 1.7)) continue;
    sails.push(p); put(d, s > -2.2 && q < 0.2 ? "x_yacht" : "sailboat", x, z, 0.5 + q * 3, 0.85 + q * 0.6);
  }
  for (const [u, v] of [[-56, 12], [-57, -4], [-56.6, 36], [-55.4, -44], [-57, 28]] as const) wet(d, u, v, "sailboat", 0.6 + v, 1.3);
  // Surf: long white lines that follow the beach.
  for (const [line, side] of [[BONDI_WALK, 1], [MANLY_WALK, -1]] as const) {
    const pts = smooth(line, false, 6).map(toXZ), beach = pts.length;
    for (let i = 3; i < beach - 3; i += 2) {
      const [ax, az] = pts[i - 1]!, [bx, bz] = pts[i + 1]!, l = Math.hypot(bx - ax, bz - az), nx = ((bz - az) / l), nz = (-(bx - ax) / l);
      let out = 0; const sg = d.shore(pts[i]![0] + nx * 4, pts[i]![1] + nz * 4) < d.shore(pts[i]![0] - nx * 4, pts[i]![1] - nz * 4) ? 1 : -1; void side;
      while (out < 11 && d.shore(pts[i]![0] + nx * sg * out, pts[i]![1] + nz * sg * out) > 0) out += 0.2;
      const rot = Math.atan2(bx - ax, bz - az);
      for (const [k, off] of [0.75, 2, 3.5].entries()) { const x = pts[i]![0] + nx * sg * (out + off), z = pts[i]![1] + nz * sg * (out + off); if (hash2(i, k) > k * 0.22) put(d, "x_surf", x, z, rot, 1.05 - k * 0.12); if (k === 2 && i % 3 === 0) put(d, "x_surfer", x + nx * sg * 0.6, z + nz * sg * 0.6, rot + Math.PI / 2); }
      // Towels, parasols and flags on the sand.
      for (let k = 1.1; k < out - 1; k += 0.85) { const q = hash2(i * 3, Math.round(k * 10)); if (q < 0.62) put(d, q < 0.4 ? "umbrella" : "x_towel", pts[i]![0] + nx * sg * k + (q - 0.3) * 0.5, pts[i]![1] + nz * sg * k + (q - 0.3), q * 6); }
    }
    // Norfolk pines along the promenade.
    for (let i = 1; i < beach - 1; i += 2) { const [ax, az] = pts[i - 1]!, [bx, bz] = pts[i + 1]!, l = Math.hypot(bx - ax, bz - az), sg = d.shore(pts[i]![0] + (bz - az) / l * 4, pts[i]![1] - (bx - ax) / l * 4) > d.shore(pts[i]![0] - (bz - az) / l * 4, pts[i]![1] + (bx - ax) / l * 4) ? 1 : -1; const x = pts[i]![0] + (bz - az) / l * sg * 0.95, z = pts[i]![1] - (bx - ax) / l * sg * 0.95; clear(d, x, z, 0.35); put(d, i % 6 === 3 ? "lamp" : "pine", x, z, 0, i % 6 === 3 ? 1 : 1.25); }
  }
}

function sights(d: PlanDraft): void {
  // Opera forecourt: lamps along the water, people's terraces.
  for (const [x, z, k] of [[-3.7, -4.4, 0], [-3.7, -1.6, 0], [-3.7, 1.2, 0], [3.7, -4.2, 0], [3.7, -1.2, 0], [3.7, 1.6, 0], [-1.6, -6.4, 0], [1.6, -6.4, 0], [-3.2, -6.2, 1], [3.2, -6.4, 1], [-3.4, -7.8, 1], [3.6, -7.8, 1]] as const) { const [px, pz] = byOpera(x, z); if (d.shore(px, pz) > 0.6) put(d, k ? "tree" : "lamp", px, pz, OPERA.rot, k ? 0.9 : 1); }
  sight(d, "x_fun", 13.4, 15.6, 2.4, Math.PI / 4);
  sight(d, "x_glasshouse", -17.4, -5.6, 1.7, 0.3);
  sight(d, "x_cathedral", -11, -20, 2.7, Math.PI / 4);
  sight(d, "x_lighthouse", -49.6, 15.6, 1.5);
  sight(d, "x_lighthouse", -50.2, 36.6, 1.2, 0, 0.8);
  instead(d, "x_market", 9, -31, 3);
  for (const [k, u, v] of [["x_twist", 11.6, -14], ["x_sailtower", -2, -16], ["x_steps", 5.4, -13.6], ["x_drum", 7.4, -23], ["x_sailtower", 1.4, -27]] as const) instead(d, k, u, v, 2.4);
  // Timber wharf on piles in the bay behind the garden, the old fort on its rock, a pool cut into the rocks by the surf.
  wet(d, -33.4, -1.4, "x_fingerwharf", Math.PI / 4);
  wet(d, -16.4, 14.4, "x_fort", 0.4);
  { const [x, z] = toXZ([-52.7, -32]); clear(d, x, z, 1); put(d, "x_seapool", x, z, -0.5); }
  { const [x, z] = toXZ([-42.4, -22]); clear(d, x, z, 1.5); put(d, "x_surfclub", x, z, -Math.PI / 4 - 0.9); }
}

const PARKS = ["Garden", "Hyde", "Domain"];
function lights(d: PlanDraft): void {
  for (const r of d.roads) if (r.kind === "path") for (let i = 1; i < r.pts.length; i += 4) { const [ax, az] = r.pts[i - 1]!, [bx, bz] = r.pts[i]!, l = Math.hypot(bx - ax, bz - az) || 1, x = bx - ((bz - az) / l) * 0.42, z = bz + ((bx - ax) / l) * 0.42; if (d.shore(x, z) > 0.5 && !d.props.some((p) => p.kind === "lamp" && Math.hypot(p.x - x, p.z - z) < 1.9)) put(d, "lamp", x, z, 0); }
}

function finish(d: PlanDraft): void {
  // Nothing stands in the way of the bridge.
  harbour(d); sights(d); lights(d);
  // Garden houses keep their distance from the parks' free edges, and every fifth garden has a pool.
  for (const l of d.lots) if (l.form === "villa" && l.seed < 0.17) { const x = l.x + (l.face ? 0 : l.w / 2 + 0.5), z = l.z + (l.face ? l.d / 2 + 0.5 : 0); if (d.shore(x, z) > 1 && !d.lots.some((o) => Math.abs(o.x - x) < o.w / 2 + 0.3 && Math.abs(o.z - z) < o.d / 2 + 0.3)) { keepOnly(d.props, (p) => Math.hypot(p.x - x, p.z - z) > 0.55); put(d, "pool", x, z, l.face ? 0 : Math.PI / 2, 0.62); } }
  fillGaps(d, { green: ["tree", "tree", "tree2", "bush", "tree"], paved: ["tree", "tree2", "bench", "tree", "bush", "palm"], chance: 0.6 });
  void inside; void lineDist; void polyBox; void PARKS;
}

export const sydney: CitySpec = {
  city: "sydney",
  seed: 7107,
  w: 118, h: 138,
  start: [1.6, -4],
  grid: { x: [5, 6.6], z: [4.6, 5.8], street: 0.95, avenueEvery: 4, avenue: 1.6, offset: [-5.6, 0] },
  water: [{ kind: "sea", poly: HARBOUR }],
  zones: [
    { district: "business", at: [1.6, -20], r: 0.8, floors: [11, 30], mix: { towers: 12, plaza: 0.4, plots: 0.4 } },
    { district: "business", at: [35, -25], r: 0.95, floors: [3, 7], mix: { perimeter: 7, plaza: 0.4, plots: 1.2, rows: 1 } },
    { district: "old_town", at: [5, -5.6], r: 0.42, floors: [2, 4], mix: { perimeter: 9, plaza: 0.5 } },
    { district: "shopping", at: [13, -38], r: 0.95, floors: [3, 7], mix: { perimeter: 6, rows: 1.4, mall: 0.6, plaza: 0.3, plots: 0.8 } },
    { district: "old_town", at: [-26, -27], r: 1.1, floors: [2, 3], mix: { perimeter: 9, plaza: 0.3, park: 0.4, plots: 0.5 } },
    { district: "old_town", at: [-8, -60], r: 1.1, floors: [2, 3], mix: { perimeter: 9, park: 0.5, plots: 0.5 } },
    { district: "university", at: [38, -44], r: 1.1, floors: [2, 4], mix: { campus: 2.6, perimeter: 4, park: 0.7, plots: 0.6 } },
    { district: "residential", at: [40, -12], r: 0.8, floors: [1, 2], mix: { garden: 4, perimeter: 3 } },
    { district: "residential", at: [-46, -46], r: 0.95, floors: [1, 3], mix: { garden: 4, estate: 1.2, plots: 0.6 } },
    { district: "residential", at: [-42, -2], r: 0.8, floors: [1, 2], mix: { garden: 6, park: 0.4 } },
    { district: "residential", at: [8, 40], r: 1.1, floors: [1, 2], mix: { garden: 8, park: 0.5, estate: 0.5, plots: 0.5 } },
    { district: "residential", at: [-32, 58], r: 1.1, floors: [1, 2], mix: { garden: 8, park: 0.5, plots: 0.5 } },
    { district: "residential", at: [44, 42], r: 1.2, floors: [1, 2], mix: { garden: 8, park: 0.6, estate: 0.6, plots: 0.5 } },
    { district: "shopping", at: [16, 60], r: 0.62, floors: [2, 4], mix: { perimeter: 6, mall: 0.6, plaza: 0.5, plots: 0.6 } },
  ],
  parks: [
    { poly: [[-12, -5], [-11, 3], [-8, 8], [-28, 16], [-32, 6], [-31, -9], [-17, -13]], smooth: false, fit: true, trees: 46, species: ["tree", "tree2", "palm", "tree"], name: "Garden", paths: [[[-13.4, 4.4], [-15.4, -1.4], [-20.4, -3.2], [-25, 0.6], [-27.6, 8]], [[-20.4, -3.2], [-18.6, -9]]], pond: { at: [-22.6, -7], rx: 2, ry: 1.4, turn: 0.3 } },
    { poly: [[-7, -17], [-14, -24], [-7, -33], [-2.6, -27]], smooth: false, fit: true, trees: 58, species: ["tree", "tree", "tree2"], name: "Hyde" },
    { poly: [[-54, 28], [-44, 24], [-43.6, 13], [-55, 9]], smooth: false, fit: true, trees: 40, species: ["tree", "pine", "tree"], ground: "forest", name: "South head" },
    { poly: [[-56, 45], [-46, 42], [-42.6, 28], [-57, 28]], smooth: false, fit: true, trees: 66, species: ["tree", "pine", "tree"], ground: "forest", name: "North head" },
    { poly: [[-39, 36], [-27.6, 36], [-26, 24], [-40, 24]], smooth: false, fit: true, trees: 90, species: ["tree", "tree", "pine"], ground: "forest", name: "Bush point" },
    { poly: [[-22, 33], [-12.4, 33], [-12, 22], [-23, 22]], smooth: false, fit: true, trees: 80, species: ["tree", "tree", "tree2"], ground: "forest", name: "Little point" },
    { poly: [[-14, -40], [-26, -44], [-24, -56], [-12, -54]], smooth: false, fit: true, trees: 52, species: ["tree", "tree2", "palm"], name: "Centennial", pond: { at: [-19, -48], rx: 2.6, ry: 1.6 } },
    { poly: [[21, -2], [21.6, 13], [32, 14], [31, 5]], smooth: false, fit: true, trees: 60, species: ["tree", "tree2"], name: "West point" },
    { poly: [[24, -46], [30, -40], [36, -47], [30, -54]], smooth: false, fit: true, trees: 48, species: ["tree", "tree2"], name: "College park" },
  ],
  areas: [
    { poly: BONDI, ground: "sand", smooth: true, lift: 0.07, name: "Surf beach" }, { poly: MANLY, ground: "sand", smooth: true, lift: 0.07, name: "North beach" },
    { poly: [[-9.4, 2.4], [-8, 0.6], [0, 6], [3, 12.4], [0, 18], [-6, 18.4], [-13.4, 10.6], [-12, 7.6]], ground: "plaza", lift: 0.075, name: "Opera point" },
  ],
  boulevards: [{ pts: BONDI_WALK, width: 1, kind: "promenade" }, { pts: MANLY_WALK, width: 1, kind: "promenade" }],
  bridges: [
    { a: g(-2.4, 0), b: g(17, 0), width: 2, style: "arch", name: "Harbour bridge" },
    { a: [19.4, -20], b: [31.4, -8.4], width: 1.1, style: "flat", snap: true, name: "Footbridge" },
    { a: [51, -9], b: [51, 11], width: 1.5, style: "suspension" },
  ],
  landmarks: [
    { id: "opera_house", at: [OPERA.u, OPERA.v], rot: OPERA.rot, w: 7.4, d: 10.6, onWater: true, margin: 0 },
    { id: "harbour_bridge", at: g(7, 0), rot: Math.PI / 2, w: 4, d: 15.6, onWater: true, margin: 0 },
    { id: "sydney_tower", at: [0.6, -20.6], w: 3.6, d: 3.6, ground: "paving", margin: 0.4 },
  ],
  streetTree: "tree",
  boatLanes: [[[-5.4, 0.2], [-1.6, 4.2], [5, 17], [-10, 21], [-30, 18], [-44, 26], [-56, 28]], [[60, 1], [34, 4], [18, 4], [8, 4.4], [2, 4.6], [-4.6, 0.8]], [[-60, -50], [-58, 0], [-57, 60]]],
  finish,
};
