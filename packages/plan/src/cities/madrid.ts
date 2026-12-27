import { ellipse, lineDist, smooth, uv, xz } from "../geom";
import { along, clearRects, rect, rectUV, refit, type Rect } from "../refit";
import type { Area, CitySpec, PlanDraft, PropKind, Vec } from "../types";

/**
 * Madrid: the real map turned by an eighth, north to the upper right. A long boulevard climbs from the station past the
 * fountain square, bends and runs straight up between offices to the leaning pair and the four tall towers. Left of it
 * the old centre with the closed main square, and the royal palace on its terraces above a narrow river; right of it the
 * very big park with the rowing lake and the glass palace, and the gate on its round lawn. The wide curved main street
 * leaves the fountain square and swings to the palace.
 */
const at = (x: number, z: number): Vec => uv(x, z);
const AXIS = 10, CROSS = -8;
const FOUNTAIN: Vec = [AXIS, CROSS], GATE: Vec = [23.4, CROSS], SOUTH: Vec = [AXIS, 40];
const SQUARE: Rect = rect(-18.1, -0.3, -4.8, 12.4);
const STATION = { x: AXIS, z: 49 }, POST = { x: 14.9, z: -1.9 };
const LAKE: Rect = rect(25.5, 3.5, 37, 9.8), GLASS: Vec = [32.6, 17.6];
const PALACE: Vec = [-27.4, 20.8];
/** The upper boulevard in screen axes, and what stands beside it. */
const UP = 21.4, LEAN = -33, FOUR = -47;
const round = (c: Vec, r: number, n = 16): Vec[] => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI * 2; return at(c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r); });
const disc = (c: Vec, r: number): Vec[] => round(c, r).slice(0, -1);
const MAIN: Vec[] = smooth([at(AXIS - 4, CROSS), at(2.5, -8.6), at(-4, -11.4), at(-12, -14.4), at(-20.5, -13.6), at(-27, -9), at(-30.6, -1), at(-30.8, 12.6)], false, 3);
const NORTH: Vec[] = [...smooth([at(AXIS, CROSS - 4), at(AXIS, -15), [UP - 1.2, -7.5], [UP, -13], [UP, -24]], false, 4), [UP, -78]];

const NORTH_XZ: Vec[] = NORTH.map(([u, v]) => xz(u, v));

function finish(d: PlanDraft): void {
  const put = (kind: PropKind, x: number, z: number, rot = 0, s = 1, seed = d.rand.next()) => { d.props.push({ kind, x, z, rot, s, seed }); };
  const area = (poly: Vec[], ground: Area["ground"], lift: number) => { d.areas.push({ poly, ground, lift }); };
  const ring = (c: Vec, r: number, n: number, f: (x: number, z: number, i: number) => void, a0 = 0) => { for (let i = 0; i < n; i++) { const a = a0 + (i / n) * Math.PI * 2; f(c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, i); } };
  refit(d, { trees: ["tree", "tree2", "bush"] });

  // The closed main square: four red wings around a cobbled court with a rider in the middle.
  clearRects(d, [SQUARE], 0.05);
  const cx = (SQUARE.x0 + SQUARE.x1) / 2, cz = (SQUARE.z0 + SQUARE.z1) / 2;
  put("x_main_square", cx, cz);
  // Room around the sights in the park.
  for (const [x, z, m] of [[43.6, 17.6, 2.7], [21.2, 28.4, 2.7], [43.6, 6.6, 1.1], [31.2, 1.1, 3.2], [-49.5, 1.6, 3.4], [-49.5, -2.4, 3.2]] as const) for (let i = d.props.length - 1; i >= 0; i--) { const p = d.props[i]!; if (/tree|pine|bush/.test(p.kind) && Math.hypot(p.x - x, p.z - z) < m) d.props.splice(i, 1); }
  for (let i = 0; i < 6; i++) { put("umbrella", cx - 3.7 + i * 0.62, cz - 2.6); put("umbrella", cx + 0.7 + i * 0.62, cz - 2.6); if (i < 5) put("umbrella", cx - 4, cz - 1.7 + i * 0.8); }
  for (const s of [-1, 1]) for (const q of [-1, 1]) { put("lamp", cx + s * 1.5, cz + q * 1.3); put("lamp", cx + s * 3.6, cz + q * 3.2); }

  // Fountain square, the white palace of the post, the domed corner where the main street forks.
  put("x_goddess", FOUNTAIN[0], FOUNTAIN[1]);
  ring(FOUNTAIN, 2.7, 12, (x, z, i) => put(i % 2 ? "x_bed" : "bush", x, z, 0, 0.8));
  const own = (x: number, z: number, w: number, dd: number) => clearRects(d, [rect(x - w / 2, z - dd / 2, x + w / 2, z + dd / 2)], 0.05);
  own(POST.x, POST.z, 5.6, 5.4); put("x_post", POST.x, POST.z);
  own(-3.2, -9.55, 5.2, 2); put("x_corner", -1.6, -9.85, 0);
  // The gate stands in flowers.
  ring(GATE, 3.0, 22, (x, z, i) => put(i % 2 ? "x_bed" : "bush", x, z, 0, 0.7));

  // Middle strip of the boulevard: plane trees, flower beds and small fountains.
  const strip = (pts: Vec[], from: number, to: number) => {
    let last: { x: number; z: number; dir: number } | null = null, len = 0;
    along(pts, 0, 1, (x, z, dir, k) => {
      len = k + 0.5;
      if (len > from && len < to && last && k % 8 !== 0) {
        const c = Math.cos(dir) * 0.46, s = Math.sin(dir) * 0.46, c0 = Math.cos(last.dir) * 0.46, s0 = Math.sin(last.dir) * 0.46;
        area([[last.x - c0, last.z + s0], [last.x + c0, last.z - s0], [x + c, z - s], [x - c, z + s]], "lawn", 0.09);
        if (k % 8 === 4) put("x_jet", x, z, 0, 0.7); else if (k % 8 !== 1) put("tree", (x + last.x) / 2, (z + last.z) / 2, 0, 0.72);
      }
      last = { x, z, dir };
    });
  };
  for (const r of d.roads) if (r.kind === "boulevard" && r.width === 3.6) { const l = r.pts.reduce((a, p, i) => a + (i ? Math.hypot(p[0] - r.pts[i - 1]![0], p[1] - r.pts[i - 1]![1]) : 0), 0); strip(r.pts, 1.5, l - 1.5); }

  // Station with its round garden.
  put("x_station", STATION.x, STATION.z);
  put("fountain", SOUTH[0], SOUTH[1], 0, 1.4); ring(SOUTH, 2, 12, (x, z, i) => put(i % 2 ? "x_bed" : "bush", x, z, 0, 0.7));

  // Top of the boulevard: the stadium, the leaning pair, the four towers.
  const top = (kind: PropKind, u: number, v: number, s = 1, seed = 0) => { const [x, z] = xz(u, v); put(kind, x, z, Math.PI / 4, s, seed); };
  top("x_stadium", UP + 9.6, -20.5); top("x_lean", UP - 4.3, LEAN, 1, 0); top("x_lean", UP + 4.3, LEAN, 1, 0.9);
  [-10.2, -4.4, 4.4, 10.2].forEach((o, i) => top("x_four", UP + o, FOUR + (i % 3 ? 0.6 : -0.6), 1, i / 4 + 0.05));

  // Lamps along the park paths: warm pools of light in the evening.
  for (const q of d.roads) if (q.kind === "path") along(q.pts, 0.42, 3.4, (x, z) => { if (d.shore(x, z) > 0.3) put("lamp", x, z); });
  // Lake: railing walk with lamps and trees in tubs, rowing boats on the water.
  for (let x = LAKE.x0; x <= LAKE.x1; x += 2.3) put("lamp", x, LAKE.z1 + 0.62);
  for (const [x, z, a] of [[27.2, 5.4, 0.6], [29.4, 7.6, 2], [32, 6.1, 4], [34.6, 8.1, 1.2], [35.3, 5.2, 5.2], [31, 8.6, 3], [27.4, 8.4, 5.6]] as const) put("x_row", x, z, a);

  // Corners the curved streets cut off stay green, but not as bare lawns.
  for (const l of d.lots) {
    if (l.form === "hall" && l.district !== "shopping") { l.form = "block"; l.floors = 5; }
    // Lower houses in front of the station.
    if (Math.abs(l.x - STATION.x) < 8 && l.z > STATION.z && l.z < STATION.z + 11) l.floors = Math.min(l.floors, 4);
    if (l.form === "tower" && lineDist(l.x, l.z, NORTH_XZ) < 9) l.floors += Math.round(l.seed * 7);
  }
}

export const madrid: CitySpec = {
  city: "madrid", arenaAt: 8.8,
  seed: 7102,
  w: 112, h: 140,
  start: [17.4, 13.5],
  grid: { x: [5.6, 7.2], z: [5.4, 6.9], street: 0.95, avenueEvery: 4, avenue: 1.8, offset: [AXIS, CROSS] },
  water: [
    { kind: "river", pts: [[-38, -80], [-39, -58], [-45, -38], [-50, -18], [-51, 2], [-46, 20], [-41, 38], [-43, 56], [-49, 80]], width: 3.4 },
    { kind: "sea", poly: rectUV(LAKE.x0, LAKE.z0, LAKE.x1, LAKE.z1), smooth: false },
  ],
  zones: [
    { district: "old_town", at: at(-13, 15), r: 1.45, floors: [4, 6], mix: { perimeter: 10, plaza: 0.9 } },
    { district: "shopping", at: at(-10, -16), r: 1.15, floors: [6, 8], mix: { perimeter: 9, plaza: 0.5, mall: 0.5 } },
    { district: "shopping", at: at(30, -24), r: 0.95, floors: [5, 7], mix: { perimeter: 10, plaza: 0.5 } },
    { district: "business", at: [UP, -42], r: 1.35, floors: [6, 12], mix: { towers: 3, perimeter: 5, plaza: 0.25 } },
    { district: "business", at: [UP, -18], r: 0.6, floors: [7, 10], mix: { towers: 3, perimeter: 5 } },
    { district: "university", at: [-16, -52], r: 1.35, floors: [4, 6], mix: { perimeter: 6, campus: 2, park: 0.5 } },
    { district: "residential", at: [-24, 52], r: 1.3, floors: [5, 7], mix: { perimeter: 9, rows: 2, park: 0.6, plaza: 0.3 } },
    { district: "residential", at: [26, 62], r: 1.2, floors: [5, 7], mix: { perimeter: 8, rows: 3, park: 0.6 } },
    { district: "residential", at: [50, 22], r: 1, floors: [5, 7], mix: { perimeter: 9, rows: 2, park: 0.5 } },
    { district: "residential", at: [-54, 40], r: 0.7, floors: [4, 6], mix: { perimeter: 7, rows: 3, park: 1 } },
  ],
  parks: [
    { fit: true, smooth: false, poly: rectUV(18.5, -3, 48, 34), trees: 66, species: ["tree", "tree2", "tree2", "tree2", "pine"], name: "Great park",
      paths: [
        [at(18.9, 12), at(24, 12), at(38.6, 12), at(49.6, 13)], [at(23.4, -0.1), at(23.6, 4), at(23.8, 12), at(24.5, 20), at(24, 34.1)],
        [at(24, 14), at(28, 21.6), at(32.6, 21.8)], [at(32.6, 21.8), at(40, 22.5), at(49.6, 23)], [at(39, 12), at(39, 4), at(38, -0.1)], [at(38.8, 12), at(39.5, 22), at(37, 34.1)],
      ],
      pond: { at: at(32.6, 25), rx: 4.4, ry: 1.9, turn: Math.PI / 4 },
      extras: [{ kind: "x_colonnade", at: at(31.2, 1.1) }, { kind: "x_roses", at: at(43.6, 17.6) }, { kind: "x_roses", at: at(21.2, 28.4) }, { kind: "kiosk", at: at(24.8, 1.4) }, { kind: "fountain", at: at(43.6, 6.6), s: 1.3 }] },
    // Palace gardens down to the river.
    { fit: true, poly: [[-49, -13], [-36, -17], [-26, -10], [-27, 0], [-36, 8], [-44, 14], [-48, 8]], trees: 70, species: ["tree2", "tree", "cypress", "cypress"], name: "Palace gardens",
      paths: [[at(-33.6, 25.05), at(-37, 25.6), at(-41.3, 24.4)], [at(-29.6, 27.4), at(-31.2, 30.4), at(-33.4, 34.3)]] },
    // West park with the old temple in its pool.
    { fit: true, poly: [[-36, -62], [-26, -52], [-22, -40], [-26, -28], [-38, -26], [-44, -36]], trees: 66, species: ["tree", "tree2", "tree2", "pine"], name: "West park",
      paths: [[at(-50, -14.7), at(-49.5, -4.4)], [at(-49.5, 3.4), at(-49.5, 5.7)], [at(-43.3, -9), at(-49.5, -8), at(-55.5, -7.6), at(-62.5, -6.5)]], extras: [{ kind: "x_temple", at: at(-49.5, -0.5) }] },
    // Woods beyond the river, riverside park further down.
    { fit: true, poly: [[-60, -71], [-46, -71], [-44, -56], [-50, -38], [-55, -18], [-56, 4], [-60, 5]], trees: 85, species: ["pine", "tree", "tree2", "tree2"], ground: "forest", name: "Woods" },
    { fit: true, poly: [[-43, 16], [-36, 26], [-32, 38], [-35, 50], [-46, 54], [-48, 36], [-51, 22]], trees: 62, species: ["tree2", "tree", "pine"], name: "River park", paths: [[at(-15, 43.3), at(-9, 45.5), at(-2.5, 49), at(3.5, 54.6), at(8.7, 59)], [at(-5.6, 50.35), at(-1.2, 50.35)], [at(-16.4, 50.35), at(-20.6, 50.35)]] },
    { fit: true, poly: [[-2, 74], [0, 60], [12, 58], [16, 74]], trees: 80, species: ["tree", "tree2", "pine"], paths: [[[-4, 67.6], [7, 63], [17, 70]]] },
    { fit: true, poly: [[40, -34], [58, -36], [58, -14], [44, -16]], trees: 78, species: ["tree", "tree2", "pine"], paths: [[[40, -26.4], [48, -24], [58, -27]]], pond: { at: [50, -20], rx: 3.4, ry: 2 } },
  ],
  areas: [
    { poly: rectUV(SQUARE.x0, SQUARE.z0, SQUARE.x1, SQUARE.z1), ground: "cobble", lift: 0.1, name: "Main square" },
    { poly: disc(FOUNTAIN, 3), ground: "lawn", lift: 0.09, name: "Fountain square" },
    { poly: disc(GATE, 3.4), ground: "lawn", lift: 0.09, name: "Gate" },
    { poly: disc(SOUTH, 2.3), ground: "lawn", lift: 0.09 },
    { poly: rectUV(STATION.x - 5.4, STATION.z - 3.9, STATION.x + 5.4, STATION.z + 4), ground: "plaza", lift: 0.1, name: "Station" },
    { poly: ellipse([UP + 9.6, -20.5], 5.4, 5.4), ground: "plaza", lift: 0.1, name: "Stadium" },
    ...[-1, 1].map((s) => ({ poly: ellipse([UP + s * 4.5, LEAN], 2.5, 2.8), ground: "plaza" as const, lift: 0.1 })),
    ...[-1, 1].map((s) => ({ poly: ellipse([UP + s * 7.3, FOUR], 5.4, 3.8), ground: "plaza" as const, lift: 0.1 })),
  ],
  boulevards: [
    { pts: [at(AXIS, CROSS + 4), at(AXIS, SOUTH[1] - 3.1)], width: 3.6, smooth: false },
    { pts: NORTH, width: 3.6, smooth: false },
    { pts: MAIN, width: 2.5, smooth: false },
    { pts: round(FOUNTAIN, 4), width: 1.9, smooth: false },
    { pts: round(GATE, 4.4), width: 1.9, smooth: false },
    { pts: round(SOUTH, 3.2), width: 1.7, smooth: false },
  ],
  bridges: ([[-41.5, -46], [-50.8, -4], [-46, 20], [-41.6, 47]] as const).map(([u, v], i) => { const [x, z] = xz(u, v); return { a: at(x + (i === 2 ? 1.8 : -4.2), z), b: at(x + (i === 2 ? 12.9 : 4.2), z), width: i === 2 ? 1 : 1.5, style: i % 2 ? "stone" as const : "arch" as const, snap: true }; }),
  landmarks: [
    { id: "royal_palace", at: at(PALACE[0], PALACE[1]), rot: 0, w: 13, d: 13, ground: "grass", margin: 0 },
    { id: "alcala_gate", at: at(GATE[0], GATE[1]), rot: Math.PI / 4, w: 5.1, d: 4.4, ground: "lawn", margin: 0 },
    { id: "crystal_palace", at: at(GLASS[0], GLASS[1]), rot: 0, w: 7.6, d: 6.4, ground: "grass", margin: 0.2 },
  ],
  streetTree: "tree",
  finish,
};
