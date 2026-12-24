import { Rand, type Prop } from "@b2b/plan";
import { darken, lighten, mix, type MeshBuilder, type P2, type V3 } from "../mesh";
import type { CityStyle } from "./types";

const BRICK = ["#bd6147", "#c56e4f", "#ae5640", "#cd7d5b", "#b9674c"], OCHRE = ["#e3b368", "#dca257", "#ebc684", "#e0a868"], CREAM = ["#f3e4c5", "#efdab2", "#f6ead1"], ROSE = ["#e2a383", "#dd9373"];
const TRIM = "#f3e7cf", SLATE = "#74849c", SLATES = ["#74849c", "#8090a6", "#6b7b93"], GOLD = "#deb04a", STONE = "#efe5d1", IRON = "#3a4148", BRONZE = "#6a9583", GREEN = "#3a8a60", RED = "#b04a3a";
const WATER = "#7fc6dc", FOAM = "#e8f7f9";

/** Slender slate spire with a ball and a needle, the roof of old Madrid. */
function chapitel(b: MeshBuilder, x: number, y: number, z: number, w: number, h: number): void {
  b.paint(SLATES[0]!, "slate").box(x, y, z, w * 1.12, h * 0.26, w * 1.12, { taper: 0.55, foot: 0 }).box(x, y + h * 0.26, z, w * 0.5, h * 0.14, w * 0.5, { foot: 0 }).hip(x, y + h * 0.4, z, w * 0.62, w * 0.62, h * 0.6, { over: 0 });
  b.paint(GOLD, "plain").glow(0.4).ball(x, y + h + 0.03, z, w * 0.07 + 0.015, 6, 4).box(x, y + h, z, 0.022, 0.26, 0.022, { foot: 0 });
}
/** Round corner lantern with a ribbed dome and a figure on top. */
function cupola(b: MeshBuilder, x: number, y: number, z: number, r: number, wall: string, roof: string, figure: "gold" | "bronze" | "needle", seg = 10): void {
  b.paint(wall, "win_arch").cyl(x, y, z, r, r * 1.15, { seg, floors: 1, bays: 8, cap: false });
  b.paint(TRIM, "plain").glow(0.18).cyl(x, y + r * 1.13, z, r * 1.16, r * 0.14, { seg });
  b.paint(roof, "slate").lathe(x, y + r * 1.27, z, [[r * 1.03, 0], [r * 0.93, r * 0.5], [r * 0.6, r * 0.95], [r * 0.2, r * 1.16]], seg, 6, 2);
  b.paint(TRIM, "plain").glow(0.4).cyl(x, y + r * 2.4, z, r * 0.2, r * 0.34, { seg: 7 });
  const t = y + r * 2.74;
  if (figure === "needle") { b.paint(GOLD, "plain").glow(0.4).cyl(x, t, z, r * 0.14, r * 0.9, { r2: 0.004, seg: 5, cap: false }); return; }
  b.paint(figure === "gold" ? GOLD : BRONZE, "plain").glow(figure === "gold" ? 0.5 : 0.12).lathe(x, t, z, [[r * 0.2, 0], [r * 0.1, r * 0.4], [r * 0.18, r * 0.7], [r * 0.06, r * 0.86], [r * 0.1, r * 0.98], [0.001, r * 1.12]], 6);
}
const rider = (b: MeshBuilder, y: number, s: number) => {
  b.push().move(0, y, 0).scale(s); b.paint(BRONZE, "plain").glow(0.1);
  b.beam([0, 0.36, -0.26], [0, 0.42, 0.18], 0.2, 0.22).beam([0, 0.46, 0.16], [0, 0.76, 0.32], 0.15, 0.1).beam([0, 0.78, 0.28], [0, 0.66, 0.47], 0.1, 0.08);
  for (const [x, z, y1, z1] of [[-0.07, -0.22, 0, -0.26], [0.07, -0.22, 0, -0.16], [-0.07, 0.14, 0, 0.18], [0.07, 0.16, 0.18, 0.36]] as const) b.beam([x, 0.34, z], [x, y1, z1], 0.06);
  b.beam([0, 0.4, -0.26], [0, 0.12, -0.4], 0.06, 0.04).lathe(0, 0.5, -0.04, [[0.12, 0], [0.13, 0.22], [0.05, 0.34], [0.08, 0.42], [0.001, 0.52]], 7).beam([0.1, 0.72, -0.02], [0.28, 0.62, 0.24], 0.05).pop();
};
const basin = (b: MeshBuilder, r: number, h = 0.16) => { const seg = r > 1 ? 28 : 14; b.paint(STONE, "plain").cyl(0, 0, 0, r, h, { seg }); b.paint(WATER, "plain").glow(0.16).cyl(0, h - 0.01, 0, r * 0.9, 0.02, { seg }); };
const arcs = (b: MeshBuilder, n: number, r0: number, r1: number, y0: number, h: number, w = 0.018) => {
  b.paint(FOAM, "plain").glow(0.4);
  for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2; b.tube([0, 0.35, 0.7, 1].map((t) => { const r = r0 + (r1 - r0) * t; return [Math.cos(a) * r, y0 + h * 4 * t * (1 - t), Math.sin(a) * r] as V3; }), w, 4); }
};

/** Four closed red wings with an arcade, slate roofs, corner spires and gates; a rider in the middle. */
function mainSquare(b: MeshBuilder): void {
  const W = 12.9, D = 12.3, t = 2.3, H = 1.66, red = "#b8523f";
  const wing = (x: number, z: number, w: number, d: number) => {
    b.paint("#e9d6b4", "arcade").glow(0.34).box(x, 0, z, w, 0.46, d, { floors: 1, bay: 0.46 });
    b.paint(red, "madrid_square").glow(0.14).box(x, 0.46, z, w, H - 0.46, d, { floors: 4, bay: 0.46, foot: 0, open: true });
    b.paint(TRIM, "plain").box(x, 0.44, z, w + 0.05, 0.05, d + 0.05, { foot: 0 }).box(x, H - 0.03, z, w + 0.1, 0.07, d + 0.1, { foot: 0 });
    b.paint(SLATE, "slate").hip(x, H + 0.04, z, w, d, 0.62, { over: 0.03 });
    // Dormers along the slopes you can see.
    const long = w > d, n = Math.round((long ? w : d) / 0.92);
    for (let i = 0; i < n; i++) {
      const o = ((i + 0.5) / n - 0.5) * ((long ? w : d) - 1.4);
      b.push().move(long ? x + o : x + w / 2 - 0.26, H + 0.15, long ? z + d / 2 - 0.26 : z - o); if (!long) b.turn(Math.PI / 2);
      b.paint(TRIM, "plain").box(0, 0, -0.06, 0.24, 0.2, 0.26, { foot: 0 }); b.paint("#ffdf9c", "plain").glow(0.8).box(0, 0.05, 0.075, 0.13, 0.12, 0.01, { foot: 0 }); b.paint(SLATE, "slate").gable(0, 0.2, -0.06, 0.24, 0.28, 0.12, { axis: "z", over: 0.03, wall: TRIM }).pop();
    }
  };
  wing(0, -D / 2 + t / 2, W, t); wing(0, D / 2 - t / 2, W, t); wing(-W / 2 + t / 2, 0, t, D - 2 * t); wing(W / 2 - t / 2, 0, t, D - 2 * t);
  // Painted house with twin spires at the back, seen across the court.
  const z = -D / 2 + t;
  b.paint("#e9b27c", "madrid_square").glow(0.1).box(0, 0.46, z + 0.03, 3, H + 0.02 - 0.46, 0.1, { floors: 4, bay: 0.46, foot: 0 });
  for (let i = 0; i < 4; i++) b.paint(["#4d7f9c", "#d8a63f", "#7a9c6a", "#c0563e"][i]!, "plain").glow(0.16).box(-1.15 + i * 0.77, 1.1, z + 0.085, 0.12, 0.42, 0.012, { foot: 0 });
  for (const s of [-1, 1]) { b.paint("#e6bd8c", "madrid_square").glow(0.1).box(s * 1.5, 0, z - 0.3, 0.8, 2.3, 0.8, { floors: 6, bay: 0.4 }); b.paint(TRIM, "plain").box(s * 1.5, 2.28, z - 0.3, 0.92, 0.07, 0.92, { foot: 0 }); chapitel(b, s * 1.5, 2.35, z - 0.3, 0.8, 1.55); }
  // Corner towers.
  for (const [x, q] of [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const) { const X = x * (W / 2 - 0.62), Z = q * (D / 2 - 0.62); b.paint(red, "madrid_square").box(X, 0.46, Z, 1.3, 1.62, 1.3, { floors: 5, bay: 0.44, foot: 0, open: true }); b.paint(TRIM, "plain").box(X, 2.06, Z, 1.42, 0.07, 1.42, { foot: 0 }); chapitel(b, X, 2.13, Z, 1.2, 1.6); }
  // Gates through the wings.
  const gate = (x: number, zz: number, r: number) => { b.push().move(x, 0, zz).turn(r); b.paint(STONE, "stone").glow(0.18).archway(0, 0, 0, 1.25, 1.24, 0.12, 0.74, 0.62, 8); b.paint("#5a4038", "plain").glow(0).box(0, 0, -0.03, 0.74, 1, 0.02, { foot: 0 }); b.paint("#ffd98f", "plain").glow(1).box(0, 0.9, 0.02, 0.08, 0.1, 0.08, { foot: 0 }); b.paint(TRIM, "plain").gable(0, 1.24, 0, 1.3, 0.16, 0.24, { axis: "z", over: 0.02, wall: TRIM }).pop(); };
  gate(0.9, D / 2 + 0.06, 0); gate(W / 2 + 0.06, 1, Math.PI / 2); gate(-W / 2 + t + 0.06, 1, Math.PI / 2);
  b.paint(STONE, "stone").cyl(0, 0, 0, 1, 0.08, { seg: 20 }).box(0, 0.08, 0, 0.62, 0.62, 1.05, { taper: 0.86 }); rider(b, 0.7, 1.05);
}

/** Goddess in a chariot drawn by two lions, in a wide round basin with arcs of water. */
function goddess(b: MeshBuilder): void {
  basin(b, 2.05, 0.2); b.paint("#bdb49f", "stone").lathe(0, 0.1, 0, [[0.95, 0], [0.8, 0.3], [0.62, 0.42]], 12); b.paint("#cfc6b1", "stone").box(0, 0.4, 0.05, 0.74, 0.12, 1.3, { foot: 0 });
  b.push().move(0, 0.5, 0).turn(Math.PI / 4); b.paint("#fbf4e4", "plain").glow(0.42);
  for (const s of [-1, 1]) {
    b.beam([s * 0.24, 0.2, 0.34], [s * 0.24, 0.24, 0.72], 0.17, 0.19).ball(s * 0.24, 0.36, 0.8, 0.16, 8, 5).ball(s * 0.24, 0.32, 0.95, 0.07, 6, 4);
    for (const z of [0.36, 0.7]) b.beam([s * 0.18, 0.18, z], [s * 0.17, 0, z + 0.05], 0.055).beam([s * 0.3, 0.18, z], [s * 0.31, 0, z - 0.02], 0.055);
    b.push().move(s * 0.36, 0.22, -0.3).tilt(0, Math.PI / 2).cyl(0, -0.03, 0, 0.23, 0.06, { seg: 12 }).pop();
  }
  b.box(0, 0.14, -0.26, 0.6, 0.3, 0.56, { taper: 1.12, foot: 0 }).box(0, 0.4, -0.5, 0.52, 0.44, 0.1, { foot: 0 }).lathe(0, 0.42, -0.24, [[0.27, 0], [0.22, 0.24], [0.13, 0.36], [0.17, 0.58], [0.06, 0.7], [0.1, 0.8], [0.09, 0.9], [0.001, 0.94]], 9).box(0, 1.33, -0.24, 0.16, 0.1, 0.16, { taper: 1.2, foot: 0 });
  b.pop(); arcs(b, 18, 1.92, 1, 0.2, 0.42); arcs(b, 6, 0.55, 1.3, 0.5, 0.2);
}

/** The white palace of the post: stepped wings, a bridge of glass, pinnacles and a crowned middle tower. */
function post(b: MeshBuilder): void {
  const c = "#f3ebdb", pin = (x: number, y: number, z: number, h: number, r = 0.09) => { b.paint(c, "plain").glow(0.26).cyl(x, y, z, r, h * 0.5, { seg: 6 }).cyl(x, y + h * 0.5, z, r * 1.2, h * 0.5, { r2: 0.002, seg: 6, cap: false }); };
  b.paint("#e2d8c3", "stone").box(0, 0, 0, 5.4, 0.1, 5.2, { foot: 0 });
  const part = (x: number, z: number, w: number, d: number, h: number, f: number) => { b.paint(c, "arcade").glow(0.12).box(x, 0.1, z, w, 0.46, d, { floors: 1, bay: 0.46 }); b.paint(c, "madrid_stone").glow(0.14).box(x, 0.56, z, w, h - 0.56, d, { floors: f, bay: 0.46, foot: 0, open: true }); b.paint(c, "plain").glow(0.2).box(x, h, z, w + 0.1, 0.07, d + 0.1, { foot: 0, top: { color: "#cdbfa6", layer: "paving" } }).parapet(x, h + 0.07, z, w, d, 0.12, 0.06); for (const s of [-1, 1]) for (const q of [-1, 1]) pin(x + (s * w) / 2, h + 0.07, z + (q * d) / 2, 0.7); };
  part(0, -0.5, 4.8, 3.2, 1.7, 3); part(-1.75, 0.8, 1.35, 3, 1.96, 4); part(1.75, 0.8, 1.35, 3, 1.96, 4); part(0, -0.6, 2, 2, 3, 7);
  for (const s of [-1, 1]) part(s * 1.5, -1.1, 0.95, 0.95, 3.1, 8);
  b.paint("#ffe0a0", "glass_warm").glow(0.6).box(0, 0.1, 1.16, 1.9, 0.9, 0.12, { floors: 2, bay: 0.4 }); b.paint(c, "plain").glow(0.3).box(0, 1, 1.18, 2.1, 0.09, 0.3, { foot: 0 });
  b.paint(c, "win_arch").glow(0.24).cyl(0, 3.1, -0.6, 0.72, 0.95, { seg: 8, floors: 2, bays: 8 }); b.paint(c, "plain").glow(0.3).cyl(0, 4.05, -0.6, 0.82, 0.08, { seg: 8 });
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * Math.PI * 2; pin(Math.cos(a) * 0.74, 4.1, -0.6 + Math.sin(a) * 0.74, 0.5, 0.06); }
  b.paint("#e6dcc6", "win_arch").glow(0.4).cyl(0, 4.12, -0.6, 0.4, 0.5, { seg: 8, floors: 1, bays: 8 }); b.paint("#d9cdb4", "plain").glow(0.2).lathe(0, 4.62, -0.6, [[0.46, 0], [0.36, 0.26], [0.1, 0.42], [0.05, 0.7], [0.001, 1.3]], 8);
  for (const [i, k] of ["#c94b3f", "#f0c24a", "#c94b3f"].entries()) b.paint(k, "plain").sway(0.4).box(0, 1.15 + i * 0.1 * (i === 2 ? 1.5 : 1), 1.36, 0.6, i === 1 ? 0.16 : 0.1, 0.012, { foot: 0 });
}

/** The famous corner: a rounded front with columns, a black dome with golden garlands and a winged figure. */
function corner(b: MeshBuilder): void {
  const c = "#f2e6cd", o: P2[] = [[-3.4, -0.95], [0.5, -0.95], ...Array.from({ length: 9 }, (_, i) => { const a = -Math.PI / 2 + (i / 8) * Math.PI; return [0.5 + Math.cos(a) * 0.95, Math.sin(a) * 0.95] as P2; }), [-3.4, 0.95]];
  const big = (k: number): P2[] => o.map(([x, z]) => [x + (x > 0.5 ? (x - 0.5) * k : 0), z * (1 + k)]);
  b.paint(darken(c, 0.05), "shopfront").prism(o, 0, 0.48, { floors: 1, bay: 0.5 }); b.paint(c, "madrid_stone").glow(0.1).prism(o, 0.48, 2.1, { floors: 5, bay: 0.46, foot: 0 });
  for (const y of [0.48, 1.44, 2.1]) b.paint(TRIM, "plain").glow(0.16).prism(big(0.1), y, y + 0.08, { foot: 0 });
  for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + ((i + 0.5) / 7) * Math.PI, x = 0.5 + Math.cos(a) * 1.02, z = Math.sin(a) * 1.02; b.paint(TRIM, "plain").glow(0.3).cyl(x, 1.52, z, 0.055, 0.58, { seg: 7, cap: false }); b.paint(GOLD, "plain").glow(0.4).ball(x, 2.24, z, 0.05, 5, 4); }
  b.paint(SLATE, "slate").box(-1.75, 2.18, 0, 3.1, 0.42, 1.8, { taper: 0.84, foot: 0 }); for (let i = 0; i < 4; i++) { b.paint(TRIM, "plain").box(-2.95 + i * 0.78, 2.24, 0.82, 0.24, 0.26, 0.16, { foot: 0 }); b.paint("#ffdf9c", "plain").glow(0.8).box(-2.95 + i * 0.78, 2.29, 0.905, 0.13, 0.15, 0.01, { foot: 0 }); }
  b.paint(c, "win_arch").glow(0.2).cyl(0.5, 2.18, 0, 0.78, 0.6, { seg: 16, floors: 1, bays: 10, cap: false }); b.paint(TRIM, "plain").glow(0.3).cyl(0.5, 2.76, 0, 0.88, 0.08, { seg: 16 });
  const R = 0.8, dome: P2[] = Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * 1.32; return [Math.cos(a) * R, Math.sin(a) * R * 1.05]; });
  b.paint("#434b57", "slate").lathe(0.5, 2.84, 0, dome, 18, 8, 3);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; b.paint(GOLD, "plain").glow(0.5).tube(dome.map(([r, y]) => [0.5 + Math.cos(a) * r * 1.01, 2.84 + y * 1.01, Math.sin(a) * r * 1.01] as V3), 0.026, 4); }
  b.paint(TRIM, "plain").glow(0.4).cyl(0.5, 3.64, 0, 0.23, 0.3, { seg: 9 });
  b.push().move(0.5, 3.94, 0).turn(Math.PI / 4); b.paint(GOLD, "plain").glow(0.6).lathe(0, 0, 0, [[0.18, 0], [0.09, 0.32], [0.14, 0.52], [0.05, 0.64], [0.08, 0.74], [0.001, 0.84]], 8).beam([0.06, 0.52, 0], [0.22, 0.84, 0.1], 0.045);
  for (const s of [-1, 1]) for (const f of [0, 1]) { const p: V3[] = [[s * 0.05, 0.4, -0.05], [s * 0.5, 0.82, -0.14], [s * 0.32, 0.34, -0.1]]; if (f) p.reverse(); b.tri(p[0]!, p[1]!, p[2]!); } b.pop();
}

/** Old station hall: brick ends, a great barrel of glass and iron, a clock tower at its side. */
function station(b: MeshBuilder): void {
  const W = 6.4, D = 6, R = W / 2, Y = 1.05, H = 2.1, n = 16, red = "#b4583f";
  const p = (i: number, z: number, k = 1): V3 => { const a = Math.PI - (i / n) * Math.PI; return [Math.cos(a) * R * k, Y + Math.sin(a) * H * k, z]; };
  b.paint(red, "arcade").box(0, 0, 0, W + 0.2, Y, D, { floors: 1, bay: 0.62 }); b.paint(TRIM, "plain").box(0, Y - 0.05, 0, W + 0.34, 0.08, D + 0.12, { foot: 0 });
  b.paint("#b7cfd2", "madrid_crystal").glow(0.18).surface([Array.from({ length: n + 1 }, (_, i) => p(n - i, -D / 2)), Array.from({ length: n + 1 }, (_, i) => p(n - i, D / 2))], 14, 7);
  for (let k = 0; k <= 6; k++) b.paint(k === 0 || k === 6 ? red : "#8d4a3c", "plain").tube(Array.from({ length: n + 1 }, (_, i) => p(i, -D / 2 + (k * D) / 6, 1.01)), k === 0 || k === 6 ? 0.11 : 0.04, 5);
  // Fan window in the front.
  const f = D / 2 - 0.04; for (let i = 0; i < n; i++) b.paint(i % 2 ? "#bfe0e2" : "#a9d0d6", "plain").glow(0.8).tri([0, Y, f], p(i + 1, f), p(i, f), [0, 0, 1, 0, 0.5, 1]).tri([0, Y, f], p(i, f), p(i + 1, f));
  for (let i = 1; i < 8; i++) { const q = p(i * 2, f + 0.03, 0.99); b.paint("#f1e6d0", "plain").beam([0, Y, f + 0.03], q, 0.045); } b.tube(Array.from({ length: n + 1 }, (_, i) => p(i, f + 0.03, 0.55)), 0.03, 4);
  b.paint(TRIM, "plain").cyl(0, Y + H - 0.02, f, 0.1, 0.5, { r2: 0.01, seg: 6 });
  for (const s of [-1, 1]) { b.paint(red, "madrid_brick").box(s * (R + 0.7), 0, 0.4, 1.3, 1.5, D - 0.9, { floors: 3, bay: 0.5 }); b.paint(TRIM, "plain").box(s * (R + 0.7), 1.48, 0.4, 1.42, 0.07, D - 0.8, { foot: 0 }); b.paint(SLATE, "slate").hip(s * (R + 0.7), 1.55, 0.4, 1.3, D - 0.9, 0.5); }
  b.paint(red, "madrid_brick").box(R + 0.75, 0, D / 2 - 0.1, 1.1, 3, 1.1, { floors: 7, bay: 0.55 }); b.paint(TRIM, "plain").box(R + 0.75, 3, D / 2 - 0.1, 1.24, 0.08, 1.24, { foot: 0 }); chapitel(b, R + 0.75, 3.08, D / 2 - 0.1, 1.05, 1.3);
  b.paint("#fff6dc", "plain").glow(1).push().move(R + 0.75, 2.6, D / 2 + 0.46).tilt(Math.PI / 2).cyl(0, 0, 0, 0.3, 0.02, { seg: 16 }).pop();
  for (const x of [-1.6, -0.55, 0.55, 1.6]) { b.paint("#5a4038", "plain").box(x, 0, D / 2 + 0.01, 0.6, 0.7, 0.03, { foot: 0 }); b.paint("#ffd98f", "plain").glow(0.9).box(x, 0.06, D / 2 + 0.03, 0.46, 0.56, 0.012, { foot: 0 }); }
  b.paint(IRON, "metal").box(0, 0.86, D / 2 + 0.3, 4.6, 0.05, 0.6, { foot: 0 });
}

/** One of the leaning pair: `seed` < 0.5 leans to the right, otherwise to the left. */
function leaning(b: MeshBuilder, p: Prop): void {
  const s = p.seed < 0.5 ? 1 : -1, w = 1.9, H = 5.4, k = 1.55, q = (x: number, y: number, z: number): V3 => [x + (s * k * y) / H - s * 0.5, y, z], h = w / 2, n = 17;
  b.paint("#d6cbb8", "stone").box(-s * 0.5, 0, 0, 2.5, 0.12, 2.5, { foot: 0 });
  b.paint("#c9d5da", "glass_dark").glow(0.1).quad(q(-h, 0.1, h), q(h, 0.1, h), q(h, H, h), q(-h, H, h), [0, 0, 4, n]).quad(q(h, 0.1, h), q(h, 0.1, -h), q(h, H, -h), q(h, H, h), [0, 0, 4, n]);
  b.paint("#c9d5da", "glass_dark").quad(q(-h, 0.1, -h), q(-h, 0.1, h), q(-h, H, h), q(-h, H, -h), [0, 0, 4, n]);
  b.paint("#5b6672", "metal").quad(q(-h, H, h), q(h, H, h), q(h, H, -h), q(-h, H, -h));
  const bar = (a: V3, e: V3, t = 0.1, c = "#c65a45") => b.paint(c, "plain").glow(0.22).beam(a, e, t);
  for (const x of [-h, h]) bar(q(x, 0.1, h), q(x, H, h)); bar(q(h, 0.1, -h), q(h, H, -h)); for (const y of [H, H * 0.5, 0.14]) { bar(q(-h, y, h), q(h, y, h)); bar(q(h, y, h), q(h, y, -h)); }
  bar(q(-h, H * 0.5, h + 0.01), q(h, H, h + 0.01), 0.07); bar(q(-h, 0.14, h + 0.01), q(h, H * 0.5, h + 0.01), 0.07); bar(q(h + 0.01, H * 0.5, h), q(h + 0.01, H, -h), 0.07); bar(q(h + 0.01, 0.14, h), q(h + 0.01, H * 0.5, -h), 0.07);
  b.paint("#ff6b57", "plain").glow(1).ball(q(0, H, 0)[0], H + 0.1, 0, 0.07, 6, 4);
}

/** The four tall towers, each its own shape. */
function four(b: MeshBuilder, p: Prop): void {
  const k = Math.floor(p.seed * 4), fl = 0.3; b.paint("#d9cfbd", "stone").box(0, 0, 0, 3.1, 0.12, 3.1, { foot: 0 }); b.paint("#f0e6d2", "shopfront").box(0, 0.12, 0, 2.7, 0.5, 2.7, { floors: 1, bay: 0.6 });
  const lamp = (y: number) => { b.paint("#ff6b57", "plain").glow(1).ball(0, y, 0, 0.08, 6, 4); };
  if (k === 0) { // frame of two pale legs with glass between and an open top
    const H = 8.1; b.paint("#bcd6de", "glass").box(0, 0.6, 0, 1.5, H - 1.7, 1.5, { floors: 20, bay: 0.5, foot: 0 }); for (const s of [-1, 1]) b.paint("#e6e2d6", "stone").glow(0.12).box(s * 0.94, 0.6, 0, 0.36, H, 1.7, { foot: 0 }); b.paint("#e6e2d6", "plain").glow(0.3).box(0, H + 0.35, 0, 2.24, 0.25, 1.7, { foot: 0 });
    b.paint("#8fa7b2", "glass_dark").box(0, H - 0.9, 0, 1.1, 0.5, 1.2, { floors: 1, bay: 0.4, foot: 0 }); lamp(H + 0.72);
  } else if (k === 1) { // crystal: a square that turns into an octagon
    const H = 9.4, r = 1.1, lo: V3[] = [], hi: V3[] = []; for (const [x, z] of [[1, 1], [1, -1], [-1, -1], [-1, 1]] as const) { for (const j of [0, 1]) { lo.push([x * r, 0.6, z * r]); const a = (x * z > 0) === (j === 0); hi.push(a ? [x * r * 0.42, H, z * r] : [x * r, H, z * r * 0.42]); } }
    for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, a = lo[i]!, e = lo[j]!, f = hi[j]!, g = hi[i]!; if (i % 2) b.paint("#cfe2e6", "glass").glow(0.05).quad(a, e, f, g, [0, 0, 4, 30]); else b.paint("#e3eff0", "glass").glow(0.14).tri(a, f, g, [1, 0, 2, 30, 0, 30]); }
    b.paint("#90a5af", "metal").flat(hi.map(([x, , z]) => [x, z] as P2), H); lamp(H + 0.1);
  } else if (k === 2) { // slim oval shaft in dark glass with a cut top
    const H = 9.8, o: P2[] = Array.from({ length: 20 }, (_, i) => { const a = -(i / 20) * Math.PI * 2; return [Math.cos(a) * 1.2, Math.sin(a) * 0.9]; });
    b.paint("#b9cdd6", "glass_dark").prism(o, 0.6, H - 0.7, { floors: 30, bay: 0.4, foot: 0 }); b.paint("#dce8ea", "glass").glow(0.35).prism(o.map(([x, z]) => [x * 0.86, z * 0.86]), H - 0.7, H, { floors: 2, bay: 0.4, foot: 0 }); b.paint("#eef0ea", "plain").glow(0.5).prism(o.map(([x, z]) => [x * 1.03, z * 1.03]), H - 0.74, H - 0.66, { foot: 0 }); b.box(0, H, 0, 0.05, 0.9, 0.05, { foot: 0 }); lamp(H + 0.95);
  } else { // three rounded bays, pale stone and glass, stepping back
    const H = 8.7; for (const [x, h] of [[-0.62, H - 0.8], [0, H], [0.62, H - 0.4]] as const) { b.paint("#e9dfcb", "bands").cyl(x, 0.6, 0.05, 0.68, h - 0.6, { seg: 14, floors: Math.round(h / fl), bays: 9 }); b.paint("#f2ead9", "plain").glow(0.4).cyl(x, h, 0.05, 0.71, 0.08, { seg: 14 }); } lamp(H + 0.16);
  }
}

/** White stadium: a ribbed oval bowl with stands around a green pitch, lit at night. */
function stadium(b: MeshBuilder): void {
  const n = 36, X = 4.3, Z = 3.9, ring = (k: number, y: number, e = 1): V3[] => Array.from({ length: n + 1 }, (_, i) => { const a = -(i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = (Math.abs(c) ** 4 + Math.abs(s) ** 4) ** -0.25; return [c * q * X * k * e, y, s * q * Z * k]; });
  b.paint("#d5dbdc", "shopfront").surface([ring(0.92, 0), ring(0.92, 0.42)], 44, 1);
  for (let i = 0; i < 5; i++) b.paint(i % 2 ? "#f0ede4" : "#d3d8d9", "plain").glow(i % 2 ? 0.1 : 0.34).surface([ring(0.93 + i * 0.012, 0.42 + i * 0.24), ring(0.942 + i * 0.012, 0.42 + (i + 1) * 0.24)]);
  b.paint("#f4f1e8", "metal").surface([ring(0.99, 1.62), ring(0.8, 1.78)], 60, 1); b.paint("#fff3cf", "plain").glow(0.9).surface([ring(0.8, 1.78), ring(0.79, 1.7)]);
  b.paint("#e8edf0", "plain").glow(0.3).surface([ring(0.86, 1.5), ring(0.68, 0.96)]); b.paint("#5b76a8", "plain").glow(0.3).surface([ring(0.68, 0.96), ring(0.52, 0.42)]); b.paint("#8a9ea8", "plain").surface([ring(0.52, 0.42), ring(0.52, 0.1)]);
  b.paint("#79b85c", "grass").glow(0.34).flat(ring(0.53, 0).slice(0, n).map(([x, , z]) => [x, z] as P2), 0.1); b.paint("#f6f4ea", "plain").glow(0.4).box(0, 0.105, 0, 0.04, 0.006, 3, { foot: 0 }).cyl(0, 0.104, 0, 0.36, 0.006, { seg: 16, capColor: "#8cc56c" });
  for (const s of [-1, 1]) b.box(s * 1.75, 0.105, 0, 0.04, 0.006, 3, { foot: 0 });
}

/** Egyptian temple: two stone gates and a small shrine in a long mirror of water. */
function temple(b: MeshBuilder): void {
  const c = "#dcb988"; b.paint("#d8c8aa", "paving").box(0, 0, 0, 5, 0.05, 7.4, { foot: 0 }); b.paint(STONE, "plain").box(0, 0.05, 0, 4, 0.12, 6.4, { foot: 0 }); b.paint("#5fa9bb", "plain").glow(0.2).box(0, 0.17, 0, 3.8, 0.012, 6.2, { foot: 0 }); b.paint("#d3bd98", "paving").box(0, 0.17, 0.3, 1.1, 0.06, 5.8, { foot: 0 }).box(0, 0.17, -1.7, 2.6, 0.08, 2.4, { foot: 0 });
  for (const z of [2.3, 0.9]) { b.paint(c, "stone").glow(0.42); for (const s of [-1, 1]) b.box(s * 0.52, 0.22, z, 0.44, 1.3, 0.46, { taper: 0.9, foot: 0 }); b.box(0, 1.34, z, 1.4, 0.3, 0.46, { foot: 0 }).box(0, 1.64, z, 1.6, 0.1, 0.6, { foot: 0 }); }
  b.paint(c, "stone").glow(0.42).box(0, 0.25, -1.8, 2.1, 1.35, 1.8, { taper: 0.93, foot: 0 }); b.box(0, 1.6, -1.8, 2.16, 0.12, 1.86, { foot: 0 }); b.paint("#6b4c36", "plain").box(0, 0.25, -0.9, 1.3, 1.05, 0.06, { foot: 0 }); for (const x of [-0.45, 0, 0.45]) b.paint(c, "plain").glow(0.55).cyl(x, 0.25, -0.86, 0.09, 1, { seg: 8, cap: false }).box(x, 1.18, -0.86, 0.26, 0.09, 0.2, { foot: 0 });
}

/** Curved colonnade by the lake with steps to the water and a rider on a tall pillar. */
function colonnade(b: MeshBuilder): void {
  const N = 22, q = (i: number, r: number): P2 => { const a = Math.PI + (i / N) * Math.PI; return [Math.cos(a) * r, 0.9 + Math.sin(a) * r * 0.62]; };
  const band = (r0: number, r1: number, y0: number, y1: number, g = 0.2) => { for (let i = 0; i < N; i++) b.paint(STONE, "plain").glow(g).prism([q(i, r0), q(i + 1, r0), q(i + 1, r1), q(i, r1)], y0, y1, { foot: 0 }); };
  b.paint("#e3d8c0", "paving").prism([...Array.from({ length: N + 1 }, (_, i) => q(i, 3.1)), [3.1, 1.5], [-3.1, 1.5]], 0, 0.1, { foot: 0 });
  for (let i = 0; i < 4; i++) b.paint(STONE, "plain").box(0, -0.3 + i * 0.1, 2.3 - i * 0.2, 4.2 - i * 0.2, 0.1, 0.5, { foot: 0 });
  band(2.3, 2.95, 0.1, 0.2); band(2.34, 2.92, 1.12, 1.3, 0.3); for (let i = 0; i <= N; i++) for (const r of [2.44, 2.82]) { const [x, z] = q(i, r); b.paint(STONE, "plain").glow(0.34).cyl(x, 0.2, z, 0.055, 0.92, { seg: 6, cap: false }); }
  b.paint(STONE, "stone").glow(0.16).box(0, 0.1, 0.4, 1.3, 0.4, 1.3, { taper: 0.9, foot: 0 }).box(0, 0.5, 0.4, 0.8, 1.5, 0.8, { taper: 0.84, foot: 0 }).box(0, 2, 0.4, 0.84, 0.1, 1, { foot: 0 }); b.push().move(0, 0, 0.4); rider(b, 2.1, 1.05); b.pop();
  for (const s of [-1, 1]) { b.paint(BRONZE, "plain").ball(s * 1.6, 0.26, 1.2, 0.17, 7, 5).ball(s * 1.6, 0.38, 1.36, 0.1, 6, 4); }
}

/** Madrid: brick red, ochre and cream, green awnings, blue-grey slate, clear high light. */
export const madrid: CityStyle = {
  looks: {
    old_town: { walls: [...OCHRE, ...OCHRE, ...ROSE, ...CREAM, "#c56e4f"], windows: ["madrid_brick", "win_balcony", "win_balcony", "madrid_awning"], ground: ["shopfront", "doors", "arcade"], roof: { hip: 5, gable: 3, terrace: 0.8, mansard: 1 } },
    shopping: { walls: [...CREAM, ...CREAM, "#ebc684", "#e2a383", "#cd7d5b"], windows: ["madrid_stone", "madrid_mirador", "madrid_mirador", "win_balcony"], ground: ["shopfront"], roof: { mansard: 4, flat: 2, hip: 1.4, terrace: 0.8 } },
    business: { walls: ["#efe3cd", "#d8a583", "#c97f60", "#e4d3b5"], windows: ["bands", "grid", "win_wide", "balcony_modern"], ground: ["shopfront", "arcade"], roof: { flat: 5, terrace: 2 } },
    university: { walls: [...BRICK, ...BRICK, "#efdab2", "#e3b368"], windows: ["madrid_brick", "madrid_brick", "madrid_awning", "win_brick"], ground: ["doors", "shopfront", "arcade"], roof: { mansard: 2, hip: 4, flat: 2, terrace: 0.8 } },
    residential: { walls: [...BRICK, ...BRICK, "#ebc684", "#f3e4c5"], windows: ["madrid_awning", "madrid_awning", "madrid_brick", "balcony_modern"], ground: ["shopfront", "doors", "doors"], roof: { flat: 5, terrace: 1.6, hip: 1.6 } },
  },
  roofs: [...SLATES, "#cc8a66", "#c47f5e", "#d2966f"],
  roofLayer: "slate",
  flats: ["#d7a988", "#cd9c7c", "#e0c6a4", "#d9b394"],
  towers: { layers: ["glass", "bands", "glass_dark", "glass_warm"], walls: ["#eadfca", "#dfe3e0", "#d9ae8e"], crowns: ["#e6ddcb", "#cbd6d8", "#d8b79a"] },
  trim: TRIM,
  accents: [GREEN, "#2f7452", GREEN, RED, "#d99c3a", "#385f8f"],
  ground: { asphalt: "#8b8886", paving: "#dccdb4", plaza: "#ead9ba", cobble: "#d8c2a0", lawn: "#a3bf67", grass: "#93b45a", forest: "#83a357", sand: "#e6d0a0", dirt: "#d3b385", dock: "#c2b39c", quay: "#dccbad", line: "#f6f0e2" },
  leaves: { tree: ["#64883c", "#b2c25c"], tree2: ["#48793f", "#8db254"], cypress: ["#375f42", "#648a58"], palm: ["#4d8a4a", "#a0c667"], pine: ["#3f6b43", "#7a9c57"], bush: ["#557f3e", "#9cba5c"] },
  water: { deep: "#4b8f96", shallow: "#8fc0b2" },
  sun: "#fff0d0",
  sky: "#c3dff2",
  touch: (b, lot, { w, d, h }, r) => {
    if (lot.form !== "row" && lot.form !== "block") return;
    const k = r.next();
    // Domed or spired corner buildings along the shopping streets, and some elsewhere.
    const grand = lot.district === "shopping" ? 0.8 : lot.district === "old_town" ? 0.3 : lot.district === "business" ? 0.12 : 0.16;
    if (lot.corner && k < grand && lot.face < 2) {
      const R = Math.min(0.46, w * 0.3), x = lot.face === 0 && r.chance(0.5) ? w / 2 - R : r.chance(0.5) ? -w / 2 + R : 0, z = d / 2 - R + 0.04;
      if (r.chance(lot.district === "old_town" ? 0.6 : 0.18)) { b.paint(lighten("#dca257", 0.25), "win_arch").box(x, h, z, R * 1.7, 0.42, R * 1.7, { floors: 1, bay: 0.4, foot: 0 }); b.paint(TRIM, "plain").box(x, h + 0.42, z, R * 1.95, 0.05, R * 1.95, { foot: 0 }); chapitel(b, x, h + 0.47, z, R * 1.6, 1.05); }
      else cupola(b, x, h, z, R, "#f1e3c6", r.pick([...SLATES, "#4a525e", "#7f8f86"]), r.pick(["gold", "bronze", "needle", "bronze"] as const));
      return;
    }
    // Green canvas over the balconies of the front.
    if (lot.face < 2 && lot.floors > 2 && k < 0.5 && lot.district !== "business") {
      const n = Math.max(1, Math.round(w / 0.62)); b.paint(r.chance(0.85) ? GREEN : "#d3a04a", "plain");
      for (let i = 0; i < n; i++) { const f = r.int(1, lot.floors - 1), x = -w / 2 + ((i + 0.5) * w) / n, y = 0.36 + f * 0.3 - 0.03, o = d / 2; b.quad([x - 0.16, y - 0.11, o + 0.17], [x + 0.16, y - 0.11, o + 0.17], [x + 0.14, y, o], [x - 0.14, y, o]); b.tri([x + 0.16, y - 0.11, o + 0.17], [x + 0.14, y - 0.11, o], [x + 0.14, y, o]); }
    }
  },
  props: {
    x_main_square: mainSquare, x_goddess: goddess, x_post: post, x_corner: corner, x_station: station, x_lean: leaning, x_four: four, x_stadium: stadium, x_temple: temple, x_colonnade: colonnade,
    // Plane tree: a broad light crown with a smaller one beside it.
    tree: (b, p) => {
      const s = p.s, c = madrid.leaves.tree, h = 0.64 * s, q = p.seed * 6.3;
      b.paint("#a08a6c", "plain").cyl(0, 0, 0, 0.042 * s, h * 0.72, { seg: 4, cap: false });
      const crown = (x: number, y: number, z: number, r: number, seg: number) => { const o: P2[] = [[0.02, -0.72 * r], [0.86 * r, -0.4 * r], [r, 0.1 * r], [0.66 * r, 0.62 * r], [0.001, 0.84 * r]]; b.paint(c[0], "leaf").sway(0.8).lathe(x, y, z, o.slice(0, 3), seg).paint(mix(c[0], c[1], 0.7), "leaf").sway(0.8).lathe(x, y, z, o.slice(2), seg); };
      crown(0, h, 0, 0.38 * s, 6); if (p.seed > 0.7) crown(Math.cos(q) * 0.2 * s, h - 0.1 * s, Math.sin(q) * 0.2 * s, 0.23 * s, 5);
    },
    x_jet: (b, p) => { b.scale(p.s); basin(b, 0.62, 0.14); arcs(b, 4, 0.08, 0.42, 0.16, 0.3, 0.02); b.paint(FOAM, "plain").glow(0.4).lathe(0, 0.14, 0, [[0.06, 0], [0.03, 0.4], [0.07, 0.56], [0.001, 0.7]], 6); },
    x_bed: (b, p) => { const c = [["#d9485a", "#f3c14b"], ["#f3c14b", "#fbf0dc"], ["#d9485a", "#f0a0a8"]][Math.floor(p.seed * 3)]!; for (let i = 0; i < 4; i++) { const a = i * 1.57 + p.seed * 6; b.paint(c[i % 2]!, "plain").dome(Math.cos(a) * 0.14 * p.s, 0.02, Math.sin(a) * 0.14 * p.s, 0.1 * p.s, 0.12 * p.s, 5, 2); } },
    x_row: (b, p) => { b.move(0, -0.36, 0); const c = ["#3d79a8", "#c4553f", "#f0e6d0"][Math.floor(p.seed * 3)]!; b.paint(c, "plain").prism([[-0.13, -0.32], [0.13, -0.32], [0.17, 0.1], [0, 0.42], [-0.17, 0.1]], 0, 0.12, { foot: 0, top: { color: "#b98a5e", layer: "plain" } }); b.paint("#f2d9b8", "plain").box(0, 0.1, -0.05, 0.08, 0.14, 0.07, { foot: 0 }); b.paint("#d9a27f", "plain").ball(0, 0.28, -0.05, 0.045, 5, 4); b.paint("#d8bd8e", "plain").beam([-0.4, 0.08, 0.05], [0.4, 0.08, 0.05], 0.022); },
    x_roses: (b) => { // round beds in rings, a pergola and a small fountain
      b.paint("#e6d5b0", "paving").cyl(0, 0, 0, 2.5, 0.04, { seg: 28 }); basin(b, 0.5, 0.16); arcs(b, 6, 0.08, 0.36, 0.16, 0.25);
      const cs = ["#d9485a", "#f1a3ad", "#fbeede", "#e8743f", "#f3c14b", "#c8385f"];
      for (const [r, n] of [[1.15, 5], [2, 9]] as const) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; b.paint("#6d9a4a", "leaf").cyl(x, 0.04, z, 0.36, 0.1, { seg: 9 }); for (let j = 0; j < 5; j++) b.paint(cs[(i + (r > 1.5 ? 2 : 0)) % 6]!, "plain").dome(x + Math.cos(j * 1.26) * 0.2, 0.13, z + Math.sin(j * 1.26) * 0.2, 0.1, 0.11, 5, 2); }
    },
    kiosk: (b) => { b.paint("#2f6f50", "shopfront").cyl(0, 0, 0, 0.27, 0.4, { seg: 8, floors: 1, bays: 4 }); b.paint("#2f6f50", "plain").cyl(0, 0.4, 0, 0.36, 0.05, { seg: 8 }).lathe(0, 0.45, 0, [[0.3, 0], [0.22, 0.12], [0.06, 0.2], [0.001, 0.36]], 8); b.paint("#ffe2a0", "plain").glow(0.8).cyl(0, 0.36, 0, 0.29, 0.04, { seg: 8, cap: false }); },
  },
  vehicles: [{ kind: "taxi", color: "#f6f1e6", weight: 4 }, { kind: "bus", color: "#2f6fae", weight: 2 }, { kind: "car", color: "#b04a3a", weight: 2 }, { kind: "car", color: "#8f969c", weight: 2 }, { kind: "car", color: "#efe7d6", weight: 2 }, { kind: "car", color: "#3a5f86", weight: 1 }, { kind: "van", color: "#f0e8d8", weight: 1 }],
};
