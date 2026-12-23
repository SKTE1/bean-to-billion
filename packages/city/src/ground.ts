import { polyBox, uv, xz, type CityPlan, type GroundKind, type Vec } from "@b2b/plan";
import { darken, lighten, type MeshBuilder } from "./mesh";
import type { LayerName } from "./layers";
import type { CityStyle } from "./styles";
import { CURB } from "./buildings";

export const WATER_Y = -0.26;

/** Colour and tile of every kind of ground. */
export function groundPaint(st: CityStyle, k: GroundKind): { color: string; layer: LayerName } {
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
  // Markings.
  for (const r of plan.roads) {
    if (r.kind === "path") {
      const m = r.pts[r.pts.length >> 1]!;
      if (mine(m[0], m[1])) { b.paint(lighten(st.ground.dirt, 0.3), "gravel"); ribbon(b, r.pts, r.width, 0.105); }
      continue;
    }
    if (r.kind === "boulevard" || r.kind === "promenade" || r.kind === "tram") {
      const m = r.pts[r.pts.length >> 1]!;
      if (!mine(m[0], m[1])) continue;
      const w = r.width;
      b.paint(st.ground.paving, "paving"); ribbon(b, r.pts, w + 0.75, CURB + 0.016);
      if (r.kind === "promenade") continue;
      b.paint(asphalt.color, asphalt.layer); ribbon(b, r.pts, w, CURB + 0.024);
      b.paint(st.ground.line, "plain"); dashes(b, r.pts, 0.055, 0.34, 0.42, CURB + 0.032, mine, true);
      continue;
    }
    dashesFor(b, r.pts, r.width, r.kind === "avenue", st, mine);
  }
}

function dashes(b: MeshBuilder, pts: readonly Vec[], width: number, on: number, off: number, y: number, mine: (x: number, z: number) => boolean, all = false): void {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!, c = pts[i]!, l = Math.hypot(c[0] - a[0], c[1] - a[1]), dx = (c[0] - a[0]) / l, dz = (c[1] - a[1]) / l;
    for (let s = off / 2; s + on < l + 0.001; s += on + off) {
      const x = a[0] + dx * (s + on / 2), z = a[1] + dz * (s + on / 2);
      if (all || mine(x, z)) ribbon(b, [[a[0] + dx * s, a[1] + dz * s], [a[0] + dx * (s + on), a[1] + dz * (s + on)]], width, y);
    }
  }
}

function dashesFor(b: MeshBuilder, pts: readonly Vec[], width: number, avenue: boolean, st: CityStyle, mine: (x: number, z: number) => boolean): void {
  b.paint(st.ground.line, "plain");
  if (avenue) { const [a, c] = [pts[0]!, pts[1]!], h = a[0] === c[0]; for (const o of [-0.045, 0.045]) ribbonClipped(b, h ? [[a[0] + o, a[1]], [c[0] + o, c[1]]] : [[a[0], a[1] + o], [c[0], c[1] + o]], 0.03, 0.012, mine); }
  else dashes(b, pts, 0.045, 0.3, 0.45, 0.012, mine);
  void width;
}
function ribbonClipped(b: MeshBuilder, pts: Vec[], w: number, y: number, mine: (x: number, z: number) => boolean): void {
  const [a, c] = [pts[0]!, pts[1]!], l = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(1, Math.round(l / 2));
  for (let i = 0; i < n; i++) { const p = (k: number): Vec => [a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n]; const m = p(i + 0.5); if (mine(m[0], m[1])) ribbon(b, [p(i), p(i + 1)], w, y); }
}

/** The line where land meets water, as closed or open strings of points. */
export function shoreline(plan: CityPlan, step = 0.6): Vec[][] {
  if (!plan.hasWater) return [];
  const W = plan.w + 8, H = plan.h + 8, nx = Math.ceil(W / step), ny = Math.ceil(H / step), g = new Float32Array((nx + 1) * (ny + 1));
  const at = (i: number, j: number): Vec => xz(-W / 2 + i * step, -H / 2 + j * step);
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const [x, z] = at(i, j); g[j * (nx + 1) + i] = plan.shore(x, z) || 1e-6; }
  const v = (i: number, j: number) => g[j * (nx + 1) + i]!;
  // Edges are named so that the pieces of neighbouring cells can be strung together.
  const next = new Map<number, number>(), pos = new Map<number, Vec>();
  const hEdge = (i: number, j: number) => { const k = (j * (nx + 1) + i) * 2; if (!pos.has(k)) { const a = v(i, j), b = v(i + 1, j), t = a / (a - b), p = at(i, j), q = at(i + 1, j); pos.set(k, [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } return k; };
  const vEdge = (i: number, j: number) => { const k = (j * (nx + 1) + i) * 2 + 1; if (!pos.has(k)) { const a = v(i, j), b = v(i, j + 1), t = a / (a - b), p = at(i, j), q = at(i, j + 1); pos.set(k, [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } return k; };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = (v(i, j) > 0 ? 1 : 0) | (v(i + 1, j) > 0 ? 2 : 0) | (v(i + 1, j + 1) > 0 ? 4 : 0) | (v(i, j + 1) > 0 ? 8 : 0);
    if (c === 0 || c === 15) continue;
    const T = () => hEdge(i, j), B = () => hEdge(i, j + 1), L = () => vEdge(i, j), R = () => vEdge(i + 1, j);
    // Land on the left-hand side when walking from the first to the second edge.
    const add = (a: number, b: number) => next.set(a, b);
    switch (c) {
      case 1: add(L(), T()); break; case 2: add(T(), R()); break; case 3: add(L(), R()); break; case 4: add(R(), B()); break;
      case 5: add(L(), T()); add(R(), B()); break; case 6: add(T(), B()); break; case 7: add(L(), B()); break; case 8: add(B(), L()); break;
      case 9: add(B(), T()); break; case 10: add(T(), R()); add(B(), L()); break; case 11: add(B(), R()); break; case 12: add(R(), L()); break;
      case 13: add(R(), T()); break; case 14: add(T(), L()); break;
    }
  }
  const out: Vec[][] = [], ends = new Set(next.values());
  const walk = (s: number) => { const l: Vec[] = []; let k: number | undefined = s; while (k !== undefined) { l.push(pos.get(k)!); const n: number | undefined = next.get(k); next.delete(k); if (n === s) { l.push(pos.get(s)!); break; } k = n; } if (l.length > 2) out.push(l); };
  for (const k of [...next.keys()]) if (!ends.has(k)) walk(k);
  while (next.size) walk(next.keys().next().value!);
  return out;
}

/** Quay walls, beach edges and river banks. */
export function shoreMesh(b: MeshBuilder, plan: CityPlan, st: CityStyle): void {
  for (const line of shoreline(plan)) {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1]!, c = line[i]!, l = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (l < 1e-4) continue;
      const prev = line[Math.max(0, i - 2)]!, nxt = line[Math.min(line.length - 1, i + 1)]!;
      const norm = (p: Vec, q: Vec): Vec => { const m = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / m, -(q[0] - p[0]) / m]; };
      // Direction from the water into the land.
      let n1 = norm(prev, c), n2 = norm(a, nxt);
      const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
      if (plan.shore(mx + n1[0] * 0.3, mz + n1[1] * 0.3) < plan.shore(mx - n1[0] * 0.3, mz - n1[1] * 0.3)) { n1 = [-n1[0], -n1[1]]; n2 = [-n2[0], -n2[1]]; }
      const land = plan.groundAt(mx + n1[0] * 0.7, mz + n1[1] * 0.7);
      const soft = land === "sand" || land === "grass" || land === "forest" || land === "lawn";
      const w = soft ? 0.3 : 0.34, y = soft ? 0.04 : 0.13;
      const color = land === "sand" ? darken(st.ground.sand, 0.06) : soft ? lighten(st.ground.dirt, 0.12) : st.ground.quay;
      const A = (p: Vec, n: Vec, k: number, yy: number) => [p[0] + n[0] * k, yy, p[1] + n[1] * k] as const;
      const quad = (p: readonly [number, number, number], q: readonly [number, number, number], r: readonly [number, number, number], s: readonly [number, number, number]) => { const nx = (q[1] - p[1]) * (s[2] - p[2]) - (q[2] - p[2]) * (s[1] - p[1]), ny = (q[2] - p[2]) * (s[0] - p[0]) - (q[0] - p[0]) * (s[2] - p[2]); if (Math.abs(ny) > 1e-6 ? ny > 0 : nx * -n1[0] + ((q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0])) * -n1[1] > 0) b.quad(p, q, r, s, [0, 0, l, 0.4]); else b.quad(q, p, s, r, [0, 0, l, 0.4]); };
      if (soft) { b.paint(color, "sand"); quad(A(a, n1, -0.42, WATER_Y - 0.02), A(c, n2, -0.42, WATER_Y - 0.02), A(c, n2, 0.16, y + 0.03), A(a, n1, 0.16, y + 0.03)); quad(A(a, n1, 0.16, y + 0.03), A(c, n2, 0.16, y + 0.03), A(c, n2, w + 0.2, 0.052), A(a, n1, w + 0.2, 0.052)); }
      else {
        b.paint(darken(color, 0.16), "stone"); quad(A(a, n1, 0, WATER_Y - 0.1), A(c, n2, 0, WATER_Y - 0.1), A(c, n2, 0, y), A(a, n1, 0, y));
        b.paint(color, "plain"); quad(A(a, n1, 0, y), A(c, n2, 0, y), A(c, n2, w, y), A(a, n1, w, y));
        b.paint(darken(color, 0.1), "plain"); quad(A(c, n2, w, 0), A(a, n1, w, 0), A(a, n1, w, y), A(c, n2, w, y));
      }
    }
  }
}

export function bridgeMesh(b: MeshBuilder, plan: CityPlan, st: CityStyle): void {
  for (const g of plan.bridges) {
    const dx = g.b[0] - g.a[0], dz = g.b[1] - g.a[1], len = Math.hypot(dx, dz), w = g.width, stone = lighten(st.ground.quay, 0.1);
    b.push().move((g.a[0] + g.b[0]) / 2, 0, (g.a[1] + g.b[1]) / 2).turn(Math.atan2(dx, dz)); // the bridge runs along local z
    const deck = 0.17, L = len / 2;
    b.paint(g.style === "suspension" ? "#c8563d" : stone, g.style === "stone" ? "stone" : "plain").box(0, deck - 0.13, 0, w + 0.24, 0.13, len, { foot: 0 });
    b.paint(st.ground.asphalt, "asphalt").box(0, deck, 0, w - 0.36, 0.012, len, { foot: 0 });
    b.paint(st.ground.paving, "paving").box(-w / 2 + 0.05, deck, 0, 0.32, 0.03, len, { foot: 0 }).box(w / 2 - 0.05, deck, 0, 0.32, 0.03, len, { foot: 0 });
    b.paint(st.ground.line, "plain"); for (let z = -L + 0.4; z < L - 0.3; z += 0.78) b.box(0, deck + 0.012, z, 0.045, 0.004, 0.32, { foot: 0 });
    if (g.style === "stone" || g.style === "flat" || g.style === "arch") {
      b.paint(stone, "plain").box(-w / 2 - 0.1, deck, 0, 0.07, 0.13, len, { foot: 0 }).box(w / 2 + 0.1, deck, 0, 0.07, 0.13, len, { foot: 0 });
      const n = Math.max(2, Math.round(len / 2.6));
      for (let i = 1; i < n; i++) { const z = -L + (i * len) / n; b.paint(darken(stone, 0.08), "stone").box(0, WATER_Y - 0.1, z, w + 0.36, deck - WATER_Y - 0.02, 0.34); for (const q of [-1, 1]) b.paint("#ffe2a0", "plain").glow(1).box(q * (w / 2 + 0.1), deck + 0.36, z, 0.07, 0.07, 0.07, { foot: 0 }).paint("#4a4f58", "plain").box(q * (w / 2 + 0.1), deck + 0.1, z, 0.03, 0.27, 0.03, { foot: 0 }); }
      if (g.style === "arch") for (const q of [-1, 1]) { const N = 14, P = (i: number) => [q * (w / 2 + 0.1), deck + Math.sin((i / N) * Math.PI) * len * 0.2, -L * 0.8 + (i / N) * len * 0.8] as const; b.paint("#e9eef0", "plain"); for (let i = 0; i < N; i++) { b.beam(P(i), P(i + 1), 0.12); if (i) b.beam(P(i), [q * (w / 2 + 0.1), deck, P(i)[2]], 0.035); } }
    } else {
      const red = "#cf5d42", th = Math.min(6.4, Math.max(2.6, len * 0.16)), zs = [-L * 0.5, L * 0.5];
      for (const z of zs) for (const q of [-1, 1]) { b.paint(red, "plain").box(q * (w / 2 + 0.12), WATER_Y - 0.1, z, 0.22, th, 0.26, { taper: 0.8 }); }
      for (const z of zs) for (const y of [th * 0.42, th * 0.7, th * 0.94]) b.paint(red, "plain").box(0, WATER_Y - 0.1 + y, z, w + 0.2, 0.13, 0.16, { foot: 0 });
      const top = th - 0.36, cable = (z: number) => { const a = Math.abs(z); return a > L * 0.5 ? deck + 0.1 + (top - deck) * Math.pow(1 - (a - L * 0.5) / (L * 0.5), 1.5) : deck + 0.2 + (top - deck - 0.1) * Math.pow(a / (L * 0.5), 2); };
      b.paint("#e07a5f", "plain"); const N = 40;
      for (const q of [-1, 1]) for (let i = 0; i < N; i++) { const z0 = -L + (i * len) / N, z1 = z0 + len / N; b.beam([q * (w / 2 + 0.12), cable(z0), z0], [q * (w / 2 + 0.12), cable(z1), z1], 0.05); b.beam([q * (w / 2 + 0.12), cable(z1), z1], [q * (w / 2 + 0.12), deck, z1], 0.022); }
    }
    b.pop();
  }
}
