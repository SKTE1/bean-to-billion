import { inside, lineDist, uv, xz } from "../geom";
import type { CitySpec, PlanDraft, PropKind, Vec } from "../types";

/**
 * Brussels: a dense carpet of narrow gabled houses. A straight canal with a basin cuts the lower left corner, a ring of
 * trees draws a pentagon around the old centre, and the golden square lies in its middle below the royal park.
 * The nine spheres stand in the big park at the top, the triumphal arch in its own park on the right. Towers only in one
 * glass quarter by the canal on the left, and two that stand alone.
 */
const at = (x: number, z: number): Vec => uv(x, z);
const rect = (x0: number, z0: number, x1: number, z1: number): Vec[] => [at(x0, z0), at(x1, z0), at(x1, z1), at(x0, z1)];
/** The corners of the ring, in world axes; the first side runs along the canal. */
const RING: Vec[] = [[-22, 25.6], [23, 25.6], [33.5, -5], [2, -32.5], [-31, -7]];
const SQUARE = { x0: -2.1, z0: -1.1, x1: 11, z1: 12 };
const PALACE = { x: -11.2, z: -20.2 };
const CHURCH = { x: 18.4, z: -8 };

function finish(d: PlanDraft): void {
  const put = (kind: PropKind, x: number, z: number, rot = 0, s = 1, seed = d.rand.next()) => { d.props.push({ kind, x, z, rot, s, seed }); };
  const clear = (x: number, z: number, w: number, dd: number) => {
    const hit = (px: number, pz: number, m: number) => Math.abs(px - x) < w / 2 + m && Math.abs(pz - z) < dd / 2 + m;
    for (let i = d.lots.length - 1; i >= 0; i--) { const l = d.lots[i]!; if (Math.abs(l.x - x) < (w + l.w) / 2 && Math.abs(l.z - z) < (dd + l.d) / 2) d.lots.splice(i, 1); }
    for (let i = d.props.length - 1; i >= 0; i--) { const p = d.props[i]!; if (hit(p.x, p.z, 0.1)) d.props.splice(i, 1); }
  };
  // The main square: guild houses on two sides, terraces, the flower carpet in the middle.
  clear((SQUARE.x0 + SQUARE.x1) / 2, (SQUARE.z0 + SQUARE.z1) / 2, 13, 13);
  for (let i = 0; i < 5; i++) put("x_guild", -1.25, 5.55 + i * 1.36, Math.PI / 2, 1.34, (i * 0.23 + 0.05) % 1);
  for (const [i, x] of [-1.2, 0.05, 9.05, 10.32].entries()) put("x_guild", x, 3.15, 0, 1.24, (i * 0.31 + 0.4) % 1);
  put("x_carpet", 5, 8, 0, 1);
  for (let i = 0; i < 6; i++) put("umbrella", 0.35, 5.5 + i * 1.15, 0, 1);
  for (let i = 0; i < 5; i++) { put("umbrella", 9.7, 6.1 + i * 1.2, 0, 1); put(i % 2 ? "lamp" : "tree", 10.7, 5.6 + i * 1.45, 0, i % 2 ? 1 : 0.7); }
  for (let i = 0; i < 4; i++) put("lamp", 1.6 + i * 2.2, 11.6);
  for (let i = 0; i < 9; i++) put("tree", -1.4 + i * 1.5, -0.5, 0, 0.7);
  // The palace looks over the royal park.
  put("x_palace", PALACE.x, PALACE.z);
  clear(CHURCH.x, CHURCH.z, 5.4, 6.4); put("x_church", CHURCH.x, CHURCH.z);
  d.areas.push({ poly: [[CHURCH.x - 2.9, CHURCH.z - 3.2], [CHURCH.x + 2.9, CHURCH.z - 3.2], [CHURCH.x + 2.9, CHURCH.z + 3.2], [CHURCH.x - 2.9, CHURCH.z + 3.2]], ground: "plaza", lift: 0.07 });
  // The ring: a green strip with its own row of trees between the lanes.
  for (let i = 0; i < 5; i++) {
    const a = RING[i]!, b = RING[(i + 1) % 5]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
    for (let t = 3; t + 5 < l; t += 6.4) {
      const e = Math.min(l - 3, t + 5), c = (s: number, o: number): Vec => [a[0] + dx * s - dz * o, a[1] + dz * s + dx * o];
      d.areas.push({ poly: [c(t, -0.42), c(e, -0.42), c(e, 0.42), c(t, 0.42)], ground: "lawn", lift: 0.09 });
      for (let q = t + 0.6; q < e - 0.3; q += 1.25) { const [x, z] = c(q, 0); put("tree2", x, z, 0, 0.68); }
    }
  }
  // Lamps along the park paths, around the spheres and on the square: warm pools of light in the evening.
  for (const q of d.roads) if (q.kind === "path") for (let i = 1, run = 1.4; i < q.pts.length; i++) {
    const [ax, az] = q.pts[i - 1]!, [bx, bz] = q.pts[i]!, l = Math.hypot(bx - ax, bz - az);
    for (; run < l; run += 3.2) { const x = ax + ((bx - ax) * run) / l - ((bz - az) / l) * 0.42, z = az + ((bz - az) * run) / l + ((bx - ax) / l) * 0.42; if (d.shore(x, z) > 0.3) put("lamp", x, z); }
    run -= l;
  }
  const [sx, sz] = xz(-10, -47);
  for (let i = 0; i < 12; i++) put("lamp", sx + Math.cos((i / 12) * Math.PI * 2) * 3.3, sz + Math.sin((i / 12) * Math.PI * 2) * 3.3);
  for (let i = 0; i < 4; i++) { put("lamp", 1.4 + i * 2.4, 5.1); put("lamp", 1.4 + i * 2.4, 10.2); }
  // Small trees are the round, light kind; the halls of the inner city become rows of narrow houses.
  for (const p of d.props) if (p.kind === "tree" && p.s < 0.9) p.kind = "tree2";
  for (const l of d.lots) if (l.form === "hall" && l.district !== "business" && l.seed < 0.9) { l.form = "block"; l.floors = 5; }
  // The glass quarter gets a real skyline.
  for (const l of d.lots) if (l.form === "tower" && l.seed > 0.55) l.floors += Math.round(l.seed * 11);
  // Corners the ring cuts off become little gardens.
  for (const b of d.blocks) {
    if (b.pattern === "plaza" || b.pattern === "park") continue;
    const near = d.lots.filter((l) => Math.abs(l.x - b.x) < b.w / 2 && Math.abs(l.z - b.z) < b.d / 2);
    if (near.reduce((a, l) => a + l.w * l.d, 0) > b.w * b.d * 0.42) continue;
    b.ground = "lawn";
    for (let k = 0; k < 16; k++) {
      const x = b.x + d.rand.range(-0.44, 0.44) * b.w, z = b.z + d.rand.range(-0.44, 0.44) * b.d;
      const free = d.shore(x, z) > 0.8 && !near.some((l) => Math.abs(l.x - x) < l.w / 2 + 0.3 && Math.abs(l.z - z) < l.d / 2 + 0.3)
        && !d.areas.some((a) => inside(x, z, a.poly)) && !d.roads.some((q) => lineDist(x, z, q.pts) < q.width / 2 + 0.35) && !d.bridges.some((q) => lineDist(x, z, [q.a, q.b]) < 1.2)
        && !d.landmarks.some((q) => Math.hypot(q.x - x, q.z - z) < q.w / 2 + 0.5) && Math.hypot(x - CHURCH.x, z - CHURCH.z) > 3.5;
      if (free) put("tree2", x, z, 0, d.rand.range(0.7, 1));
    }
  }
  // Quays: trees on both banks, barges in the basin.
  for (let x = -60; x < 62; x += 1.7) for (const z of [28.05, 33.2]) if (d.shore(x, z) > 0.3 && !d.bridges.some((b) => Math.abs(b.a[0] - x) < 1.6)) put("tree2", x, z, 0, 0.66);
  for (const [x, z] of [[3, 34.5], [6, 35.8], [9.5, 34.2]] as const) put("x_barge", x, z, Math.PI / 2);
  for (const [x, z] of [[-14, 29.3], [21, 31.9], [-33, 31.7]] as const) put("x_barge", x, z, Math.PI / 2);
  // Two towers stand alone; everything else in the centre stays low.
  for (const [u, v, f] of [[31, 23, 23], [17, -29, 19]] as const) {
    const [x, z] = xz(u, v);
    const l = d.lots.filter((q) => q.size === "l" && q.w < 5 && q.d < 5).sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z))[0];
    if (l) { l.form = "tower"; l.floors = f; l.play = false; }
  }
}

export const brussels: CitySpec = {
  city: "brussels",
  seed: 7103,
  w: 112, h: 140,
  start: [-1, 13],
  grid: { x: [5.4, 7.3], z: [5.2, 6.8], street: 0.9, avenueEvery: 5, avenue: 1.7, offset: [-3, -2] },
  water: [
    { kind: "river", pts: [at(-95, 30.6), at(0, 30.6), at(95, 30.6)], width: 3.8 },
    { kind: "sea", poly: rect(0.5, 31, 12.5, 37.4), smooth: false },
  ],
  zones: [
    { district: "old_town", at: [-3, 14], r: 1.5, floors: [3, 5], mix: { perimeter: 10, plaza: 0.5 } },
    { district: "shopping", at: [14, -6], r: 1.05, floors: [3, 5], mix: { perimeter: 8, mall: 0.8, plaza: 0.5 } },
    { district: "shopping", at: [-20, -8], r: 0.7, floors: [3, 5], mix: { perimeter: 8, plaza: 0.5 } },
    { district: "business", at: [-46, -20], r: 0.95, floors: [7, 27], mix: { towers: 7, plaza: 0.7, perimeter: 1 } },
    { district: "business", at: [40, -24], r: 0.75, floors: [4, 7], mix: { perimeter: 4, plots: 3, plaza: 0.6 } },
    { district: "university", at: [28, 36], r: 1.7, floors: [3, 4], mix: { perimeter: 5, campus: 2, park: 0.5 } },
    { district: "residential", at: [-14, 54], r: 1.2, floors: [3, 4], mix: { perimeter: 9, garden: 0.8, park: 0.5 } },
    { district: "residential", at: [-46, 16], r: 0.8, floors: [3, 4], mix: { perimeter: 9, garden: 0.8, park: 0.4 } },
    { district: "residential", at: [34, -54], r: 1.1, floors: [2, 4], mix: { perimeter: 6, garden: 3, park: 0.6 } },
    { district: "residential", at: [-46, -56], r: 0.9, floors: [2, 3], mix: { perimeter: 5, garden: 4, park: 0.5 } },
    { district: "residential", at: [50, 28], r: 0.8, floors: [3, 4], mix: { perimeter: 8, garden: 1, park: 0.4 } },
  ],
  parks: [
    // The royal park: straight paths that meet at a round pond.
    { at: at(-11.2, -9.3), w: 15.4, d: 14, trees: 150, species: ["tree2", "tree2", "tree"], name: "Royal park",
      paths: [[at(-18, -15.6), at(-11.2, -9.3), at(-4.4, -3.2)], [at(-4.4, -15.6), at(-11.2, -9.3), at(-18, -3.2)], [at(-11.2, -15.8), at(-11.2, -3)]],
      pond: { at: at(-11.2, -9.3), rx: 1.7, ry: 1.7 }, extras: [{ kind: "x_jet", at: at(-11.2, -9.3) }] },
    { fit: true, poly: [[-34, -78], [-36, -52], [-28, -38], [-10, -35], [8, -38], [17, -50], [14, -78]], trees: 72, species: ["tree2", "tree2", "tree", "pine"], name: "Park of the spheres",
      paths: [[[-10, -34], [-10, -42.6]], [[-34, -56], [-20, -51], [-10, -52], [4, -50], [15, -56]], [[-27, -40], [-17, -47]], [[-10, -52], [-12, -62], [-8, -76]]],
      pond: { at: [-24.5, -46], rx: 5.4, ry: 3 }, extras: [{ kind: "x_greenhouse", at: [6.5, -44], rot: Math.PI / 4 }, { kind: "flowers", at: [-14, -39], s: 1.6 }, { kind: "flowers", at: [-6, -39], s: 1.6 }] },
    { fit: true, poly: [[30, -15], [54, -15], [54, 13], [30, 13]], smooth: false, trees: 85, species: ["tree2", "tree2", "tree2", "tree"], name: "Jubilee park",
      paths: [[[41, 15.6], [41, -0.2]], [[29, 5], [41, 6], [53, 5]], [[30.2, -14], [35, 1], [41, 6]], [[53, -12], [47, 1], [41, 6]]] },
    { fit: true, poly: [[-60, 28], [-44, 24], [-31, 30], [-29, 44], [-38, 53], [-60, 52]], trees: 72, species: ["tree2", "tree2", "tree", "pine"], paths: [[[-60, 38], [-44, 36], [-30, 40]], [[-44, 25], [-43, 38], [-46, 52]]], pond: { at: [-38, 41], rx: 3.6, ry: 2.4 } },
    { fit: true, poly: [[18, 74], [20, 58], [32, 50], [48, 48], [62, 52], [62, 74]], trees: 120, species: ["tree2", "tree2", "tree2", "pine"], ground: "forest", paths: [[[20, 66], [34, 58], [46, 60], [60, 56]]], pond: { at: [40, 62], rx: 6, ry: 3 } },
    // Two long ponds in a green valley.
    { fit: true, poly: [[8, 34], [16, 32], [22, 40], [23, 52], [19, 54], [12, 47]], trees: 70, species: ["tree2", "tree2", "tree"], pond: { at: [16, 42.5], rx: 2.3, ry: 5.2, turn: -0.35 } },
  ],
  areas: [
    { poly: rect(SQUARE.x0, SQUARE.z0, SQUARE.x1, SQUARE.z1), ground: "cobble", lift: 0.095, name: "Main square" },
    { poly: rect(PALACE.x - 7.3, PALACE.z - 3.4, PALACE.x + 7.3, PALACE.z + 3), ground: "plaza", lift: 0.06 },
  ],
  boulevards: [
    { pts: [...RING, RING[0]!].map(([x, z]) => at(x, z)), width: 3, smooth: false },
    { pts: [at(-31, -7), [-11, -34.5]], width: 1.9, smooth: false },
    { pts: [at(33.5, -5), [41, 26], [41, 15.6]], width: 1.9, smooth: false },
    { pts: [[41, 26], [38, 47]], width: 1.9, smooth: false },
  ],
  bridges: [-39.4, -19, -3, 19, 34.9].map((x) => ({ a: at(x, 28.2), b: at(x, 33), width: 1.5, style: "stone" as const, snap: true })),
  landmarks: [
    { id: "town_hall", at: at(4.6, 2.5), rot: 0, w: 7.2, d: 3.4, ground: "cobble", margin: 0.2 },
    { id: "atomium", at: [-10, -47], rot: Math.PI / 4, w: 9.4, d: 9.4, ground: "grass", margin: 0.3 },
    { id: "jubilee_arch", at: [41, -3], rot: Math.PI / 4, w: 15, d: 5.4, ground: "grass", margin: 0.6 },
  ],
  streetTree: "tree2",
  boatLanes: [[at(-70, 30.6), at(0, 30.6), at(70, 30.6)]],
  finish,
};
