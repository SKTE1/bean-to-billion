import { Rand, type Prop } from "@b2b/plan";
import { darken, lighten, mix, type MeshBuilder, type P2, type V3 } from "../mesh";
import type { CityStyle } from "./types";

const CREAM = ["#f0e3c8", "#eddcbc", "#f4ead3", "#e9d8b8", "#f1e0c0", "#ecdfc9"], TRIM = "#f5ecd8", IRON = "#30353c", GOLD = "#dfae45";
const ZINC = ["#7f8d9b", "#8896a3", "#768592", "#8b97a1"], POT = "#b96a48", WINE = "#9c2f34", GREEN = "#2f5d4a", STONE = "#ecdfc4", COPPER = "#7fa898";
const GLASS = "#6f8ea1";

/** Plane tree: a trunk and one or two soft crowns, light on top. Cheap, there are thousands. */
function planeTree(b: MeshBuilder, p: Prop): void {
  const s = p.s, [lo, hi] = paris.leaves.tree, h = 0.64 * s, big = s > 0.95;
  b.paint("#94785a", "plain").cyl(0, 0, 0, 0.045 * s, h * 0.7, { seg: 4, cap: false });
  const crown = (x: number, y: number, z: number, r: number, seg: number) => b.paint(lo, "leaf").sway(0.8).soft(x, y, z).lathe(x, y, z, [[r * 0.45, -r * 0.72], [r, -r * 0.1], [r * 0.76, r * 0.56], [0.001, r * 0.88]], seg, 3, 2, [darken(lo, 0.1), mix(lo, hi, 0.2), mix(lo, hi, 0.7), hi]).soft();
  crown(0, h, 0, 0.36 * s, 6); if (big) crown((p.seed > 0.5 ? 0.2 : -0.2) * s, h - 0.12 * s, 0.14 * s, 0.24 * s, 5);
}
const pots = (b: MeshBuilder, x: number, y: number, z: number, n: number, along: "x" | "z") => {
  b.paint(POT, "plain"); for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 0.1; b.box(x + (along === "x" ? o : 0), y, z + (along === "z" ? o : 0), 0.055, 0.11, 0.055, { foot: 0, skip: "bl" }); }
};
const dormer = (b: MeshBuilder, x: number, y: number, z: number, zinc: string, glow: number) => {
  b.paint(TRIM, "plain").box(x, y, z - 0.1, 0.19, 0.25, 0.2, { foot: 0, skip: "bl", top: { color: zinc } }); b.paint(GLASS, "plain").glow(glow).quad([x - 0.06, y + 0.03, z + 0.004], [x + 0.06, y + 0.03, z + 0.004], [x + 0.06, y + 0.21, z + 0.004], [x - 0.06, y + 0.21, z + 0.004]);
};

/** Steep below, almost flat above: the roof of a terraced house, closed off by party walls with chimney pots. */
function mansard(b: MeshBuilder, r: Rand, w: number, d: number, y: number, wall: string, back: boolean): void {
  const c = r.pick(ZINC), h = 0.44, X = w / 2 + 0.006, Z = d / 2 + 0.015, z = Z - 0.15, n = Math.max(1, Math.round(w / 0.46)), ridge = y + h + 0.13;
  b.paint(c, "paris_mansard").quad([-X, y, Z], [X, y, Z], [X, y + h, z], [-X, y + h, z], [0, 0, n, 1]).quad([X, y, -Z], [-X, y, -Z], [-X, y + h, -z], [X, y + h, -z], [0, 0, n, 1]);
  b.paint(lighten(c, 0.12), "paris_zinc").quad([-X, y + h, z], [X, y + h, z], [X, ridge, 0], [-X, ridge, 0], [0, 0, w * 1.6, 1]).quad([X, y + h, -z], [-X, y + h, -z], [-X, ridge, 0], [X, ridge, 0], [0, 0, w * 1.6, 1]);
  b.paint(darken(wall, 0.05), "plain");
  for (const s of [1, -1]) { const q = X * s; if (s > 0) b.quad([q, y, Z], [q, y, -Z], [q, y + h, -z], [q, y + h, z]).tri([q, y + h, z], [q, y + h, -z], [q, ridge, 0]); else b.quad([q, y, -Z], [q, y, Z], [q, y + h, z], [q, y + h, -z]).tri([q, y + h, -z], [q, y + h, z], [q, ridge, 0]); }
  // Chimney wall on the boundary with the neighbour, a long row of pots.
  const cx = -w / 2 + 0.07, cd = Math.min(0.75, d * 0.42), cz = r.range(-0.12, 0.12) * d;
  b.paint(lighten(wall, 0.05), "plain").box(cx, y + 0.1, cz, 0.12, h + 0.24, cd, { foot: 0 }); pots(b, cx, y + h + 0.34, cz, Math.round(cd / 0.2), "z");
  if (!back && r.chance(0.22)) for (let i = 0; i < n; i++) dormer(b, -w / 2 + ((i + 0.5) * w) / n, y + 0.06, Z - 0.012, c, r.chance(0.55) ? 0.9 : 0);
}

/** Four mansard wings around a yard, for deep plots. */
function ringRoof(b: MeshBuilder, r: Rand, w: number, d: number, y: number, wall: string): void {
  const t = Math.min(0.95, Math.min(w, d) * 0.3) + 0.04, c = r.pick(ZINC), h = 0.46, X = w / 2 + 0.015, Z = d / 2 + 0.015, i = 0.15, x = w / 2 - t, z = d / 2 - t, y1 = y + h, nx = Math.max(1, Math.round(w / 0.46)), nz = Math.max(1, Math.round(d / 0.46));
  b.paint(c, "paris_mansard");
  b.quad([-X, y, Z], [X, y, Z], [X - i, y1, Z - i], [-X + i, y1, Z - i], [0, 0, nx, 1]).quad([X, y, Z], [X, y, -Z], [X - i, y1, -Z + i], [X - i, y1, Z - i], [0, 0, nz, 1]);
  b.quad([-x, y, -z], [x, y, -z], [x, y1, -z], [-x, y1, -z], [0, 0, Math.max(1, Math.round((2 * x) / 0.46)), 1]).quad([-x, y, z], [-x, y, -z], [-x, y1, -z], [-x, y1, z], [0, 0, Math.max(1, Math.round((2 * z) / 0.46)), 1]);
  b.paint(lighten(c, 0.12), "paris_zinc"); const A = X - i, B = Z - i;
  for (const p of [[[-A, B], [A, B], [x, z], [-x, z]], [[A, B], [A, -B], [x, -z], [x, z]], [[A, -B], [-A, -B], [-x, -z], [x, -z]], [[-A, -B], [-A, B], [-x, z], [-x, -z]]] as P2[][]) b.flat(p, y1);
  b.paint(lighten(wall, 0.05), "plain").box(-w * 0.2, y1 - 0.05, -d / 2 + t / 2, 0.7, 0.3, 0.12, { foot: 0 }).box(w / 2 - t / 2, y1 - 0.05, -d * 0.12, 0.12, 0.3, 0.7, { foot: 0 }); pots(b, -w * 0.2, y1 + 0.25, -d / 2 + t / 2, 4, "x"); pots(b, w / 2 - t / 2, y1 + 0.25, -d * 0.12, 4, "z");
  if (r.chance(0.4)) for (let k = 0; k < nx; k++) dormer(b, -w / 2 + ((k + 0.5) * w) / nx, y + 0.06, Z - 0.012, c, r.chance(0.55) ? 0.9 : 0);
}

const bow = (r: number, a0: number, a1: number, n: number, o = 0): P2[] => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [Math.sin(a) * r, Math.cos(a) * r + o] as P2; });
/** One of the twelve blocks around the star: a piece of a ring with a curved front. */
function starBlock(b: MeshBuilder, p: Prop): void {
  const half = Math.PI / 12, gap = p.s === 1 ? 1.5 : 0.98, wall = CREAM[Math.floor(p.seed * 6)]!, zinc = ZINC[Math.floor(p.seed * 4)]!, r0 = 6.35, r1 = 9.75, H = 1.62;
  // The avenue on one side of a block may be the wide one: s = 1 keeps more distance there.
  const ang = (r: number, g: number) => half - g / r;
  const outline = (e: number): P2[] => { const a0 = ang(r0 + e, 1.0 + e), a1 = ang(r1 - e, gap * 0.98 + e * 0.9); return [...bow(r1 - e, -a1, a1, 5), ...bow(r0 + e, a0, -a0, 4)]; };
  const o = outline(0), i = outline(0.16), k = outline(0.62), n = o.length;
  b.seed = Math.floor(p.seed * 255);
  // The world is turned so that the block lies along +z.
  b.turn(Math.PI / 2);
  b.paint(lighten(wall, 0.02), "arcade").prism(o, 0, 0.36, { floors: 1, bay: 0.45, open: true });
  b.paint(wall, "paris_stone").prism(o, 0.36, H, { floors: 4, bay: 0.44, open: true, foot: 0 });
  b.paint(TRIM, "plain").prism(outline(-0.04), H - 0.03, H + 0.04, { foot: 0 }); b.prism(outline(-0.03), 0.34, 0.385, { foot: 0 });
  b.paint(IRON, "plain").prism(outline(-0.05), H - 0.34, H - 0.27, { foot: 0 });
  const slope = (p0: readonly P2[], p1: readonly P2[], y0: number, y1: number, bay: number) => { for (let q = 0; q < n; q++) { const a = p0[q]!, c = p0[(q + 1) % n]!, e = p1[(q + 1) % n]!, f = p1[q]!; b.quad([a[0], y0, a[1]], [c[0], y0, c[1]], [e[0], y1, e[1]], [f[0], y1, f[1]], [0, 0, Math.max(1, Math.round(Math.hypot(c[0] - a[0], c[1] - a[1]) / bay)), 1]); } };
  b.paint(zinc, "paris_mansard"); slope(o, i, H + 0.04, H + 0.5, 0.46); b.paint(lighten(zinc, 0.12), "paris_zinc"); slope(i, k, H + 0.5, H + 0.6, 1); b.flat(k, H + 0.6);
  for (const a of [-0.09, 0.09]) { const x = Math.sin(a) * 8.2, z = Math.cos(a) * 8.2; b.paint(wall, "plain").box(x, H + 0.5, z, 0.12, 0.34, 0.7, { foot: 0 }); pots(b, x, H + 0.84, z, 5, "z"); }
  b.seed = 0;
}

/** Round tower with a zinc dome on the corner of a block; `s` = floors of the house. */
function corner(b: MeshBuilder, p: Prop): void {
  const H = 0.36 + (p.s - 1) * 0.3, r = 0.4, c = ZINC[Math.floor(p.seed * 4)]!, w = CREAM[Math.floor(p.seed * 6)]!;
  b.seed = Math.floor(p.seed * 255); b.paint(WINE, "shopfront").cyl(0, 0, 0, r, 0.36, { seg: 10, floors: 1, bays: 5, cap: false }); b.paint(w, "paris_stone").cyl(0, 0.36, 0, r, H - 0.36, { seg: 10, floors: p.s - 1, bays: 6, cap: false });
  b.paint(TRIM, "plain").cyl(0, H - 0.03, 0, r + 0.05, 0.08, { seg: 14 }).cyl(0, 0.34, 0, r + 0.03, 0.04, { seg: 14 });
  b.paint(c, "paris_mansard").cyl(0, H + 0.05, 0, r, 0.42, { seg: 10, r2: r * 0.86, floors: 1, bays: 6, cap: false }); b.paint(lighten(c, 0.1), "slate").lathe(0, H + 0.47, 0, [[r * 0.9, 0], [r * 0.82, 0.14], [r * 0.58, 0.32], [r * 0.26, 0.44], [0.09, 0.47]], 10);
  b.paint(TRIM, "plain").cyl(0, H + 0.92, 0, 0.08, 0.13, { seg: 8 }); b.paint(c, "plain").cyl(0, H + 1.05, 0, 0.1, 0.24, { seg: 8, r2: 0.005, cap: false }); b.seed = 0;
}

/** A long palace wing with pavilion roofs. */
const wing = (b: MeshBuilder, x: number, z: number, w: number, d: number, h: number, roof: number, zinc = ZINC[0]!) => {
  b.paint(STONE, "arcade").box(x, 0, z, w, 0.5, d, { floors: 1, bay: 0.5, open: true }); b.paint(STONE, "paris_stone").glow(0.05).box(x, 0.5, z, w, h - 0.5, d, { floors: Math.max(1, Math.round((h - 0.5) / 0.46)), bay: 0.5, foot: 0, open: true });
  b.paint(TRIM, "plain").box(x, h - 0.02, z, w + 0.1, 0.1, d + 0.1, { foot: 0 }).box(x, 0.48, z, w + 0.05, 0.05, d + 0.05, { foot: 0 });
  b.paint(zinc, "paris_mansard").box(x, h + 0.08, z, w, roof, d, { taper: roof > 0.7 ? 0.68 : 0.88, foot: 0, floors: 1, bay: 0.5, top: { color: lighten(zinc, 0.1), layer: "paris_zinc" } });
};
const columns = (b: MeshBuilder, n: number, x0: number, x1: number, z: number, y: number, h: number, r = 0.07) => { b.paint(TRIM, "plain").glow(0.14); for (let i = 0; i < n; i++) b.cyl(x0 + ((x1 - x0) * i) / (n - 1), y, z, r, h, { seg: 8, cap: false }); };
/** Drum with columns, dome with golden ribs, lantern and point. */
const bigDome = (b: MeshBuilder, x: number, y: number, z: number, r: number, h: number, color: string, ribs: string | null, glow = 0.1) => {
  b.push().move(x, y, z); b.paint(STONE, "paris_stone").glow(0.1).cyl(0, 0, 0, r * 0.94, r * 0.95, { seg: 20, floors: 1, bays: 12, cap: false });
  b.paint(TRIM, "plain").glow(0.12); for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * Math.PI * 2; b.cyl(Math.cos(a) * r * 1.02, 0, Math.sin(a) * r * 1.02, 0.05, r * 0.95, { seg: 6, cap: false }); }
  b.cyl(0, r * 0.95, 0, r * 1.12, 0.1, { seg: 20 });
  const pr: P2[] = Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * 1.38; return [Math.cos(a) * r, Math.sin(a) * h] as P2; });
  b.paint(color, "slate").glow(glow).lathe(0, r * 0.95 + 0.1, 0, pr, 20);
  if (ribs) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; b.paint(ribs, "plain").glow(0.45).tube(pr.map(([q, t]): V3 => [Math.cos(a) * (q + 0.005), r * 0.95 + 0.1 + t, Math.sin(a) * (q + 0.005)]), 0.035, 4); }
  const T = r * 0.95 + 0.1 + h * 0.97; b.paint(TRIM, "plain").glow(0.6).cyl(0, T, 0, r * 0.2, r * 0.42, { seg: 8 }); b.paint(ribs ?? color, "plain").glow(ribs ? 0.5 : 0).cyl(0, T + r * 0.42, 0, r * 0.24, r * 0.55, { seg: 8, r2: 0.01, cap: false }); b.pop();
};

/** The great palace around its court, open to the river, with the glass pyramid. */
function louvre(b: MeshBuilder): void {
  wing(b, 0, -5, 12.6, 1.9, 1.7, 0.4); for (const s of [-1, 1]) { wing(b, s * 5.75, -0.4, 1.7, 8, 1.7, 0.4); wing(b, s * 5.75, 4.4, 2.2, 2.1, 1.95, 0.8); wing(b, s * 5.75, -4.9, 2.3, 2.3, 1.95, 0.8); }
  wing(b, 0, -4.9, 2.7, 2.4, 2.15, 0.95); columns(b, 6, -1.1, 1.1, -3.6, 0.5, 1.5); b.paint(TRIM, "plain").gable(0, 2.05, -3.75, 2.5, 0.4, 0.45, { axis: "z", wall: TRIM });
  const py = (x: number, z: number, w: number, h: number) => { b.paint(TRIM, "stone").box(x, 0, z, w + 0.2, 0.06, w + 0.2); b.paint("#a9d5de", "glass").glow(0.75).hip(x, 0.06, z, w, w, h, { over: 0 }); b.paint("#eef4f3", "plain").glow(0.5); for (const [i, j] of [[1, 1], [1, -1], [-1, 1]] as const) b.beam([x + (i * w) / 2, 0.06, z + (j * w) / 2], [x, h + 0.07, z], 0.045); for (let k = 1; k < 4; k++) { const e = (w / 2) * (1 - k / 4) + 0.008, y = 0.06 + (h * k) / 4; b.beam([x - e, y, z + e], [x + e, y, z + e], 0.026).beam([x + e, y, z + e], [x + e, y, z - e], 0.026); } };
  py(0, 0.6, 3, 2); py(-3, 0.6, 0.8, 0.55); py(3, 0.6, 0.8, 0.55);
  for (const s of [-1, 1]) { const t: P2[] = [[s * 1.9, 2.7], [s * 3.8, 2.7], [s * 1.9, 4.2]]; b.paint("#7fc0cf", "plain").glow(0.3).flat(t, 0.045); b.paint(TRIM, "stone"); for (let i = 0; i < 3; i++) { const a = t[i]!, c = t[(i + 1) % 3]!; b.beam([a[0], 0.04, a[1]], [c[0], 0.04, c[1]], 0.08); } }
}

/** Opera house: arcade, columns, a green dome and golden figures. */
function opera(b: MeshBuilder): void {
  wing(b, 0, -0.6, 5, 4, 1.9, 0.3, COPPER); b.paint(STONE, "arcade").box(0, 0, 1.75, 5.2, 0.62, 1.1, { floors: 1, bay: 0.7 }); b.paint("#f1d79a", "paris_stone").glow(0.35).box(0, 0.62, 1.55, 4.9, 1.1, 0.6, { floors: 1, bay: 0.7, foot: 0 }); columns(b, 8, -2.3, 2.3, 2.1, 0.62, 1.05); b.paint(TRIM, "paris_relief").box(0, 1.67, 1.75, 5.2, 0.42, 1.1, { foot: 0 }); b.paint(GOLD, "plain").glow(0.4).box(0, 2.09, 2.27, 5.2, 0.05, 0.08, { foot: 0 });
  for (const s of [-1, 1]) b.paint(GOLD, "plain").glow(0.6).lathe(s * 2.3, 2.1, 1.9, [[0.16, 0], [0.1, 0.18], [0.16, 0.34], [0.07, 0.5], [0.09, 0.6], [0.001, 0.72]], 8);
  b.paint(STONE, "paris_stone").cyl(0, 2.2, -0.2, 1.45, 0.45, { seg: 20, floors: 1, bays: 14 }); b.paint(COPPER, "slate").glow(0.12).lathe(0, 2.65, -0.2, [[1.5, 0], [1.4, 0.24], [1.0, 0.55], [0.45, 0.76], [0.2, 0.8]], 20); b.paint(GOLD, "plain").glow(0.5).lathe(0, 3.43, -0.2, [[0.22, 0], [0.16, 0.12], [0.2, 0.22], [0.001, 0.42]], 10);
  b.paint(COPPER, "slate").gable(0, 2.2, -2, 4, 1.4, 0.9, { axis: "z", wall: STONE });
}

/** Church with the golden dome, wings and a front garden; the front looks at the long lawn. */
function goldDome(b: MeshBuilder): void {
  wing(b, 0, -4.6, 4.6, 1.7, 1.5, 0.4); wing(b, 0, 4.4, 4.6, 1.7, 1.5, 0.4); wing(b, -1.5, 0, 1.6, 7.6, 1.5, 0.4);
  b.paint(STONE, "paris_stone").glow(0.08).box(0.2, 0, 0, 2.9, 2, 2.9, { floors: 2, bay: 0.55, top: { color: ZINC[1]!, layer: "paris_zinc" } }); b.paint(TRIM, "plain").box(0.2, 1.95, 0, 3.05, 0.1, 3.05, { foot: 0 });
  b.push().move(0.2, 0, 0); for (const t of [0, Math.PI / 2]) { b.push().turn(t); b.paint(TRIM, "stone").box(0, 0, 1.55, 1.5, 0.16, 0.6); columns(b, 4, -0.55, 0.55, 1.7, 0.16, 1.5); b.paint(TRIM, "plain").box(0, 1.66, 1.6, 1.5, 0.14, 0.42, { foot: 0 }).gable(0, 1.8, 1.6, 1.4, 0.42, 0.36, { axis: "z", wall: TRIM }); b.pop(); } b.pop();
  bigDome(b, 0.2, 2.05, 0, 1.15, 1.35, "#5f7280", GOLD, 0.12);
  b.paint(GOLD, "plain").glow(0.5); for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * Math.PI * 2; b.beam([0.2 + Math.cos(a) * 1.12, 3.4, Math.sin(a) * 1.12], [0.2 + Math.cos(a) * 0.82, 4.15, Math.sin(a) * 0.82], 0.16, 0.1); }
}

function pantheon(b: MeshBuilder): void {
  b.paint(STONE, "paris_relief").box(0, 0, -0.5, 2.5, 1.7, 4.2, { floors: 1, bay: 1 }).box(0, 0, -0.6, 4.4, 1.6, 2, { floors: 1, bay: 1 }); b.paint(TRIM, "plain").box(0, 1.62, -0.5, 2.7, 0.14, 4.4, { foot: 0, top: { color: ZINC[1]!, layer: "paris_zinc" } }).box(0, 1.52, -0.6, 4.6, 0.14, 2.2, { foot: 0, top: { color: ZINC[1]!, layer: "paris_zinc" } });
  b.paint(TRIM, "stone").box(0, 0, 2.05, 2.7, 0.14, 1.2); columns(b, 6, -1.12, 1.12, 2.4, 0.14, 1.45, 0.085); columns(b, 4, -1.12, 1.12, 2, 0.14, 1.45, 0.085); b.paint(TRIM, "plain").box(0, 1.59, 2.05, 2.7, 0.16, 1.1, { foot: 0 }).gable(0, 1.75, 2.05, 2.6, 1.05, 0.55, { axis: "z", wall: TRIM });
  bigDome(b, 0, 1.75, -0.6, 1.05, 1.15, "#c9c3b4", null, 0.2);
}

/** Curved palace in two wings with a terrace, looking down over the fountains to the tower. */
function chaillot(b: MeshBuilder): void {
  for (const s of [-1, 1]) {
    // Each wing bends forward around the terrace.
    const N = 7, P = (r: number, i: number): P2 => { const a = 0.32 + (i / N) * 0.98; return [s * Math.sin(a) * r, 2.6 - Math.cos(a) * r]; };
    const inner = Array.from({ length: N + 1 }, (_, i) => P(5, i)), outer = Array.from({ length: N + 1 }, (_, i) => P(6.3, i)), o: P2[] = [...inner, ...outer.reverse()];
    b.paint(STONE, "arcade").glow(0.08).prism(o, 0, 1.6, { floors: 1, bay: 0.55, top: { color: "#d9d3c4", layer: "paving" } }); b.paint(TRIM, "plain").prism(o, 1.6, 1.72, { foot: 0, top: { color: "#d9d3c4", layer: "paving" } });
    b.paint(STONE, "paris_relief").glow(0.1).box(s * 1.95, 0, -2.6, 1.7, 2.3, 1.9, { floors: 1, bay: 0.85 }); b.paint(TRIM, "plain").box(s * 1.95, 2.3, -2.6, 1.8, 0.1, 2, { foot: 0 });
    b.paint(GOLD, "plain").glow(0.5).lathe(s * 1.3, 0.3, -0.9, [[0.1, 0], [0.06, 0.3], [0.09, 0.45], [0.001, 0.6]], 7);
  }
  b.paint("#e2d8c4", "paving").box(0, 0, -1.6, 2.2, 0.3, 2.4); for (let i = 0; i < 3; i++) b.paint(TRIM, "stone").box(0, 0, -0.2 + i * 0.22, 2.2, 0.22 - i * 0.075, 0.24, { foot: 0 });
  b.paint(TRIM, "stone").box(0, 0, 5.2, 2.7, 0.1, 5.2); b.paint("#79c3d2", "plain").glow(0.35).box(0, 0.05, 5.2, 2.3, 0.07, 4.8, { foot: 0 });
  b.paint("#e6f6f8", "plain").glow(0.45); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) b.lathe(s * 0.8, 0.1, 3.3 + i * 0.78, [[0.05, 0], [0.035, 0.45], [0.09, 0.6], [0.001, 0.72]], 6); for (let i = 0; i < 3; i++) b.lathe(0, 0.1, 3.6 + i * 1.5, [[0.09, 0], [0.05, 0.8], [0.16, 1], [0.001, 1.15]], 7);
}

/** White church with egg-shaped domes on top of a terraced green hill, with the long stairs. */
function hillChurch(b: MeshBuilder): void {
  const W = "#f3ecdf", g = "#86b261";
  b.paint(g, "grass").lathe(0, -0.05, 0, [[6.3, 0], [5.7, 0.35], [4.9, 0.95], [4.1, 1.75], [3.5, 2.2], [0.01, 2.25]], 30, 24, 5);
  b.paint("#e2d8c4", "paving").cyl(0, 2.15, -0.2, 3.15, 0.1, { seg: 26 }); b.paint(TRIM, "plain").parapet(0, 2.2, 2.62, 4, 0.1, 0.16, 0.05);
  // Long stairs that follow the slope, with two landings.
  const slope: P2[] = [[3.05, 2.2], [3.5, 2.15], [4.1, 1.7], [4.9, 0.9], [5.7, 0.3], [6.35, 0]], yAt = (z: number) => { for (let i = 1; i < slope.length; i++) { const [z0, y0] = slope[i - 1]!, [z1, y1] = slope[i]!; if (z <= z1) return y0 + ((y1 - y0) * (z - z0)) / (z1 - z0); } return 0; };
  for (let i = 0; i < 20; i++) { const z = 6.35 - i * 0.165, y = yAt(z - 0.16) + 0.05; b.paint(TRIM, "stone").box(0, y - 0.35, z - 0.08, i === 7 || i === 13 ? 1.7 : 1.15, 0.35, 0.18, { foot: 0 }); }
  for (const s of [-1, 1]) b.paint("#e2d8c4", "plain").tube(slope.map(([z, y]): V3 => [s * 0.62, y + 0.12, z]), 0.05, 4);
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const a = 0.36 + i * 0.27, R = i % 2 ? 5 : 4.5; b.paint(i % 3 ? "#5f9450" : "#7dab5a", "leaf").sway(0.4).ball(s * Math.sin(a) * R, i % 2 ? 1.05 : 1.6, Math.cos(a) * R, 0.36, 7, 5); }
  b.push().move(0, 2.25, -0.5);
  b.paint(W, "paris_stone").glow(0.22).box(0, 0, -0.2, 2.5, 1.5, 3.4, { floors: 1, bay: 0.8 }); b.paint(W, "plain").glow(0.22).box(0, 1.45, -0.2, 2.65, 0.1, 3.5, { foot: 0 });
  b.paint(W, "stone").glow(0.2).archway(0, 0, 1.75, 1.9, 1.5, 0.5, 0.36, 0.6); for (const s of [-1, 1]) b.paint("#6b6157", "plain").glow(0.3).box(s * 0.58, 0, 2, 0.3, 0.8, 0.012, { foot: 0 }); b.paint(W, "plain").glow(0.2).gable(0, 1.5, 1.75, 1.2, 0.5, 0.5, { axis: "z", wall: W });
  const egg = (x: number, z: number, y: number, r: number, h: number) => { b.paint(W, "arcade").glow(0.25).cyl(x, y, z, r * 0.95, r * 1.05, { seg: 10, floors: 1, bays: 9, cap: false }); b.paint(W, "plain").glow(0.22).cyl(x, y + r, z, r * 1.08, 0.07, { seg: 14 }).lathe(x, y + r + 0.07, z, [[r, 0], [r * 0.99, h * 0.25], [r * 0.86, h * 0.55], [r * 0.55, h * 0.84], [r * 0.2, h]], 16).cyl(x, y + r + 0.05 + h, z, r * 0.17, r * 0.4, { seg: 7 }).cyl(x, y + r * 1.4 + 0.05 + h, z, r * 0.2, r * 0.45, { seg: 7, r2: 0.005, cap: false }); };
  egg(0, -0.3, 1.5, 0.82, 1.55); for (const [x, z] of [[-0.93, 0.85], [0.93, 0.85], [0.93, -1.4], [-0.93, -1.4]] as const) egg(x, z, 1.5, 0.33, 0.62);
  b.paint(W, "arcade").glow(0.2).box(0, 0, -2.4, 0.95, 3.4, 0.95, { floors: 5, bay: 0.48 }); b.paint(W, "plain").hip(0, 3.4, -2.4, 0.95, 0.95, 0.9, { over: 0.05 });
  b.pop();
}

/** The open cube at the end of the axis: white marble and glass, a tent roof in the middle. */
function cube(b: MeshBuilder): void {
  const W = "#eef0ec", S = 5.4, t = 0.95, h = 5.4; b.paint(TRIM, "stone"); for (let i = 0; i < 4; i++) b.box(0, 0, i * 0.18, S + 0.8, 0.44 - i * 0.1, 4.4, { foot: 0 });
  for (const s of [-1, 1]) { b.paint(W, "grid").box(s * (S / 2 - t / 2), 0.4, 0, t, h - 0.4, 4, { floors: 16, bay: 0.32, foot: 0, open: true }); b.paint(W, "plain").glow(0.3).box(s * (S / 2 - 0.05), 0.4, 2.02, 0.14, h - 0.4, 0.08, { foot: 0 }).box(s * (S / 2 - t + 0.05), 0.4, 2.02, 0.14, h - 0.4, 0.08, { foot: 0 }); }
  b.paint(W, "grid").box(0, h - t, 0, S, t, 4, { floors: 3, bay: 0.34, foot: 0, top: { color: "#d9dcd6", layer: "paving" } }); b.paint(W, "plain").glow(0.4).box(0, h - 0.04, 0, S + 0.06, 0.1, 4.1, { foot: 0, top: { color: "#cfd6cd", layer: "gravel" } }).box(0, h - t - 0.06, 2.02, S - 2 * t, 0.1, 0.08, { foot: 0 });
  b.paint("#f6f3ea", "plain").glow(0.5).surface([[[-1.4, 1.2, 1.7], [0, 1.45, 2], [1.4, 1.2, 1.7]], [[-1.2, 1.35, 0], [0, 1.9, 0], [1.2, 1.35, 0]], [[-1.4, 1.2, -1.7], [0, 1.45, -1.9], [1.4, 1.2, -1.7]]]);
  b.paint("#a9cfd9", "glass").glow(0.4).box(0.2, 0.4, -0.4, 0.4, h - 1.4, 0.4, { floors: 14, bay: 0.3, foot: 0 });
}

/** Paris: cream stone, zinc roofs, iron balconies, plane trees and a soft gold light. */
export const paris: CityStyle = {
  looks: {
    old_town: { walls: [...CREAM, "#efdcc0", "#f2e2cc"], windows: ["paris_shutter", "paris_stone", "paris_shutter"], ground: ["shopfront", "shopfront", "doors", "arcade"], roof: { hip: 1 } },
    shopping: { walls: CREAM, windows: ["paris_stone"], ground: ["shopfront", "shopfront", "arcade"], roof: { hip: 1 } },
    business: { walls: CREAM, windows: ["paris_stone"], ground: ["arcade", "shopfront"], roof: { hip: 1 } },
    university: { walls: CREAM, windows: ["paris_shutter", "paris_stone"], ground: ["shopfront", "doors", "arcade"], roof: { hip: 1 } },
    residential: { walls: CREAM, windows: ["paris_stone", "paris_stone", "paris_shutter"], ground: ["doors", "arcade", "shopfront"], roof: { hip: 1 } },
  },
  roofs: ZINC, roofLayer: "slate",
  flats: ["#aeb8bf", "#b9c1c6", "#a4afb7"],
  towers: { layers: ["glass", "glass_dark", "glass", "grid"], walls: ["#dfe8ea", "#c9d8de", "#e8e6dc", "#b9cdd6"], crowns: ["#dbe3e5", "#c4d0d5", "#e9e4d6"] },
  trim: TRIM,
  accents: [WINE, WINE, GREEN, "#2c4362", "#7a2c3c", "#c9973f"],
  ground: { asphalt: "#8b8a8c", paving: "#d6ccb9", plaza: "#e6dac0", cobble: "#cbbfa8", lawn: "#94bb68", grass: "#88b55f", forest: "#6c9d54", sand: "#e8d8b2", dirt: "#d8c096", dock: "#c2b7a4", quay: "#e2d6bd", line: "#f5f0e4" },
  leaves: { tree: ["#5c8a42", "#a8c566"], tree2: ["#47793f", "#8dba5e"], cypress: ["#2f6547", "#5f9463"], palm: ["#4d8a4a", "#a0c667"], pine: ["#35694a", "#6f9f62"], bush: ["#4c8447", "#93bf65"] },
  water: { deep: "#4d8590", shallow: "#8bbcb0" },
  sun: "#ffefcf", sky: "#d5e3ea",
  touch: (b, lot, { w, d, h }, r) => {
    if (lot.form !== "row" && lot.form !== "block") return;
    const wall = new Rand(Math.floor(lot.seed * 2 ** 30)).pick(paris.looks[lot.district].walls), y = h + 0.035, back = lot.face > 1;
    if (Math.min(w, d) > 2.3 && lot.floors > 1) ringRoof(b, r, w, d, y, wall); else mansard(b, r, w, d, y, wall, back);
    if (back) return;
    // Long iron balconies on the second and the highest floor.
    for (const f of [2, lot.floors - 1]) if (f > 1 && (f > 2 || lot.floors > 4)) {
      const q = 0.36 + (f - 1) * 0.3; b.paint(TRIM, "plain").detail("near").box(0, q - 0.012, d / 2 + 0.035, w - 0.04, 0.025, 0.08, { foot: 0, skip: "bl" }); b.paint(IRON, "plain").detail("main").box(0, q + 0.013, d / 2 + 0.068, w - 0.04, 0.07, 0.012, { foot: 0, skip: "bl" }).detail("auto");
    }
    // Café terraces.
    if (lot.face === 0 && r.chance(0.14)) { b.paint(WINE, "stripes").awning(0, 0.33, d / 2, w * 0.92, 0.34, 0.12); b.detail("near"); for (let i = 0; i < 3; i++) { const x = (i - 1) * w * 0.28; b.paint("#f3ead9", "plain").cyl(x, 0.1, d / 2 + 0.2, 0.06, 0.015, { seg: 7 }); b.paint(i % 2 ? WINE : GREEN, "plain").box(x + 0.09, 0, d / 2 + 0.2, 0.05, 0.09, 0.05, { foot: 0 }); } b.detail("auto"); }
  },
  props: {
    x_star_block: starBlock, x_corner: corner, x_louvre: louvre, x_opera: opera, x_gold_dome: goldDome, x_pantheon: pantheon, x_chaillot: chaillot, x_hill_church: hillChurch, x_cube: cube,
    x_garden_palace: (b) => { wing(b, 0, 0, 5.4, 1.4, 1.4, 0.4); for (const s of [-1, 1]) wing(b, s * 2.9, 0.1, 1.3, 1.9, 1.6, 0.75); wing(b, 0, 0.1, 1.5, 1.8, 1.7, 0.4); b.paint(ZINC[0]!, "slate").dome(0, 2.1, 0.1, 0.62, 0.6, 12, 4); b.paint(TRIM, "plain").glow(0.5).cyl(0, 2.68, 0.1, 0.12, 0.2, { seg: 8 }); b.paint(ZINC[0]!, "plain").cyl(0, 2.88, 0.1, 0.14, 0.24, { seg: 8, r2: 0.01, cap: false }); b.paint("#e6dac0", "paving").box(0, 0, 1.5, 6.6, 0.045, 1.4, { foot: 0 }); },
    x_cliff: (b) => {
      b.move(0, -0.3, 0); b.paint("#cdbfa3", "stone").lathe(0, 0, 0, [[1.7, 0], [1.45, 0.7], [1.5, 1.2], [1.1, 1.9], [0.95, 2.4], [0.01, 2.5]], 9, 6, 2); b.paint("#86b261", "grass").cyl(0, 2.4, 0, 0.93, 0.1, { seg: 9 }); b.paint("#5f9450", "leaf"); for (const [x, y, z] of [[1.3, 1, 0.7], [-0.6, 1.3, 1.2], [0.8, 2, -0.7], [-1, 1.9, 0.2], [0.5, 0.7, 1.5]] as const) b.ball(x, y, z, 0.3, 7, 5);
      b.paint(TRIM, "stone").cyl(0, 2.5, 0, 0.62, 0.08, { seg: 14 }); b.paint("#f2dca8", "plain").glow(0.7).cyl(0, 2.58, 0, 0.26, 0.55, { seg: 10 }); b.paint(TRIM, "plain").glow(0.25); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; b.cyl(Math.cos(a) * 0.48, 2.58, Math.sin(a) * 0.48, 0.05, 0.58, { seg: 6, cap: false }); } b.cyl(0, 3.16, 0, 0.6, 0.08, { seg: 14 }).dome(0, 3.24, 0, 0.5, 0.34, 14, 4);
    },
    x_obelisk: (b) => { b.paint("#e6dac0", "cobble").cyl(0, 0, 0, 1.6, 0.045, { seg: 26 }); b.paint(TRIM, "stone").box(0, 0.04, 0, 0.9, 0.12, 0.9).box(0, 0.16, 0, 0.5, 0.42, 0.5, { taper: 0.9 }); b.paint("#d9a986", "stone").glow(0.25).box(0, 0.58, 0, 0.3, 2.5, 0.3, { taper: 0.66, foot: 0 }); b.paint(GOLD, "plain").glow(0.7).hip(0, 3.08, 0, 0.2, 0.2, 0.26, { over: 0 }); },
    x_jet: (b) => { b.paint(TRIM, "stone").cyl(0, -0.2, 0, 0.5, 0.26, { seg: 14 }); b.paint("#e6f6f8", "plain").glow(0.35).lathe(0, 0.06, 0, [[0.06, 0], [0.04, 0.9], [0.14, 1.15], [0.001, 1.35]], 7).lathe(0, 0.06, 0, [[0.4, 0], [0.26, 0.4], [0.05, 0.5]], 10); },
    x_column: (b, p) => { b.paint(GREEN, "plain").cyl(0, 0, 0, 0.13, 0.08, { seg: 10 }); b.paint(["#d9573f", "#e0b04a", "#3f6fa0", "#c9707f"][Math.floor(p.seed * 4)]!, "stripes").glow(0.35).cyl(0, 0.08, 0, 0.11, 0.38, { seg: 10, bays: 2, cap: false }); b.paint(GREEN, "plain").cyl(0, 0.46, 0, 0.16, 0.05, { seg: 10 }).lathe(0, 0.51, 0, [[0.13, 0], [0.1, 0.09], [0.02, 0.15], [0.001, 0.22]], 10); },
    x_books: (b, p) => { b.paint(GREEN, "plain").box(0, 0.06, 0, 0.62, 0.13, 0.16, { foot: 0 }).box(0, 0.19, -0.07, 0.62, 0.12, 0.02, { foot: 0 }); b.detail("near"); for (let i = 0; i < 6; i++) b.paint(["#d9573f", "#f0e2c4", "#3f6fa0", "#e0b04a"][(i + Math.floor(p.seed * 4)) % 4]!, "plain").box(-0.24 + i * 0.096, 0.19, 0.01, 0.07, 0.07, 0.1, { foot: 0 }); b.detail("auto"); },
    x_tourboat: (b) => { b.move(0, -0.3, 0); b.paint("#f3efe4", "plain").prism([[-0.42, -2.1], [0.42, -2.1], [0.46, 1.4], [0.26, 2], [0, 2.2], [-0.26, 2], [-0.46, 1.4]], 0, 0.24, { foot: 0.2, top: { color: "#c69a6b", layer: "wood" } }); b.paint("#a5cfd9", "glass").glow(0.3).box(0, 0.24, -0.3, 0.7, 0.24, 3, { floors: 1, bay: 0.3, taper: 0.92, foot: 0, top: { color: "#dfeaea", layer: "metal" } }); b.paint(WINE, "plain").box(0, 0.13, -0.1, 0.94, 0.04, 3.2, { foot: 0 }); },
    x_barge: (b, p) => { const c = [WINE, GREEN, "#2c4362"][Math.floor(p.seed * 3)]!; b.move(0, -0.3, 0); b.paint(c, "plain").prism([[-0.3, -1.25], [0.3, -1.25], [0.34, 0.9], [0, 1.4], [-0.34, 0.9]], 0, 0.26, { foot: 0, top: { color: "#b98a5e", layer: "wood" } }); b.paint("#f1e6cf", "doors").box(0, 0.26, -0.6, 0.44, 0.24, 0.9, { floors: 1, bay: 0.35, top: { color: "#d9cdb4" } }); b.paint("#5f9450", "leaf").ball(0, 0.32, 0.6, 0.1, 6, 4); },
    tree: planeTree,
    bench: (b) => { b.paint(GREEN, "wood").box(0, 0.07, 0, 0.34, 0.025, 0.11, { foot: 0 }).box(0, 0.09, -0.05, 0.34, 0.09, 0.02, { foot: 0 }).box(-0.13, 0, 0, 0.02, 0.07, 0.1, { foot: 0 }).box(0.13, 0, 0, 0.02, 0.07, 0.1, { foot: 0 }); },
    kiosk: (b) => { b.paint(GREEN, "shopfront").cyl(0, 0, 0, 0.27, 0.36, { seg: 8, floors: 1, bays: 4 }); b.paint(GREEN, "plain").cyl(0, 0.36, 0, 0.34, 0.05, { seg: 8 }).lathe(0, 0.41, 0, [[0.28, 0], [0.2, 0.12], [0.05, 0.19], [0.001, 0.3]], 8); },
  },
  vehicles: [{ kind: "car", color: "#5d6672", weight: 3 }, { kind: "car", color: "#e9e4d8", weight: 3 }, { kind: "car", color: "#2c4362", weight: 2 }, { kind: "car", color: WINE, weight: 1 }, { kind: "taxi", color: "#3b4048", weight: 2 }, { kind: "bus", color: "#8fc3b4", weight: 2 }, { kind: "van", color: "#f0e8d8", weight: 1 }],
};
