import type { PropKind } from "@b2b/plan";
import { lighten, mix, type MeshBuilder, type P2, type V3 } from "../mesh";
import { hullShape } from "../props";
import { jack } from "../monuments/london";
import { clockFace, curve, octo } from "../monuments/shapes";
import type { CityStyle } from "./types";

/** London: yellow and red brick with white frames, slate roofs full of chimneys, cream stucco, deep green parks, a silver river. */

const RED = "#cf3a30", STONE = "#efe4cd", WHITE = "#f7f2e6", SLATE = "#6d7683", BRICK = "#b8624a", STOCK = "#d8b684", GOLD = "#e8b74e", LAMP = "#ffe0a0", DARK = "#2c313b", STEEL = "#dbe5ea", LEAD = "#8b9ba6", POT = "#c9764f";
const LEAVES: [string, string] = ["#3f7a45", "#86b654"];

const ring = (r: number, n: number, turn = 0): P2[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + turn; return [Math.cos(a) * r, Math.sin(a) * r]; });
const oval = (w: number, d: number, n = 24): P2[] => ring(1, n).map(([x, z]) => [x * w, z * d] as P2);

/** Soft crown of leaves in few triangles: this is the greenest city of all. */
function crown(b: MeshBuilder, x: number, y: number, z: number, r: number, c = LEAVES): void {
  const at = (a: number): P2 => [Math.cos(a) * r, Math.sin(a) * r * 0.86];
  b.paint(mix(c[0], c[1], 0.12), "leaf").sway(0.8).lathe(x, y, z, [at(-1.2), at(-0.1)], 6); b.paint(mix(c[0], c[1], 0.52), "leaf").sway(0.8).lathe(x, y, z, [at(-0.1), at(0.8)], 6);
  b.paint(c[1], "leaf").sway(0.8).cyl(x, y + Math.sin(0.8) * r * 0.86, z, Math.cos(0.8) * r, r * 0.24, { r2: 0.004, seg: 6, cap: false });
}
/** Chimney stack with a row of clay pots, its long side along z. */
function stack(b: MeshBuilder, x: number, y: number, z: number, len: number, h: number, color: string): void {
  b.paint(color, "brick").box(x, y, z, 0.13, h, len, { foot: 0, skip: "bl" }); b.paint(lighten(color, 0.25), "plain").box(x, y + h, z, 0.17, 0.035, len + 0.04, { foot: 0, skip: "bl" });
  b.paint(POT, "plain"); const n = Math.max(2, Math.min(3, Math.round(len / 0.16))); for (let i = 0; i < n; i++) b.box(x, y + h + 0.03, z - len / 2 + ((i + 0.5) * len) / n, 0.06, 0.1, 0.06, { taper: 0.8, foot: 0, skip: "bl" });
}
/** Portico facing +z: columns, beam and pediment. */
function portico(b: MeshBuilder, x: number, z: number, w: number, h: number, n: number, y = 0): void {
  b.paint(WHITE, "plain").glow(0.18); for (let i = 0; i < n; i++) b.cyl(x - w / 2 + 0.08 + ((w - 0.16) * i) / (n - 1), y, z, 0.065, h, { seg: 7, cap: false });
  b.box(x, y + h, z - 0.1, w + 0.1, 0.14, 0.42, { foot: 0 }); b.paint(LEAD, "metal").gable(x, y + h + 0.14, z - 0.1, w + 0.1, 0.42, 0.34, { axis: "z", over: 0.02, wall: STONE });
}
/** Dome on a ring of columns with a lantern on top. */
function drum(b: MeshBuilder, y: number, r: number, color: string, s = 1): void {
  b.paint(STONE, "stone").glow(0.32).cyl(0, y, 0, r * 1.06, 0.3 * s, { seg: 20 }); b.paint("#d8c49c", "plain").glow(0.55).cyl(0, y + 0.3 * s, 0, r * 0.84, 0.72 * s, { seg: 16, cap: false });
  b.paint(WHITE, "plain").glow(0.25); for (const [x, z] of ring(r * 0.98, 16)) b.cyl(x, y + 0.3 * s, z, 0.055 * s, 0.72 * s, { seg: 5, cap: false }); b.cyl(0, y + 1.02 * s, 0, r * 1.1, 0.1 * s, { seg: 20 }).cyl(0, y + 1.12 * s, 0, r * 0.93, 0.2 * s, { seg: 20 });
  b.paint(color, "metal").glow(0.22).lathe(0, y + 1.32 * s, 0, curve(7, (t) => [Math.cos(t * 1.42) * r * 0.92, Math.sin(t * 1.42) * r * 1.08, 0]).map((p) => [p[0], p[1]] as P2), 20, 16);
  const t = y + 1.32 * s + r * 1.05; b.paint(WHITE, "plain").glow(0.5).cyl(0, t, 0, r * 0.2, 0.42 * s, { seg: 8 }); b.paint(LAMP, "plain").glow(1).cyl(0, t + 0.08 * s, 0, r * 0.215, 0.2 * s, { seg: 8, cap: false });
  b.paint(color, "plain").glow(0.3).dome(0, t + 0.42 * s, 0, r * 0.2, r * 0.22, 8, 3); b.paint(GOLD, "plain").glow(0.8).ball(0, t + 0.42 * s + r * 0.26, 0, 0.075 * s, 7, 5).box(0, t + 0.42 * s + r * 0.26, 0, 0.035, 0.42 * s, 0.035, { foot: 0 }).box(0, t + 0.62 * s + r * 0.26, 0, 0.2 * s, 0.035, 0.035, { foot: 0 });
}
/** Glass body from rounded floors: a ring of points per level. */
function skin(b: MeshBuilder, rows: readonly (readonly P2[])[], ys: readonly number[], u: number, v: number, color: string, layer: "glass" | "glass_dark" | "bands" = "glass"): void {
  b.paint(color, layer).surface(rows.map((o, i) => [...o, o[0]!].map(([x, z]) => [x, ys[i]!, -z] as V3)), u, v);
}
const podium = (b: MeshBuilder, w: number, d: number) => { b.paint(STEEL, "london_pub").box(0, 0, 0, w, 0.42, d, { floors: 1, bay: 0.6, top: { color: "#c9ccca", layer: "gravel" } }); };

const PROPS: Partial<Record<PropKind, (b: MeshBuilder, p: { s: number; seed: number }) => void>> = {
  tree: (b, { s, seed }) => {
    const h = 0.64 * s; b.paint("#8a7a62", "plain").cyl(0, 0, 0, 0.045 * s, h * 0.7, { seg: 4, cap: false });
    crown(b, 0, h, 0, 0.39 * s); if (seed > 0.62) crown(b, 0.18 * s, h - 0.12 * s, 0.14 * s, 0.25 * s);
  },
  tree2: (b, { s }) => { b.paint("#8a7a62", "plain").cyl(0, 0, 0, 0.05 * s, 0.4 * s, { seg: 4, cap: false }); crown(b, 0, 0.62 * s, 0, 0.35 * s, ["#5a8a3e", "#a9c860"]); crown(b, -0.03 * s, 0.94 * s, 0.02, 0.25 * s, ["#6c9a48", "#b6d06a"]); },
  // ── Towers in odd shapes: the City, the point across the river, the docks (3 × 3 units each) ──
  /** A slim glass pickle with dark spirals. */
  x_gherkin: (b, p) => {
    b.scale(p.s); const H = 7.2, R = (t: number) => t < 0.36 ? 1 + 0.26 * Math.sin((t / 0.36) * (Math.PI / 2)) : 1.26 * Math.cos(((t - 0.36) / 0.64) * 1.53) ** 0.72;
    b.paint("#d9d2c4", "paving").cyl(0, 0, 0, 1.45, 0.05, { seg: 20 });
    for (let k = 0; k < 14; k++) { const t0 = k / 14, t1 = (k + 1) / 14; for (let q = 0; q < 6; q++) for (const dark of [0, 1]) {
      const seg = (t: number, tw: number): V3[] => Array.from({ length: 3 }, (_, i) => { const a = -(((q + dark * 0.5 + i / 4) / 6) * Math.PI * 2 + tw * 1.9); return [Math.cos(a) * R(t), 0.05 + t * H, Math.sin(a) * R(t)]; });
      b.paint(dark ? "#5f93a0" : "#cfe9ee", dark ? "glass_dark" : "glass").surface([seg(t0, t0), seg(t1, t1)], 2, 2); } }
    b.paint(LAMP, "plain").glow(1).cyl(0, H - 0.12, 0, 0.2, 0.1, { seg: 12 }); b.paint(DARK, "plain").glow(0.2).dome(0, H - 0.02, 0, 0.19, 0.16, 12, 3);
  },
  /** Cheese wedge: one straight side, one long slope. */
  x_wedge: (b, p) => {
    b.scale(p.s); podium(b, 2.7, 2.7); const H = 7.6, X = 1.05, z0 = 1.2, z1 = -0.55, B = -1.2;
    b.paint("#cfe4ec", "glass").quad([-X, 0.42, z0], [X, 0.42, z0], [X, H, z1], [-X, H, z1], [0, 0, 5, 24]);
    b.paint("#9fc3d3", "glass_dark"); for (const s of [1, -1]) { const q: V3[] = [[s * X, 0.42, z0], [s * X, 0.42, B], [s * X, H, B], [s * X, H, z1]]; if (s > 0) b.quad(q[0]!, q[1]!, q[2]!, q[3]!, [0, 0, 5, 24]); else b.quad(q[1]!, q[0]!, q[3]!, q[2]!, [0, 0, 5, 24]); }
    b.paint("#e7b23f", "bands").box(0, 0.42, B - 0.12, 1.5, H - 0.1, 0.5, { floors: 22, bay: 0.5, foot: 0 }); b.paint(WHITE, "plain").glow(0.8).box(0, H, (z1 + B) / 2, 2 * X, 0.07, z1 - B + 0.05, { foot: 0 });
    b.paint(STEEL, "plain").glow(0.35); for (const s of [-1, 1]) b.beam([s * (X + 0.02), 0.42, z0 + 0.02], [s * (X + 0.02), H, z1 + 0.02], 0.07); for (let i = 1; i < 5; i++) { const y = 0.42 + ((H - 0.42) * i) / 5, z = z0 + (z1 - z0) * (i / 5); b.box(X + 0.01, y, (z + B) / 2, 0.05, 0.06, z - B, { foot: 0 }); }
  },
  /** Grows wider towards the top and carries a garden under a glass vault. */
  x_walkie: (b, p) => {
    b.scale(p.s); podium(b, 2.6, 2.4); const H = 5.6, o = (t: number): P2[] => { const w = 0.86 + 0.36 * t * t + 0.05 * t, d = 0.72 + 0.4 * t * t, n: P2[] = []; for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** 5 + Math.abs(s) ** 5) ** -0.2; n.push([c * k * w, s * k * d]); } return n; };
    const ts = [0, 0.2, 0.4, 0.6, 0.8, 1]; skin(b, ts.map(o), ts.map((t) => 0.42 + t * H), 14, 19, "#d6e4ea", "bands");
    const top = o(1), y = 0.42 + H; b.paint("#8fbf62", "grass").flat(top, y + 0.02); for (const [x, z] of [[-0.6, 0.3], [0.1, 0.5], [0.7, 0.2]] as const) crown(b, x, y + 0.16, z, 0.17);
    b.paint("#e2f2f6", "glass").glow(0.5).surface([1, -1].map((s) => curve(7, (t) => [s * 1.2, y + Math.sin(t * Math.PI) * 0.62, Math.cos(t * Math.PI) * 1.02 - 0.12 + 0])), 7, 5);
  },
  /** Splinters of glass that do not quite meet at the top. */
  x_shard: (b, p) => {
    b.scale(p.s); podium(b, 2.6, 2.6); const H = 12.4, B = 1.12, T = 0.06;
    for (let k = 0; k < 4; k++) { b.push().turn((k * Math.PI) / 2); const h = H - [0, 0.7, 0.35, 1][k]!, e = B + (T - B) * (h / H);
      b.paint(k % 2 ? "#b9dbe8" : "#d9edf3", "glass").quad([-B * 0.93, 0.42, B], [B * 0.93, 0.42, B], [e * 0.72, h, e], [-e * 0.8, h, e], [0, 0, 5, 36]); b.paint("#eaf6f9", "plain").glow(0.4).beam([B * 0.93, 0.42, B], [e * 0.72, h, e], 0.045, 0.03); b.pop(); }
    b.paint("#7fb0c4", "glass_dark").box(0, 0.42, 0, 2 * B * 0.94, H - 2.4, 2 * B * 0.94, { floors: 32, bay: 0.5, taper: 0.22, foot: 0 }); b.paint("#fff1cc", "plain").glow(1).box(0, H - 2, 0, 0.34, 1.1, 0.34, { taper: 0.4, foot: 0 }); b.paint("#ff5b45", "plain").glow(1).box(0, H - 0.75, 0, 0.07, 0.07, 0.07, { foot: 0 });
  },
  /** Steel building that wears its pipes, stairs and lifts outside. */
  x_lift: (b, p) => {
    b.scale(p.s); podium(b, 2.7, 2.6); b.paint("#c9d6da", "glass_dark").box(0, 0.42, 0, 1.6, 3.9, 2, { floors: 13, bay: 0.4, foot: 0, top: { color: "#aeb6ba", layer: "metal" } });
    b.paint(STEEL, "metal").glow(0.15); for (const [x, z, h] of [[-0.95, 0.75, 4.7], [0.98, 0.7, 5], [0.98, -0.7, 4.5]] as const) { for (let i = 0; i < Math.floor(h / 0.36); i++) b.box(x, 0.42 + i * 0.36, z, 0.5, 0.29, 0.56, { foot: 0.1 }); b.box(x, 0.42, z, 0.36, h - 0.3, 0.4, { foot: 0 }); b.paint("#4d86c4", "plain").glow(0.6).box(x, h + 0.2, z, 0.12, 0.5, 0.12, { foot: 0 }).box(x, h + 0.62, z + 0.12, 0.5, 0.05, 0.05, { foot: 0 }); b.paint(STEEL, "metal").glow(0.15); }
    for (const z of [-0.2, 0.06, 0.32]) b.paint("#eef3f4", "plain").glow(0.25).box(0.86, 0.42, z, 0.09, 4, 0.09, { foot: 0 }); b.paint("#d9edf3", "glass").glow(0.6).surface([-0.95, 0.95].map((x) => curve(8, (t) => [x * 0.7, 4.32 + Math.sin(t * Math.PI) * 0.75, -Math.cos(t * Math.PI) * 0.7])).reverse().map((q) => [...q].reverse()), 6, 4);
  },
  /** The square tower with a pyramid roof in the docks. */
  x_canary: (b, p) => {
    b.scale(p.s); podium(b, 2.8, 2.8); b.paint("#d5dee1", "grid").box(0, 0.42, 0, 2, 8.6, 2, { floors: 30, bay: 0.4, foot: 0 }); b.paint("#d5dee1", "bands").box(0, 0.42, 0, 1.5, 8.6, 2.14, { floors: 30, bay: 0.4, foot: 0 }).box(0, 0.42, 0, 2.14, 8.6, 1.5, { floors: 30, bay: 0.4, foot: 0 });
    b.paint(WHITE, "plain").glow(0.7).box(0, 9.02, 0, 2.06, 0.12, 2.06, { foot: 0 }); b.paint("#c3d3d9", "metal").glow(0.35).hip(0, 9.14, 0, 1.96, 1.96, 1.25, { over: 0 }); b.paint("#fff6dc", "plain").glow(1).box(0, 10.32, 0, 0.12, 0.16, 0.12, { foot: 0 });
  },
  x_slab: (b, p) => {
    b.scale(p.s); podium(b, 2.7, 2.7); const n = 17 + Math.floor(p.seed * 8), h = n * 0.29; b.paint(p.seed > 0.5 ? "#d9ecf2" : "#b3cfd8", p.seed > 0.5 ? "glass" : "glass_dark").box(0, 0.42, 0, 2.05, h, 1.75, { floors: n, bay: 0.45, foot: 0, top: { color: "#c7cbc9", layer: "gravel" } });
    b.paint(STEEL, "plain").glow(0.5); for (const x of [-1.03, 1.03]) for (const z of [-0.88, 0, 0.88]) b.box(x, 0.42, z, 0.09, h + 0.3, 0.09, { foot: 0 }); b.box(0, 0.42 + h + 0.24, 0, 2.15, 0.08, 1.85, { foot: 0 }); b.paint(["#5fa8d3", "#e2574a", "#58b08a"][Math.floor(p.seed * 3)]!, "plain").glow(1).box(0, 0.42 + h - 0.36, 0.89, 1.3, 0.26, 0.04, { foot: 0 });
  },
  // ── Sights ──
  /** The great cathedral: two west towers, cross-shaped nave, dome above everything. Its front looks along +x. */
  x_cathedral: (b) => {
    b.turn(Math.PI / 2); b.paint("#d9cfba", "paving").box(0, 0, 0.1, 3.9, 0.08, 6.4);
    b.paint(STONE, "london_stucco").glow(0.28).box(0, 0.08, -0.1, 1.7, 1.5, 5.3, { floors: 3, bay: 0.55 }).box(0, 0.08, -0.45, 3.5, 1.5, 1.5, { floors: 3, bay: 0.55 });
    b.paint(WHITE, "plain").glow(0.2).box(0, 1.58, -0.1, 1.8, 0.09, 5.4, { foot: 0 }).box(0, 1.58, -0.45, 3.6, 0.09, 1.6, { foot: 0 }); b.paint(LEAD, "metal").gable(0, 1.67, -0.1, 1.5, 5.1, 0.42, { axis: "z", over: 0, wall: STONE }).gable(0, 1.67, -0.45, 3.3, 1.3, 0.38, { axis: "x", over: 0, wall: STONE });
    b.push().move(0, 0, -0.45); drum(b, 1.7, 1.02, "#9fb3bd", 1.05); b.pop();
    for (const s of [-1, 1]) { b.push().move(s * 0.98, 0, 2.55); b.paint(STONE, "london_stucco").glow(0.3).box(0, 0.08, 0, 0.72, 1.9, 0.72, { floors: 3, bay: 0.6 }); b.paint(WHITE, "plain").glow(0.25).box(0, 1.98, 0, 0.82, 0.08, 0.82, { foot: 0 }).cyl(0, 2.06, 0, 0.28, 0.62, { seg: 8 }); for (const [x, z] of ring(0.33, 8, 0.4)) b.cyl(x, 2.06, z, 0.035, 0.55, { seg: 5, cap: false }); b.paint(LAMP, "plain").glow(0.9).cyl(0, 2.2, 0, 0.29, 0.3, { seg: 8, cap: false }); b.paint(LEAD, "metal").dome(0, 2.68, 0, 0.3, 0.42, 10, 4); b.paint(GOLD, "plain").glow(0.8).ball(0, 3.16, 0, 0.06, 6, 4); b.pop(); }
    portico(b, 0, 2.86, 1.2, 0.8, 6, 0.08); portico(b, 0, 2.72, 1.05, 0.5, 6, 1.1); b.paint(WHITE, "plain"); for (let i = 0; i < 3; i++) b.box(0, 0, 3.14 + i * 0.08, 2 - i * 0.1, 0.12 - i * 0.035, 0.1, { foot: 0 });
  },
  /** Old white keep with four caps inside a ring of walls. */
  x_castle: (b) => {
    const W = "#e3d8c2"; b.paint(W, "stone").glow(0.32).box(0, 0, 0, 1.7, 1.7, 1.6, { foot: 0.1 }); b.paint("#5c6a78", "plain").glow(0.8); for (let i = 0; i < 3; i++) for (const y of [0.55, 1.1]) b.box(-0.5 + i * 0.5, y, 0.805, 0.11, 0.26, 0.012, { foot: 0 }).box(0.855, y, -0.45 + i * 0.45, 0.012, 0.26, 0.11, { foot: 0 });
    const teeth = (x0: number, z0: number, x1: number, z1: number, y: number, s: number) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.round(l / s); for (let i = 0; i <= n; i++) b.box(x0 + ((x1 - x0) * i) / n, y, z0 + ((z1 - z0) * i) / n, 0.11, 0.1, 0.11, { foot: 0 }); };
    b.paint(W, "plain").glow(0.12); teeth(-0.8, 0.75, 0.8, 0.75, 1.7, 0.24); teeth(0.8, 0.75, 0.8, -0.75, 1.7, 0.24);
    for (const x of [-0.85, 0.85]) for (const z of [-0.8, 0.8]) { b.paint(W, "stone").glow(0.34).cyl(x, 0, z, 0.23, 2.15, { seg: 9 }); b.paint("#7d93a0", "metal").glow(0.15).lathe(x, 2.15, z, [[0.25, 0], [0.24, 0.12], [0.12, 0.27], [0.02, 0.36]], 9); b.paint(GOLD, "plain").glow(0.6).box(x, 2.48, z, 0.03, 0.24, 0.03, { foot: 0 }); }
    jack(b, 0, 1.7, 0, 1, 0.5);
    // Curtain wall with round towers, gate towards the river.
    const w = 2.3; for (const s of [-1, 1]) { b.paint("#cfc2a8", "stone").glow(0.06).box(0, 0, s * w, 2 * w, 0.62, 0.16).box(s * w, 0, 0, 0.16, 0.62, 2 * w); b.paint("#cfc2a8", "plain"); teeth(-w, s * w, w, s * w, 0.62, 0.34); teeth(s * w, -w, s * w, w, 0.62, 0.34); }
    for (const [x, z] of [[-w, w], [w, w], [w, -w], [-w, -w], [0.45, w], [-0.45, w]] as const) { b.paint("#d6caaf", "stone").glow(0.1).cyl(x, 0, z, 0.32, 0.95, { seg: 9 }); b.paint("#d6caaf", "plain"); for (const [p, q] of ring(0.27, 6)) b.box(x + p, 0.95, z + q, 0.1, 0.1, 0.1, { foot: 0 }); }
    b.paint(LAMP, "plain").glow(0.9).box(0, 0, w + 0.09, 0.26, 0.4, 0.012, { foot: 0 });
  },
  /** Royal palace: long pale front, gilded gates, and the white memorial on a round basin. */
  x_palace: (b) => {
    b.push().move(0, 0, -1.3); b.paint("#f1e6cc", "london_stucco").glow(0.28).box(0, 0, 0, 5, 1.32, 1.3, { floors: 3, bay: 0.4 }); b.paint(WHITE, "plain").glow(0.22).box(0, 1.32, 0, 5.1, 0.12, 1.4, { foot: 0, top: { color: "#b7bcbd", layer: "metal" } });
    b.paint("#f1e6cc", "london_stucco").glow(0.3); for (const x of [-2.15, 0, 2.15]) b.box(x, 0, 0.62, 0.95, 1.4, 0.22, { floors: 3, bay: 0.48 }); b.pop(); for (const x of [-2.15, 0, 2.15]) portico(b, x, -0.52, 0.86, 0.72, 4, 0.5);
    jack(b, 0, 0.14, -1.4, 2.4, 0.6); b.paint(LAMP, "plain").glow(1); for (const x of [-2.15, 0, 2.15]) b.box(x, 0.05, -0.55, 0.24, 0.36, 0.012, { foot: 0 });
    // Railings in a wide arc.
    const rail = curve(26, (t) => { const a = Math.PI * t; return [Math.cos(a) * 2.45, 0.24, -0.3 + Math.sin(a) * 1.05]; }); b.paint(DARK, "plain").tube(rail, 0.018, 4).tube(rail.map(([x, , z]) => [x, 0.06, z] as V3), 0.018, 4); for (const [i, [x, , z]] of rail.entries()) { b.paint(i % 4 ? DARK : WHITE, "plain").box(x, 0, z, i % 4 ? 0.02 : 0.1, 0.3, i % 4 ? 0.02 : 0.1, { foot: 0 }); if (i % 4 === 0) b.paint(GOLD, "plain").glow(0.8).box(x, 0.3, z, 0.07, 0.07, 0.07, { foot: 0 }); }
    b.push().move(0, 0, 1.85); b.paint(WHITE, "stone").cyl(0, 0, 0, 0.92, 0.12, { seg: 22, capColor: "#8fc3cf" }); b.paint(WHITE, "stone").glow(0.2).cyl(0, 0.1, 0, 0.5, 0.14, { seg: 16 }).box(0, 0.24, 0, 0.42, 0.75, 0.42, { taper: 0.7 }); b.paint(GOLD, "plain").glow(0.7).lathe(0, 0.99, 0, [[0.1, 0], [0.07, 0.2], [0.06, 0.34], [0.001, 0.44]], 7).box(0.12, 1.2, 0, 0.26, 0.05, 0.03, { foot: 0 });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.paint([RED, "#f1c04b"][i % 2]!, "plain").box(s * (1.25 + i * 0.32), 0, 0.2, 0.26, 0.09, 0.4, { foot: 0 }); b.pop();
  },
  /** Brick power station with four white chimneys. */
  x_power: (b) => {
    b.paint("#b06a4c", "brick").glow(0.05).box(0, 0, 0, 4.8, 1.7, 2.5).box(0, 1.7, 0, 4.3, 0.5, 1.3); b.paint("#d8e8ea", "glass").glow(0.7); for (let i = 0; i < 7; i++) b.box(-1.8 + i * 0.6, 0.25, 1.255, 0.26, 1.15, 0.02, { floors: 4, bay: 0.3, foot: 0 }); for (let i = 0; i < 3; i++) b.box(2.405, 0.25, -0.65 + i * 0.65, 0.02, 1.15, 0.26, { floors: 4, bay: 0.3, foot: 0 });
    b.paint("#d9c3a0", "plain").glow(0.1).box(0, 1.66, 0, 4.9, 0.09, 2.6, { foot: 0 });
    for (const x of [-2.1, 2.1]) for (const z of [-1, 1]) { b.paint("#a65f45", "brick").box(x, 0, z, 0.95, 2.45, 0.85); b.paint("#c48a68", "plain").box(x, 2.45, z, 0.8, 0.16, 0.7, { foot: 0 }); b.paint("#f3ecdd", "plain").glow(0.4).cyl(x, 2.6, z, 0.25, 2, { r2: 0.19, seg: 12, capColor: "#55504e" }); b.paint("#e2d8c4", "plain").glow(0.4).cyl(x, 4.35, z, 0.225, 0.1, { seg: 12 }); b.paint("#ff5b45", "plain").glow(1).box(x, 4.6, z, 0.06, 0.06, 0.06, { foot: 0 }); }
    b.paint("#8fc06a", "grass").box(0, 2.2, 0, 3, 0.03, 1, { foot: 0 }); b.paint("#d9d2c2", "paving").flat(oval(2.4, 0.55), 0.012).flat([[-0.3, 1.4], [0.3, 1.4], [0.3, 2.9], [-0.3, 2.9]].map(([x, z]) => [x!, z!] as P2), 0.014);
  },
  /** Brick gallery with its one tall chimney, and the round timber playhouse with a thatched roof. */
  x_gallery: (b) => {
    b.push().move(-0.4, 0, -0.9); b.paint("#a9604a", "brick").glow(0.05).box(0, 0, 0, 4.4, 1.15, 1.35, { top: { color: "#9b8f88", layer: "gravel" } }); b.paint("#dff0f3", "glass").glow(0.8).box(0, 1.15, 0, 3.9, 0.26, 0.9, { floors: 1, bay: 0.4, foot: 0 }); b.paint(DARK, "plain").glow(0.4); for (let i = 0; i < 10; i++) b.box(-1.9 + i * 0.42, 0.2, 0.68, 0.09, 0.75, 0.012, { foot: 0 });
    b.paint("#b86e54", "brick").glow(0.12).box(0, 0, 0.55, 0.62, 3.9, 0.62, { taper: 0.9 }); b.paint("#fff0c8", "plain").glow(1).box(0, 3.72, 0.55, 0.585, 0.12, 0.585, { foot: 0 }); b.pop();
    b.push().move(1.5, 0, 1.05); b.paint("#f6ecd6", "plain").glow(0.2).cyl(0, 0, 0, 1, 0.95, { seg: 14, cap: false }); b.paint("#6e4a34", "plain"); for (const [x, z] of ring(1.01, 14)) b.box(x, 0, z, 0.055, 0.95, 0.055, { foot: 0 }); for (const y of [0.3, 0.62, 0.9]) b.cyl(0, y, 0, 1.015, 0.045, { seg: 14, cap: false });
    b.paint(LAMP, "plain").glow(0.9); for (const [x, z] of ring(1.0, 14, Math.PI / 14)) b.box(x, 0.4, z, 0.11, 0.15, 0.11, { foot: 0 }); b.paint("#c0a26c", "wood").lathe(0, 0.95, 0, [[1.14, -0.04], [0.82, 0.36], [0.5, 0.08], [0.5, -0.6]], 14, 10); b.paint("#c99b6b", "wood").cyl(0, 0.3, 0, 0.52, 0.05, { seg: 14 }); b.paint("#6e4a34", "plain").gable(0, 0.98, -0.42, 0.7, 0.5, 0.36, { axis: "x", wall: "#f6ecd6" }); b.pop();
  },
  /** Museum: a Greek front, long wings and a glass roof over the round reading room. */
  x_museum: (b) => {
    b.paint("#ede2ca", "stone").glow(0.1).box(0, 0, -0.4, 4.7, 1.15, 3.4, { top: { color: "#aab0b2", layer: "metal" } }).box(-1.85, 0, 1.5, 1, 1.15, 0.9).box(1.85, 0, 1.5, 1, 1.15, 0.9); b.paint(WHITE, "plain").glow(0.2).box(0, 1.15, -0.4, 4.8, 0.09, 3.5, { foot: 0, top: { color: "#aab0b2", layer: "metal" } });
    b.paint("#d6ecf1", "glass").glow(0.75).dome(0, 1.2, -0.45, 1.35, 0.75, 16, 4); b.paint(WHITE, "plain").glow(0.4).cyl(0, 1.2, -0.45, 0.5, 0.9, { seg: 12 }); portico(b, 0, 1.75, 2.3, 0.98, 8, 0.06); for (const s of [-1, 1]) { b.paint(WHITE, "plain").glow(0.15); for (let i = 0; i < 3; i++) b.cyl(s * (1.45 + i * 0.4), 0, 2.02, 0.055, 1.05, { seg: 6, cap: false }); b.box(s * 1.85, 1.05, 1.95, 1.1, 0.12, 0.24, { foot: 0 }); }
    b.paint(WHITE, "stone"); for (let i = 0; i < 3; i++) b.box(0, 0, 2.02 + i * 0.12, 2.3, 0.12 - i * 0.035, 0.14, { foot: 0 });
  },
  /** Railway hotel in red gothic brick with a clock tower and the glass train hall behind it. */
  x_station: (b) => {
    const R = "#b9583f"; b.paint(R, "london_bands").glow(0.05).box(-0.35, 0, 1.3, 5, 1.5, 0.95, { floors: 4, bay: 0.42 }); b.paint(SLATE, "slate").gable(-0.35, 1.5, 1.3, 5, 0.95, 0.72, { axis: "x", over: 0.03, wall: R });
    for (let i = 0; i < 6; i++) { const x = -2.5 + i * 0.82; b.paint(R, "plain").box(x, 1.5, 1.66, 0.3, 0.36, 0.26, { foot: 0 }); b.paint("#ffe6b0", "plain").glow(0.9).box(x, 1.56, 1.795, 0.14, 0.22, 0.01, { foot: 0 }); b.paint(SLATE, "slate").hip(x, 1.86, 1.66, 0.32, 0.28, 0.42, { over: 0.02 }); stack(b, x + 0.41, 2, 1.1, 0.2, 0.4, R); }
    const spired = (x: number, z: number, w: number, h: number, clock: boolean) => { b.push().move(x, 0, z); b.paint(R, "london_bands").glow(0.12).box(0, 0, 0, w, h, w, { floors: Math.round(h / 0.38), bay: w / 1.6 }); b.paint(STONE, "plain").glow(0.3).box(0, h, 0, w + 0.12, 0.1, w + 0.12, { foot: 0 }); if (clock) { b.push(); clockFace(b, 0, h - 0.36, w / 2, 0.24); b.turn(Math.PI / 2); clockFace(b, 0, h - 0.36, w / 2, 0.24); b.pop(); }
      for (const p of [-1, 1]) for (const q of [-1, 1]) b.paint(SLATE, "slate").hip((p * w) / 2, h + 0.1, (q * w) / 2, 0.16, 0.16, 0.45, { over: 0 }); b.paint(SLATE, "slate").hip(0, h + 0.1, 0, w * 0.92, w * 0.92, w * 1.7, { over: 0 }); b.paint(GOLD, "plain").glow(0.6).box(0, h + 0.05 + w * 1.7, 0, 0.035, 0.24, 0.035, { foot: 0 }); b.pop(); };
    spired(2.6, 1.45, 0.86, 3.3, true); spired(-2.75, 1.4, 0.7, 2.3, false);
    b.paint("#cfe6ec", "glass").glow(0.6).surface([-2.4, 2.6].map((x) => curve(10, (t) => [x, 0.4 + Math.sin(t * Math.PI) * 1.35, -0.95 + Math.cos(t * Math.PI) * 1.6])).reverse(), 10, 12); b.paint("#b9583f", "brick").box(0.1, 0, -0.95, 5, 0.42, 3.2, { open: true });
    b.paint("#e9f3f4", "plain").glow(0.6).tri([2.61, 0.4, 0.65], [2.61, 0.4, -2.55], [2.61, 1.7, -0.95]); b.paint(STEEL, "plain").glow(0.3).tube(curve(12, (t) => [2.63, 0.4 + Math.sin(t * Math.PI) * 1.36, -0.95 + Math.cos(t * Math.PI) * 1.61]), 0.06, 5);
  },
  /** Round concert hall of red brick with a glass dome and a pale frieze. */
  x_hall: (b) => {
    b.paint("#d8cdb6", "paving").flat(oval(2.55, 2.1), 0.012); b.paint("#b9583f", "london_bands").glow(0.08).prism(oval(1.9, 1.55), 0, 1.35, { floors: 4, bay: 0.4, open: true }); b.paint("#efdcae", "plain").glow(0.4).prism(oval(1.94, 1.59), 1.35, 1.52, { foot: 0 }); b.paint("#b9583f", "plain").prism(oval(1.72, 1.4), 1.52, 1.68, { foot: 0 });
    b.push().scale(1, 1, 0.82); b.paint("#b7ccd2", "glass").glow(0.55).dome(0, 1.68, 0, 1.6, 0.85, 20, 5); b.pop(); b.paint(GOLD, "plain").glow(0.8).cyl(0, 2.5, 0, 0.14, 0.12, { seg: 8 }); for (const k of [0, 1]) { b.push().turn((k * Math.PI) / 2); b.paint("#b9583f", "london_bands").box(0, 0, k ? 1.95 : 1.6, 0.9, 1, 0.4, { floors: 3, bay: 0.45 }); b.paint(LAMP, "plain").glow(1).box(0, 0, (k ? 1.95 : 1.6) + 0.205, 0.5, 0.26, 0.012, { foot: 0 }); b.pop(); }
  },
  /** Cricket ground: round green, white stands, a pavilion. */
  x_oval: (b) => {
    b.paint("#86bd5c", "grass").flat(oval(3.1, 2.7, 28), 0.012); b.paint("#a9cf70", "grass").flat(oval(2.6, 2.2, 28), 0.018); b.paint("#d9c08a", "plain").box(0, 0, 0, 0.26, 0.024, 1.1, { foot: 0 });
    const arc = (a0: number, a1: number, k: number, y: number) => curve(12, (t) => { const a = -(a0 + (a1 - a0) * t); return [Math.cos(a) * 3.1 * k, y, Math.sin(a) * 2.7 * k]; });
    for (const [a0, a1, col] of [[1.9, 3.0, "#4d86c4"], [3.25, 4.3, RED], [0.5, 1.35, "#4d86c4"]] as const) { b.paint(col, "stripes").surface([arc(a0, a1, 0.88, 0.06), arc(a0, a1, 1.08, 0.55)].map((q) => [...q].reverse()), 14, 1); b.paint(WHITE, "plain").glow(0.3).surface([arc(a0, a1, 1.1, 0), arc(a0, a1, 1.1, 0.62)], 1, 1).surface([arc(a0, a1, 1.14, 0.74), arc(a0, a1, 0.94, 0.82)], 1, 1); }
    b.push().move(-1.9, 0, 1.9).turn(-0.75); b.paint(BRICK, "london_bands").box(0, 0, 0, 1.5, 0.62, 0.5, { floors: 2, bay: 0.4 }); b.paint(SLATE, "slate").hip(0, 0.62, 0, 1.5, 0.5, 0.36); b.pop(); for (const [x, z] of [[-3.2, -2.4], [3.2, -2.4], [3.3, 2.5]] as const) { b.paint("#e6eaea", "plain").box(x, 0, z, 0.06, 2, 0.06, { foot: 0 }); b.paint("#fff6dc", "plain").glow(1).box(x, 2, z, 0.36, 0.24, 0.1, { foot: 0 }); }
  },
  /** White tent dome with yellow masts by the river. */
  x_dome: (b) => {
    b.paint("#f4f3ee", "plain").glow(0.5).lathe(0, 0, 0, [[2.95, 0], [2.95, 0.24], [2.45, 0.62], [1.7, 0.96], [0.85, 1.16], [0.3, 1.22]], 28); b.paint("#c9d3d6", "plain").glow(0.3).cyl(0, 1.2, 0, 0.32, 0.08, { seg: 12 });
    for (const [x, z] of ring(1.75, 12, 0.13)) { b.paint("#f0b93a", "plain").glow(0.6).beam([x, 0.85, z], [x * 1.32, 2.5, z * 1.32], 0.07); b.paint("#dfe6e8", "plain").beam([x * 1.32, 2.5, z * 1.32], [x * 0.2, 1.24, z * 0.2], 0.014).beam([x * 1.32, 2.5, z * 1.32], [x * 1.72, 0.1, z * 1.72], 0.014); }
  },
  /** The admiral on his column between four lions. */
  x_column: (b) => {
    b.paint("#d8ccb6", "stone").cyl(0, 0, 0, 0.95, 0.07, { seg: 24 }).box(0, 0.07, 0, 1, 0.1, 1).box(0, 0.17, 0, 0.6, 0.5, 0.6, { taper: 0.92 }); b.paint(STONE, "stone").glow(0.4).cyl(0, 0.67, 0, 0.17, 2.9, { r2: 0.14, seg: 10 }); b.paint("#a98a55", "plain").glow(0.3).box(0, 3.55, 0, 0.42, 0.14, 0.42, { foot: 0 });
    b.paint(STONE, "plain").glow(0.4).lathe(0, 3.69, 0, [[0.1, 0], [0.12, 0.16], [0.07, 0.34], [0.09, 0.42], [0.05, 0.52], [0.001, 0.6]], 7).box(0, 4.2, 0, 0.24, 0.05, 0.08, { foot: 0 });
    for (let k = 0; k < 4; k++) { b.push().turn(Math.PI / 4 + (k * Math.PI) / 2).move(0, 0, 0.92); b.paint("#d8ccb6", "stone").box(0, 0, 0, 0.3, 0.2, 0.56); b.paint("#7a6c58", "plain").box(0, 0.2, -0.02, 0.17, 0.14, 0.42, { foot: 0 }).box(0, 0.3, 0.14, 0.15, 0.16, 0.14, { foot: 0 }).box(0, 0.2, 0.24, 0.19, 0.06, 0.14, { foot: 0 }); b.pop(); }
  },
  /** Bent corner of the shopping street, full of moving lights. No words, only colour. */
  x_lights: (b, p) => {
    b.scale(p.s); const o: P2[] = [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.1], [0.62, 0.45], [0.38, 0.68], [0.1, 0.8], [-0.8, 0.8]]; b.paint(STONE, "london_pub").prism(o, 0, 0.4, { floors: 1, bay: 0.5 }); b.paint(STONE, "london_stucco").prism(o, 0.4, 2, { floors: 5, bay: 0.4, foot: 0 }); b.paint(WHITE, "plain").glow(0.3).prism(o.map(([x, z]) => [x * 1.05, z * 1.05] as P2), 2, 2.1, { foot: 0 });
    const c = ["#ff4f6d", "#ffb52e", "#37b9ee", "#fff1d0", "#8a5cf0", "#35d0a0"]; const e: P2[] = [[-0.55, 0.83], [0.12, 0.83], [0.41, 0.71], [0.66, 0.47], [0.83, 0.1], [0.83, -0.5]];
    for (let i = 0; i + 1 < e.length; i++) for (let k = 0; k < 3; k++) { const [x0, z0] = e[i]!, [x1, z1] = e[i + 1]!, y = 0.55 + k * 0.46; b.paint(c[(i * 2 + k * 3 + (i > 2 ? 1 : 0)) % 6]!, "plain").glow(1).quad([x0, y, z0], [x1, y, z1], [x1, y + 0.4, z1], [x0, y + 0.4, z0]); }
  },
  /** One house of the curved terrace: cream stone, arcade below, slate above. */
  x_terrace: (b, p) => {
    const w = 1.56, d = 1.1, h = 1.56, c = p.seed > 0.5 ? "#f2e7cf" : "#eedfc2";
    for (const s of [0, 1]) { b.push().turn(s * Math.PI); b.paint(["#2f5f52", "#7c2f35", "#33415f", "#4a3a5c"][Math.floor(p.seed * 39) % 4]!, "london_pub").box(0, 0, 0, w, 0.42, d, { floors: 1, bay: 0.52, skip: "rlb", open: true }); b.paint(c, "london_stucco").box(0, 0.42, 0, w, h - 0.42, d, { floors: 4, bay: 0.39, skip: "rlb", foot: 0, open: true }); b.pop(); }
    b.paint(c, "london_stucco").box(0, 0, 0, w, h, d, { floors: 5, bay: 0.37, skip: "fb", open: true }); b.paint(WHITE, "plain").glow(0.12).box(0, h, 0, w, 0.09, d + 0.12, { foot: 0 }).box(0, 0.4, 0, w, 0.05, d + 0.08, { foot: 0 });
    b.paint(SLATE, "slate").box(0, h + 0.09, 0, w, 0.36, d, { taper: 1, foot: 0, open: true, skip: "fb" }).quad([-w / 2, h + 0.09, d / 2], [w / 2, h + 0.09, d / 2], [w / 2, h + 0.45, d / 4], [-w / 2, h + 0.45, d / 4], [0, 0, w, 0.45]).quad([w / 2, h + 0.09, -d / 2], [-w / 2, h + 0.09, -d / 2], [-w / 2, h + 0.45, -d / 4], [w / 2, h + 0.45, -d / 4], [0, 0, w, 0.45]).box(0, h + 0.44, 0, w, 0.02, d / 2, { foot: 0 });
    b.paint(WHITE, "plain"); for (const x of [-0.42, 0, 0.42]) b.box(x, h + 0.12, d / 2 - 0.12, 0.2, 0.24, 0.16, { foot: 0 }).box(x, h + 0.12, -d / 2 + 0.12, 0.2, 0.24, 0.16, { foot: 0 }); stack(b, -w / 2 + 0.1, h + 0.4, 0, 0.5, 0.3, STOCK);
  },
  x_observatory: (b, p) => {
    b.move(0, 1.32 * p.s, 0); b.paint("#d9cfba", "paving").cyl(0, -0.12, 0, 0.95, 0.16, { seg: 18 }); b.paint(BRICK, "london_sash").glow(0.08).box(0, 0.04, 0, 1.1, 0.72, 0.8, { floors: 2, bay: 0.36 }); b.paint(WHITE, "plain").glow(0.2).box(0, 0.76, 0, 1.18, 0.07, 0.88, { foot: 0 }); for (const x of [-0.45, 0.45]) b.paint(BRICK, "brick").box(x, 0.8, 0.25, 0.24, 0.28, 0.24, { foot: 0 }).paint(LEAD, "metal").hip(x, 1.08, 0.25, 0.26, 0.26, 0.2);
    b.paint("#6fa08f", "metal").glow(0.3).cyl(0, 0.83, -0.05, 0.34, 0.12, { seg: 12 }).dome(0, 0.95, -0.05, 0.34, 0.34, 12, 4); b.paint(DARK, "plain").box(0, 1.28, 0, 0.025, 0.42, 0.025, { foot: 0 }); b.paint(RED, "plain").glow(0.7).ball(0, 1.54, 0, 0.09, 8, 5);
  },
  // ── Park, water and street corner ──
  x_bandstand: (b) => { b.paint("#e6dcc8", "stone").prism(octo(0.72), 0, 0.14); b.paint(DARK, "plain"); for (const [x, z] of octo(0.6)) b.box(x, 0.14, z, 0.035, 0.52, 0.035, { foot: 0 }); b.paint(LAMP, "plain").glow(1).box(0, 0.58, 0, 0.24, 0.05, 0.24, { foot: 0 }); b.paint("#4f8f7d", "metal").glow(0.1).cyl(0, 0.66, 0, 0.8, 0.36, { r2: 0.12, seg: 8 }); b.paint(GOLD, "plain").glow(0.5).box(0, 1, 0, 0.05, 0.2, 0.05, { foot: 0 }); },
  x_phone: (b) => { b.paint(RED, "plain").box(0, 0, 0, 0.15, 0.38, 0.15, { foot: 0 }); b.paint("#fff0c4", "plain").glow(0.9).box(0, 0.07, 0, 0.1, 0.23, 0.156, { foot: 0 }).box(0, 0.07, 0, 0.156, 0.23, 0.1, { foot: 0 }); b.paint(RED, "plain").box(0, 0.13, 0, 0.16, 0.014, 0.16, { foot: 0 }).box(0, 0.21, 0, 0.16, 0.014, 0.16, { foot: 0 }).box(0, 0.38, 0, 0.13, 0.035, 0.13, { taper: 0.6, foot: 0 }); },
  x_post: (b) => { b.paint(DARK, "plain").cyl(0, 0, 0, 0.065, 0.05, { seg: 8 }); b.paint(RED, "plain").cyl(0, 0.05, 0, 0.055, 0.2, { seg: 8 }).cyl(0, 0.24, 0, 0.07, 0.04, { r2: 0.03, seg: 8 }); },
  /** Long painted canal boat with flower pots on the roof. */
  x_narrowboat: (b, p) => {
    b.move(0, -0.2, 0); const c = ["#2f6a55", "#8a2f38", "#2f4d80", "#c98a2e"][Math.floor(p.seed * 4)]!; hullShape(b, 1.9, 0.32, 0.15, DARK); b.paint(c, "plain").box(0, 0.13, -0.12, 0.25, 0.17, 1.2, { foot: 0, top: { color: lighten(c, 0.25) } }); b.paint(LAMP, "plain").glow(0.9); for (let i = 0; i < 4; i++) b.box(0, 0.18, -0.55 + i * 0.28, 0.256, 0.07, 0.12, { foot: 0 }); b.paint(RED, "plain").box(0, 0.12, 0.5, 0.24, 0.02, 0.06, { foot: 0 });
    for (const [z, f] of [[-0.4, "#e9637b"], [-0.05, "#f3c14b"], [0.25, "#ef8fa6"]] as const) b.paint("#5b9450", "leaf").box(0, 0.3, z, 0.1, 0.05, 0.1, { foot: 0 }).paint(f, "plain").box(0, 0.345, z, 0.07, 0.03, 0.07, { foot: 0 });
  },
  x_warship: (b) => {
    b.move(0, -0.28, 0); hullShape(b, 4.6, 0.72, 0.36, "#9fb0ba", "#5d7080"); b.paint("#b9c6cc", "bands").box(0, 0.36, 0.2, 0.42, 0.36, 1.2, { floors: 2, bay: 0.25 }).box(0, 0.72, 0.3, 0.32, 0.2, 0.5, { floors: 1, bay: 0.2 }); b.paint("#8fa1ab", "plain"); for (const z of [0, -0.62]) b.cyl(0, 0.6, z, 0.11, 0.52, { seg: 8, capColor: DARK });
    for (const [z, s] of [[1.25, 1], [0.95, 1], [-1.35, -1]] as const) { b.paint("#a9b8c0", "plain").box(0, 0.36 + (z === 0.95 ? 0.12 : 0), z, 0.3, 0.15, 0.28, { taper: 0.85, foot: 0 }); for (const x of [-0.07, 0.07]) b.beam([x, 0.46 + (z === 0.95 ? 0.12 : 0), z], [x, 0.52 + (z === 0.95 ? 0.12 : 0), z + s * 0.42], 0.035); } b.paint("#8fa1ab", "plain").box(0, 0.9, 0.2, 0.04, 0.95, 0.04, { foot: 0 }).box(0, 1.45, 0.2, 0.36, 0.03, 0.03, { foot: 0 }); jack(b, 0, 0.36, -2.05, 0.5, 0.3);
  },
  x_clipper: (b) => { b.move(0, -0.28, 0); hullShape(b, 1.9, 0.5, 0.17, "#f4f2ea", "#2f5d9a"); b.paint("#cfe4ec", "bands").box(0, 0.17, -0.1, 0.42, 0.2, 1.25, { floors: 1, bay: 0.2 }); b.paint("#2f5d9a", "plain").box(0, 0.37, -0.1, 0.45, 0.03, 1.3, { foot: 0 }); b.paint(WHITE, "plain").box(0, 0.4, 0.2, 0.26, 0.1, 0.3, { foot: 0 }); },
  /** Slim steel footbridge with low side cables that spread like wings. It crosses along z. */
  x_footbridge: (b) => {
    const Lz = 5.7, y = (t: number) => 0.06 + 0.5 * (1 - (t / Lz) ** 2), n = 14; for (let i = 0; i < n; i++) { const z0 = -Lz + (2 * Lz * i) / n, z1 = z0 + (2 * Lz) / n, a = y(z0), c = y(z1); b.paint("#dfe4e4", "metal").quad([-0.24, c, z1], [0.24, c, z1], [0.24, a, z0], [-0.24, a, z0]); b.paint(STEEL, "plain").glow(0.4).quad([0.24, c - 0.08, z1], [0.24, a - 0.08, z0], [0.24, a + 0.02, z0], [0.24, c + 0.02, z1]); if (i % 2) b.paint(LAMP, "plain").glow(1).box(0.26, c, z1, 0.04, 0.05, 0.04, { foot: 0 }).box(-0.26, c, z1, 0.04, 0.05, 0.04, { foot: 0 }); }
    for (const z of [-2.2, 2.2]) { b.paint("#aeb9be", "plain").box(0, -0.6, z, 0.24, 0.9, 0.5, { foot: 0 }); for (const s of [-1, 1]) b.paint(STEEL, "plain").glow(0.4).beam([0, 0.2, z], [s * 0.62, 0.95, z], 0.09, 0.04); } for (const s of [-1, 1]) b.paint("#eef4f5", "plain").glow(0.7).tube(curve(18, (t) => { const z = -Lz + 2 * Lz * t, q = Math.abs(z); return [s * (0.3 + 0.32 * Math.cos((q / Lz) * 1.2)), q < 2.2 ? 0.8 + 0.15 * (q / 2.2) ** 2 : 0.95 - 0.8 * ((q - 2.2) / (Lz - 2.2)), z]; }), 0.028, 4);
  },
};

const BRICKS = [STOCK, "#caa06c", BRICK, "#c97a58", "#e0c493", "#a9553f", "#d49a6c"];

export const london: CityStyle = {
  looks: {
    old_town: { walls: [...BRICKS, "#f3e9d3", "#eee0c4"], windows: ["london_sash", "london_sash", "london_bands", "london_stucco"], ground: ["london_pub", "london_pub", "london_door"], roof: { gable: 6, mansard: 4 } },
    shopping: { walls: ["#f3e9d3", "#eee0c4", "#bd5f47", "#c97a58", "#e6d3ac", "#f6efe0"], windows: ["london_stucco", "london_bands", "london_stucco"], ground: ["london_pub"], roof: { mansard: 7, gable: 3, flat: 1 } },
    business: { walls: ["#efe4cd", "#e3d3b4", "#dfe2df", "#c97a58"], windows: ["london_stucco", "london_bands", "grid"], ground: ["london_pub", "arcade"], roof: { flat: 5, mansard: 3 } },
    university: { walls: ["#b8624a", "#a9553f", STOCK, "#c97a58", "#efe4cd"], windows: ["london_bands", "london_sash", "london_sash"], ground: ["london_door", "london_door", "arcade"], roof: { gable: 7, mansard: 3 } },
    residential: { walls: [STOCK, "#caa06c", BRICK, "#e0c493", "#f6efe0", "#f3e9d3", "#a9553f", "#c97a58"], windows: ["london_sash", "london_sash", "london_sash", "london_stucco"], ground: ["london_door"], roof: { gable: 8, mansard: 3 } },
  },
  roofs: ["#6d7683", "#7d828b", "#5f6a78", "#857f80", "#747c84", "#9a7566"], roofLayer: "slate",
  flats: ["#b3aea6", "#a5a29d", "#c1b8aa"],
  towers: { layers: ["glass", "glass", "glass_dark", "bands", "grid"], walls: ["#e3ecee", "#d3dfe4", "#c6d8de", "#eee6d6"], crowns: ["#eef1ee", "#c9d8dc", "#dfe6e6"] },
  trim: WHITE,
  accents: [RED, "#2f5f52", "#33507f", "#e0a83c", "#7c2f45"],
  ground: { asphalt: "#7d7d82", paving: "#d3cdc0", plaza: "#e2d9c7", cobble: "#bdb4a6", lawn: "#8fc063", grass: "#7db556", forest: "#669c4c", sand: "#e8d8b0", dirt: "#cdb68e", dock: "#b7b0a4", quay: "#dcd5c6", line: "#f6f0e2" },
  leaves: { tree: LEAVES, tree2: ["#5a8a3e", "#a9c860"], cypress: ["#2f6547", "#5f9463"], palm: ["#4d8a4a", "#a0c667"], pine: ["#3c7550", "#7fb06a"], bush: ["#4c8848", "#93c062"] },
  water: { deep: "#6b95ab", shallow: "#a8c9cf" },
  sun: "#fff0d8",
  sky: "#d3e3ea",
  touch: (b, lot, { w, d, h }, r) => {
    if (lot.form === "tower") { if (r.chance(0.4)) b.paint(LAMP, "plain").glow(0.9).box(0, h + 0.1, 0, w * 0.34, 0.12, d * 0.34, { foot: 0 }); return; }
    if (lot.form === "hall" || lot.form === "campus") return;
    const wall = r.pick([STOCK, BRICK, "#caa06c"]), low = lot.form === "villa";
    // Party-wall chimneys: a tall stack at one end, often at both.
    const len = Math.min(0.62, d * 0.42), rise = low ? 0.5 : 0.5 + Math.min(w, d) * 0.12;
    stack(b, w / 2 - 0.09, h - 0.06, -d * 0.08, len, rise, wall); if (w > 1.05 && r.chance(0.75)) stack(b, -w / 2 + 0.09, h - 0.06, -d * 0.08, len, rise, wall);
    // A front door in a bright colour under a white porch on two columns.
    if ((lot.district === "residential" || lot.district === "university") && r.chance(0.5)) {
      const x = -w * 0.22; b.paint(r.pick(["#2f5f52", RED, "#33507f", "#e0a83c", "#2c313b", "#7c2f45"]), "plain").box(x, 0, d / 2 + 0.012, 0.17, 0.27, 0.014, { foot: 0, skip: "bl" });
      b.paint(WHITE, "plain").box(x, 0.3, d / 2 + 0.08, 0.3, 0.04, 0.16, { foot: 0, skip: "bl" }); for (const s of [-0.12, 0.12]) b.box(x + s, 0, d / 2 + 0.13, 0.035, 0.3, 0.035, { foot: 0, skip: "bl" });
    }
  },
  props: PROPS,
  vehicles: [
    { kind: "double_decker", color: RED, weight: 9 }, { kind: "taxi", color: "#2b2f38", weight: 5 }, { kind: "car", color: "#e9e6de", weight: 2 }, { kind: "car", color: "#33507f", weight: 2 }, { kind: "car", color: "#8b9298", weight: 1 }, { kind: "van", color: "#f1ece0", weight: 1 },
  ],
};
