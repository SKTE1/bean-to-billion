import { polyBox, uv, xz, type CityPlan, type GroundKind, type Vec } from "@b2b/plan";
import { darken, lighten, mix, type MeshBuilder, type Rgb } from "./mesh";
import type { LayerName } from "./layers";
import type { CityStyle } from "./styles";
import { CURB } from "./buildings";
import { along, piece, streetsOf } from "./streets";

export { WATER_Y } from "./shore";

/** Colour and tile of every kind of ground. */
export function groundPaint(st: CityStyle, k: GroundKind): { color: string | Rgb; layer: LayerName } {
  const g = st.ground;
  switch (k) {
    case "asphalt": return { color: g.asphalt, layer: "asphalt" };
    case "paving": return { color: g.paving, layer: "paving" };
    case "plaza": return { color: g.plaza, layer: "paving" };
    case "cobble": return { color: g.cobble, layer: "cobble" };
    case "lawn": return { color: g.lawn, layer: "grass" };
    case "grass": return { color: g.grass, layer: "grass" };
    case "forest": return { color: g.forest, layer: "grass" };
    case "sand": return { color: g.sand, layer: "sand" };
    case "dirt": return { color: g.dirt, layer: "gravel" };
    case "crop": return { color: mix(g.sand, "#d9b24a", 0.55), layer: "grass" };
    case "wood": return { color: "#c79e72", layer: "wood" };
    case "dock": return { color: g.dock, layer: "paving" };
    case "court": return { color: "#d98d66", layer: "plain" };
    case "water": return { color: st.water.shallow, layer: "plain" };
  }
}

/** Flat band along a line. */
export function ribbon(b: MeshBuilder, pts: readonly Vec[], width: number, y: number, tile = 1): void {
  const n = pts.length;
  const side = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)]!, c = pts[Math.min(n - 1, i + 1)]!, l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    const nx = (c[1] - a[1]) / l, nz = -(c[0] - a[0]) / l;
    return [[p[0] + (nx * width) / 2, p[1] + (nz * width) / 2], [p[0] - (nx * width) / 2, p[1] - (nz * width) / 2]] as const;
  });
  let at = 0;
  for (let i = 1; i < n; i++) {
    const [a, c] = side[i - 1]!, [d, e] = side[i]!, l = Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
    b.quad([c[0], y, c[1]], [e[0], y, e[1]], [d[0], y, d[1]], [a[0], y, a[1]], [at * tile, 0, (at + l) * tile, width * tile]);
    at += l;
  }
}

const chamfer = (x0: number, z0: number, x1: number, z1: number, c: number): Vec[] => [[x0 + c, z0], [x1 - c, z0], [x1, z0 + c], [x1, z1 - c], [x1 - c, z1], [x0 + c, z1], [x0, z1 - c], [x0, z0 + c]];

export interface GroundTile { u0: number; v0: number; u1: number; v1: number }

/** Streets, blocks, parks and markings whose middle lies in this tile of the map. */
export function groundChunk(b: MeshBuilder, plan: CityPlan, st: CityStyle, t: GroundTile): void {
  const mine = (x: number, z: number) => { const [u, v] = uv(x, z); return u >= t.u0 && u < t.u1 && v >= t.v0 && v < t.v1; };
  const corner = (u: number, v: number) => { const [x, z] = xz(u, v); return [x, 0, z] as const; };
  const asphalt = groundPaint(st, "asphalt");
  b.paint(asphalt.color, asphalt.layer).quad(corner(t.u0, t.v1), corner(t.u1, t.v1), corner(t.u1, t.v0), corner(t.u0, t.v0), [t.u0, t.v0, t.u1, t.v1]);
  for (const k of plan.blocks) {
    if (!mine(k.x, k.z)) continue;
    const x0 = k.x - k.w / 2, x1 = k.x + k.w / 2, z0 = k.z - k.d / 2, z1 = k.z + k.d / 2, walk = groundPaint(st, "paving");
    b.paint(lighten(st.ground.paving, 0.12), "plain").prism(chamfer(x0, z0, x1, z1, 0.28), 0, CURB, { foot: 0.2, top: walk });
    if (k.ground !== "paving") { const g = groundPaint(st, k.ground); b.paint(g.color, g.layer).flat(chamfer(x0 + 0.26, z0 + 0.26, x1 - 0.26, z1 - 0.26, 0.2), CURB + 0.012); }
    else if (k.pattern === "perimeter" || k.pattern === "rows") { const g = groundPaint(st, "lawn"); b.paint(g.color, g.layer).flat(chamfer(x0 + 1.8, z0 + 1.8, Math.max(x0 + 2, x1 - 1.8), Math.max(z0 + 2, z1 - 1.8), 0.05), CURB + 0.012); }
  }
  for (const a of plan.areas) {
    const box = polyBox(a.poly);
    if (!mine((box.x0 + box.x1) / 2, (box.z0 + box.z1) / 2)) continue;
    const g = groundPaint(st, a.ground), edge = a.ground === "sand" || a.ground === "forest" ? g.color : st.ground.quay;
    b.paint(edge, "plain").prism(a.poly, 0, a.lift, { foot: 0.1, top: g });
  }
  // The rows on a field.
  b.detail("near");
  for (const a of plan.areas) if (a.ground === "crop") {
    const q = polyBox(a.poly);
    if (!mine((q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2)) continue;
    b.paint(darken(groundPaint(st, "crop").color, 0.12), "grass");
    for (let z = q.z0 + 0.3; z < q.z1 - 0.1; z += 0.42) ribbon(b, [[q.x0 + 0.12, z], [q.x1 - 0.12, z]], 0.13, a.lift + 0.012);
  }
  b.detail("auto");
  // Markings.
  // A road belongs to the tile of its middle, or of the point closest to it that lies on the map.
  const { bounds: map } = plan, over = (p: Vec) => { const [u, v] = uv(p[0], p[1]); return Math.max(0, Math.abs(u - map.u) - map.w / 2) + Math.max(0, Math.abs(v - map.v) - map.h / 2); };
  const middle = (pts: readonly Vec[]) => { const m = pts[pts.length >> 1]!; return over(m) > 0 ? pts.reduce((a, p) => (over(p) < over(a) ? p : a), m) : m; };
  for (const r of plan.roads) {
    if (r.kind === "path") {
      const m = middle(r.pts);
      if (mine(m[0], m[1])) { b.paint(lighten(st.ground.dirt, 0.3), "gravel"); ribbon(b, r.pts, r.width, 0.105); }
      continue;
    }
    if (r.kind === "boulevard" || r.kind === "promenade" || r.kind === "tram" || r.kind === "motorway") {
      const m = middle(r.pts);
      if (!mine(m[0], m[1])) continue;
      const w = r.width;
      b.paint(st.ground.paving, "paving"); ribbon(b, r.pts, w + (r.kind === "motorway" ? 0.3 : 0.75), CURB + 0.016);
      if (r.kind === "promenade") continue;
      b.paint(asphalt.color, asphalt.layer); ribbon(b, r.pts, w, CURB + 0.024);
    }
  }
  markings(b, plan, st, mine);
  // Street trees stand in a square of soil with a stone edge.
  b.detail("near");
  for (const p of plan.props) if ((p.kind === "tree" || p.kind === "tree2" || p.kind === "palm" || p.kind === "pine") && mine(p.x, p.z)) {
    const g = plan.groundAt(p.x, p.z);
    if (g !== "paving" && g !== "plaza" && g !== "cobble") continue;
    const y = g === "paving" ? CURB : 0.1, sq = (r: number): Vec[] => [[p.x - r, p.z - r], [p.x + r, p.z - r], [p.x + r, p.z + r], [p.x - r, p.z + r]];
    b.paint(lighten(st.ground.quay, 0.2), "plain").flat(sq(0.17), y + 0.016); b.paint(darken(st.ground.dirt, 0.4), "gravel").flat(sq(0.135), y + 0.022);
  }
  b.detail("auto");
}

/** Lane lines between the crossings, and crosswalks where streets meet. */
function markings(b: MeshBuilder, plan: CityPlan, st: CityStyle, mine: (x: number, z: number) => boolean): void {
  const { ways, crossings } = streetsOf(plan), p = [0, 0, 0, 0], high = (k: string) => k === "boulevard" || k === "tram" || k === "motorway";
  for (const w of ways) {
    if (w.kind === "bridge") continue;
    const main = w.kind !== "street";
    for (const end of [0, 1]) {
      const n = end ? w.to : w.from;
      if (n < 0 || crossings[n]!.ways.length < 3) continue;
      const edge = end ? w.b : w.a, back = end ? -1 : 1;
      along(w, edge + back * 0.2, p);
      const [x, z, dx, dz] = p as [number, number, number, number];
      if (!mine(x, z)) continue;
      const up = high(w.kind) || crossings[n]!.ways.some((k) => high(ways[k]!.kind));
      // The mouth of a side street lies over the pavement of the boulevard.
      if (up && !high(w.kind)) { b.detail("main").paint(st.ground.asphalt, "asphalt"); ribbon(b, end ? piece(w, w.b - 0.75, w.len) : piece(w, 0, w.a + 0.75), w.width, CURB + 0.0225); }
      b.detail("near").paint(st.ground.line, "plain");
      const y = up ? CURB + 0.034 : 0.012, k = Math.max(3, Math.round((w.width - 0.16) / 0.15)), step = (w.width - 0.16) / k;
      for (let i = 0; i < k; i++) { const o = (i + 0.5) * step - (w.width - 0.16) / 2, cx = x - dz * o, cz = z + dx * o; ribbon(b, [[cx - dx * 0.115, cz - dz * 0.115], [cx + dx * 0.115, cz + dz * 0.115]], step * 0.52, y); }
    }
    if (w.green) continue;
    b.detail("near").paint(st.ground.line, "plain");
    const y = high(w.kind) ? CURB + 0.034 : 0.012, a = w.a + 0.45, e = w.b - 0.45;
    if (w.kind === "avenue") { const n = Math.max(1, Math.round((e - a) / 2)); if (e > a) for (let i = 0; i < n; i++) { along(w, a + ((e - a) * (i + 0.5)) / n, p); if (mine(p[0]!, p[1]!)) for (const o of [-0.04, 0.04]) ribbon(b, piece(w, a + ((e - a) * i) / n, a + ((e - a) * (i + 1)) / n).map(([x, z]): Vec => [x - p[3]! * o, z + p[2]! * o]), 0.026, y); } }
    else for (let s = a; s + 0.3 < e; s += 0.75) { along(w, s + 0.15, p); if (mine(p[0]!, p[1]!)) ribbon(b, piece(w, s, s + 0.3), main ? 0.055 : 0.042, y); }
  }
  b.detail("auto");
}
