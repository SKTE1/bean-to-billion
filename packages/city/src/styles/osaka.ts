import { Rand, type Lot, type Prop } from "@b2b/plan";
import { darken, lighten, type MeshBuilder, type P2, type Rgb, type V3 } from "../mesh";
import type { LayerName } from "../layers";
import { hull } from "../monuments/shapes";
import type { CityStyle } from "./types";

const PLASTER = ["#f1ebdd", "#e6dcc8", "#d8c6a8", "#efe4cf"], WOOD = ["#8a6248", "#7a5540", "#9a7050", "#6f5040"], MODERN = ["#eceae4", "#dfe1e0", "#d3d8da", "#e8dfd2", "#cfc8bf", "#e4d6cb"], TILED = ["#c98d74", "#a9b9bb", "#b9a58f", "#8f9fa8"];
const NEON = ["#e8413c", "#f2a72e", "#1f9fb0", "#d8447f", "#3f64c4", "#38a169", "#8a50bd"], KAWARA = ["#8492a3", "#74818f", "#96a2ab", "#7d8c90"];
export const RED = "#d5452f", GOLDEN = "#e3b04a", DARK = "#4b3a33", WHITE = "#f4eee2";

/** Roof with hollow slopes and corners that turn up. `rx`, `rz` = half size of the top (a ridge or a flat stump); its top is at y + h. */
export function curved(b: MeshBuilder, x: number, y: number, z: number, w: number, d: number, h: number, o: { over?: number; rx?: number; rz?: number; lift?: number; color?: string | Rgb; layer?: LayerName; n?: number; glow?: number; rim?: string | null } = {}): void {
  const e = o.over ?? 0.25, W = w / 2 + e, D = d / 2 + e, rx = o.rx ?? Math.max(0, W - D), rz = o.rz ?? Math.max(0, D - W), lift = o.lift ?? e * 0.55, n = o.n ?? 6, R = 3;
  const col = o.color ?? KAWARA[0]!;
  const pt = (side: number, s: number, t: number): V3 => {
    const X = W + (rx - W) * t, Z = D + (rz - D) * t, yy = y - e * 0.32 + (h + e * 0.32) * t ** 1.45 + lift * Math.abs(s) ** 3 * (1 - t) ** 2;
    return side === 0 ? [x + s * X, yy, z + Z] : side === 1 ? [x + X, yy, z - s * Z] : side === 2 ? [x - s * X, yy, z - Z] : [x - X, yy, z + s * Z];
  };
  for (let side = 0; side < 4; side++) {
    const L = 2 * (side % 2 ? D : W);
    b.paint(col, o.layer ?? "osaka_kawara").glow(o.glow ?? 0).surface(Array.from({ length: R + 1 }, (_, r) => Array.from({ length: n + 1 }, (_, c) => pt(side, (c / n) * 2 - 1, r / R))), L, Math.hypot(h, side % 2 ? W - rx : D - rz));
    if (o.rim !== null && side < 2) { // pale edge below the tiles
      b.paint(o.rim ?? lighten(col, 0.22), "plain");
      for (let c = 0; c < n; c++) { const p = pt(side, (c / n) * 2 - 1, 0), q = pt(side, ((c + 1) / n) * 2 - 1, 0); b.quad([p[0], p[1] - 0.05, p[2]], [q[0], q[1] - 0.05, q[2]], q, p); }
    }
  }
}
/** The noble roof: curved skirts below, a gable on top, a ridge with raised ends. */
export function noble(b: MeshBuilder, x: number, y: number, z: number, w: number, d: number, h: number, color: string | Rgb, o: { over?: number; gold?: boolean; wall?: string; glow?: number } = {}): number {
  const gw = w * 0.36, gd = d * 0.27, h1 = h * 0.52, h2 = h * 0.48;
  curved(b, x, y, z, w, d, h1, { over: o.over, rx: gw, rz: gd, color, glow: o.glow });
  b.paint(color, "osaka_kawara").glow(o.glow ?? 0).gable(x, y + h1, z, gw * 2, gd * 2, h2, { axis: "x", over: 0.05, wall: o.wall ?? WHITE });
  b.paint(o.gold ? GOLDEN : darken(color, 0.25), "plain").glow(o.gold ? 0.35 : 0).box(x, y + h - 0.03, z, gw * 2 + 0.16, 0.1, 0.12, { foot: 0 });
  for (const s of [-1, 1]) b.box(x + s * (gw + 0.06), y + h + 0.05, z, 0.09, 0.12, 0.14, { foot: 0 });
  return y + h;
}
/** Paper lantern. */
export function lantern(b: MeshBuilder, x: number, y: number, z: number, r = 0.055, c = "#ff6a45", seg = 6): void {
  b.paint(c, "plain").glow(1).lathe(x, y, z, [[r * 0.55, 0], [r, r * 0.8], [r, r * 1.6], [r * 0.55, r * 2.4]], seg);
}
/** Upright sign that stands out from a wall at z: both sides carry pictures. */
function upright(b: MeshBuilder, x: number, y: number, z: number, h: number, c: string, col: number): void {
  const w = h * 0.36, u = col * 0.5, X = 0.03, a = z + 0.04, e = a + w;
  b.paint(c, "osaka_neon").glow(0.85).quad([x + X, y, e], [x + X, y, a], [x + X, y + h, a], [x + X, y + h, e], [u, 0, u + 0.5, 1]).quad([x - X, y, a], [x - X, y, e], [x - X, y + h, e], [x - X, y + h, a], [u, 0, u + 0.5, 1]);
  b.paint(lighten(c, 0.35), "plain").glow(1).quad([x - X, y, e], [x + X, y, e], [x + X, y + h, e], [x - X, y + h, e]).quad([x - X, y + h, e], [x + X, y + h, e], [x + X, y + h, a], [x - X, y + h, a]);
}
/** Flat sign on a wall that faces +z: two pictures side by side. */
function banner(b: MeshBuilder, x: number, y: number, z: number, w: number, h: number, c: string, row: number): void {
  b.paint(c, "osaka_neon").glow(0.8).quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], [0, row / 3, 1, (row + 1) / 3]);
  b.paint(darken(c, 0.2), "plain").quad([x - w / 2, y + h, z], [x + w / 2, y + h, z], [x + w / 2, y + h, z - 0.05], [x - w / 2, y + h, z - 0.05]);
}
/** Big figures over the canal, like the ones real restaurants hang out: a crab, a puffed-up fish, an octopus. Faces +z. */
function figure(b: MeshBuilder, kind: number, x: number, y: number, z: number, s: number): void {
  b.push().move(x, y, z).scale(s);
  const eye = (ex: number, ey: number, ez: number, r = 0.09) => { b.paint("#fffaf0", "plain").glow(0.8).ball(ex, ey, ez, r, 6, 4); b.paint("#2b2f38", "plain").ball(ex + r * 0.2, ey, ez + r * 0.62, r * 0.55, 5, 3); };
  if (kind === 0) {
    const c = "#ee4a2e"; b.paint(c, "plain").glow(0.55).lathe(0, -0.3, 0.12, [[0.2, 0], [0.62, 0.14], [0.66, 0.3], [0.4, 0.52], [0.001, 0.6]], 11);
    for (const k of [-1, 1]) {
      b.paint(c, "plain").glow(0.55); for (let i = 0; i < 3; i++) b.beam([k * 0.55, -0.12, 0.16], [k * (1.02 - i * 0.1), 0.02 - i * 0.16, 0.2], 0.09).beam([k * (1.02 - i * 0.1), 0.02 - i * 0.16, 0.2], [k * (1.16 - i * 0.16), -0.42 - i * 0.12, 0.2], 0.07);
      b.beam([k * 0.5, 0.08, 0.2], [k * 0.86, 0.42, 0.28], 0.13).ball(k * 0.86, 0.62, 0.3, 0.2, 9, 6).beam([k * 0.92, 0.7, 0.3], [k * 0.98, 1, 0.3], 0.13).beam([k * 0.78, 0.7, 0.3], [k * 0.68, 0.94, 0.3], 0.1); eye(k * 0.2, 0.36, 0.36);
    }
  } else if (kind === 1) {
    b.paint("#f6d57c", "plain").glow(0.75).ball(0, 0, 0.42, 0.62, 11, 7); b.paint("#fff6e2", "plain").glow(0.8).ball(0, -0.14, 0.52, 0.54, 10, 6);
    b.paint("#4d7fb8", "plain").glow(0.5).ball(0, 0.2, 0.38, 0.53, 10, 6); for (const k of [-1, 1]) { b.paint("#4d7fb8", "plain").glow(0.5).beam([k * 0.55, 0, 0.42], [k * 0.86, 0.12, 0.42], 0.2); eye(k * 0.27, 0.2, 0.88, 0.11); } b.paint("#e8584a", "plain").glow(0.6).ball(0, -0.04, 1.05, 0.1, 6, 4);
  } else {
    const c = "#e8486a"; b.paint(c, "plain").glow(0.6).ball(0, 0.4, 0.36, 0.52, 11, 7);
    for (let i = 0; i < 6; i++) { const k = i - 2.5; b.tube([[k * 0.16, 0.12, 0.5], [k * 0.3, -0.16, 0.6], [k * 0.38, -0.42, 0.5], [k * 0.46, -0.4 + (i % 2) * 0.12, 0.74]], 0.085, 5); }
    for (const k of [-1, 1]) eye(k * 0.2, 0.42, 0.82, 0.11); b.paint("#ffd05c", "plain").glow(0.9).cyl(0, 0.2, 0.84, 0.1, 0.09, { seg: 8 }); b.paint("#fff6e2", "plain").glow(0.8).lathe(0, 0.6, 0.36, [[0.5, 0], [0.47, 0.11]], 11).box(0.44, 0.62, 0.62, 0.2, 0.16, 0.06, { foot: 0 });
  }
  b.pop();
}
/** Light picture: a red sun behind a snowy mountain and waves. Every colour glows by itself. */
function sunset(b: MeshBuilder, y: number, z: number, w: number, h: number): void {
  const fill = (c: string, g: number, k: number, pts: [number, number][]) => { b.paint(c, "plain").glow(g); for (let i = 1; i + 1 < pts.length; i++) { const f = (p: [number, number]): V3 => [p[0] * w, y + p[1] * h, z + k * 0.004]; b.tri(f(pts[0]!), f(pts[i]!), f(pts[i + 1]!)); } };
  const q = h / w; ["#ffb07a", "#f0809a", "#8a5cc0", "#4a4fb0"].forEach((c, i) => fill(c, 0.55, 0, [[-0.5, i / 4], [0.5, i / 4], [0.5, (i + 1) / 4], [-0.5, (i + 1) / 4]]));
  fill("#ff4638", 0.9, 1, Array.from({ length: 12 }, (_, i) => [0.2 + Math.cos((i / 12) * Math.PI * 2) * 0.27 * q, 0.62 + Math.sin((i / 12) * Math.PI * 2) * 0.27]));
  fill("#4257b4", 0.45, 2, [[-0.46, 0.2], [0.26, 0.2], [-0.04, 0.74], [-0.16, 0.74]]); fill("#fff6ea", 0.75, 3, [[-0.22, 0.6], [-0.1, 0.54], [0.05, 0.58], [-0.04, 0.74], [-0.16, 0.74]]);
  fill("#2f9fc0", 0.6, 4, [[-0.5, 0], [0.5, 0], [0.5, 0.24], [-0.5, 0.24]]); for (let i = 0; i < 4; i++) { const x = -0.375 + i * 0.25; fill("#e8fbff", 0.7, 5, [[x - 0.11, 0.1], [x + 0.11, 0.1], [x + 0.05, 0.2], [x - 0.05, 0.2]]); }
}
/** Billboard on a roof, facing +z. */
function billboard(b: MeshBuilder, y: number, z: number, w: number, h: number, r: Rand): void {
  b.paint("#565d68", "plain").box(0, y, z - 0.08, w + 0.06, h + 0.16, 0.06, { foot: 0 }).box(-w * 0.35, y, z - 0.3, 0.04, h * 0.7, 0.04, { foot: 0 });
  const y0 = y + 0.12, Z = z - 0.04;
  if (r.chance(0.4)) { sunset(b, y0, Z, w, h); return; }
  const n = Math.max(1, Math.round(w / h / 1.5)), W = w / n;
  for (let i = 0; i < n; i++) { const k = r.int(0, 2), x = -w / 2 + i * W; b.paint(r.pick(NEON), "osaka_neon").glow(0.9).quad([x, y0, Z], [x + W, y0, Z], [x + W, y0 + h, Z], [x, y0 + h, Z], [0, k / 3, 1, (k + 1) / 3]); }
}

// ── Railway ──
const RAIL = 0.98, WET = 0.31; // things on the water start this much lower
const deck = (b: MeshBuilder, L: number) => {
  b.paint("#c9c6be", "plain").box(0, RAIL - 0.2, 0, 1.24, 0.16, L, { foot: 0 }); b.paint("#9a938a", "gravel").box(0, RAIL - 0.04, 0, 1.06, 0.03, L, { foot: 0 });
  b.paint("#dedbd2", "plain"); for (const s of [-1, 1]) b.box(s * 0.6, RAIL - 0.1, 0, 0.06, 0.2, L, { foot: 0 });
  b.paint("#6d6a68", "metal"); for (const x of [-0.37, -0.17, 0.17, 0.37]) b.box(x, RAIL - 0.01, 0, 0.025, 0.025, L, { foot: 0, skip: "bl" });
};
const viaduct = (shops: boolean, wet: boolean) => (b: MeshBuilder, p: Prop) => {
  const L = p.s, r = new Rand(Math.floor(p.seed * 1e6)); if (wet) b.move(0, WET, 0);
  deck(b, L);
  if (!shops) { b.paint("#bdbab2", "plain").box(0, wet ? -0.5 : 0, 0, 0.86, RAIL - 0.18 + (wet ? 0.5 : 0), 0.34, { foot: 0.12 }); return; }
  b.paint(r.pick(["#2f4d7c", "#a83a35", "#2f6a58"]), "osaka_noren").box(0, 0, 0, 1.04, 0.5, L - 0.1, { floors: 1, bay: 0.62, open: true }); b.paint("#b5b1a8", "brick").box(0, 0.5, 0, 1.06, RAIL - 0.7, L - 0.1, { foot: 0 });
  b.push().turn(Math.PI / 2); for (let i = -1; i <= 1; i++) { if (i) lantern(b, i * L * 0.3, 0.42, 0.6); if (r.chance(0.6)) banner(b, i * L * 0.31, 0.56, 0.545, 0.6, 0.2, r.pick(NEON), r.int(0, 2)); } b.pop();
};
const train = (wet: boolean) => (b: MeshBuilder, p: Prop) => {
  b.move(0, RAIL + 0.02 + (wet ? WET : 0), 0); const c = "#e8743a", L = 1.56;
  b.paint("#3c4048", "plain").box(0, 0, 0, 0.3, 0.06, L - 0.1, { foot: 0 }); b.paint("#eceff0", "plain").box(0, 0.05, 0, 0.37, 0.34, L, { foot: 0, top: { color: "#c9ced1", layer: "metal" } });
  b.paint(c, "plain").box(0, 0.09, 0, 0.378, 0.07, L + 0.006, { foot: 0 }).box(0, 0.33, 0, 0.378, 0.03, L + 0.006, { foot: 0 });
  b.paint("#fff0c0", "plain").glow(1); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const z = (i - 1.5) * 0.36, X = s * 0.192, a = z + 0.13 * s, e = z - 0.13 * s; b.quad([X, 0.19, a], [X, 0.19, e], [X, 0.31, e], [X, 0.31, a]); }
  if (p.s === 1) { b.paint("#34424f", "plain").glow(0.2).box(0, 0.18, 0, 0.3, 0.13, L + 0.02, { foot: 0 }); b.paint("#fff6d6", "plain").glow(1).box(-0.12, 0.11, 0, 0.05, 0.04, L + 0.03, { foot: 0 }).box(0.12, 0.11, 0, 0.05, 0.04, L + 0.03, { foot: 0 }); }
};
const vault = (b: MeshBuilder, L: number, R: number, H: number, y: number, layer: LayerName, c: string, glow: number, ribs: number) => {
  const arc = (z: number, k = 1): V3[] => Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return [Math.cos(a) * R * k, y + Math.sin(a) * H * k, z]; });
  b.paint(c, layer).glow(glow).surface([arc(-L / 2), arc(L / 2)], 6, Math.round(L));
  for (let i = 0; i <= ribs; i++) b.paint("#f2f0ea", "plain").tube(arc(L / 2 - (i * L) / ribs, 1.01), 0.03, 4);
};
const station = (big: boolean) => (b: MeshBuilder) => {
  const L = big ? 8 : 5.2, R = big ? 1.5 : 1.02, H = big ? 1.25 : 0.7, y = RAIL + 0.55;
  b.paint("#dcd8ce", "paving"); for (const s of [-1, 1]) b.box(s * (R - 0.28), RAIL - 0.12, 0, 0.42, 0.24, L, { foot: 0 });
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.paint("#eeece5", "plain").box(s * (R - 0.04), 0, (i / 2 - 1) * (L / 2 - 0.15), 0.12, y, 0.14);
  b.paint("#fff0c4", "plain").glow(0.9).box(0, y - 0.05, 0, 0.06, 0.03, L * 0.92, { foot: 0 });
  vault(b, L, R, H, y, "glass", "#c3dcdd", 0.12, big ? 8 : 5);
  if (big) { b.paint(NEON[4]!, "plain").glow(0.9).box(0, y + H * 0.35, L / 2 + 0.03, 1, 0.3, 0.05, { foot: 0 }); b.paint("#fff6dc", "plain").glow(1).push().move(0, y + H * 0.35 + 0.15, L / 2 + 0.06).tilt(Math.PI / 2).cyl(0, 0, 0, 0.24, 0.03, { seg: 14 }).pop(); }
};

// ── Temples and shrines ──
/** Red gate: two leaning posts, a tie beam and a curved lintel. */
export function torii(b: MeshBuilder, s: number): void {
  b.push().scale(s);
  for (const k of [-1, 1]) { b.paint("#3a3536", "plain").cyl(k * 0.62, 0, 0, 0.1, 0.12, { seg: 8 }); b.paint(RED, "plain").glow(0.22).beam([k * 0.62, 0.1, 0], [k * 0.52, 1.42, 0], 0.13, 0.11); }
  b.paint(RED, "plain").glow(0.22).box(0, 1.06, 0, 1.4, 0.1, 0.08, { foot: 0 }).box(0, 1.16, 0, 0.12, 0.24, 0.07, { foot: 0 });
  const p = [-0.95, -0.5, 0, 0.5, 0.95], f = (x: number) => 1.42 + Math.abs(x) ** 2.4 * 0.13;
  for (let i = 0; i < 4; i++) { const a = p[i]!, c = p[i + 1]!; b.paint(RED, "plain").glow(0.22).beam([a, f(a), 0], [c, f(c), 0], 0.13); b.paint("#3a3536", "plain").beam([a * 1.03, f(a) + 0.1, 0], [c * 1.03, f(c) + 0.1, 0], 0.1); }
  b.pop();
}
function stoneLantern(b: MeshBuilder): void {
  b.paint("#b9b4a8", "plain").cyl(0, 0, 0, 0.11, 0.06, { seg: 6 }).cyl(0, 0.06, 0, 0.045, 0.24, { seg: 6 }).cyl(0, 0.3, 0, 0.1, 0.04, { seg: 6 }); b.paint("#ffd890", "plain").glow(1).box(0, 0.34, 0, 0.11, 0.1, 0.11, { foot: 0 });
  b.paint("#a5a196", "plain").cyl(0, 0.44, 0, 0.16, 0.1, { r2: 0.03, seg: 6 });
}
/** Hall on a veranda: red posts, lit paper doors. */
function hall(b: MeshBuilder, w: number, d: number, h: number, y: number): void {
  b.paint("#cfc8ba", "stone").box(0, 0, 0, w + 0.6, y, d + 0.6); b.paint("#a97b56", "wood").box(0, y, 0, w + 0.4, 0.05, d + 0.4, { foot: 0 });
  b.paint(WHITE, "osaka_lattice").box(0, y + 0.05, 0, w, h, d, { floors: 1, bay: 0.6, open: true });
  const n = Math.round(w / 0.62), m = Math.max(2, Math.round(d / 0.7));
  b.paint(RED, "plain").glow(0.12); for (let i = 0; i <= n; i++) b.box(-w / 2 - 0.12 + (i * (w + 0.24)) / n, y, d / 2 + 0.14, 0.07, h + 0.05, 0.07, { foot: 0, skip: "b" });
  for (let i = 1; i <= m; i++) b.box(w / 2 + 0.14, y, d / 2 + 0.12 - (i * (d + 0.24)) / m, 0.07, h + 0.05, 0.07, { foot: 0, skip: "l" });
  b.box(0, y + h - 0.02, 0, w + 0.36, 0.08, d + 0.36, { foot: 0 });
}
function pagoda(b: MeshBuilder): void {
  b.paint("#cfc8ba", "stone").box(0, 0, 0, 2.3, 0.22, 2.3); let y = 0.22;
  for (let i = 0; i < 5; i++) {
    const w = 1.42 - i * 0.13, h = i ? 0.42 : 0.6;
    b.paint(WHITE, "osaka_lattice").glow(0.12).box(0, y, 0, w, h, w, { floors: 1, bay: w / 3, open: true }); b.paint(RED, "plain").glow(0.18);
    for (const [px, pz] of [[-1, 1], [1, 1], [1, -1], [-0.33, 1], [0.33, 1], [1, 0.33], [1, -0.33]] as const) b.box((px * w) / 2, y, (pz * w) / 2, 0.06, h, 0.06, { foot: 0 });
    b.box(0, y + h - 0.05, 0, w + 0.16, 0.08, w + 0.16, { foot: 0 }); if (i) b.box(0, y, 0, w + 0.22, 0.07, w + 0.22, { foot: 0 });
    y += h; curved(b, 0, y + 0.05, 0, w, w, 0.36, { over: 0.46, rx: (w - 0.13) / 2, rz: (w - 0.13) / 2, lift: 0.16, color: "#6d7f92", rim: "#d99a52", glow: 0.12 });
    lantern(b, w / 2 + 0.4, y - 0.2, w / 2 + 0.4, 0.04, "#ffd070", 5); y += 0.35;
  }
  curved(b, 0, y, 0, 0.8, 0.8, 0.3, { over: 0, rx: 0, rz: 0, lift: 0, color: "#6d7f92", rim: null, n: 2 });
  b.paint(GOLDEN, "plain").glow(0.55).cyl(0, y + 0.26, 0, 0.028, 1.15, { r2: 0.01, seg: 6 }); for (let i = 0; i < 6; i++) b.cyl(0, y + 0.42 + i * 0.11, 0, 0.1 - i * 0.009, 0.035, { seg: 8 });
}
/** Shrine between the houses; `s` = size of its plot. */
function shrine(b: MeshBuilder, p: Prop): void {
  const w = p.s; b.paint("#d8d0bf", "gravel").box(0, 0, 0, w, 0.04, w, { foot: 0 });
  b.push().move(-0.05, 0, -w * 0.22).scale(0.74); hall(b, 0.9, 0.6, 0.42, 0.12); noble(b, 0, 0.6, 0, 1.1, 0.8, 0.55, "#4f7468", { over: 0.24, gold: true }); b.pop();
  b.push().move(0, 0, w * 0.4); torii(b, 0.5); b.pop();
  for (const s of [-1, 1]) { b.push().move(s * w * 0.3, 0.04, w * 0.16).scale(0.75); stoneLantern(b); b.pop(); }
  b.paint("#ffcfdc", "leaf").sway(0.6).ball(w * 0.36, 0.62, -w * 0.3, 0.26, 7, 5); b.paint("#f3a3bd", "leaf").ball(w * 0.24, 0.48, -w * 0.36, 0.18, 6, 4); b.paint("#7a5a48", "plain").box(w * 0.36, 0, -w * 0.3, 0.05, 0.4, 0.05, { foot: 0 });
}

// ── The harbour ──
function gantry(b: MeshBuilder): void {
  b.paint("#d9483b", "plain");
  for (const x of [-0.7, 0.7]) { for (const z of [-0.8, 0.8]) b.box(x, 0, z, 0.12, 2.5, 0.12, { foot: 0 }); b.beam([x, 0.8, -0.8], [x, 0.8, 0.8], 0.1).beam([x, 2.5, -0.8], [x, 2.5, 0.8], 0.12).beam([x, 0.8, -0.8], [x, 2.5, 0.8], 0.06).beam([x * 0.3, 2.6, -1.3], [x * 0.3, 2.6, 3.6], 0.11).beam([x * 0.3, 3.7, 0.7], [x * 0.3, 2.65, 3.4], 0.04); b.beam([x, 2.5, 0.8], [x * 0.3, 3.7, 0.7], 0.1); }
  for (const z of [-0.8, 0.8]) b.beam([-0.7, 2.5, z], [0.7, 2.5, z], 0.12); b.paint(WHITE, "plain").box(0, 2.66, -0.7, 0.5, 0.34, 0.8); b.paint("#3f7fae", "metal").box(0, 1.9, 2.2, 0.26, 0.22, 0.6, { foot: 0 }); b.paint("#565d68", "plain").box(0, 2.1, 2.2, 0.03, 0.5, 0.03, { foot: 0 });
  b.paint("#fff0b8", "plain").glow(1).box(0, 2.52, 3.6, 0.5, 0.05, 0.06, { foot: 0 }).box(0, 3.72, 0.7, 0.1, 0.1, 0.1, { foot: 0 });
}
function freighter(b: MeshBuilder, p: Prop): void {
  hull(b, 9.2, 1.7, 0.75, "#2f4f74", "#9aa3a6"); b.paint("#b8473b", "plain").box(0, -0.05, 0, 1.72, 0.14, 6, { foot: 0 });
  const r = new Rand(Math.floor(p.seed * 1e6)), c = ["#d9573f", "#3d8fa3", "#e0a43a", "#efe7d8", "#7f6bb0"];
  for (let i = 0; i < 9; i++) for (let k = 0; k < 4; k++) { const n = r.int(1, 4); for (let j = 0; j < n; j++) b.paint(r.pick(c), "metal").box(-0.57 + k * 0.38, 0.75 + j * 0.27, 3.1 - i * 0.62, 0.36, 0.26, 0.58, { foot: 0.1, skip: "bl" }); }
  b.paint(WHITE, "bands").box(0, 0.75, -3.4, 1.4, 1.5, 0.9, { floors: 5, bay: 0.4 }); b.paint("#e8743a", "plain").cyl(0, 2.2, -3.6, 0.2, 0.5, { seg: 10, capColor: "#2b2f38" }); b.paint(WHITE, "plain").box(0, 2.1, -3.2, 1.9, 0.12, 0.4, { foot: 0 });
}

/** Two glass towers that carry a garden in the sky with a round opening. */
function skygate(b: MeshBuilder): void {
  const c = "#dfe8ea", H = 7.4;
  for (const s of [-1, 1]) {
    b.paint(c, "glass").glow(0.08).box(s * 1.65, 0, 0, 1.5, H, 2.2, { floors: 26, bay: 0.4, open: true }); b.paint("#f2f0e8", "plain").box(s * 1.65, 0, 1.11, 0.12, H, 0.05, { foot: 0 }).box(s * 1.65 + 0.76, 0, 0, 0.05, H, 0.12, { foot: 0 });
    for (let i = 0; i < 5; i++) b.paint("#6fa05a", "leaf").ball(s * (0.6 + i * 0.45), 0.2, 1.8, 0.22, 6, 4);
  }
  b.paint("#e6ebe8", "bands").glow(0.3).box(0, H, 0.9, 5, 0.9, 0.5, { floors: 2, bay: 0.5, foot: 0 }).box(0, H, -0.9, 5, 0.9, 0.5, { floors: 2, bay: 0.5, foot: 0 }).box(-1.75, H, 0, 1.5, 0.9, 1.4, { floors: 2, bay: 0.5, foot: 0 }).box(1.75, H, 0, 1.5, 0.9, 1.4, { floors: 2, bay: 0.5, foot: 0 });
  const ring = (y: number, r: number): V3[] => Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
  b.paint("#ffd98c", "plain").glow(1).tube(ring(H + 0.94, 1.12), 0.06, 5); b.paint("#5fb8c9", "plain").glow(0.9).tube(ring(H - 0.05, 1.1), 0.05, 5);
  b.paint("#7fb068", "grass").box(-1.9, H + 0.9, 0, 1, 0.06, 1.8, { foot: 0 }).box(1.9, H + 0.9, 0, 1, 0.06, 1.8, { foot: 0 }); for (const [x, z] of [[-1.9, 0.5], [-1.8, -0.4], [1.9, 0.3], [1.8, -0.6]] as const) b.paint("#ffc4d4", "leaf").ball(x, H + 1.12, z, 0.24, 6, 4);
  for (const q of [1, -1]) b.paint("#c5d4d8", "metal").tube([[-0.95, H * 0.56, 0.35 * q], [0.95, H + 0.1, 0.35]], 0.09, 6);
  b.paint("#ff6b57", "plain").glow(1).box(2.3, H + 0.95, 1, 0.08, 0.12, 0.08, { foot: 0 });
}

/** Arched wooden bridge with red rails along z. */
function archBridge(b: MeshBuilder, L: number, w: number, rise: number, foot: number, lamps: boolean): void {
  const n = 10, f = (t: number) => foot + Math.sin(t * Math.PI) * rise, X = w / 2 + 0.02;
  for (let i = 0; i < n; i++) {
    const a = i / n, e = (i + 1) / n, z0 = (0.5 - a) * L, z1 = (0.5 - e) * L; b.paint("#c08a5c", "wood").quad([-w / 2, f(a), z0], [w / 2, f(a), z0], [w / 2, f(e), z1], [-w / 2, f(e), z1], [0, 0, w, L / n]);
    for (const s of [-1, 1]) { b.paint(RED, "plain").glow(0.4).beam([s * X, f(a) - 0.03, z0], [s * X, f(e) - 0.03, z1], 0.11).beam([s * X, f(a) + 0.24, z0], [s * X, f(e) + 0.24, z1], 0.05); b.box(s * X, f(a), z0, 0.05, 0.3, 0.05, { foot: 0 }); if (lamps && i % 2) lantern(b, s * X, f(a) + 0.28, z0, 0.05, "#ffd27a", 5); else b.paint(GOLDEN, "plain").box(s * X, f(a) + 0.3, z0, 0.06, 0.05, 0.06, { foot: 0 }); }
  }
}

const PROPS: CityStyle["props"] = {
  x_viaduct: viaduct(false, false), x_viaduct_shops: viaduct(true, false), x_viaduct_wet: viaduct(false, true), x_train: train(false), x_train_wet: train(true), x_station: station(false), x_station_big: station(true),
  x_footbridge: (b, p) => archBridge(b, p.s, 0.84, 0.34, 0.36, true), x_redbridge: (b) => archBridge(b, 4.7, 0.72, 0.62, 0.3, false),
  x_quaylights: (b, p) => {
    b.paint("#6b4c3c", "plain").box(0, 0, -1.02, 0.045, 0.72, 0.045, { foot: 0 }).box(0, 0, 0, 0.04, 0.12, 2.05, { foot: 0 });
    for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6; lantern(b, 0, 0.5 - Math.sin(t * Math.PI) * 0.1, t * 2.05 - 1.02, 0.078, (i + Math.floor(p.seed * 9)) % 3 ? "#ff5a38" : "#ffc45a", 4); }
  },
  x_cruise: (b, p) => {
    const c = NEON[Math.floor(p.seed * 5)]!; hull(b, 2.5, 0.72, 0.16, c, "#c89a68"); b.paint(WHITE, "osaka_lattice").box(0, 0.16, -0.2, 0.52, 0.22, 1.3, { floors: 1, bay: 0.3, foot: 0 });
    b.paint(KAWARA[1]!, "osaka_kawara").gable(0, 0.4, -0.2, 0.52, 1.3, 0.16, { axis: "z", over: 0.08, wall: WHITE }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) lantern(b, s * 0.33, 0.24, 0.35 - i * 0.36, 0.045, "#ff7a4a", 5); lantern(b, 0, 0.2, 0.85, 0.07);
  },
  // Light on the water: strokes in the colour of the canal by day, neon by night (the tile hides the tint, only the glow shows it).
  x_glimmer: (b, p) => {
    const r = new Rand(Math.floor(p.seed * 1e6)), c = p.s < 1 ? r.pick(["#ffb45c", "#ff8a4a"]) : r.pick([...NEON, "#ff4fa0", "#ffc04a", "#35d0e0"]), q = Math.SQRT1_2, w0 = r.range(0.17, 0.32), n = Math.round(r.range(9, 15) * Math.min(1, p.s));
    for (let i = 0; i < n; i++) {
      const t = 0.1 + i * 0.27 + r.range(-0.04, 0.04), w = w0 * (1 - (i / n) * 0.55) * r.range(0.6, 1.15), h = 0.055, o = r.range(-0.07, 0.07), at = (a: number, e: number): V3 => [(t + e) * q + (a + o) * q, 0.02, (t + e) * q - (a + o) * q];
      b.paint(c, "osaka_ripple").glow(0.95 - (i / n) * 0.6).quad(at(-w, h), at(w, h), at(w * 0.8, -h), at(-w * 0.8, -h));
    }
  },
  x_stall: (b, p) => { // food stall with a curtain and a bench
    const c = [RED, NEON[4]!, "#2f6a58"][Math.floor(p.seed * 3)]!; b.paint("#8a6248", "wood").box(0, 0, 0, 0.9, 0.34, 0.42); b.paint("#5b463a", "plain"); for (const x of [-0.46, 0.46]) for (const z of [-0.24, 0.24]) b.box(x, 0, z, 0.04, 0.8, 0.04, { foot: 0 });
    b.paint("#ffe2a8", "plain").glow(1).box(0, 0.35, -0.05, 0.84, 0.24, 0.3, { foot: 0 }); b.paint(c, "osaka_neon").glow(0.6).quad([-0.45, 0.55, 0.26], [0.45, 0.55, 0.26], [0.45, 0.78, 0.26], [-0.45, 0.78, 0.26], [0, 0, 1, 1 / 3]);
    b.paint(c, "stripes").gable(0, 0.78, 0, 0.94, 0.52, 0.2, { axis: "x", over: 0.1, wall: WHITE }); for (const x of [-0.5, 0.5]) lantern(b, x, 0.46, 0.3, 0.07); b.paint("#a97b56", "wood").box(0, 0.12, 0.44, 0.7, 0.05, 0.13, { foot: 0 });
  },
  x_chochin: (b, p) => {
    for (const s of [-1, 1]) b.paint("#5b463a", "plain").box(s * 0.66, 0, 0, 0.04, 1.06, 0.04, { foot: 0 });
    b.paint("#5b463a", "plain").beam([-0.66, 1.04, 0], [0.66, 1.04, 0], 0.02); for (let i = 0; i < 5; i++) lantern(b, (i - 2) * 0.25, 0.84 - (i % 4 ? 0.04 : 0), 0, 0.085, (i + Math.floor(p.seed * 7)) % 2 ? "#ffe2a8" : "#ff5f3f");
  },
  x_arcade: (b, p) => {
    const L = p.s; vault(b, L, 0.6, 0.42, 0.98, "glass_warm", "#f6c98a", 0.3, Math.max(2, Math.round(L / 1.1)));
    for (let i = 0; i <= 3; i++) for (const s of [-1, 1]) b.paint("#b8433a", "plain").box(s * 0.58, 0, (i / 3 - 0.5) * (L - 0.1), 0.06, 0.98, 0.06, { foot: 0 });
    for (let i = 0; i < 5; i++) lantern(b, 0, 0.76, (i / 4 - 0.5) * (L - 0.6), 0.09); banner(b, 0, 0.86, L / 2 + 0.05, 1.1, 0.34, RED, 1); b.push().turn(Math.PI); banner(b, 0, 0.86, L / 2 + 0.05, 1.1, 0.34, NEON[2]!, 0); b.pop();
  },
  x_vending: (b, p) => { for (let i = 0; i < 2; i++) { const c = [WHITE, RED, NEON[4]!, WHITE][(i + Math.floor(p.seed * 4)) % 4]!; b.paint(c, "plain").box(i * 0.2 - 0.1, 0, 0, 0.18, 0.36, 0.15, { foot: 0 }); b.paint("#e6fbff", "plain").glow(1).box(i * 0.2 - 0.1, 0.17, 0.008, 0.14, 0.15, 0.15, { foot: 0 }); } },
  x_torii: (b, p) => torii(b, p.s), x_lantern: stoneLantern, x_shrine: shrine, x_pagoda: pagoda, x_skygate: skygate, x_gantry: gantry, x_freighter: freighter,
  x_gate: (b) => {
    b.paint("#cfc8ba", "stone").box(0, 0, 0, 2.9, 0.08, 1.5, { foot: 0 }); b.paint(RED, "plain").glow(0.2); for (const x of [-1.15, -0.45, 0.45, 1.15]) for (const z of [-0.5, 0.5]) b.cyl(x, 0.08, z, 0.09, 1, { seg: 8, cap: false });
    b.paint(WHITE, "plain").box(-0.8, 0.08, 0, 0.6, 0.9, 0.06).box(0.8, 0.08, 0, 0.6, 0.9, 0.06); b.paint(RED, "plain").glow(0.2).box(0, 1.04, 0, 2.6, 0.12, 1.3, { foot: 0 }).box(0, 1.2, 0, 2.7, 0.07, 1.4, { foot: 0 }); b.paint(WHITE, "osaka_lattice").glow(0.1).box(0, 1.27, 0, 2.2, 0.5, 0.95, { floors: 1, bay: 0.45 });
    lantern(b, 0, 0.62, 0.3, 0.17, "#ff5a3c", 10); noble(b, 0, 1.8, 0, 2.3, 1.05, 0.8, KAWARA[1]!, { over: 0.42 });
  },
  x_wall: (b, p) => { b.paint("#b9b2a4", "stone").box(0, 0, 0, 0.3, 0.14, p.s); b.paint(WHITE, "plain").glow(0.06).box(0, 0.14, 0, 0.18, 0.32, p.s, { foot: 0 }); b.paint(KAWARA[0]!, "osaka_kawara").gable(0, 0.46, 0, 0.2, p.s - 0.02, 0.12, { axis: "z", over: 0.09 }); },
  x_yagura: (b) => {
    b.paint("#b5ac9b", "stone").box(0, 0, 0, 2.1, 0.55, 2.1, { taper: 0.86 }); b.paint(WHITE, "plain").glow(0.12).box(0, 0.55, 0, 1.5, 0.55, 1.5); b.paint("#3d4650", "plain");
    for (const y of [0.75, 1.55]) for (const s of [-1, 0, 1]) { const k = y > 1 ? 0.47 : 0.753, x = s * (y > 1 ? 0.25 : 0.42); b.box(x, y, k, 0.14, 0.17, 0.02, { foot: 0 }).box(k, y, x, 0.02, 0.17, 0.14, { foot: 0 }); }
    curved(b, 0, 1.1, 0, 1.5, 1.5, 0.3, { over: 0.28, rx: 0.47, rz: 0.47, color: KAWARA[1] }); b.paint(WHITE, "plain").glow(0.12).box(0, 1.38, 0, 0.94, 0.48, 0.94, { foot: 0 }); noble(b, 0, 1.86, 0, 1, 0.94, 0.62, KAWARA[1]!, { over: 0.26 });
  },
  x_temple: (b) => {
    hall(b, 4.6, 2.9, 0.9, 0.34); b.paint("#cfc8ba", "stone"); for (let i = 0; i < 4; i++) b.box(0, 0, 1.75 + 0.52 - i * 0.12, 1.5, 0.1 + i * 0.08, 0.16, { foot: 0 });
    curved(b, 0, 1.36, 0, 4.7, 3, 0.42, { over: 0.62, rx: 2, rz: 1.12, lift: 0.24, color: "#6d7f92", rim: "#c98b4a", n: 8, glow: 0.12 }); b.paint(WHITE, "osaka_lattice").glow(0.15).box(0, 1.7, 0, 3.9, 0.45, 2.15, { floors: 1, bay: 0.5, foot: 0 }); b.paint(RED, "plain").glow(0.2).box(0, 2.06, 0, 4.1, 0.09, 2.35, { foot: 0 });
    noble(b, 0, 2.16, 0, 4, 2.3, 1.35, "#6d7f92", { over: 0.56, gold: true, glow: 0.12 }); b.paint(RED, "plain").box(0, 1.2, 1.95, 1.7, 0.08, 0.6, { foot: 0 }); for (const s of [-1, 1]) b.box(s * 0.78, 0, 2.18, 0.1, 1.24, 0.1, { foot: 0 });
    b.paint("#6d7f92", "osaka_kawara").gable(0, 1.28, 1.95, 1.9, 0.9, 0.5, { axis: "z", over: 0.1, wall: GOLDEN }); lantern(b, 0, 0.8, 2.1, 0.17, "#ff5a3c", 10); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) lantern(b, s * (1.1 + i * 0.5), 0.92, 1.66, 0.07, "#ffd27a");
  },
  x_gravel: (b) => {
    b.paint("#8f887b", "stone").box(0, 0, 0, 3.6, 0.09, 4.2); b.paint("#efe9da", "gravel").box(0, 0.09, 0, 3.4, 0.01, 4, { foot: 0 });
    for (let i = 0; i < 11; i++) b.paint("#ddd5c2", "plain").box(0, 0.1, -1.8 + i * 0.36, 3.3, 0.008, 0.07, { foot: 0 });
    for (const [x, z, r] of [[-0.7, -0.9, 0.34], [0.8, 0.1, 0.42], [-0.6, 1.2, 0.28]] as const) {
      for (let k = 1; k <= 3; k++) b.paint("#d3cab6", "plain").lathe(x, 0.102, z, [[r + k * 0.16, 0], [r + k * 0.16 - 0.06, 0.012]], 16);
      b.paint("#82a765", "grass").cyl(x, 0.1, z, r, 0.04, { seg: 12 }); b.paint("#847d74", "plain").lathe(x, 0.12, z, [[r * 0.6, 0], [r * 0.5, r * 0.7], [r * 0.2, r * 1.1], [0.001, r * 1.15]], 6).lathe(x + r * 0.55, 0.12, z + r * 0.2, [[r * 0.3, 0], [r * 0.2, r * 0.4], [0.001, r * 0.5]], 5);
    }
  },
  x_roses: (b, p) => { const c = ["#e2506b", "#f7b7c4", "#f5cf62", "#fbeedd"]; b.paint("#6f9a4c", "grass").box(0, 0, 0, 1.8, 0.1, 0.8); for (let i = 0; i < 12; i++) b.paint(c[(i + Math.floor(p.seed * 8)) % 4]!, "leaf").ball((i % 6) * 0.29 - 0.72, 0.13, Math.floor(i / 6) * 0.36 - 0.18, 0.11, 5, 3); },
  x_redhall: (b) => {
    const c = "#b4583f"; b.paint("#e7dcc6", "stone").box(0, 0, 0, 4.8, 0.14, 3); b.paint(c, "win_arch").glow(0.05).box(0, 0.14, 0, 4.2, 1.3, 2.4, { floors: 2, bay: 0.5 }); b.paint("#f0e6d0", "plain").box(0, 0.76, 0, 4.26, 0.06, 2.46, { foot: 0 }).box(0, 1.4, 0, 4.4, 0.1, 2.6, { foot: 0 });
    const n = 8, arc = (z: number): V3[] => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI; return [Math.cos(a) * 1.35, 1.5 + Math.sin(a) * 0.95, z]; }); b.paint("#6fa08e", "metal").surface([arc(1.3), arc(-1.2)], 6, 3); const e = arc(1.29); for (let i = 0; i < n; i++) b.paint(c, "plain").tri([0, 1.5, 1.29], e[i]!, e[i + 1]!);
    b.paint("#ffe2a0", "plain").glow(0.9); for (let i = 1; i < n; i++) { const x = (i - 4) * 0.27, t = 1.7 + Math.sqrt(1 - ((i - 4) / 4.6) ** 2) * 0.45; b.quad([x - 0.09, 1.56, 1.31], [x + 0.09, 1.56, 1.31], [x + 0.09, t, 1.31], [x - 0.09, t, 1.31]); }
    for (const s of [-1, 1]) { b.paint(c, "win_arch").box(s * 1.85, 0.14, 0.75, 0.9, 1.8, 0.9, { floors: 3, bay: 0.45 }); b.paint("#6fa08e", "plain").hip(s * 1.85, 1.94, 0.75, 0.9, 0.9, 0.6, { over: 0.08 }); }
  },
  x_cityhall: (b) => {
    const c = "#e2d9c8"; b.paint(c, "stone").box(0, 0, 0, 5, 0.2, 3.6); b.paint(c, "win_classic").box(0, 0.2, 0, 4.4, 1.2, 2.9, { floors: 3, bay: 0.5 }); b.paint("#efe7d6", "plain").box(0, 1.38, 0, 4.6, 0.12, 3.1, { foot: 0, top: { color: "#8aa79a", layer: "metal" } });
    b.paint(c, "win_classic").box(0, 0.2, 0.2, 2, 1.6, 3.1, { floors: 4, bay: 0.5 }); for (let i = 0; i < 6; i++) b.paint("#f3ecdd", "plain").glow(0.18).cyl(-0.85 + i * 0.34, 0.2, 1.9, 0.07, 1.4, { seg: 8, cap: false }); b.paint("#f3ecdd", "plain").box(0, 1.6, 1.85, 2.1, 0.14, 0.4, { foot: 0 }).gable(0, 1.74, 1.85, 2.1, 0.4, 0.36, { axis: "z", wall: "#f3ecdd" });
    b.paint(c, "win_arch").glow(0.2).cyl(0, 1.7, 0, 0.72, 0.6, { seg: 16, floors: 1, bays: 12 }); b.paint("#5f9a88", "metal").glow(0.2).dome(0, 2.3, 0, 0.8, 0.75, 16, 5); b.paint(GOLDEN, "plain").glow(0.6).cyl(0, 3.02, 0, 0.09, 0.4, { r2: 0.01, seg: 7 });
  },
  x_warehouse: (b) => {
    for (const s of [-1, 1]) { b.paint("#a9523d", "win_brick").box(s * 1.2, 0, 0, 2.3, 1, 2.1, { floors: 2, bay: 0.6, open: true }); b.paint(KAWARA[3]!, "slate").gable(s * 1.2, 1, 0, 2.3, 2.1, 0.62, { axis: "z", wall: "#a9523d" }); b.paint("#fff0c0", "plain").glow(1).push().move(s * 1.2, 1.22, 1.06).tilt(Math.PI / 2).cyl(0, 0, 0, 0.15, 0.02, { seg: 10 }).pop(); b.paint("#2f5d50", "plain").box(s * 1.2, 0, 1.06, 0.5, 0.5, 0.03, { foot: 0 }); }
    for (let i = 0; i < 7; i++) lantern(b, (i - 3) * 0.7, 0.78, 1.2, 0.05, "#ffe0a0", 5);
  },
  x_kofun: (b) => {
    const r = new Rand(77), shape = (m: number): P2[] => { const o: P2[] = []; for (let i = 0; i <= 14; i++) { const a = 0.7 + (i / 14) * (Math.PI * 2 - 1.4); o.push([-3.4 + Math.cos(a) * (3.5 - m), Math.sin(a) * (3.5 - m)]); } o.push([6.4 - m, -3.9 + m], [6.4 - m, 3.9 - m]); return o; };
    b.paint("#6f9e58", "grass").prism(shape(0.7), 0, 0.3, { foot: 0.15 }).prism(shape(1.5), 0.3, 0.65, { foot: 0.15 }).cyl(-3.4, 0.65, 0, 1.7, 0.45, { r2: 1.3, seg: 16 });
    for (let i = 0; i < 74; i++) { const x = r.range(-6.4, 5.9), z = r.range(-3.2, 3.2), q = Math.hypot(x + 3.4, z), ok = q < 3 || (x > -2 && Math.abs(z) < 1.5 + (x + 2) * 0.2); if (!ok) continue; const s = r.range(0.32, 0.55); b.paint(r.pick(["#4f8050", "#5f9155", "#76a55c", "#3f7049"]), "leaf").sway(0.5).ball(x, (q < 1.7 ? 1.1 : q < 2.2 ? 0.7 : 0.4) + s * 0.6, z, s, 6, 4); }
  },
};

/** Which wall and roof the filler gave this lot: the same first draws from the same fixed numbers. */
function filled(lot: Lot): { kind: string; wall: string } {
  const r = new Rand(Math.floor(lot.seed * 2 ** 30)), k = osaka.looks[lot.district], wall = r.pick(k.walls); r.pick(k.windows); r.pick(k.ground);
  return { kind: new Rand(r.int(0, 1e9)).weighted(k.roof), wall };
}

/** Osaka: pale modern blocks full of signs, dark tiled roofs on wooden houses, pink cherry trees, lanterns everywhere. */
export const osaka: CityStyle = {
  looks: {
    old_town: { walls: [...WOOD, ...WOOD, ...PLASTER, ...MODERN], windows: ["osaka_lattice", "osaka_lattice", "osaka_lattice", "osaka_flat"], ground: ["osaka_noren", "osaka_noren", "osaka_lattice"], roof: { pagoda: 4, gable: 5, flat: 1 } },
    shopping: { walls: [...MODERN, ...MODERN, ...TILED, "#f3e3c4"], windows: ["osaka_flat", "osaka_flat", "win_wide", "bands", "osaka_lattice"], ground: ["shopfront", "osaka_noren", "osaka_noren"], roof: { flat: 7, pagoda: 2, gable: 1 } },
    business: { walls: [...MODERN, "#c9d3d8", "#b9c4c9"], windows: ["bands", "grid", "osaka_flat", "win_wide"], ground: ["shopfront", "shopfront", "osaka_noren"], roof: { flat: 6, terrace: 1 } },
    university: { walls: [...MODERN, ...TILED, ...PLASTER], windows: ["osaka_flat", "win_wide", "osaka_lattice"], ground: ["osaka_noren", "osaka_lattice", "shopfront"], roof: { flat: 3, gable: 3, pagoda: 2 } },
    residential: { walls: [...PLASTER, ...PLASTER, ...WOOD, ...MODERN], windows: ["osaka_lattice", "osaka_lattice", "osaka_flat"], ground: ["osaka_lattice", "osaka_lattice", "osaka_noren"], roof: { gable: 6, pagoda: 3, flat: 1 } },
  },
  roofs: [...KAWARA, "#8492a3", "#a4acb0", "#9c8674", "#5f9484"],
  roofLayer: "osaka_kawara",
  flats: ["#cfd0cc", "#c2c5c4", "#d8d5cc", "#b7c2b9"],
  towers: { layers: ["glass", "bands", "glass_dark", "grid"], walls: ["#e6ecee", "#dbe2e4", "#ece7dd", "#cddade"], crowns: ["#dfe5e7", "#ebe6da", "#c7d3d8"] },
  trim: "#e4dfd3",
  accents: ["#d8412f", "#26406e", "#e8a531", "#1f8f8c", "#b83c62"],
  ground: { asphalt: "#7f828a", paving: "#cdcbc3", plaza: "#ded8ca", cobble: "#c0bcb2", lawn: "#96bf6b", grass: "#86b45f", forest: "#6c9c56", sand: "#e9e0c8", dirt: "#c7b08d", dock: "#b5b2ab", quay: "#cfcabd", line: "#f4f2ea" },
  leaves: { tree: ["#4f8a4c", "#9cc566"], tree2: ["#ea94b2", "#ffdbe5"], cypress: ["#2f6547", "#5f9463"], palm: ["#4d8a4a", "#a0c667"], pine: ["#2d6248", "#639a5e"], bush: ["#4f8a4a", "#98c266"] },
  water: { deep: "#2c7f9c", shallow: "#74c4c0" },
  sun: "#fff0dc",
  sky: "#d6e4ef",
  touch: (b, lot, { w, d, h }, r) => {
    const sign = () => r.pick(NEON), z = d / 2, F = 0.36, seen = lot.face < 2;
    if (lot.form === "tower") { if (r.chance(0.5)) b.paint("#ff6b57", "plain").glow(1).box(w * 0.2, h, d * 0.1, 0.08, 0.3, 0.08, { foot: 0 }); if (r.chance(0.6)) upright(b, w / 2 - 0.15, 0.6, z - 0.1, 0.95, sign(), r.int(0, 1)); return; }
    if (lot.form === "campus") return;
    const low = lot.floors <= 3, busy = lot.district === "shopping" || lot.id.startsWith("canal") || lot.id.startsWith("quay"), { kind, wall } = filled(lot);
    if (lot.form !== "hall") {
      const col = r.pick(KAWARA), m = Math.min(w, d);
      // A raised little roof on the ridge, as on old kitchens.
      if (kind === "gable" && !(lot.form === "block" && lot.floors > 4)) { const y = h + m * 0.2, e = m * 0.2 + 0.16; b.paint(wall, "osaka_lattice").box(0, y, -d * 0.08, w * 0.68, e, d * 0.38, { floors: 1, bay: 0.4, foot: 0, open: true }); b.paint(col, "osaka_kawara").gable(0, y + e, -d * 0.08, w * 0.68, d * 0.38, 0.15, { axis: "x", over: 0.1, wall }); }
      // Tiled eaves above the ground floor.
      if (low && lot.floors > 1 && kind !== "flat" && lot.form !== "villa") { b.paint(col, "osaka_kawara").awning(0, F + 0.13, z, w + 0.04, 0.24, 0.12); if (lot.corner && seen) b.push().turn(Math.PI / 2).awning(0, F + 0.13, w / 2, d + 0.04, 0.2, 0.1).pop(); }
    }
    if (!seen) return;
    const k = r.next(), star = lot.id.startsWith("canal");
    if (low && !busy) { if (k < 0.62) for (const s of k < 0.3 ? [-1, 1] : [1]) lantern(b, s * w * 0.32, 0.16, z + 0.1, 0.06, k < 0.45 ? "#ff6a45" : "#ffe0a4", 5); if (k > 0.86 && lot.floors > 1) upright(b, w * 0.36, F + 0.16, z, 0.5, sign(), r.int(0, 1)); return; }
    // Busy streets: upright signs one above the other, a banner over the door, lanterns, a screen on the roof.
    if (!star && k > (busy ? 0.95 : lot.district === "business" ? 0.45 : 0.65)) return;
    const H = h - F, n = Math.max(1, Math.min(3, Math.floor(H / 0.62)));
    for (const s of w > 1.2 && r.chance(0.6) ? [-1, 1] : [1]) for (let i = 0; i < n; i++) if (r.chance(0.8)) upright(b, s * (w / 2 - 0.09), F + 0.06 + (i * H) / n, z, Math.min(0.72, H * 0.8) * r.range(0.75, 1), sign(), r.int(0, 1));
    if (r.chance(busy ? 0.9 : 0.4)) banner(b, 0, F - 0.02, z + 0.06, w * 0.74, w * 0.25, sign(), r.int(0, 2));
    if (busy && lot.floors > 3 && r.chance(star ? 0.95 : 0.55)) banner(b, -w * 0.08, F + 0.55 + r.int(0, lot.floors - 4) * 0.3, z + 0.03, w * 0.6, w * 0.22, sign(), r.int(0, 2));
    if (r.chance(busy ? 0.7 : 0.3)) for (let i = 0; i < 4; i++) lantern(b, (i / 3 - 0.5) * w * 0.8, 0.2, z + 0.2, 0.055, i % 2 ? "#ffe0a4" : "#ff5f3f", 5);
    if (star) { // the canal front: a figure on every second house, a big light picture on every roof
      if (lot.id.endsWith(".1") || lot.id.endsWith(".0")) figure(b, Math.floor(lot.seed * 97) % 3, w * 0.02, h - 0.75, z + 0.03, Math.min(0.72, w * 0.42));
      billboard(b, h + 0.04, z + (kind === "flat" ? 0 : 0.28), w * 0.92, Math.min(1.05, w * 0.6), r);
      for (let i = 1; i < lot.floors; i += 2) b.paint(i % 4 === 1 ? "#ff7ab0" : "#ffcf6a", "plain").glow(1).box(0, F + (i * H) / lot.floors, z + 0.02, w * 0.96, 0.025, 0.03, { foot: 0 });
    } else if (kind === "flat" && lot.floors > 3 && r.chance(busy ? 0.7 : 0.25)) billboard(b, h + 0.04, z, w * 0.88, Math.min(0.62, w * 0.42), r);
  },
  props: PROPS,
  vehicles: [{ kind: "taxi", color: "#2f3238", weight: 3 }, { kind: "taxi", color: "#f0b429", weight: 2 }, { kind: "car", color: "#eceae4", weight: 5 }, { kind: "car", color: "#9aa4ac", weight: 2 }, { kind: "car", color: "#b83c42", weight: 1 }, { kind: "van", color: "#f2eee4", weight: 2 }, { kind: "bus", color: "#4f9a72", weight: 1 }],
};
