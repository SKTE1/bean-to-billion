import type { LandmarkId } from "@b2b/plan";
import type { MeshBuilder, P2, V3 } from "../mesh";
import type { ModelFn } from "../models/types";

const STONE = "#eadcbc", LIGHT = "#f5ead2", GOLD = "#e0ad42", WARM = "#ecd5a0", PALE = "#f5e4bd", SLATE = "#59646f", BRONZE = "#5f8f7c";

/** Nine polished spheres: a cube standing on its corner, joined by tubes, on three legs above a round pavilion. */
const atomium: ModelFn = (b) => {
  const R = 1.02, H = 8.1, q = 3.82, y0 = 1.5, T = Math.PI / 6; // turned a little, so that all nine show
  const ring = (a0: number, y: number): V3[] => [0, 1, 2].map((i) => { const a = a0 + (i * Math.PI * 2) / 3; return [Math.sin(a) * q, y, Math.cos(a) * q]; });
  const low: V3 = [0, y0, 0], top: V3 = [0, y0 + H, 0], mid: V3 = [0, y0 + H / 2, 0], lo = ring(T, y0 + H / 3), hi = ring(T + Math.PI / 3, y0 + (2 * H) / 3), all = [low, ...lo, mid, ...hi, top];
  // Garden, ramp and pavilion.
  b.paint("#8fbd66", "grass").cyl(0, 0, 0, 4.9, 0.06, { seg: 36 }); b.paint("#e4d8c1", "paving").cyl(0, 0.06, 0, 3.1, 0.05, { seg: 30 }); b.box(0, 0.06, 3.7, 1.3, 0.05, 2, { foot: 0 });
  b.paint("#e9eef0", "glass").glow(0.4).cyl(0, 0.11, 0, 1.5, 0.5, { seg: 24, floors: 1, bays: 18, cap: false }); b.paint("#dfe6ea", "metal").cyl(0, 0.6, 0, 1.75, 0.1, { seg: 24 });
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2 + 0.17; if (Math.cos(a) < 0.93) b.paint(i % 2 ? "#e0667a" : "#f3c14b", "plain").ball(Math.sin(a) * 4, 0.12, Math.cos(a) * 4, 0.14, 6, 4); }
  const tube = (p: V3, s: V3, r: number) => {
    b.paint("#cfd9df", "metal").glow(0.14).tube([p, s], r, 10);
    // A row of portholes that light up at night.
    for (let i = 0; i < 6; i++) { const t = 0.27 + i * 0.092; b.paint("#fff0c4", "plain").glow(1).ball(p[0] + (s[0] - p[0]) * t + r * 0.66, p[1] + (s[1] - p[1]) * t + r * 0.3, p[2] + (s[2] - p[2]) * t + r * 0.66, 0.05, 5, 3); }
  };
  for (let i = 0; i < 3; i++) { tube(low, lo[i]!, 0.17); tube(lo[i]!, hi[i]!, 0.17); tube(lo[i]!, hi[(i + 2) % 3]!, 0.17); tube(hi[i]!, top, 0.17); tube(mid, lo[i]!, 0.14); tube(mid, hi[i]!, 0.14); }
  tube(low, top, 0.24);
  for (const [x, y, z] of all) {
    b.paint("#ffffff", "brussels_steel").glow(0.16).lathe(x, y, z, Array.from({ length: 11 }, (_, i) => { const a = (i / 10 - 0.5) * Math.PI; return [Math.cos(a) * R, Math.sin(a) * R] as P2; }), 22, 8, 4);
    b.paint("#4c6b80", "plain").glow(0.9).lathe(x, y, z, [[R * 1.004, -0.07], [R * 1.008, 0.07]], 24);
  }
  // Legs: two struts each, with a stair box at the foot.
  for (const [x, y, z] of lo) { const n = 1 / q, tx = -z * n, tz = x * n; for (const s of [-1, 1]) b.paint("#b9c6ce", "metal").glow(0.15).tube([[x * 0.98, y - R * 0.8, z * 0.98], [x * 1.04 + tx * s * 0.8, 0.06, z * 1.04 + tz * s * 0.8]], 0.1, 8); b.paint("#dfe6ea", "plain").box(x * 1.02, 0.05, z * 1.02, 0.5, 0.18, 0.5); }
  b.paint("#e9eef0", "plain").cyl(0, y0 + H + R, 0, 0.03, 0.7, { seg: 5 }); b.paint("#ff6b57", "plain").glow(1).ball(0, y0 + H + R + 0.72, 0, 0.06, 6, 4);
};

const pinnacle = (b: MeshBuilder, x: number, y: number, z: number, r: number, h: number, gold = true) => {
  b.paint(LIGHT, "plain").glow(0.18).cyl(x, y, z, r, h * 0.45, { seg: 6 }).cyl(x, y + h * 0.45, z, r * 1.15, h * 0.55, { r2: 0.001, seg: 6, cap: false });
  if (gold) b.paint(GOLD, "plain").glow(0.6).ball(x, y + h, z, r * 0.42, 5, 4);
};

/** Gothic town hall: arcades, two rows of pointed windows, a steep roof full of dormers, the lace tower off-centre. */
const townHall: ModelFn = (b, c) => {
  const W = c.w - 0.1, D = 2.5, z = -0.35, F = z + D / 2, A = 0.62, E = 2.15, tx = -0.62;
  b.paint("#d9ccb1", "stone").box(0, 0, 0, W + 0.3, 0.06, c.d, { foot: 0 });
  b.paint(WARM, "brussels_gothic").glow(0.3).box(0, A, z, W, E - A, D, { floors: 2, bay: 0.48, foot: 0, open: true });
  b.paint(WARM, "brussels_gothic").glow(0.26).box(0, 0.06, z - 0.2, W, A - 0.06, D - 0.4, { floors: 1, bay: 0.48 });
  // Arcade in front, open and lit from within.
  const n = 13, bay = W / n;
  for (let i = 0; i < n; i++) { const x = -W / 2 + (i + 0.5) * bay; if (Math.abs(x - tx) > 0.6) { b.paint(PALE, "plain").glow(0.34).archway(x, 0.06, F - 0.05, bay, A - 0.06, 0.12, bay * 0.7, 0.26, 6); b.paint("#ffd98f", "plain").glow(0.9).box(x, 0.38, F - 0.28, 0.06, 0.07, 0.06, { foot: 0 }); } }
  b.paint(PALE, "plain").glow(0.34).box(0, A - 0.02, F - 0.02, W + 0.06, 0.07, 0.14, { foot: 0 }).box(0, E, z, W + 0.12, 0.08, D + 0.12, { foot: 0 });
  // Statues between the windows, gilded canopies.
  for (let i = 0; i <= n; i++) { const x = -W / 2 + i * bay; if (Math.abs(x - tx) < 0.72) continue; for (const y of [A + 0.1, A + 0.86]) { b.paint(PALE, "plain").glow(0.32).lathe(x, y, F + 0.05, [[0.05, 0], [0.035, 0.2], [0.045, 0.27], [0.001, 0.33]], 5); b.paint(GOLD, "plain").glow(0.55).cyl(x, y + 0.36, F + 0.04, 0.05, 0.1, { r2: 0.001, seg: 5, cap: false }); } }
  // Roof, crest, dormers in three rows, battlements.
  const rh = 1.5; b.paint(SLATE, "slate").hip(0, E + 0.08, z, W - 0.1, D - 0.1, rh, { over: 0 });
  b.paint(GOLD, "plain").glow(0.4); for (let i = 0; i < 20; i++) { const x = -W / 2 + 1.3 + (i * (W - 2.6)) / 19; if (Math.abs(x - tx) > 0.7) b.cyl(x, E + rh + 0.06, z, 0.035, 0.16, { r2: 0.001, seg: 4, cap: false }); }
  for (let k = 0; k < 3; k++) { const y = E + 0.22 + k * 0.4, zz = z + (D / 2 - 0.05) * (1 - (y - E - 0.08) / rh), m = 9 - k * 2; for (let i = 0; i < m; i++) { const x = ((i + 0.5) / m - 0.5) * (W - 1 - k * 1.1); if (Math.abs(x - tx) < 0.72) continue; b.paint(PALE, "plain").box(x, y, zz - 0.08, 0.17, 0.16, 0.2, { foot: 0 }); b.paint("#ffdf9c", "plain").glow(0.9).quad([x - 0.05, y + 0.03, zz + 0.023], [x + 0.05, y + 0.03, zz + 0.023], [x + 0.05, y + 0.14, zz + 0.023], [x - 0.05, y + 0.14, zz + 0.023]); b.paint(SLATE, "slate").gable(x, y + 0.16, zz - 0.08, 0.17, 0.2, 0.15, { axis: "z", over: 0.02, wall: PALE }); } }
  for (let i = 0; i < 26; i++) { const x = -W / 2 + 0.14 + (i * (W - 0.28)) / 25; if (Math.abs(x - tx) > 0.7) b.paint(PALE, "plain").glow(0.32).box(x, E + 0.08, F + 0.02, 0.13, 0.13, 0.06, { foot: 0 }); }
  for (let i = 0; i < 9; i++) b.paint(PALE, "plain").glow(0.32).box(W / 2 + 0.02, E + 0.08, z - D / 2 + 0.15 + i * 0.275, 0.06, 0.13, 0.13, { foot: 0 });
  // Corner turrets.
  for (const [x, zz] of [[-W / 2, F], [W / 2, F], [W / 2, z - D / 2]] as const) { b.paint(WARM, "brussels_gothic").glow(0.3).cyl(x, 0.5, zz, 0.2, 2.1, { seg: 8, floors: 4, bays: 4 }); b.paint(PALE, "plain").cyl(x, 2.6, zz, 0.25, 0.08, { seg: 8 }); pinnacle(b, x, 2.68, zz, 0.18, 1.1); }
  // The tower: square shaft, octagon, open lantern, lace spire, golden figure.
  const tz = F - 0.45, S = 1.2; b.push().move(tx, 0, tz);
  b.paint(WARM, "brussels_gothic").glow(0.34).box(0, 0.06, 0, S, 0.6, S, { floors: 1, bay: 1.2 }).box(0, 0.66, 0, S, 3.3, S, { floors: 6, bay: 0.6, foot: 0 });
  b.paint("#5a3f33", "plain").box(0, 0.06, S / 2 + 0.01, 0.5, 0.5, 0.03, { foot: 0 }); b.paint("#ffd98f", "plain").glow(0.9).box(0, 0.56, S / 2 + 0.02, 0.5, 0.06, 0.03, { foot: 0 });
  for (const s of [-1, 1]) for (const k of [-1, 1]) { b.paint(PALE, "plain").glow(0.36).box(s * S / 2, 0.06, k * S / 2, 0.2, 3.6, 0.2, { taper: 0.75, foot: 0 }); pinnacle(b, s * S / 2, 3.66, k * S / 2, 0.12, 1.35); }
  for (const y of [1.76, 2.86, 3.9]) b.paint(PALE, "plain").glow(0.38).box(0, y, 0, S + 0.14, 0.08, S + 0.14, { foot: 0 });
  b.paint(PALE, "plain").glow(0.4).parapet(0, 3.98, 0, S + 0.1, S + 0.1, 0.16, 0.06);
  b.paint(WARM, "brussels_gothic").glow(0.4).cyl(0, 3.98, 0, 0.48, 1.7, { seg: 8, floors: 3, bays: 8 });
  const oct = (r: number, y: number, h: number, t: number, inner: string) => {
    b.paint(inner, "plain").glow(0.95).cyl(0, y, 0, r * 0.55, h, { seg: 8, cap: false });
    for (let i = 0; i < 8; i++) { const a = (i / 8 + 1 / 16) * Math.PI * 2; b.paint(PALE, "plain").glow(0.5).box(Math.cos(a) * r, y, Math.sin(a) * r, t, h, t, { foot: 0 }); pinnacle(b, Math.cos(a) * (r + 0.05), y + h, Math.sin(a) * (r + 0.05), t * 0.55, 0.46, false); }
    b.paint(PALE, "plain").glow(0.5).cyl(0, y + h - 0.04, 0, r + 0.09, 0.09, { seg: 8 });
  };
  oct(0.44, 5.68, 0.85, 0.11, "#ffd98f"); oct(0.32, 6.6, 0.62, 0.08, "#ffd98f");
  b.paint("#ffcf7a", "plain").glow(0.75).cyl(0, 7.26, 0, 0.17, 1.7, { r2: 0.02, seg: 8, cap: false });
  for (let i = 0; i < 8; i++) { const a = (i / 8 + 1 / 16) * Math.PI * 2; b.paint(PALE, "plain").glow(0.55).beam([Math.cos(a) * 0.31, 7.24, Math.sin(a) * 0.31], [0, 9.1, 0], 0.06, 0.03); }
  for (let k = 0; k < 5; k++) { const t = 0.14 + k * 0.16; b.paint(PALE, "plain").glow(0.55).cyl(0, 7.24 + 1.86 * t, 0, 0.33 * (1 - t) + 0.02, 0.045, { seg: 8 }); }
  b.paint(GOLD, "plain").glow(0.85).lathe(0, 9.05, 0, [[0.05, 0], [0.08, 0.08], [0.05, 0.2], [0.09, 0.32], [0.04, 0.42], [0.06, 0.5], [0.001, 0.58]], 7).beam([-0.05, 9.4, 0], [0.24, 9.6, 0], 0.035).box(0.02, 9.36, -0.1, 0.16, 0.22, 0.03, { foot: 0 });
  b.pop();
};

/** Triumphal arch: three equal openings, a bronze chariot on top, colonnades that curve forward on both sides. */
const jubileeArch: ModelFn = (b) => {
  const z = -0.9, D = 1.5, H = 3.1, op = 1.12, bay = 1.62;
  // An oval forecourt that follows the curve of the colonnades.
  b.paint("#e2d6bd", "paving").prism(Array.from({ length: 48 }, (_, i) => { const a = (-i / 24) * Math.PI; return [Math.cos(a) * 7.9, 0.1 + Math.sin(a) * 3.1] as P2; }), 0, 0.06);
  b.paint(LIGHT, "stone").box(0, 0.06, z, 5.9, 0.1, D + 0.5, { foot: 0 });
  for (const s of [-1, 0, 1]) {
    b.paint(STONE, "stone").glow(0.24).archway(s * bay, 0.16, z, bay, H, D, op, 1.75, 12);
    b.paint("#ffd38a", "plain").glow(0.55).quad([s * bay - op / 2, 0.17, z + 0.4], [s * bay + op / 2, 0.17, z + 0.4], [s * bay + op / 2, 0.17, z - 0.7], [s * bay - op / 2, 0.17, z - 0.7]);
    // Archivolt and keystone.
    b.paint(LIGHT, "plain").glow(0.32).tube(Array.from({ length: 13 }, (_, i) => { const a = Math.PI - (i / 12) * Math.PI; return [s * bay + Math.cos(a) * (op / 2 + 0.06), 1.91 + Math.sin(a) * (op / 2 + 0.06), z + D / 2 + 0.02] as V3; }), 0.055, 5);
    b.box(s * bay, 2.44, z + D / 2 + 0.03, 0.17, 0.3, 0.1, { foot: 0 });
  }
  for (const s of [-1, 1]) b.paint(STONE, "stone").glow(0.24).box(s * 2.72, 0.16, z, 0.62, H, D);
  // Pairs of columns before the piers.
  for (const x of [-2.72, -0.81, 0.81, 2.72]) for (const o of [-0.13, 0.13]) { b.paint(LIGHT, "plain").glow(0.28).box(x + o, 0.16, z + D / 2 + 0.14, 0.2, 0.3, 0.22, { foot: 0 }).cyl(x + o, 0.46, z + D / 2 + 0.14, 0.085, 2.05, { r2: 0.07, seg: 9, cap: false }).box(x + o, 2.5, z + D / 2 + 0.14, 0.2, 0.1, 0.2, { foot: 0 }); }
  b.paint(LIGHT, "plain").glow(0.32).box(0, 2.62, z + 0.08, 6.2, 0.14, D + 0.42, { foot: 0 }); b.box(0, 3.2, z + 0.06, 6.3, 0.14, D + 0.5, { foot: 0 });
  b.paint(STONE, "stone").glow(0.26).box(0, 3.34, z, 5.6, 0.66, D - 0.1, { foot: 0 }); b.paint(LIGHT, "plain").glow(0.32).box(0, 4, z, 5.8, 0.1, D + 0.06, { foot: 0 });
  for (const s of [-1, 0, 1]) b.paint("#d9c79f", "plain").glow(0.34).box(s * 1.6, 3.46, z + D / 2 - 0.04, 1.1, 0.4, 0.03, { foot: 0 });
  for (const x of [-2.72, -0.81, 0.81, 2.72]) b.paint(BRONZE, "plain").lathe(x, 3.34, z + D / 2 + 0.14, [[0.1, 0], [0.07, 0.2], [0.1, 0.34], [0.04, 0.42], [0.05, 0.5], [0.001, 0.56]], 6);
  b.paint(STONE, "stone").glow(0.24).box(0, 4.1, z, 2.6, 0.34, 1.2, { foot: 0 });
  // The chariot: four horses, wheels, a figure with a raised flag.
  const y = 4.44; b.paint(BRONZE, "plain").glow(0.26);
  for (let i = 0; i < 4; i++) {
    const x = -0.75 + i * 0.5, f = i % 3 ? 0.06 : 0;
    b.push().move(x, y, z + 0.3 + f).turn((i - 1.5) * 0.16);
    b.beam([0, 0.36, -0.24], [0, 0.42, 0.16], 0.19, 0.2).beam([0, 0.46, 0.14], [0, 0.72, 0.3], 0.15, 0.1).beam([0, 0.74, 0.27], [0, 0.64, 0.44], 0.1, 0.07);
    b.beam([-0.06, 0.32, -0.22], [-0.06, 0, -0.26], 0.06).beam([0.06, 0.32, -0.22], [0.06, 0, -0.18], 0.06).beam([-0.06, 0.34, 0.14], [-0.06, 0, 0.18], 0.06).beam([0.06, 0.36, 0.16], [0.06, 0.2, 0.34], 0.06).beam([0, 0.42, -0.24], [0, 0.18, -0.36], 0.06, 0.03).pop();
  }
  b.box(0, y + 0.16, z - 0.3, 0.6, 0.34, 0.36, { foot: 0, taper: 1.15 });
  for (const s of [-1, 1]) b.push().move(s * 0.34, y + 0.2, z - 0.3).tilt(0, Math.PI / 2).cyl(0, -0.03, 0, 0.2, 0.06, { seg: 12 }).pop();
  b.lathe(0, y + 0.45, z - 0.3, [[0.15, 0], [0.09, 0.32], [0.13, 0.52], [0.05, 0.62], [0.08, 0.72], [0.001, 0.82]], 8).beam([0.08, y + 0.9, z - 0.3], [0.36, y + 1.2, z - 0.24], 0.06).beam([0.36, y + 0.7, z - 0.24], [0.36, y + 1.85, z - 0.24], 0.04);
  b.paint(GOLD, "plain").glow(0.5).sway(0.5).quad([0.38, y + 1.4, z - 0.24], [0.9, y + 1.36, z - 0.24], [0.9, y + 1.74, z - 0.24], [0.38, y + 1.78, z - 0.24]);
  // Large flag hanging in the middle opening.
  for (const [i, k] of ["#2f3138", "#efc13d", "#cc3d3f"].entries()) b.paint(k, "plain").glow(0.24).sway(0.25).box(-0.27 + i * 0.27, 1.2, z + 0.1, 0.27, 1.05, 0.02, { foot: 0 });
  // Colonnades: quarter ellipses that come forward, with a wall behind and a flat terrace on top.
  for (const s of [-1, 1]) {
    const p = (t: number, o: number): P2 => { const a = t * Math.PI * 0.5; return [s * (3 + Math.sin(a) * (3.3 + o)), z + 0.05 + (1 - Math.cos(a)) * 2.35 - Math.cos(a) * o]; };
    const N = 14, band = (o0: number, o1: number, y0: number, y1: number, color: string, glow: number) => {
      for (let i = 0; i < N; i++) { const q = [p(i / N, o0), p((i + 1) / N, o0), p((i + 1) / N, o1), p(i / N, o1)]; b.paint(color, "stone").glow(glow).prism(s > 0 ? q : q.reverse(), y0, y1, { foot: 0 }); }
    };
    band(-0.42, 0.5, 0.06, 0.18, LIGHT, 0); band(0.3, 0.46, 0.18, 1.66, STONE, 0.2); band(-0.42, 0.5, 1.66, 1.92, LIGHT, 0.16); band(-0.34, 0.42, 1.92, 2, "#cfc4ab", 0);
    for (let i = 0; i < 15; i++) { const [x, zz] = p((i + 0.3) / 15, -0.26); b.paint(LIGHT, "plain").glow(0.3).cyl(x, 0.18, zz, 0.075, 1.48, { r2: 0.062, seg: 8, cap: false }); if (i % 2) { const [lx, lz] = p((i + 0.8) / 15, 0.1); b.paint("#ffd98f", "plain").glow(1).ball(lx, 1.3, lz, 0.05, 5, 4); } }
    // End pavilions.
    const ex = s * 6.35, ez = 1.75; b.paint(STONE, "brussels_stone").glow(0.22).box(ex, 0.06, ez, 1.35, 2, 1.1, { floors: 2, bay: 0.55 }); b.paint(LIGHT, "plain").glow(0.28).box(ex, 2.06, ez, 1.5, 0.14, 1.25, { foot: 0 }); b.paint(SLATE, "slate").hip(ex, 2.2, ez, 1.3, 1.05, 0.5, { over: 0.02 });
  }
  // Lawns and flower beds in front.
  for (const s of [-1, 1]) { b.paint("#93bd66", "grass").box(s * 2.7, 0.06, 1.75, 3.2, 0.04, 1.3, { foot: 0 }); for (let i = 0; i < 6; i++) b.paint(i % 2 ? "#d9576a" : "#f3c14b", "plain").ball(s * (1.4 + i * 0.52), 0.13, 2.2, 0.11, 6, 4); }
};

/** Monuments of Brussels: atomium, town_hall, jubilee_arch. */
export const brussels: Partial<Record<LandmarkId, ModelFn>> = { atomium, town_hall: townHall, jubilee_arch: jubileeArch };
