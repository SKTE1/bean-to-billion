import type { Prop, PropKind } from "@b2b/plan";
import { darken, lighten, mix, type MeshBuilder, type P2, type V3 } from "../mesh";
import { curve, disc, flag, hull } from "../monuments/shapes";

/** What only Los Angeles has: palms, dry hills, the beach, freeways on pillars, film studios and roadside fun. */

export const WHITE = "#fdf6e6", WARM = "#ffdf9f", STEEL = "#dfe5ea", TEAL = "#3fa3a6", CORAL = "#ee7a62", SUN = "#f5bd4f", ROAD = "#a29c98", CONCRETE = "#e4dac8";
const PALM: [string, string] = ["#5b8f4a", "#a9c96b"], SCRUB: [string, string] = ["#6f8a4c", "#a7b566"];
const ring = (r: number, n: number, turn = 0): P2[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + turn; return [Math.cos(a) * r, Math.sin(a) * r]; });
const rnd = (seed: number, k: number): number => { const s = Math.sin(seed * 91.7 + k * 37.3) * 43758.5453; return s - Math.floor(s); };
type Draw = (b: MeshBuilder, p: Prop) => void;

/** Fan palm: a very tall thin trunk with a small round head and a skirt of dry leaves. */
export function fanPalm(b: MeshBuilder, x: number, y: number, z: number, s: number, seed: number): void {
  const h = (2.15 + seed * 1.15) * s, lean = (rnd(seed, 1) - 0.5) * 0.26 * s, L = 0.3 * s + 0.17, n = 7;
  b.paint("#ab8a68", "plain").tube([[x, y, z], [x + lean * 0.35, y + h * 0.5, z], [x + lean, y + h, z]], 0.026 * s + 0.007, 3);
  b.paint("#b99a62", "leaf").cyl(x + lean, y + h - 0.2 * s, z, 0.075 * s, 0.18 * s, { r2: 0.03, seg: 4, cap: false });
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + seed * 6, c = Math.cos(a), q = Math.sin(a), w = 0.13 * L + 0.05, up = 0.05 + (i % 2) * 0.05, X = x + lean, Y = y + h;
    const A: V3 = [X + c * L * 0.55 - q * w, Y + up, z + q * L * 0.55 + c * w], B: V3 = [X + c * L * 0.55 + q * w, Y + up, z + q * L * 0.55 - c * w], E: V3 = [X + c * L, Y - 0.17 * L - 0.03, z + q * L];
    b.paint(mix(PALM[0], PALM[1], i % 2 ? 0.95 : 0.35), "leaf").sway(1).tri([X, Y + 0.02, z], A, B).tri(B, A, E);
  }
}
/** Dry round shrub. */
const shrub = (b: MeshBuilder, x: number, y: number, z: number, r: number, t = 0.5) => { b.soft(x, y, z).paint(mix(SCRUB[0], SCRUB[1], t), "leaf").sway(0.3).lathe(x, y, z, [[r * 0.8, -r * 0.3], [r, r * 0.2], [r * 0.62, r * 0.7], [0.002, r * 0.88]], 6).soft(); };

/** Height and place of a hill at an angle and a share `k` of its radius (1 = foot). */
export function slope(R: number, H: number, seed: number, a: number, k: number): V3 {
  const f = seed * 6.28, r = R * k * (1 + (0.09 * Math.sin(3 * a + f) + 0.05 * Math.sin(7 * a + 2 * f)) * (1 - k * 0.55)), t = 1 - k;
  return [Math.cos(a) * r, H * (t ** 1.25 * (1.75 - 0.75 * t) + 0.12 * Math.sin(5 * a + f) * Math.sin(Math.PI * k) * k), Math.sin(a) * r];
}
/** A hill of dry grass with darker gullies. */
export function mound(b: MeshBuilder, R: number, H: number, seed: number, foot: string, from = 0): void {
  const n = 22, ks = [1, 0.86, 0.68, 0.5, 0.32, 0.15, 0.001].filter((k) => k >= from), top = mix("#c9bd72", "#b7bb74", seed);
  b.paint("#ffffff", "grass").surface(ks.map((k) => Array.from({ length: n + 1 }, (_, i) => { const p = slope(R, H, seed, (-i / n) * Math.PI * 2, k); return [p[0], p[1] - (k === 1 ? 0.06 : 0), p[2]] as V3; })), Math.round(R * 4), 5, ks.map((k) => mix(foot, top, Math.min(1, (1 - k) * 1.5))));
}
/** Flat white house on a terrace with a pool, cut into the slope. The front is +z. */
function hillVilla(b: MeshBuilder, s: number, seed: number): void {
  const wall = ["#fdf6e6", "#f6d9c0", "#f3e3bd", "#e9efe6"][Math.floor(seed * 3.99)]!;
  b.push().scale(s); b.paint("#d9cbb0", "stone").box(0, -0.7, 0.1, 1.7, 0.74, 1.3, { top: { color: "#eadfc8", layer: "paving" } });
  b.paint(wall, "los_angeles_modern").glow(0.1).box(-0.1, 0.04, -0.18, 1.2, 0.3, 0.6, { floors: 1, bay: 0.4 }); b.paint(WHITE, "plain").box(-0.1, 0.34, -0.14, 1.34, 0.05, 0.78, { foot: 0 });
  if (seed > 0.4) { b.paint(wall, "los_angeles_modern").box(-0.32, 0.39, -0.22, 0.66, 0.28, 0.46, { floors: 1, bay: 0.33 }); b.paint(seed > 0.7 ? "#cf6f4b" : WHITE, "plain").box(-0.32, 0.67, -0.2, 0.78, 0.045, 0.56, { foot: 0 }); }
  b.paint("#54c8d4", "plain").glow(0.45).box(0.18, 0.045, 0.46, 0.72, 0.012, 0.3, { foot: 0 }); b.pop();
}
const hill: Draw = (b, { s, seed }) => {
  const R = 4.4 * s, H = 2.3 * s ** 0.85 * (0.75 + seed * 0.45); mound(b, R, H, seed, "#a9b46c");
  for (let i = 0; i < Math.round(13 * s * s) + 3; i++) { const a = rnd(seed, i) * 6.28, k = 0.2 + rnd(seed, i + 50) * 0.7, p = slope(R, H, seed, a, k); if (p[0] + p[2] > -R * 0.55) shrub(b, p[0], p[1] - 0.03, p[2], 0.13 + rnd(seed, i + 90) * 0.13, rnd(seed, i + 20)); }
  if (s < 0.75) return;
  // A lane winds up between the villas.
  const a0 = -0.5 + seed * 0.5, way = curve(20, (t) => { const a = a0 + t * 2.5, p = slope(R, H, seed, a, 0.8 - 0.42 * t + 0.05 * Math.sin(t * 9)); return [p[0], p[1] - 0.015, p[2]]; });
  b.paint(CONCRETE, "plain").tube(way, 0.075, 4);
  const n = Math.min(4, Math.round(s * 2.3)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, a = a0 + t * 2.4, p = slope(R, H, seed, a, 0.62 - 0.36 * t + (i % 2 ? 0.2 : 0)); b.push().move(p[0], p[1] + 0.1, p[2]).turn(Math.PI / 4 + (rnd(seed, i) - 0.5) * 0.5); hillVilla(b, 0.8, rnd(seed, i + 7)); b.pop(); for (const d of [-0.75, 0.8]) { const q = slope(R, H, seed, a + d / R / 0.6, 0.62 - 0.36 * t + (i % 2 ? 0.2 : 0)); fanPalm(b, q[0], q[1], q[2], 0.42, rnd(seed, i * 3 + d)); } }
};
/** White panels in a row on the slope, a coffee bean in the middle. */
const signHill: Draw = (b, { s }) => {
  const R = 4.4 * s, H = 3.1, seed = 0.37; mound(b, R, H, seed, "#a9b46c");
  const at = (x: number, z: number): number => { let k = 0.5; for (let i = 0; i < 6; i++) { const p = slope(R, H, seed, Math.atan2(z, x), k); k *= Math.hypot(x, z) / Math.hypot(p[0], p[2]); } return slope(R, H, seed, Math.atan2(z, x), k)[1]; };
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 0.93, z = 2.3 - Math.abs(i - 4) * 0.1 + (i % 2) * 0.12, y = at(x, z) + 0.1, h = [1.02, 1.12, 0.98, 1.1, 1.2, 1.06, 1.14, 0.98, 1.08][i]!;
    b.push().move(x, y, z).turn((i - 4) * 0.045); b.paint("#8d8577", "plain"); for (const k of [-0.24, 0.24]) b.beam([k, -0.35, -0.42], [k, h * 0.75, -0.05], 0.04).box(k, -0.3, -0.02, 0.05, 0.4, 0.05, { foot: 0 });
    if (i !== 4) b.paint("#fffaf0", "plain").glow(0.55).box(0, 0, 0, 0.7, h, 0.09, { foot: 0 });
    else { b.push().move(0, h * 0.5, 0).tilt(0, -0.45); const o = curve(20, (t) => [Math.cos(t * 6.2832) * 0.42, Math.sin(t * 6.2832) * 0.6, 0]); b.paint("#fffaf0", "plain").glow(0.55); for (let k = 0; k < 20; k++) b.tri([0, 0, 0.05], [o[k]![0], o[k]![1], 0.05], [o[k + 1]![0], o[k + 1]![1], 0.05], [0, 0, 1, 0, 0, 1]); b.tube(o, 0.05, 5); b.paint("#8a5b40", "plain").tube(curve(8, (t) => [Math.sin(t * 6.28) * 0.09, -0.52 + t * 1.04, 0.07]), 0.035, 5); b.pop(); }
    b.pop();
  }
  for (let i = 0; i < 26; i++) { const a = rnd(3, i) * 6.28, k = 0.25 + rnd(4, i) * 0.65, p = slope(R, H, seed, a, k); if (Math.abs(p[0]) > 4.1 || p[2] < 1.6 || p[2] > 3.3) shrub(b, p[0], p[1] - 0.03, p[2], 0.14 + rnd(5, i) * 0.14, rnd(6, i)); }
};

// ── Freeways ──
/** One stretch of deck on a pillar with its traffic; see `deck` in the plan for how the heights travel in `seed`. */
function road(b: MeshBuilder, p: Prop, W: number, lanes: readonly number[]): void {
  const h0 = Math.floor(p.seed) / 100, h1 = (p.seed - Math.floor(p.seed)) * 10, L = p.s / 2 + 0.05, t = 0.16, q = Math.abs(Math.sin(p.x * 12.9 + p.z * 78.2)) * 0.999, y = (z: number) => h0 + ((h1 - h0) * (z + L)) / (2 * L);
  const strip = (x0: number, x1: number, up: number, z0 = -L, z1 = L) => b.quad([x0, y(z1) + up, z1], [x1, y(z1) + up, z1], [x1, y(z0) + up, z0], [x0, y(z0) + up, z0], [0, 0, x1 - x0, z1 - z0]);
  b.paint(ROAD, "asphalt"); strip(-W, W, 0); b.paint(CONCRETE, "plain").glow(0.06);
  b.quad([W, h1 - t, L], [W, h0 - t, -L], [W, h0 + 0.1, -L], [W, h1 + 0.1, L]).quad([-W, h0 - t, -L], [-W, h1 - t, L], [-W, h1 + 0.1, L], [-W, h0 + 0.1, -L]); strip(W - 0.07, W, 0.1); strip(-W, -W + 0.07, 0.1);
  b.quad([-W + 0.07, h1, L], [-W + 0.07, h0, -L], [-W + 0.07, h0 + 0.1, -L], [-W + 0.07, h1 + 0.1, L]).quad([W - 0.07, h0, -L], [W - 0.07, h1, L], [W - 0.07, h1 + 0.1, L], [W - 0.07, h0 + 0.1, -L]);
  if (lanes.length > 2) { strip(-0.05, 0.05, 0.02); b.paint("#fbf4e2", "plain"); for (const x of [-W / 2, W / 2]) strip(x - 0.018, x + 0.018, 0.012, -L * 0.45, L * 0.45); }
  const m = (h0 + h1) / 2; if (m > 0.6) { b.paint(darken(CONCRETE, 0.1), "plain").cyl(0, 0, 0, 0.17, m - t - 0.14, { r2: 0.14, seg: 8, cap: false }); b.box(0, m - t - 0.16, 0, W * 1.5, 0.17, 0.28, { foot: 0 }); }
  for (const [i, x] of lanes.entries()) {
    const k = rnd(q, i); if (k > 0.62) continue; const z = (rnd(q, i + 9) - 0.5) * (p.s - 0.45), dir = x < 0 ? 1 : -1, Y = y(z) + 0.015, c = [CORAL, "#f7f1e2", "#4d93b8", SUN, "#5a6068", "#f7f1e2", TEAL, "#e8e2d6"][Math.floor(k * 12.9)]!;
    b.paint(c, "plain").box(x, Y + 0.02, z, 0.18, 0.075, 0.4, { foot: 0 }); b.paint("#48545e", "plain").box(x, Y + 0.09, z - dir * 0.03, 0.15, 0.055, 0.2, { foot: 0, top: { color: lighten(c, 0.1) } });
    b.detail("near").paint("#fff2c8", "plain").glow(1).box(x, Y + 0.045, z + dir * 0.2, 0.15, 0.03, 0.02, { foot: 0 }).paint("#ff5a48", "plain").glow(1).box(x, Y + 0.045, z - dir * 0.2, 0.15, 0.03, 0.02, { foot: 0 }).detail("auto");
  }
  if (q > 0.55) { b.paint("#6b6a6c", "plain").box(W - 0.04, m + 0.1, 0, 0.03, 0.62, 0.03, { foot: 0 }).box(W - 0.2, m + 0.7, 0, 0.34, 0.025, 0.03, { foot: 0 }); b.paint(WARM, "plain").glow(1).box(W - 0.34, m + 0.67, 0, 0.12, 0.03, 0.06, { foot: 0 }); }
}

// ── Roadside ──
/** Picture without words on a big board. */
export function board(b: MeshBuilder, w: number, h: number, seed: number): void {
  const k = Math.floor(seed * 4), sky = ["#f59a72", "#58b9c0", "#f3c257", "#8a70b4"][k]!;
  b.paint(WHITE, "plain").box(0, 0, 0, w + 0.08, h + 0.08, 0.05, { foot: 0 }); b.paint(sky, "plain").glow(0.6).box(0, 0.04, 0.028, w, h, 0.012, { foot: 0 }); const z = 0.04;
  if (k === 0) { b.paint("#fdeebb", "plain").glow(0.8); disc(b, w * 0.18, h * 0.55, z, h * 0.26, 0.012, 14); b.paint("#7a4f86", "plain").glow(0.4).tri([-w / 2, 0.04, z + 0.016], [w * 0.2, 0.04, z + 0.016], [-w * 0.2, h * 0.62, z + 0.016]).tri([-w * 0.1, 0.04, z + 0.018], [w / 2, 0.04, z + 0.018], [w * 0.28, h * 0.4, z + 0.018]); }
  else if (k === 1) { b.paint(WHITE, "plain").glow(0.8).box(-0.03, h * 0.2, z, h * 0.46, h * 0.5, 0.02, { foot: 0 }).box(h * 0.29, h * 0.36, z, h * 0.14, h * 0.2, 0.015, { foot: 0 }); b.paint("#6d4432", "plain").glow(0.4).box(-0.03, h * 0.62, z + 0.012, h * 0.4, h * 0.08, 0.016, { foot: 0 }); }
  else if (k === 2) { b.paint(CORAL, "plain").glow(0.7); disc(b, -w * 0.2, h * 0.52, z, h * 0.3, 0.012, 14); b.paint(TEAL, "plain").glow(0.7); disc(b, w * 0.18, h * 0.52, z, h * 0.3, 0.014, 14); b.paint(WHITE, "plain").glow(0.8); disc(b, 0, h * 0.52, z, h * 0.16, 0.02, 12); }
  else { b.paint("#fdeebb", "plain").glow(0.9); for (const [x, y, r] of [[-0.28, 0.62, 0.1], [0.05, 0.75, 0.07], [0.3, 0.5, 0.12]] as const) b.push().move(w * x, h * y, z).tilt(0, 0.78).box(0, -r * h, 0, r * h * 2, r * h * 2, 0.012, { foot: 0 }).pop(); b.paint("#46c2b4", "plain").glow(0.5).box(0, 0.04, z, w, h * 0.22, 0.014, { foot: 0 }); }
}
/** Star of a roadside sign. */
export function burst(b: MeshBuilder, x: number, y: number, z: number, r: number, c: string): void { b.paint(c, "plain").glow(1); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4 + 0.2, l = i % 2 ? r * 0.7 : r; b.beam([x - Math.cos(a) * l, y - Math.sin(a) * l, z], [x + Math.cos(a) * l, y + Math.sin(a) * l, z], 0.03); } b.ball(x, y, z, r * 0.24, 7, 4); }
const glassPod = (b: MeshBuilder, s: number) => { b.scale(s); b.paint(CONCRETE, "los_angeles_shop").box(0, 0, 0, 2.7, 0.42, 2.7, { floors: 1, bay: 0.55, top: { color: "#d9cfbd", layer: "paving" } }); b.paint(WHITE, "plain").box(0, 0.42, 0, 2.76, 0.05, 2.76, { foot: 0, top: { color: "#d9cfbd", layer: "paving" } }); };
const boatlet = (b: MeshBuilder, s: number, side: string) => { hull(b, 0.8 * s, 0.27 * s, 0.1 * s, side, "#d8b48a"); b.paint("#c49a6a", "plain").box(0, 0.1 * s, 0.05 * s, 0.24 * s, 0.02, 0.07 * s, { foot: 0 }).box(0, 0.1 * s, -0.2 * s, 0.22 * s, 0.02, 0.07 * s, { foot: 0 }); };

export const THINGS: Partial<Record<PropKind, Draw>> = {
  palm: (b, { s, seed }) => fanPalm(b, 0, 0, 0, s, seed),
  /** Pepper tree or a bright bougainvillea. */
  tree: (b, { s, seed }) => {
    const c: [string, string] = seed > 0.8 ? ["#c9517f", "#f08bab"] : seed > 0.45 ? ["#6f8f4c", "#b3c46c"] : ["#4f8a52", "#94bd66"]; b.paint("#8f6f55", "plain").cyl(0, 0, 0, 0.045 * s, 0.45 * s, { seg: 4, cap: false });
    for (const [x, y, z, r] of [[0, 0.6, 0, 0.36], [0.2, 0.48, 0.14, 0.24]] as const) b.soft(x * s, y * s, z * s).paint("#ffffff", "leaf").sway(0.7).lathe(x * s, y * s, z * s, [[r * 0.5 * s, -r * 0.7 * s], [r * s, 0], [r * 0.74 * s, r * 0.55 * s], [0.004, r * 0.82 * s]], 7, 1, 1, [c[0], mix(c[0], c[1], 0.4), mix(c[0], c[1], 0.85), c[1]]).soft();
  },
  bush: (b, { s, seed }) => shrub(b, 0, 0.08 * s, 0, 0.17 * s + 0.03, seed),
  /** Kidney or straight, always turquoise and lit at night. */
  pool: (b, { s, seed }) => {
    b.scale(s); const bean = seed < 0.3, o: P2[] = bean ? Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * 6.2832, r = 1 - 0.28 * Math.max(0, Math.cos(a - Math.PI / 2)) ** 3; return [Math.cos(a) * 0.52 * r, Math.sin(a) * 0.34 * r]; }) : [[-0.5, -0.28], [0.5, -0.28], [0.5, 0.28], [-0.5, 0.28]];
    b.paint("#f6ead2", "paving").prism(o.map(([x, z]) => [x * 1.24, z * 1.36] as P2), 0, 0.035); b.paint("#4ecbd6", "plain").glow(0.6).prism(o, 0.03, 0.045); b.paint("#d9f5f2", "plain").glow(0.4).box(-0.1, 0.045, -0.06, 0.5, 0.003, 0.03, { foot: 0 }); b.paint(seed > 0.45 ? CORAL : SUN, "stripes").box(0.36, 0.045, 0.42, 0.14, 0.05, 0.28, { foot: 0 }).box(0.14, 0.045, 0.42, 0.14, 0.05, 0.28, { foot: 0 });
  },
  x_hill: hill, x_signhill: signHill,
  x_deck: (b, p) => road(b, p, 1.12, [-0.82, -0.33, 0.33, 0.82]), x_ramp: (b, p) => road(b, p, 0.45, [0]),
  // ── Beach ──
  /** Lifeguard hut on stilts with a ramp and a flag. */
  x_hut: (b, { seed }) => {
    const c = ["#5cb8c4", "#f0896c", "#f3c257", "#7fb98c"][Math.floor(seed * 4)]!; b.paint(WHITE, "plain"); for (const x of [-0.36, 0.36]) for (const z of [-0.3, 0.3]) b.beam([x * 1.15, 0, z * 1.15], [x, 0.4, z], 0.055); b.paint("#d9b98a", "wood").box(0, 0.4, 0, 1.06, 0.045, 0.96, { foot: 0 });
    b.paint(c, "stripes").box(0, 0.44, -0.08, 0.66, 0.4, 0.56, { foot: 0 }); b.paint("#40606c", "plain").glow(0.8).box(0, 0.6, 0.205, 0.46, 0.15, 0.01, { foot: 0 }).box(0.335, 0.6, -0.08, 0.01, 0.15, 0.34, { foot: 0 }); b.paint(WHITE, "plain").quad([-0.46, 0.8, 0.34], [0.46, 0.8, 0.34], [0.46, 0.95, -0.46], [-0.46, 0.95, -0.46]).box(0, 0.83, 0.3, 0.92, 0.04, 0.04, { foot: 0 });
    b.paint(WHITE, "plain"); for (const x of [-0.5, 0.5]) b.box(x, 0.58, 0, 0.025, 0.025, 0.94, { foot: 0 }); b.box(0, 0.58, 0.46, 1, 0.025, 0.025, { foot: 0 }); b.paint("#d9b98a", "wood").quad([0.52, 0.44, -0.12], [0.52, 0.44, -0.36], [1.12, 0.01, -0.36], [1.12, 0.01, -0.12]).quad([1.12, 0.01, -0.12], [1.12, 0.01, -0.36], [0.52, 0.44, -0.36], [0.52, 0.44, -0.12]); flag(b, -0.38, 0.9, -0.2, 0.55, 0.3, [SUN]);
  },
  x_volley: (b) => { b.paint("#f8efd4", "plain").box(0, 0.004, 0, 1.7, 0.008, 0.95, { foot: 0 }); b.paint("#4f97b4", "plain"); for (const z of [-0.47, 0.47]) b.box(0, 0.012, z, 1.7, 0.006, 0.03, { foot: 0 }); for (const x of [-0.85, 0.85]) b.box(x, 0.012, 0, 0.03, 0.006, 0.95, { foot: 0 }); b.paint(CORAL, "plain"); for (const z of [-0.5, 0.5]) b.box(0, 0, z, 0.03, 0.42, 0.03, { foot: 0 }); b.paint(WHITE, "stripes").box(0, 0.28, 0, 0.012, 0.13, 1, { foot: 0 }); for (const [x, z, c] of [[-0.5, 0.15, CORAL], [0.45, -0.2, TEAL], [-0.2, -0.25, SUN], [0.6, 0.25, "#8a70b4"]] as const) { b.paint(c, "plain").box(x, 0.01, z, 0.05, 0.09, 0.05, { foot: 0 }); b.paint("#c98f6c", "plain").box(x, 0.1, z, 0.04, 0.045, 0.04, { foot: 0 }); } b.paint("#fffaf0", "plain").ball(0.1, 0.5, 0, 0.035, 6, 4); },
  x_surf: (b, { s, seed }) => {
    const n = 6, L = 1.15 * s, row = (o: number, y: number): V3[] => Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * 2 - 1, k = 1 - t * t * 0.85; return [o * k + Math.sin(t * 3 + seed * 6) * 0.1, 0.012 + y * k, t * L]; });
    const r = [row(-0.2, 0), row(-0.05, 0.045), row(0.05, 0.05), row(0.2, 0)], c = ["#8fd3cf", "#ffffff", "#f8fbf2", "#aee0d8"]; b.paint("#e6f6f2", "plain").glow(0.12).surface(r, 1, 1, c).surface(r.map((q) => [...q].reverse()), 1, 1, c);
  },
  x_surfer: (b, { seed }) => { b.paint([SUN, CORAL, WHITE][Math.floor(seed * 3)]!, "plain").box(0, 0.05, 0, 0.1, 0.02, 0.46, { foot: 0 }); b.paint("#2f3a4a", "plain").box(0, 0.07, 0, 0.05, 0.11, 0.07, { foot: 0 }); b.paint("#c98f6c", "plain").box(0, 0.18, 0, 0.14, 0.05, 0.05, { foot: 0 }).box(0, 0.22, 0, 0.035, 0.04, 0.035, { foot: 0 }); },
  x_towel: (b, { seed }) => { b.paint(["#58b6c4", SUN, CORAL, "#f2e8d2"][Math.floor(seed * 4)]!, "stripes").box(0, 0.005, 0, 0.14, 0.012, 0.32, { foot: 0 }); b.paint(seed > 0.5 ? "#8f5f45" : "#d9a27f", "plain").box(0, 0.017, 0, 0.05, 0.03, 0.21, { foot: 0 }); },
  /** Skate bowls in smooth concrete. */
  x_skate: (b) => {
    const blob = (r: number): P2[] => ring(1, 26).map(([x, z], i) => { const a = (i / 26) * 6.2832, k = r * (1 + 0.12 * Math.sin(2 * a + 0.6) + 0.07 * Math.sin(3 * a)); return [x * k * 1.05, z * k * 0.9]; }); b.paint("#e3dccd", "paving").prism(blob(1.75), 0, 0.12);
    for (const [x, z, r] of [[-0.65, 0.1, 0.72], [0.62, 0.3, 0.58], [0.45, -0.75, 0.42]] as const) { b.paint("#ffffff", "plain").lathe(x, 0.125, z, [[r * 1.1, 0], [r, 0.03]], 18, 1, 1, ["#5f97a8", "#6fa9b6"]); b.paint("#a9b4b2", "plain").cyl(x, 0.12, z, r, 0.012, { seg: 18, capColor: "#b9c4c1" }); b.cyl(x - r * 0.12, 0.13, z - r * 0.14, r * 0.72, 0.006, { seg: 16, capColor: "#cfd8d3" }); }
    for (const [x, z, c] of [[-0.5, 0.2, CORAL], [0.8, 0.2, SUN], [0.3, -1, TEAL], [1.35, -0.4, "#8a70b4"]] as const) { b.paint("#3a3a42", "plain").box(x, 0.14, z, 0.17, 0.02, 0.06, { foot: 0 }); b.paint(c, "plain").box(x, 0.17, z, 0.06, 0.1, 0.05, { foot: 0 }); b.paint("#b98260", "plain").box(x, 0.27, z, 0.04, 0.04, 0.04, { foot: 0 }); }
  },
  /** Open-air gym by the sand: blue frames, weights, a stand. */
  x_muscle: (b) => { b.paint("#e9cf9c", "plain").cyl(0, 0, 0, 1.35, 0.05, { seg: 22, capColor: "#e0b98d" }); b.paint("#3f93b8", "plain"); for (const x of [-0.75, 0, 0.75]) { b.beam([x - 0.22, 0.05, -0.45], [x - 0.22, 0.62, -0.45], 0.05).beam([x + 0.22, 0.05, -0.45], [x + 0.22, 0.62, -0.45], 0.05).beam([x - 0.25, 0.62, -0.45], [x + 0.25, 0.62, -0.45], 0.05); } for (const [x, z] of [[-0.6, 0.35], [0.15, 0.55], [0.75, 0.2]] as const) { b.paint(CORAL, "plain").box(x, 0.05, z, 0.14, 0.1, 0.4, { foot: 0 }); b.paint("#494d55", "plain").box(x, 0.24, z - 0.1, 0.52, 0.025, 0.025, { foot: 0 }).box(x - 0.24, 0.19, z - 0.1, 0.04, 0.13, 0.13, { foot: 0 }).box(x + 0.24, 0.19, z - 0.1, 0.04, 0.13, 0.13, { foot: 0 }); } },
  x_foodtruck: (b, { seed }) => { const c = [CORAL, TEAL, SUN, "#8a70b4"][Math.floor(seed * 4)]!; b.paint("#33363d", "plain").box(-0.3, 0, 0, 0.12, 0.1, 0.36, { foot: 0 }).box(0.3, 0, 0, 0.12, 0.1, 0.36, { foot: 0 }); b.paint(c, "plain").box(-0.08, 0.06, 0, 0.8, 0.44, 0.36, { foot: 0.1, top: { color: WHITE } }); b.paint(WHITE, "plain").box(0.42, 0.06, 0, 0.22, 0.27, 0.34, { foot: 0 }); b.paint("#ffe3a4", "plain").glow(1).box(-0.1, 0.25, 0.185, 0.5, 0.15, 0.01, { foot: 0 }); b.paint(SUN, "stripes").awning(-0.1, 0.44, 0.18, 0.56, 0.2, 0.05); for (const x of [-0.45, 0.2]) { b.paint(WHITE, "plain").cyl(x, 0, 0.62, 0.1, 0.12, { seg: 8 }); } },
  // ── Marina and canals ──
  x_yacht: (b, { s, seed }) => { hull(b, 0.95 * s, 0.28 * s, 0.13 * s, WHITE, "#c99b6b"); b.paint("#fffaf0", "plain").box(0, 0.12 * s, 0.02, 0.17 * s, 0.07 * s, 0.34 * s, { foot: 0 }).box(0, 0.1, 0.08 * s, 0.018, 1.15 * s, 0.018, { foot: 0 }); b.paint(seed > 0.5 ? TEAL : CORAL, "plain").box(0, 0.27 * s, -0.13 * s, 0.05, 0.04, 0.4 * s, { foot: 0 }); },
  x_dock: (b) => { b.paint("#d9bf94", "wood").box(0, 0.04, 0, 0.26, 0.05, 3.1, { foot: 0 }); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { b.push().move(s * 0.72, 0, -1.2 + i * 0.8).turn((s * Math.PI) / 2).scale(0.86); THINGS.x_yacht!(b, { kind: "x_yacht", x: 0, z: 0, rot: 0, s: 1, seed: ((i * 3 + s + 1) % 5) / 5 }); b.pop(); } b.paint(WARM, "plain").glow(1); for (const z of [-1.4, 0, 1.4]) b.box(0, 0.09, z, 0.05, 0.16, 0.05, { foot: 0 }); },
  x_rowboat: (b, { s, seed }) => boatlet(b, s, [CORAL, TEAL, SUN, WHITE][Math.floor(seed * 4)]!),
  x_duckboat: (b, { s, seed }) => { boatlet(b, s * 1.05, WHITE); b.paint([CORAL, SUN, TEAL][Math.floor(seed * 3)]!, "stripes").box(0, 0.36 * s, 0, 0.3 * s, 0.025, 0.42 * s, { foot: 0 }); b.paint(WHITE, "plain"); for (const x of [-0.13, 0.13]) for (const z of [-0.18, 0.18]) b.box(x * s, 0.1 * s, z * s, 0.015, 0.26 * s, 0.015, { foot: 0 }); },
  // ── Film studio ──
  /** Sound stage with a barrel roof and a tall sliding door. */
  x_stage: (b, { x, seed }) => {
    const W = 4.1, D = 2.9, H = 1.05, c = ["#f4e3bd", "#f3cdb4", "#d9e4dc"][Math.floor(Math.abs(x) * 3) % 3]!; b.paint(c, "stucco").glow(0.08).box(0, 0, 0, W, H, D, { foot: 0.12 }); b.paint(darken(c, 0.12), "plain"); for (let i = 0; i <= 6; i++) b.box(-W / 2 + (i * W) / 6, 0, D / 2, 0.1, H, 0.08, { foot: 0 }); for (let i = 1; i < 4; i++) b.box(W / 2, 0, -D / 2 + (i * D) / 4, 0.08, H, 0.1, { foot: 0 });
    const n = 8, arc = (px: number): V3[] => curve(n, (t) => [px, H + Math.sin(t * Math.PI) * 0.62, Math.cos(t * Math.PI) * (D / 2 + 0.06)]); b.paint("#eceae2", "metal").surface([arc(W / 2 + 0.05), arc(-W / 2 - 0.05)], 8, 10); b.paint(lighten(c, 0.2), "plain"); const e = arc(W / 2); for (let i = 0; i < n; i++) b.tri([W / 2, H, 0], e[i]!, e[i + 1]!).tri([W / 2, H, 0], e[i + 1]!, e[i]!);
    b.paint([TEAL, CORAL, "#6b8fb8"][Math.floor(seed * 3)]!, "metal").box(-W * 0.2, 0, D / 2 + 0.03, 1.15, 0.86, 0.05, { foot: 0.1 }); b.paint(WARM, "plain").glow(1).box(-W * 0.2, 0.92, D / 2 + 0.05, 0.4, 0.07, 0.08, { foot: 0 }); b.paint("#efe9da", "plain").box(W * 0.25, 0, D / 2 + 0.2, 0.8, 0.3, 0.32, { foot: 0 }); b.paint(CORAL, "stripes").awning(W * 0.25, 0.32, D / 2 + 0.36, 0.7, 0.16, 0.06);
    for (const k of [-1.2, 0, 1.2]) { b.paint("#c9ccc8", "metal").box(k, H + 0.56, 0, 0.3, 0.16, 0.3, { foot: 0 }); }
  },
  x_watertower: (b) => {
    for (const [x, z] of ring(0.5, 4, 0.78)) b.paint("#e9e2d2", "plain").glow(0.15).beam([x * 1.25, 0, z * 1.25], [x * 0.85, 2.2, z * 0.85], 0.07); for (const y of [0.7, 1.45]) { const o = ring(0.62 - y * 0.08, 4, 0.78); for (let i = 0; i < 4; i++) { const p = o[i]!, q = o[(i + 1) % 4]!; b.beam([p[0], y, p[1]], [q[0], y, q[1]], 0.035); } }
    b.paint(WHITE, "plain").glow(0.35).lathe(0, 2.1, 0, [[0.12, 0], [0.7, 0.16], [0.74, 0.24], [0.74, 0.98]], 16); b.paint(TEAL, "plain").glow(0.4).cyl(0, 2.55, 0, 0.752, 0.24, { seg: 16, cap: false }); b.paint(CORAL, "metal").glow(0.2).cyl(0, 3.08, 0, 0.82, 0.42, { r2: 0.03, seg: 16 }); b.paint("#ff6b57", "plain").glow(1).ball(0, 3.53, 0, 0.05, 6, 4); b.paint("#e9e2d2", "plain").cyl(0, 0, 0, 0.05, 2.1, { seg: 5, cap: false });
  },
  /** Street of painted fronts with nothing behind them, and a green screen. */
  x_backlot: (b) => {
    for (const [x, w, h, c, l] of [[-1.9, 1.1, 1.2, "#c97d5e", "win_brick"], [-0.85, 0.95, 0.95, "#e9d9b4", "win_arch"], [0.2, 1.1, 1.35, "#8fb4b8", "win_classic"], [1.25, 0.95, 1.05, "#d9a35f", "win_shutter"]] as const) { b.paint(c, l).box(x, 0, 0, w, h, 0.08, { floors: Math.round(h / 0.33), bay: 0.36 }); b.paint(WHITE, "plain").box(x, h, 0.02, w + 0.06, 0.07, 0.14, { foot: 0 }); b.paint("#a5825a", "plain").beam([x - 0.2, h * 0.8, -0.04], [x - 0.2, 0, -0.55], 0.04).beam([x + 0.25, h * 0.8, -0.04], [x + 0.25, 0, -0.55], 0.04); }
    b.push().move(2.7, 0, 0.3).turn(0.5).paint("#58b65c", "plain").glow(0.2).box(0, 0.05, 0, 1.2, 1, 0.05, { foot: 0 }).pop(); b.paint("#3c3f48", "plain").box(0.6, 0, 1.2, 0.26, 0.12, 0.26, { foot: 0 }).beam([0.6, 0.1, 1.2], [1.1, 0.85, 0.8], 0.05).box(1.12, 0.8, 0.78, 0.16, 0.12, 0.2, { foot: 0 }); for (const x of [-1.7, 1.9]) { b.paint("#3c3f48", "plain").box(x, 0, 1.3, 0.03, 0.8, 0.03, { foot: 0 }); b.paint("#fff3cc", "plain").glow(1).box(x, 0.76, 1.26, 0.2, 0.14, 0.05, { foot: 0 }); }
  },
  /** Studio gate: a white Spanish arch with a tiled roof. */
  x_gate: (b) => { b.paint("#f8e7c6", "plain").glow(0.25); b.push().archway(0, 0, 0, 1.5, 1.35, 0.4, 0.86, 0.55); b.pop(); for (const s of [-1, 1]) { b.paint("#f8e7c6", "los_angeles_stucco").glow(0.05).box(s * 1.12, 0, 0, 0.75, 0.95, 0.5, { floors: 2, bay: 0.4 }); b.paint("#d0714b", "tiles").hip(s * 1.12, 0.95, 0, 0.75, 0.5, 0.2, { over: 0.07 }); } b.paint("#d0714b", "tiles").gable(0, 1.35, 0, 1.5, 0.4, 0.2, { axis: "x", over: 0.08, wall: "#f8e7c6" }); b.paint(SUN, "plain").glow(1); disc(b, 0, 1.17, 0.2, 0.1, 0.03, 12); },
  // ── Sights ──
  /** Ballpark: coloured decks around the diamond, open to the palms behind the outfield. */
  x_stadium: (b) => {
    const A0 = 2.15, A1 = 7.27, n = 34, arc = (r: number, y: number): V3[] => Array.from({ length: n + 1 }, (_, i) => { const a = A1 - ((A1 - A0) * i) / n; return [Math.cos(a) * r, y, Math.sin(a) * r * 0.96]; });
    const both = (rows: V3[][], u: number, v: number) => b.surface(rows, u, v).surface(rows.map((q) => [...q].reverse()), u, v);
    b.paint("#d5cbb8", "paving").cyl(0, 0, 0, 5.05, 0.04, { seg: 34 }); b.paint("#79b55b", "grass").glow(0.3).cyl(0, 0.03, 0, 3.0, 0.03, { seg: 32 }); b.paint("#8cc569", "plain").glow(0.3); for (const x of [-1.8, -0.6, 0.6, 1.8]) b.box(x, 0.062, 0.7, 0.6, 0.003, 3.6 - Math.abs(x) * 0.6, { foot: 0 });
    b.push().move(0, 0.066, -1.15).turn(Math.PI / 4); b.paint("#c98b5b", "plain").glow(0.3).box(0.45, 0, 0.45, 1.7, 0.006, 1.7, { foot: 0 }); b.paint("#8cc569", "plain").glow(0.3).box(0.45, 0.006, 0.45, 1.05, 0.005, 1.05, { foot: 0 }); b.paint("#c98b5b", "plain").glow(0.3).cyl(0.45, 0.01, 0.45, 0.17, 0.02, { seg: 12 }); b.paint(WHITE, "plain").glow(0.5); for (const [x, z] of [[-0.12, -0.12], [1.02, -0.12], [1.02, 1.02], [-0.12, 1.02]] as const) b.box(x, 0.01, z, 0.12, 0.02, 0.12, { foot: 0 }); b.pop();
    b.paint(SUN, "plain").glow(0.22).surface([arc(3.0, 0.14), arc(3.65, 0.55)], 40, 5); b.paint(CORAL, "plain").glow(0.2).surface([arc(3.6, 0.85), arc(4.2, 1.35)], 40, 5); b.paint("#5fb0c4", "plain").glow(0.2).surface([arc(4.1, 1.65), arc(4.7, 2.2)], 40, 5);
    b.paint(WHITE, "plain").glow(0.35); both([arc(3.02, 0.03), arc(3.0, 0.16)], 1, 1); both([arc(3.62, 0.55), arc(3.6, 0.87)], 1, 1); both([arc(4.18, 1.35), arc(4.1, 1.67)], 1, 1); both([arc(4.86, 2.2), arc(4.2, 2.5)], 44, 1); b.paint(CONCRETE, "win_wide").glow(0.15).surface([arc(4.9, 0.04), arc(4.86, 2.25)], 38, 4);
    for (const a of [2.35, 3.5, 4.71, 5.9, 7.07]) { const x = Math.cos(a) * 4.8, z = Math.sin(a) * 4.62; b.paint("#e6ebea", "plain").glow(0.2).box(x, 0, z, 0.09, 3.3, 0.09, { foot: 0 }); b.push().move(x, 3.2, z).turn(Math.atan2(-x, -z)).paint("#fff6dc", "plain").glow(1).box(0, 0, 0, 0.8, 0.36, 0.07, { foot: 0 }).pop(); }
    for (const s of [-1, 1]) { b.push().move(s * 2, 0, 3.6).turn(s * 0.45); b.paint("#4a5a63", "plain"); for (const x of [-0.5, 0.5]) b.box(x, 0, -0.1, 0.06, 0.7, 0.06, { foot: 0 }); b.move(0, 0.55, 0).turn(Math.PI); board(b, 1.5, 0.7, s > 0 ? 0.6 : 0.1); b.pop(); }
    for (let i = 0; i < 9; i++) { const a = 1.0 + i * 0.145; if (i !== 4) fanPalm(b, Math.cos(a) * 4.5, 0.03, Math.sin(a) * 4.4, 0.72, rnd(8, i)); }
  },
  /** Concert hall of billowing steel. */
  x_concert: (b) => {
    b.paint("#eddfc4", "paving").prism(ring(1, 30).map(([x, z]) => [x * 2.75, z * 2.6]), 0, 0.09); b.paint("#f0dcb8", "stone").glow(0.15).box(0.1, 0.09, -0.1, 3, 0.7, 2.4, { top: { color: "#e8d8b6", layer: "paving" } }); b.paint(STEEL, "los_angeles_steel").glow(0.12).box(0, 0.79, -0.45, 1.7, 1.15, 1.3, { taper: 0.86, foot: 0 }).box(0.55, 0.79, 0.15, 1.3, 0.7, 1, { taper: 0.9, foot: 0 }).box(-0.85, 0.79, 0.2, 0.9, 0.55, 0.9, { taper: 0.9, foot: 0 });
    const sail = (x: number, z: number, turn: number, w: number, h: number, lean: number, belly: number, rise: number, y = 0.09) => {
      b.push().move(x, y, z).turn(turn); const R = 5, C = 9, rows: V3[][] = Array.from({ length: R + 1 }, (_, j) => { const t = j / R; return Array.from({ length: C + 1 }, (_, i) => { const s = (i / C) * 2 - 1; return [s * (w / 2) * (0.82 + 0.3 * t * t), t * h * (1 + rise * s + 0.1 * Math.sin(s * 3)), belly * (1 - s * s) * (0.35 + 0.9 * t) + lean * t * t + 0.1 * Math.sin(s * 4 + t * 2)] as V3; }); });
      b.paint(STEEL, "los_angeles_steel").glow(0.24).surface(rows, w * 2.2, h * 2); b.paint("#b9c6d0", "los_angeles_steel").glow(0.12).surface(rows.map((q) => [...q].reverse()), w * 2.2, h * 2); b.paint("#f8fafa", "plain").glow(0.5).tube(rows[R]!, 0.022, 4); b.pop();
    };
    sail(-1.15, 0.75, 0.05, 1.7, 1.75, 0.45, 0.32, -0.3); sail(0.35, 1.0, 0.25, 1.5, 2.25, 0.5, 0.4, 0.28); sail(1.45, 0.45, 0.95, 1.6, 1.65, 0.42, 0.35, 0.24); sail(1.45, -0.85, 1.45, 1.7, 2.3, 0.4, 0.36, 0.3); sail(-1.75, -0.2, -0.4, 1.4, 2.1, 0.25, 0.25, 0.25); sail(0.2, 0.1, 0.4, 1.7, 2.35, 0.35, 0.4, -0.25, 0.79); sail(-0.6, -0.55, -0.1, 1.9, 2.75, 0.3, 0.4, 0.22, 0.79); sail(0.8, -0.8, 0.8, 1.5, 2.6, 0.3, 0.3, -0.2, 0.79);
    b.paint("#ffdf9f", "los_angeles_modern").glow(0.9).box(-0.4, 0.09, 1.28, 1.3, 0.5, 0.35, { floors: 1, bay: 0.33 }); for (let i = 0; i < 4; i++) b.paint("#eadbbd", "plain").box(-0.4, 0, 2.75 - i * 0.13, 1.8, 0.035 + i * 0.02, 0.14, { foot: 0 }); for (const [x, z] of [[-1.9, 1.35], [1.75, 1.55], [2.35, -0.1], [-2.35, 0.7]] as const) fanPalm(b, x, 0.08, z, 0.55, Math.abs(x * z) % 1);
  },
  /** Round tower like a stack of records with a needle on top (3 × 3 units). */
  x_disc: (b, { s }) => { glassPod(b, s); const n = 13; for (let i = 0; i < n; i++) { const y = 0.47 + i * 0.32; b.paint("#f3e8d0", "bands").glow(0).cyl(0, y, 0, 1.05, 0.32, { seg: 20, floors: 1, bays: 18, cap: false }); b.paint(WHITE, "plain").glow(0.12).cyl(0, y + 0.24, 0, 1.24, 0.05, { r2: 1.13, seg: 20 }); } const y = 0.47 + n * 0.32; b.paint("#e6dcc6", "plain").cyl(0, y, 0, 0.8, 0.2, { seg: 18 }).cyl(0, y + 0.2, 0, 0.45, 0.16, { seg: 14 }); b.paint(WHITE, "plain").glow(0.4).cyl(0, y + 0.3, 0, 0.08, 1.7, { r2: 0.015, seg: 6 }); b.paint("#ff6b57", "plain").glow(1).ball(0, y + 2.02, 0, 0.06, 6, 4); },
  /** The tallest: a round granite tower that steps back to a crown of light. */
  x_crown: (b, { s }) => { glassPod(b, s); let y = 0.47; for (const [r, f] of [[1.22, 12], [1.1, 9], [0.95, 7]] as const) { const h = f * 0.29; b.paint("#eadfc9", "grid").glow(0).cyl(0, y, 0, r, h, { seg: 24, floors: f, bays: 24, cap: false }); b.paint("#a9cede", "glass").box(0, y, 0, r * 1.96, h, r * 0.8, { floors: f, bay: 0.4, foot: 0 }).box(0, y, 0, r * 0.8, h, r * 1.96, { floors: f, bay: 0.4, foot: 0 }); y += h; b.paint(WHITE, "plain").glow(0.4).cyl(0, y, 0, r + 0.03, 0.07, { seg: 24 }); y += 0.07; } b.paint("#cfe8ee", "glass").glow(0.9).cyl(0, y, 0, 0.84, 0.75, { seg: 24, floors: 2, bays: 20, cap: false }); b.paint(WHITE, "plain").glow(0.9); for (const [x, z] of ring(0.86, 16)) b.box(x, y, z, 0.06, 0.95, 0.06, { foot: 0 }); b.cyl(0, y + 0.72, 0, 0.8, 0.06, { seg: 20, capColor: "#d9cfbd" }); },
  /** Glass tower with a sail-shaped top and a mast. */
  x_steptower: (b, { s }) => { glassPod(b, s); const H = 6.6, W = 0.95, D = 0.72, n = 8, line = curve(n, (t) => [-W + 2 * W * t, 0.47 + H + Math.sin(t * Math.PI * 0.62) * 1.15, D + Math.sin(t * Math.PI) * 0.2]); for (let i = 0; i < n; i++) { const p = line[i]!, q = line[i + 1]!; b.paint("#b5d8e2", "glass").quad([p[0], 0.47, p[2]], [q[0], 0.47, q[2]], q, p, [i * 0.5, 0, i * 0.5 + 0.5, 25]); b.paint(WHITE, "plain").glow(0.9).beam(p, q, 0.06); b.paint("#d3dbd9", "metal").quad(p, q, [q[0], q[1], -D], [p[0], p[1], -D]); } const e = line[n]!; b.paint("#8fc0ce", "glass_dark").quad([W, 0.47, e[2]], [W, 0.47, -D], [W, e[1], -D], e, [0, 0, 3, 25]); b.paint(WHITE, "plain").glow(0.6).cyl(W - 0.12, e[1] - 0.1, 0, 0.05, 2, { r2: 0.012, seg: 6 }); },
  /** Film palace: stepped front, lit marquee, two beams of light. */
  x_theatre: (b, { s }) => {
    b.scale(s); b.paint("#e9886a", "stucco").glow(0.12).box(0, 0, -0.25, 2.7, 1.15, 2.2, { top: { color: "#d9cfbd", layer: "gravel" } }); for (const [w, h, z] of [[2.5, 1.35, 0.86], [1.7, 1.75, 0.92], [0.95, 2.2, 0.98]] as const) b.paint(w > 2 ? "#f0a07e" : w > 1 ? "#f6bd94" : "#fbe0b6", "plain").glow(0.3).box(0, 0, z, w, h, 0.14, { foot: 0.05 });
    b.paint(TEAL, "plain").glow(0.9); for (const x of [-0.3, -0.1, 0.1, 0.3]) b.box(x, 0.95, 1.07, 0.05, 1.15, 0.04, { foot: 0 }); b.paint(WHITE, "plain").glow(0.8).box(0, 0.5, 1.25, 1.9, 0.26, 0.5, { foot: 0 }); b.paint(SUN, "plain").glow(1).box(0, 0.47, 1.25, 1.96, 0.04, 0.56, { foot: 0 }).box(0, 0.75, 1.25, 1.96, 0.04, 0.56, { foot: 0 }); b.paint("#ffe3a4", "plain").glow(1).box(0, 0.02, 1.06, 1.3, 0.4, 0.02, { foot: 0 }); b.paint("#c8413f", "plain").box(0, 0, 1.42, 0.6, 0.02, 0.7, { foot: 0 }); burst(b, 0, 2.5, 0.98, 0.32, SUN);
  },
  /** White disc under two crossing arches. */
  x_space: (b, { s }) => { b.scale(s); b.paint("#a8c874", "grass").cyl(0, 0, 0, 1.45, 0.05, { seg: 24 }); b.paint(WHITE, "plain").glow(0.4); for (const a of [0.4, 0.4 + Math.PI / 2]) b.tube(curve(18, (t) => { const q = t * Math.PI; return [Math.cos(q) * 1.4 * Math.cos(a), 0.03 + Math.sin(q) ** 0.8 * 1.75, Math.cos(q) * 1.4 * Math.sin(a)]; }), 0.075, 6); b.paint("#e6dcc6", "plain").cyl(0, 0, 0, 0.3, 0.85, { seg: 12, cap: false }); b.paint("#ffe0a0", "bands").glow(0.9).lathe(0, 0.85, 0, [[0.4, 0], [0.86, 0.14], [0.9, 0.36]], 20, 16, 1); b.paint(WHITE, "plain").glow(0.3).cyl(0, 1.2, 0, 1.0, 0.07, { r2: 0.9, seg: 20 }).cyl(0, 1.27, 0, 0.4, 0.12, { seg: 14 }); },
  /** Coffee shop with a flying roof and a star on a pole. */
  x_diner: (b, { s }) => { b.scale(s); b.paint("#b9b2aa", "asphalt").box(0, 0, 0, 2.8, 0.03, 2.8, { foot: 0 }); b.paint("#f6e6c8", "los_angeles_modern").glow(0.25).box(-0.3, 0.03, -0.5, 1.7, 0.45, 1.1, { floors: 1, bay: 0.42 }); const r = (y: number): [V3, V3, V3, V3] => [[-1.35, 0.45 + y, 0.35], [0.85, 0.82 + y, 0.35], [0.85, 0.82 + y, -1.2], [-1.35, 0.45 + y, -1.2]]; b.paint(CORAL, "plain").glow(0.15).quad(...r(0.1)); b.paint(WHITE, "plain").glow(0.6).quad(r(0)[0], r(0)[1], r(0.1)[1], r(0.1)[0]).quad(r(0)[1], r(0)[2], r(0.1)[2], r(0.1)[1]); b.paint(WHITE, "plain").box(0.75, 0.03, 0.25, 0.05, 0.8, 0.05, { foot: 0 }).box(0.75, 0.03, -1.1, 0.05, 0.8, 0.05, { foot: 0 }); b.paint(TEAL, "plain").glow(0.4).box(1.12, 0, 0.75, 0.1, 1.7, 0.18, { foot: 0 }); burst(b, 1.12, 1.85, 0.75, 0.36, SUN); for (const [x, c] of [[-0.9, "#5cb8c4"], [-0.4, CORAL], [0.1, WHITE]] as const) { b.paint(c, "plain").box(x, 0.06, 0.95, 0.2, 0.08, 0.42, { foot: 0 }); b.paint("#48545e", "plain").box(x, 0.14, 0.92, 0.17, 0.05, 0.18, { foot: 0 }); } },
  x_pump: (b, { seed }) => { b.paint("#cdbb93", "plain").cyl(0, 0, 0, 0.62, 0.03, { seg: 14 }); b.paint("#4a5560", "plain").box(0, 0.03, 0, 0.3, 0.06, 1, { foot: 0 }); b.paint(CORAL, "plain").beam([-0.12, 0.05, 0.12], [0, 0.72, 0], 0.045).beam([0.12, 0.05, 0.12], [0, 0.72, 0], 0.045).beam([0, 0.05, -0.2], [0, 0.72, 0], 0.045); const t = (seed - 0.5) * 0.3; b.paint(SUN, "plain").beam([0, 0.74 - t, -0.5], [0, 0.74 + t, 0.5], 0.07).box(0, 0.55 + t, 0.5, 0.08, 0.3, 0.1, { foot: 0 }); b.paint("#4a5560", "plain").box(0, 0.05, 0.52, 0.02, 0.5, 0.02, { foot: 0 }).box(0, 0.12, -0.48, 0.12, 0.3, 0.2, { foot: 0 }); },
  /** Open-air stage under a white shell in the hills. */
  x_bowl: (b) => {
    b.paint("#d9c9a2", "paving").cyl(0, 0, 0, 1.75, 0.05, { seg: 24 }); b.push().move(0, 0.05, -0.75); for (let i = 0; i < 5; i++) { const R = 0.62 + i * 0.14, z = i * 0.16, o = (k: number, dz: number): V3[] => curve(14, (t) => [Math.cos(t * Math.PI) * (R + k), Math.sin(t * Math.PI) * (R + k), z + dz]); b.paint("#fffaf0", "plain").glow(0.55).surface([o(0.14, 0), o(0, 0)].reverse(), 1, 1).surface([o(0.14, 0), o(0, 0)], 1, 1); b.paint(WHITE, "plain").glow(0.3).surface([o(0.02, -0.16), o(0.02, 0)], 1, 1).surface([o(0.02, 0), o(0.02, -0.16)], 1, 1); } b.paint(SUN, "plain").glow(0.8).box(0, 0, 0.25, 1.3, 0.1, 0.8, { foot: 0 }); b.pop();
    for (let i = 0; i < 5; i++) { b.paint(i % 2 ? CORAL : WHITE, "plain").glow(0.1); for (let k = 0; k < 7; k++) { const a = 0.55 + (k / 6) * 2.04, r = 0.75 + i * 0.2; b.push().move(Math.cos(a) * r, 0.05 + i * 0.03, Math.sin(a) * r - 0.1).turn(Math.PI / 2 - a).box(0, 0, 0, r * 0.3, 0.05, 0.08, { foot: 0 }).pop(); } }
  },
};
