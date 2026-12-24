import type { LandmarkId } from "@b2b/plan";
import type { MeshBuilder, P2, V3 } from "../mesh";
import type { ModelFn } from "../models/types";

const STONE = "#efd9ab", LIGHT = "#f8e8c4", GOLD = "#dfae45", LEAD = "#7a8894", IRON = "#ad814e", IRON2 = "#8a6339", SPARK = "#fff0bd";
const lerp = (t: readonly P2[], y: number) => { for (let i = 1; i < t.length; i++) if (y <= t[i]![0]) { const [a, p] = t[i - 1]!, [b, q] = t[i]!; return p + ((q - p) * (y - a)) / (b - a); } return t[t.length - 1]![1]; };

/** Iron tower: four curved lattice legs, arches between them, three platforms, a slender needle; golden in the evening. */
const ironTower: ModelFn = (b) => {
  // Half width of the outline and width of one leg, by height.
  const OUT: P2[] = [[0, 2.95], [0.7, 2.62], [1.4, 2.3], [2.1, 2.02], [2.75, 1.78], [3.5, 1.5], [4.3, 1.22], [5.2, 0.96], [6.2, 0.72], [7.4, 0.53], [8.8, 0.38], [10.4, 0.26], [12, 0.17]];
  const LEG: P2[] = [[0, 1.12], [2.75, 0.78], [5.2, 0.52]];
  const P1 = 2.75, P2_ = 5.2, TOP = 12, G = 0.8;
  // Round forecourt with four garden beds, no square slab.
  b.paint("#e6d9bb", "gravel").cyl(0, -0.02, 0, 3.95, 0.05, { seg: 40 });
  for (let i = 0; i < 4; i++) { b.push().turn((i * Math.PI) / 2); b.paint("#94bb68", "grass").box(0, 0.02, 2.95, 1.7, 0.035, 0.8, { foot: 0 }); b.paint("#d9657a", "leaf"); for (let k = 0; k < 5; k++) b.ball(-0.6 + k * 0.3, 0.09, 2.95, 0.07, 5, 4); b.pop(); }
  b.paint("#efe2c4", "cobble").cyl(0, 0.03, 0, 1.25, 0.02, { seg: 28 });
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]] as const) {
    b.paint(LIGHT, "stone").glow(0.1).box(sx * 2.42, 0, sz * 2.42, 1.42, 0.2, 1.42).box(sx * 2.4, 0.2, sz * 2.4, 1.26, 0.12, 1.26, { taper: 0.94, foot: 0 });
    const lv = [0.3, 0.8, 1.28, 1.76, 2.24, 2.75, 3.3, 3.8, 4.28, 4.74, 5.2];
    const c = (y: number): V3[] => { const o = lerp(OUT, y), i = o - lerp(LEG, y); return [[sx * o, y, sz * o], [sx * i, y, sz * o], [sx * i, y, sz * i], [sx * o, y, sz * i]]; };
    for (let k = 0; k + 1 < lv.length; k++) {
      const p = c(lv[k]!), q = c(lv[k + 1]!), t = lv[k]! < P1 ? 0.13 : 0.1;
      for (let j = 0; j < 4; j++) {
        const n = (j + 1) % 4;
        b.paint(IRON, "plain").glow(G).beam(p[j]!, q[j]!, t);
        b.paint(IRON2, "plain").glow(G).beam(p[j]!, q[n]!, t * 0.56).beam(p[n]!, q[j]!, t * 0.56).beam(q[j]!, q[n]!, t * 0.6);
      }
      b.paint(SPARK, "plain").glow(1).box(sx * lerp(OUT, lv[k + 1]!), lv[k + 1]! - 0.03, sz * lerp(OUT, lv[k + 1]!), 0.06, 0.06, 0.06, { foot: 0 });
      // A warm core keeps the leg solid from far away.
      const m = (e: readonly V3[]): V3 => [(e[0]![0] + e[2]![0]) / 2, e[0]![1], (e[0]![2] + e[2]![2]) / 2];
      b.paint("#7a5638", "plain").glow(G * 0.9).beam(m(p), m(q), lerp(LEG, lv[k]!) * 0.34, lerp(LEG, lv[k + 1]!) * 0.34);
    }
  }
  // Arches between the legs, with a fan of struts up to the first platform.
  for (let s = 0; s < 4; s++) {
    b.push().turn((s * Math.PI) / 2);
    const N = 14, R = 1.62, at = (r: number, i: number): V3 => { const a = (i / N) * Math.PI, y = 0.62 + Math.sin(a) * r * 1.02; return [Math.cos(a) * r, y, lerp(OUT, y) - 0.02]; };
    b.paint(IRON, "plain").glow(G);
    for (let i = 0; i < N; i++) { b.beam(at(R, i), at(R, i + 1), 0.11).beam(at(R - 0.2, i), at(R - 0.2, i + 1), 0.06); b.beam(at(R, i), at(R - 0.2, i + 1), 0.04); }
    for (let i = 3; i <= N - 3; i++) { const p = at(R, i); b.beam(p, [p[0] * 1.03, P1 - 0.08, lerp(OUT, P1)], 0.045); }
    for (const y of [P1 - 0.12, P1 - 0.36]) b.beam([-1.7, y, lerp(OUT, y) - 0.01], [1.7, y, lerp(OUT, y) - 0.01], 0.07);
    b.pop();
  }
  // Platforms: gallery with lit restaurant windows and a railing.
  const deck = (y: number, w: number, h: number) => {
    b.paint(IRON, "plain").glow(G).box(0, y - 0.05, 0, w + 0.34, 0.12, w + 0.34, { foot: 0 }); b.paint("#c89a62", "arcade").glow(0.55).box(0, y + 0.07, 0, w + 0.05, h, w + 0.05, { floors: 1, bay: 0.24, foot: 0, top: { color: IRON2 } });
    b.paint(IRON, "plain").glow(G).box(0, y + h + 0.07, 0, w + 0.26, 0.05, w + 0.26, { foot: 0 }); b.parapet(0, y + 0.07, 0, w + 0.36, w + 0.36, 0.1, 0.025);
    b.paint(SPARK, "plain").glow(1); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const q = ((i / 6) * 2 - 1) * (w / 2 + 0.12); b.box(q, y - 0.02, s * (w / 2 + 0.18), 0.05, 0.05, 0.03, { foot: 0 }).box(s * (w / 2 + 0.18), y - 0.02, q, 0.03, 0.05, 0.05, { foot: 0 }); }
  };
  deck(P1, 3.56, 0.3); deck(P2_, 1.92, 0.24);
  // The upper shaft.
  let y = P2_ + 0.2;
  for (let k = 0; y < TOP - 0.05; k++) {
    const y1 = Math.min(TOP, y + 0.36 + lerp(OUT, y) * 0.62), a = lerp(OUT, y), e = lerp(OUT, y1), t = 0.055 + a * 0.055;
    for (let s = 0; s < 4; s++) { b.push().turn((s * Math.PI) / 2); b.paint(IRON, "plain").glow(G).beam([a, y, a], [e, y1, e], t * 1.25); b.paint(IRON2, "plain").glow(G).beam([-a, y, a], [e, y1, e], t * 0.62).beam([a, y, a], [-e, y1, e], t * 0.62).beam([-e, y1, e], [e, y1, e], t * 0.7); b.pop(); }
    b.paint("#7a5638", "plain").glow(G * 0.9).box(0, y, 0, a * 0.8, y1 - y, a * 0.8, { taper: e / a, foot: 0 });
    if (k % 2) { b.paint(SPARK, "plain").glow(1).box(a, y, a, 0.05, 0.05, 0.05, { foot: 0 }).box(-a, y, a, 0.05, 0.05, 0.05, { foot: 0 }).box(a, y, -a, 0.05, 0.05, 0.05, { foot: 0 }); }
    y = y1;
  }
  b.paint(IRON, "plain").glow(G).box(0, TOP, 0, 0.62, 0.08, 0.62, { foot: 0 }); b.paint("#d9b071", "arcade").glow(0.8).box(0, TOP + 0.08, 0, 0.48, 0.22, 0.48, { floors: 1, bay: 0.16, foot: 0 }); b.paint(IRON, "plain").glow(G).box(0, TOP + 0.3, 0, 0.58, 0.05, 0.58, { foot: 0 }).dome(0, TOP + 0.35, 0, 0.2, 0.24, 10, 4).cyl(0, TOP + 0.56, 0, 0.045, 0.95, { r2: 0.012, seg: 6 });
  b.paint("#fff6d8", "plain").glow(1).ball(0, TOP + 0.62, 0, 0.09, 8, 5);
};

/** Arch of the star: one great vault, a lower one across, reliefs on the piers, frieze and attic with shields. */
const starArch: ModelFn = (b) => {
  const W = 4.2, D = 2.2, H = 3.6;
  b.paint(LIGHT, "stone").glow(0.28).box(0, 0, 0, W + 0.3, 0.08, D + 0.3);
  b.paint(STONE, "stone").glow(0.42).archway(0, 0.08, 0, W, H, D, 1.45, 1.75, 12);
  b.paint("#e3b877", "plain").glow(0.75).box(-0.71, 0.1, 0, 0.012, 1.7, D * 0.92, { foot: 0 }).box(0.71, 0.1, 0, 0.012, 1.7, D * 0.92, { foot: 0 }); // lit from inside
  // Plinths, reliefs and small panels on both visible kinds of side.
  for (const s of [-1, 1]) {
    b.paint(LIGHT, "plain").glow(0.32).box(s * 1.42, 0.08, 0, 1.38, 0.42, D + 0.1, { foot: 0 }).box(s * 1.42, 0.5, 0, 1.34, 0.05, D + 0.14, { foot: 0 });
    b.paint(STONE, "paris_relief").glow(0.50).box(s * 1.42, 0.62, D / 2 + 0.04, 0.86, 1.15, 0.12, { floors: 1, bay: 0.86, foot: 0 });
    for (const [x, y, z, r] of [[-0.24, 1.35, 0.12, 0.13], [0.05, 1.55, 0.14, 0.15], [0.27, 1.3, 0.12, 0.12], [-0.05, 1, 0.15, 0.16], [0.2, 0.9, 0.14, 0.13]] as const) b.paint(LIGHT, "plain").glow(0.50).lathe(s * 1.42 + x, y - 0.3, D / 2 + z, [[r * 0.8, 0], [r, 0.16], [r * 0.6, 0.34], [r * 0.7, 0.42], [0.001, 0.54]], 7);
    b.paint(STONE, "paris_relief").glow(0.46).box(s * 1.42, 2.12, D / 2 + 0.01, 0.92, 0.42, 0.05, { floors: 1, bay: 0.92, foot: 0 }); b.paint(LIGHT, "plain").glow(0.40).box(s * 1.42, 2.02, D / 2 + 0.02, 1.02, 0.06, 0.08, { foot: 0 }).box(s * 1.42, 2.56, D / 2 + 0.02, 1.02, 0.06, 0.08, { foot: 0 });
  }
  // The cross vault, seen on the narrow side.
  for (const s of [-1, 1]) {
    b.push().turn((s * Math.PI) / 2).move(0, 0, W / 2 + 0.012);
    const o = 0.42, sp = 1.2, arch = (r: number): P2[] => Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * Math.PI; return [Math.cos(a) * r, sp + Math.sin(a) * r] as P2; });
    const p = arch(o), q = arch(o + 0.14);
    b.paint("#8f6d49", "plain").glow(0.75); for (let i = 0; i < 10; i++) b.tri([0, sp, 0], [p[i]![0], p[i]![1], 0], [p[i + 1]![0], p[i + 1]![1], 0]); b.quad([-o, 0.1, 0], [o, 0.1, 0], [o, sp, 0], [-o, sp, 0]);
    b.paint(LIGHT, "plain").glow(0.40); for (let i = 0; i < 10; i++) b.quad([p[i]![0], p[i]![1], 0.03], [q[i]![0], q[i]![1], 0.03], [q[i + 1]![0], q[i + 1]![1], 0.03], [p[i + 1]![0], p[i + 1]![1], 0.03]);
    for (const k of [-1, 1]) b.box(k * (o + 0.07), 0.5, 0.01, 0.14, sp - 0.5, 0.04, { foot: 0 }); b.box(0, sp - 0.05, 0.01, D + 0.02, 0.05, 0.05, { foot: 0, skip: "f" });
    b.paint(STONE, "paris_relief").glow(0.46).box(0, 2.12, 0, 1.3, 0.42, 0.05, { floors: 1, bay: 0.65, foot: 0 }); b.pop();
  }
  // Mouldings of the great vault.
  const R = 0.8; b.paint(LIGHT, "plain").glow(0.50); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI, e = ((i + 1) / 12) * Math.PI; b.beam([Math.cos(a) * R, 1.83 + Math.sin(a) * R, D / 2 + 0.02], [Math.cos(e) * R, 1.83 + Math.sin(e) * R, D / 2 + 0.02], 0.1); } b.box(0, 2.55, D / 2 + 0.03, 0.2, 0.3, 0.1, { foot: 0 });
  // Frieze, cornice, attic.
  const T = H + 0.08; b.paint(LIGHT, "plain").glow(0.40).box(0, 2.86, 0, W + 0.1, 0.07, D + 0.1, { foot: 0 }); b.paint(STONE, "paris_relief").glow(0.52).box(0, 2.93, 0, W + 0.04, 0.44, D + 0.04, { floors: 1, bay: 0.5, foot: 0 }); b.paint(LIGHT, "plain").glow(0.45).box(0, 3.37, 0, W + 0.34, 0.12, D + 0.34, { foot: 0 }).box(0, 3.49, 0, W + 0.2, 0.09, D + 0.2, { foot: 0 });
  b.paint(STONE, "stone").glow(0.44).box(0, T, 0, W - 0.06, 0.72, D - 0.06, { foot: 0 }); b.paint(LIGHT, "plain").glow(0.50).box(0, T + 0.68, 0, W + 0.1, 0.1, D + 0.1, { foot: 0, top: { color: "#ddd0b4", layer: "paving" } }); b.parapet(0, T + 0.78, 0, W, D, 0.12, 0.07);
  b.paint("#d9b673", "plain").glow(0.4); for (let i = 0; i < 8; i++) b.push().move(-1.75 + i * 0.5, T + 0.36, D / 2 - 0.02).tilt(Math.PI / 2).cyl(0, 0, 0, 0.17, 0.05, { seg: 10 }).pop(); for (let i = 0; i < 4; i++) b.push().turn(Math.PI / 2).move(-0.75 + i * 0.5, T + 0.36, W / 2 - 0.02).tilt(Math.PI / 2).cyl(0, 0, 0, 0.17, 0.05, { seg: 10 }).pop();
  // The flame below, and the tricolour in the vault.
  b.paint("#5b5148", "stone").cyl(0, 0.08, 0.35, 0.32, 0.05, { seg: 14 }); b.paint("#ff9a3c", "plain").glow(1).sway(0.5).lathe(0, 0.13, 0.35, [[0.09, 0], [0.11, 0.08], [0.05, 0.2], [0.001, 0.32]], 7);
  for (const [i, c] of ["#33508c", "#f7f0e2", "#c23b41"].entries()) b.paint(c, "plain").sway(0.7).glow(0.45).box(-0.24 + i * 0.24, 1.2, 0, 0.24, 1.05, 0.02, { foot: 0 });
};

/** Gothic cathedral: two square towers, rose window, three portals, flying buttresses, slim spire. Front towards +z. */
const cathedral: ModelFn = (b) => {
  const nave = 2.35, F = 2.5;
  b.move(0, 0, 0.35);
  b.paint(LIGHT, "stone").glow(0.28).box(0, 0, 2.95, 3.5, 0.06, 0.5, { foot: 0 }).box(0, 0, 2.85, 3.3, 0.12, 0.4, { foot: 0 });
  const box = (x: number, z: number, w: number, d: number, y: number, h: number, floors: number) => b.paint(STONE, "brussels_gothic").glow(0.34).box(x, y, z, w, h, d, { floors, bay: 0.5, foot: 0.05, open: true });
  // Nave, aisles, transept, round choir.
  box(0, -0.2, 1.5, 4.6, 0, nave, 2); b.paint(LEAD, "slate").gable(0, nave, -0.2, 1.5, 4.6, 0.95, { axis: "z", wall: STONE });
  b.paint(STONE, "brussels_gothic").glow(0.34).box(0, 0, 0, 3, 1.15, 4.2, { floors: 1, bay: 0.55, top: { color: LEAD, layer: "slate" } }); b.paint(LIGHT, "plain").glow(0.32).parapet(0, 1.15, 0, 3.05, 4.2, 0.1, 0.05);
  box(0, -0.75, 3.5, 1.25, 0, nave, 2); b.paint(LEAD, "slate").gable(0, nave, -0.75, 3.5, 1.25, 0.9, { axis: "x", wall: STONE });
  for (const s of [-1, 1]) { b.push().turn((s * Math.PI) / 2).move(0.75 * s, 0, 1.76); rose(b, 0, 1.75, 0, 0.42); b.paint("#6b4a34", "plain").glow(0.40).box(0, 0, 0, 0.36, 0.62, 0.03, { foot: 0 }); for (const k of [-1, 1]) b.paint(LIGHT, "plain").glow(0.32).cyl(k * 0.6, nave, -0.06, 0.09, 0.62, { r2: 0.004, seg: 6, cap: false }).box(k * 0.6, 0, -0.03, 0.14, nave, 0.14, { foot: 0 }); b.pop(); }
  b.paint(STONE, "brussels_gothic").glow(0.34).cyl(0, 0, -2.4, 1.35, 1.15, { seg: 14, floors: 1, bays: 12, capColor: LEAD }).cyl(0, 0, -2.45, 0.76, nave, { seg: 14, floors: 2, bays: 8, cap: false }); b.paint(LEAD, "slate").cyl(0, nave, -2.45, 0.8, 0.95, { r2: 0.01, seg: 14, cap: false });
  // Flying buttresses.
  const but = (x: number, z: number, ix: number, iz: number) => { b.paint(LIGHT, "plain").glow(0.32).box(x, 0, z, 0.15, 1.72, 0.15, { foot: 0 }).cyl(x, 1.72, z, 0.085, 0.36, { r2: 0.004, seg: 5, cap: false }); const m: V3 = [(x + ix) / 2, 1.82, (z + iz) / 2]; b.beam([x, 1.55, z], m, 0.07).beam(m, [ix, 2.05, iz], 0.07); };
  for (const s of [-1, 1]) for (const z of [1.55, 0.95, 0.35, -1.65]) but(s * 1.6, z, s * 0.76, z);
  for (let i = 0; i < 7; i++) { const a = Math.PI + ((i + 0.5) / 7) * Math.PI; but(Math.cos(a) * 1.5, -2.4 + Math.sin(a) * 1.5, Math.cos(a) * 0.76, -2.45 + Math.sin(a) * 0.76); }
  // West front: portals, gallery of kings, rose, open gallery, towers.
  b.paint(STONE, "stone").glow(0.36).box(0, 0, F - 0.35, 3.3, 2.55, 1.1, { foot: 0.05 });
  for (const x of [-1.12, 0, 1.12]) {
    const o = x ? 0.27 : 0.33, z = F + 0.2, h = 0.62; for (const [k, c, g] of [[1.45, LIGHT, 0.2], [1.2, STONE, 0.25], [1, "#8a5a38", 0.5]] as const) { const w = o * k, zz = z + 0.04 - k * 0.02; b.paint(c, "plain").glow(g).quad([x - w, 0.12, zz], [x + w, 0.12, zz], [x + w, h, zz], [x - w, h, zz]).tri([x - w, h, zz], [x + w, h, zz], [x, h + w * 1.5, zz]); }
  }
  b.paint(LIGHT, "plain").glow(0.40).box(0, 1.2, F - 0.33, 3.36, 0.06, 1.16, { foot: 0 }).box(0, 1.5, F - 0.33, 3.36, 0.06, 1.16, { foot: 0 }); b.paint(STONE, "paris_relief").glow(0.52).box(0, 1.26, F - 0.32, 3.32, 0.24, 1.12, { floors: 1, bay: 0.4, foot: 0 });
  rose(b, 0, 2.02, F + 0.215, 0.44);
  for (const x of [-1.12, 1.12]) { b.paint("#5f7690", "plain").glow(0.85); for (const k of [-1, 1]) b.quad([x + k * 0.13 - 0.09, 1.66, F + 0.215], [x + k * 0.13 + 0.09, 1.66, F + 0.215], [x + k * 0.13 + 0.09, 2.2, F + 0.215], [x + k * 0.13 - 0.09, 2.2, F + 0.215]).tri([x + k * 0.13 - 0.09, 2.2, F + 0.215], [x + k * 0.13 + 0.09, 2.2, F + 0.215], [x + k * 0.13, 2.36, F + 0.215]); }
  b.paint(LIGHT, "plain").glow(0.40).box(0, 2.52, F - 0.33, 3.38, 0.07, 1.18, { foot: 0 }).box(0, 2.88, F - 0.33, 3.38, 0.06, 1.18, { foot: 0 }); for (let i = 0; i < 17; i++) b.box(-1.6 + i * 0.2, 2.59, F + 0.2, 0.05, 0.29, 0.05, { foot: 0 }); for (let i = 0; i < 6; i++) b.box(1.63, 2.59, F + 0.18 - i * 0.2, 0.05, 0.29, 0.05, { foot: 0 }).box(-1.63, 2.59, F + 0.18 - i * 0.2, 0.05, 0.29, 0.05, { foot: 0 }); b.paint("#6c604f", "plain").glow(0.4).box(0, 2.59, F - 0.35, 3.1, 0.29, 0.95, { foot: 0 });
  for (const s of [-1, 1]) {
    const x = s * 1.12, z = F - 0.35; b.paint(STONE, "stone").glow(0.36).box(x, 2.94, z, 1, 1.35, 1, { foot: 0 });
    for (const q of [-1, 1]) { for (const f of [0, 1]) { b.push().move(x, 0, z).turn(f ? (Math.PI / 2) : 0); b.paint("#56657a", "plain").glow(0.75).quad([q * 0.22 - 0.13, 3.05, 0.512], [q * 0.22 + 0.13, 3.05, 0.512], [q * 0.22 + 0.13, 3.92, 0.512], [q * 0.22 - 0.13, 3.92, 0.512]).tri([q * 0.22 - 0.13, 3.92, 0.512], [q * 0.22 + 0.13, 3.92, 0.512], [q * 0.22, 4.12, 0.512]); b.pop(); } for (const k of [-1, 1]) b.paint(LIGHT, "plain").glow(0.38).box(x + q * 0.49, 0.1, z + k * 0.49, 0.15, 4.2, 0.15, { foot: 0 }); }
    if (s < 0) b.push().move(x, 0, z).turn(-Math.PI / 2).paint("#56657a", "plain").glow(0.75).quad([-0.35, 3.05, 0.512], [-0.09, 3.05, 0.512], [-0.09, 3.95, 0.512], [-0.35, 3.95, 0.512]).quad([0.09, 3.05, 0.512], [0.35, 3.05, 0.512], [0.35, 3.95, 0.512], [0.09, 3.95, 0.512]).pop();
    b.paint(LIGHT, "plain").glow(0.45).box(x, 4.27, z, 1.2, 0.09, 1.2, { foot: 0, top: { color: "#cbbfa6", layer: "paving" } }); b.parapet(x, 4.36, z, 1.16, 1.16, 0.13, 0.05);
  }
  // Spire over the crossing.
  b.paint(LEAD, "plain").glow(0.36).cyl(0, nave + 0.7, -0.75, 0.24, 0.62, { seg: 8 }); for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * Math.PI * 2; b.cyl(Math.cos(a) * 0.27, nave + 1.2, -0.75 + Math.sin(a) * 0.27, 0.035, 0.36, { r2: 0.003, seg: 4, cap: false }); } b.cyl(0, nave + 1.32, -0.75, 0.21, 2.35, { r2: 0.012, seg: 8, cap: false }); b.paint(GOLD, "plain").glow(0.6).ball(0, nave + 3.68, -0.75, 0.055, 6, 4).box(0, nave + 3.7, -0.75, 0.025, 0.2, 0.025, { foot: 0 });
};
function rose(b: MeshBuilder, x: number, y: number, z: number, r: number): void {
  const n = 18; b.paint(LIGHT, "paris_rose").glow(0.40);
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, e = ((i + 1) / n) * Math.PI * 2, u = (k: number) => 0.5 + Math.cos(k) * 0.485, v = (k: number) => 0.5 + Math.sin(k) * 0.485; b.tri([x, y, z], [x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x + Math.cos(e) * r, y + Math.sin(e) * r, z], [0.5, 0.5, u(a), v(a), u(e), v(e)]); }
  b.paint(LIGHT, "plain").glow(0.40); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, e = ((i + 1) / n) * Math.PI * 2; b.beam([x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x + Math.cos(e) * r, y + Math.sin(e) * r, z], 0.06); }
}

/** Monuments of Paris. */
export const paris: Partial<Record<LandmarkId, ModelFn>> = { iron_tower: ironTower, star_arch: starArch, cathedral };
