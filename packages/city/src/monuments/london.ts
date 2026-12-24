import type { LandmarkId } from "@b2b/plan";
import type { ModelFn } from "../models/types";
import { type MeshBuilder, type P2, type V3 } from "../mesh";
import { clockFace, curve, gothicGate, spire, turret } from "./shapes";

const HONEY = "#e6c78e", PALE = "#f4dfb2", LEAD = "#6f7f8c", GOLD = "#e8b74e", LAMP = "#ffe2a0";

/** The flag of the kingdom: a red cross with white edges on blue. */
export function jack(b: MeshBuilder, x: number, y: number, z: number, h: number, w: number): void {
  b.paint("#efe9dc", "plain").box(x, y, z, 0.03, h, 0.03, { foot: 0 }); const fh = w * 0.62, y0 = y + h - fh;
  const bar = (u0: number, v0: number, u1: number, v1: number, e: number, c: string) => { const p = (u: number, v: number, s: number): V3 => [x + u * w, y0 + v * fh - u * 0.04, z + u * 0.08 + s * e]; b.paint(c, "plain").glow(0.12).sway(0.4).quad(p(u0, v0, 1), p(u1, v0, 1), p(u1, v1, 1), p(u0, v1, 1)).quad(p(u1, v0, -1), p(u0, v0, -1), p(u0, v1, -1), p(u1, v1, -1)); };
  bar(0, 0, 1, 1, 0.002, "#2c4f8f"); bar(0, 0.32, 1, 0.68, 0.006, "#fbf4e8"); bar(0.38, 0, 0.62, 1, 0.006, "#fbf4e8"); bar(0, 0.41, 1, 0.59, 0.01, "#c8372f"); bar(0.44, 0, 0.56, 1, 0.01, "#c8372f");
}

/** Row of small pinnacles along x. */
function pins(b: MeshBuilder, x0: number, x1: number, y: number, z: number, step: number, h = 0.3): void {
  const n = Math.max(1, Math.round((x1 - x0) / step));
  for (let i = 0; i <= n; i++) b.box(x0 + ((x1 - x0) * i) / n, y, z, 0.075, h, 0.075, { taper: 0.1, foot: 0 });
}

/** Lawn with rounded ends that belongs to the ground around it, with paths along the walls. */
function lawn(b: MeshBuilder, w: number, d: number, color: string, path: string): void {
  const r = d / 2, half: P2[] = Array.from({ length: 13 }, (_, i) => { const a = -Math.PI / 2 + (i / 12) * Math.PI; return [w / 2 - r + Math.cos(a) * r, Math.sin(a) * r] as P2; });
  const o: P2[] = [...half, ...half.map(([x, z]) => [-x, -z] as P2)];
  b.paint(path, "paving").flat(o, 0.012); b.paint(color, "grass").flat(o.map(([x, z]) => [x * 0.965, z * 0.88] as P2), 0.02);
}

/** Clock tower and the long gothic parliament. The front looks at the river. */
const clockTower: ModelFn = (b, c) => {
  lawn(b, c.w, c.d, c.style.ground.lawn, c.style.ground.paving);
  const wing = (x: number, w: number, d: number, n: number, z = 0) => {
    const h = 0.42 * n;
    b.paint(HONEY, "london_gothic").glow(0.34).box(x, 0, z, w, h, d, { floors: n, bay: 0.5, foot: 0.08 });
    b.paint(PALE, "plain").glow(0.46).box(x, h, z, w + 0.06, 0.07, d + 0.06, { foot: 0 });
    b.paint(LEAD, "slate").gable(x, h + 0.07, z, w - 0.12, d - 0.14, 0.42, { axis: "x", over: 0, wall: HONEY });
    b.paint(PALE, "plain").glow(0.49); pins(b, x - w / 2 + 0.06, x + w / 2 - 0.06, h + 0.05, z + d / 2, 0.5); pins(b, x - w / 2 + 0.06, x + w / 2 - 0.06, h + 0.05, z - d / 2, 0.8);
  };
  // River terrace with lamps.
  b.paint("#e9dcc0", "paving").box(-0.55, 0, 1.12, 9, 0.1, 0.62); b.paint(PALE, "plain").box(-0.55, 0.1, 1.4, 9, 0.1, 0.05, { foot: 0 });
  for (let i = 0; i < 9; i++) { const x = -4.7 + i * 1.04; b.paint("#3a4350", "plain").box(x, 0.2, 1.4, 0.03, 0.22, 0.03, { foot: 0 }); b.paint(LAMP, "plain").glow(1).box(x, 0.42, 1.4, 0.075, 0.085, 0.075, { foot: 0 }); }
  wing(-0.5, 7.4, 1.2, 3, 0.15); wing(-0.5, 5.4, 0.9, 3, -0.95);
  for (const x of [-2.9, -0.5, 1.9]) { // pavilions that step forward
    b.paint(HONEY, "london_gothic").glow(0.36).box(x, 0, 0.3, 0.96, 1.68, 1.3, { floors: 4, bay: 0.48 }); b.paint(PALE, "plain").glow(0.49).box(x, 1.68, 0.3, 1.02, 0.07, 1.36, { foot: 0 });
    b.paint(LEAD, "slate").hip(x, 1.75, 0.3, 0.9, 1.2, 0.62, { over: 0 }); for (const q of [-0.48, 0.48]) turret(b, x + q, 0.95, 0, 1.9, 0.09, HONEY, LEAD, 0.4);
  }
  // Slim lantern in the middle.
  b.push().move(-0.5, 0, -0.55); b.paint(HONEY, "london_gothic").glow(0.44).cyl(0, 1.3, 0, 0.42, 1.3, { seg: 8, floors: 2, bays: 8 }); for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * Math.PI * 2; b.paint(PALE, "plain").glow(0.54).box(Math.cos(a) * 0.4, 2.5, Math.sin(a) * 0.4, 0.07, 0.42, 0.07, { taper: 0.1, foot: 0 }); }
  b.paint(LEAD, "slate").cyl(0, 2.6, 0, 0.36, 1.35, { r2: 0.01, seg: 8, cap: false }); b.paint(GOLD, "plain").glow(0.5).box(0, 3.9, 0, 0.035, 0.24, 0.035, { foot: 0 }); b.pop();
  // Great square tower at the far end, with the flag.
  b.push().move(-4.72, 0, 0); b.paint(HONEY, "london_gothic").glow(0.38).box(0, 0, 0, 1.44, 4.1, 1.44, { floors: 6, bay: 0.72, foot: 0.06 });
  b.paint("#5a4a3c", "plain").box(-0.725, 0, 0, 0.012, 0.75, 0.55, { foot: 0 }); b.paint(LAMP, "plain").glow(0.8).box(0, 0, 0.722, 0.5, 0.72, 0.012, { foot: 0 });
  for (const y of [1.36, 2.72, 4.06]) b.paint(PALE, "plain").glow(0.49).box(0, y, 0, 1.52, 0.09, 1.52, { foot: 0 });
  for (const x of [-0.72, 0.72]) for (const z of [-0.72, 0.72]) turret(b, x, z, 0, 4.5, 0.17, HONEY, LEAD, 0.55, "stone", GOLD);
  b.paint(PALE, "plain").glow(0.49); pins(b, -0.5, 0.5, 4.12, 0.7, 0.33, 0.26); b.paint(LEAD, "slate").hip(0, 4.13, 0, 1.1, 1.1, 0.4, { over: 0 }); jack(b, 0, 4.4, 0, 1.3, 0.62); b.pop();
  // The clock tower.
  b.push().move(4.55, 0, 0.1);
  b.paint(PALE, "stone").glow(0.34).box(0, 0, 0, 1.5, 0.2, 1.5).box(0, 0.2, 0, 1.36, 0.16, 1.36);
  b.paint(HONEY, "london_gothic").glow(0.4).box(0, 0.36, 0, 1.12, 4.7, 1.12, { floors: 8, bay: 0.56, foot: 0.05 });
  for (const x of [-0.56, 0.56]) for (const z of [-0.56, 0.56]) b.paint(PALE, "plain").glow(0.44).box(x, 0.3, z, 0.17, 5, 0.17, { foot: 0 });
  for (const y of [1.5, 2.7, 3.9]) b.paint(PALE, "plain").glow(0.46).box(0, y, 0, 1.24, 0.07, 1.24, { foot: 0 });
  b.paint(PALE, "plain").glow(0.54).box(0, 5, 0, 1.42, 0.12, 1.42, { foot: 0 }); b.paint(HONEY, "stone").glow(0.49).box(0, 5.12, 0, 1.36, 1.28, 1.36, { foot: 0 });
  for (let k = 0; k < 4; k++) { b.push().turn((k * Math.PI) / 2); b.paint(GOLD, "plain").glow(0.4).box(0, 5.17, 0.685, 1.12, 1.16, 0.02, { foot: 0 }); b.paint("#f0e2bd", "plain").glow(0.35).box(0, 5.2, 0.69, 1.05, 1.1, 0.025, { foot: 0 }); clockFace(b, 0, 5.75, 0.7, 0.46, GOLD, "#26406b"); b.pop(); }
  for (const x of [-0.68, 0.68]) for (const z of [-0.68, 0.68]) { b.paint(PALE, "plain").glow(0.49).box(x, 5, z, 0.16, 1.6, 0.16, { foot: 0 }); spire(b, x, 6.6, z, 0.17, 0.42, LEAD, "plain", GOLD); }
  b.paint(PALE, "plain").glow(0.59).box(0, 6.4, 0, 1.52, 0.1, 1.52, { foot: 0 });
  // Belfry with light behind its arches, then the steep roof in two steps.
  b.paint("#ffd98c", "plain").glow(1).box(0, 6.5, 0, 0.98, 0.52, 0.98, { foot: 0 }); b.paint(PALE, "plain").glow(0.59); for (let i = 0; i < 6; i++) { const q = -0.53 + i * 0.212; b.box(q, 6.5, 0.53, 0.07, 0.52, 0.07, { foot: 0 }).box(q, 6.5, -0.53, 0.07, 0.52, 0.07, { foot: 0 }).box(0.53, 6.5, q, 0.07, 0.52, 0.07, { foot: 0 }).box(-0.53, 6.5, q, 0.07, 0.52, 0.07, { foot: 0 }); }
  b.box(0, 7, 0, 1.24, 0.08, 1.24, { foot: 0 }); b.paint(LEAD, "slate").glow(0.12).box(0, 7.08, 0, 1.14, 0.72, 1.14, { taper: 0.56, foot: 0 });
  for (let k = 0; k < 4; k++) { b.push().turn((k * Math.PI) / 2); for (const x of [-0.26, 0.04, 0.34]) { b.paint(GOLD, "plain").glow(0.6).box(x - 0.04, 7.2, 0.5, 0.13, 0.2, 0.1, { foot: 0 }); } b.pop(); }
  b.paint(LAMP, "plain").glow(1).box(0, 7.8, 0, 0.5, 0.26, 0.5, { foot: 0 }); b.paint(GOLD, "plain").glow(0.5); for (const x of [-0.27, 0.27]) for (const z of [-0.27, 0.27]) b.box(x, 7.78, z, 0.07, 0.32, 0.07, { foot: 0 }); b.box(0, 8.06, 0, 0.68, 0.06, 0.68, { foot: 0 });
  spire(b, 0, 8.12, 0, 0.62, 1.3, LEAD, "slate", GOLD); b.paint(GOLD, "plain").glow(0.6).ball(0, 9.55, 0, 0.07, 6, 4).box(0, 9.6, 0, 0.022, 0.3, 0.022, { foot: 0 }); b.pop();
  // Trees at both ends of the lawn.
  for (const [x, z, s] of [[3.1, 1.25, 0.8], [3.15, -1.2, 0.9], [2.6, -1.45, 0.7], [-3.6, -1.35, 0.8], [5.35, 0.95, 0.6], [5.4, -0.8, 0.65]] as const) { b.paint("#8a6446", "plain").cyl(x, 0, z, 0.04, 0.4 * s, { seg: 5, cap: false }); b.paint("#76a957", "leaf").sway(0.6).ball(x, 0.62 * s, z, 0.32 * s, 8, 5); }
};

const SKY = "#7fb6d6", MILK = "#f6f3e8", GREY = "#dccfb4", ROOF = "#66798a";

/** Bascule bridge: two gothic towers, high walkways, blue and white chains. The road under it is an ordinary bridge along x. */
const towerBridge: ModelFn = (b) => {
  const A = 2.95, E = 6.1, Y = 0.4;
  for (const s of [-1, 1]) {
    // Pier with pointed ends.
    b.push().move(s * A, 0, 0);
    const pier = (e: number): P2[] => [[-0.86 - e, -1.35], [0, -2.02 - e], [0.86 + e, -1.35], [0.86 + e, 1.35], [0, 2.02 + e], [-0.86 - e, 1.35]];
    b.paint("#cdbfa5", "stone").prism(pier(0.06), -0.6, 0.02); b.paint(GREY, "stone").prism(pier(0), 0.02, 0.3, { foot: 0 });
    b.paint(LAMP, "plain").glow(1); for (const z of [-1.7, 1.7]) b.box(0, 0.3, z, 0.1, 0.12, 0.1, { foot: 0 });
    // Tower: the road runs through a wide arch.
    b.turn(Math.PI / 2); b.push().move(0, 0.25, 0).paint(GREY, "stone").glow(0.36); gothicGate(b, 2.6, 1.85, 1.24, [0], 1.72, 0.85, 1.55); b.pop();
    b.paint(MILK, "plain").glow(0.46).box(0, 2.08, 0, 2.7, 0.09, 1.34, { foot: 0 });
    b.paint("#e3d5b4", "london_gothic").glow(0.4).box(0, 2.17, 0, 2.3, 2.2, 1.14, { floors: 4, bay: 0.58, foot: 0.04 });
    for (const y of [3.2, 4.33]) b.paint(MILK, "plain").glow(0.49).box(0, y, 0, 2.4, 0.09, 1.24, { foot: 0 });
    for (const q of [-1, 1]) b.push().move(0, 4.42, q * 0.52).paint(GREY, "stone").glow(0.44).box(0, 0, 0, 0.8, 0.42, 0.14, { foot: 0 }).paint(LAMP, "plain").glow(1).box(0, 0.08, q * 0.072, 0.26, 0.3, 0.01, { foot: 0 }).paint(MILK, "plain").glow(0.44).gable(0, 0.42, 0, 0.8, 0.14, 0.42, { axis: "z", over: 0, wall: MILK }).pop();
    b.paint(ROOF, "slate").glow(0.08).hip(0, 4.42, 0, 2, 0.96, 1.45, { over: 0, ridge: 0.45 }); b.paint(GOLD, "plain").glow(0.6); for (const x of [-0.27, 0, 0.27]) b.box(x, 5.84, 0, 0.035, x ? 0.26 : 0.46, 0.035, { foot: 0 });
    for (const x of [-1.16, 1.16]) for (const z of [-0.56, 0.56]) { turret(b, x, z, 0.2, 4.75, 0.2, "#ead9b6", ROOF, 0.95, "stone", GOLD); b.paint(LAMP, "plain").glow(0.9).box(x, 4.4, z + 0.19, 0.06, 0.2, 0.02, { foot: 0 }).box(x + 0.19, 4.4, z, 0.02, 0.2, 0.06, { foot: 0 }); }
    b.pop();
    // Small gate towers on the banks.
    b.push().move(s * E, 0, 0).turn(Math.PI / 2); b.push().move(0, 0.05, 0).paint(GREY, "stone").glow(0.36); gothicGate(b, 2.36, 1.72, 0.62, [0], 1.64, 0.9, 1.45); b.pop();
    b.paint(MILK, "plain").glow(0.46).box(0, 1.77, 0, 2.46, 0.08, 0.72, { foot: 0 }); b.paint(ROOF, "slate").hip(0, 1.85, 0, 2.1, 0.56, 0.5, { over: 0 }); for (const x of [-1.1, 1.1]) turret(b, x, 0, 0, 2.02, 0.19, "#ead9b6", ROOF, 0.5, "stone", GOLD); b.pop();
  }
  // Two walkways high above the water, with a cross lattice and a row of lamps.
  for (const z of [-0.62, 0.62]) {
    const w = 2 * A - 1.1;
    b.paint(SKY, "plain").glow(0.3).box(0, 3.34, z, w, 0.1, 0.34, { foot: 0 }); b.paint(MILK, "plain").glow(0.59).box(0, 3.8, z, w, 0.09, 0.38, { foot: 0 }); b.paint("#bfe0ee", "plain").glow(0.8).box(0, 3.44, z, w, 0.36, 0.2, { foot: 0 });
    b.paint(SKY, "plain").glow(0.3); for (let i = 0; i < 10; i++) { const x0 = -w / 2 + (w * i) / 10, x1 = x0 + w / 10; b.beam([x0, 3.44, z + 0.16], [x1, 3.8, z + 0.16], 0.035).beam([x0, 3.8, z + 0.16], [x1, 3.44, z + 0.16], 0.035); }
  }
  // Chains: deep blue-white bands that hang from the towers to the gates.
  const lo = (x: number) => { const t = (x - A - 0.5) / (E - A - 0.7); return 0.72 + 2.2 * (1 - t) ** 2 + 0.55 * t * t; };
  for (const s of [-1, 1]) for (const z of [-0.98, 0.98]) {
    const N = 11, X = (i: number) => A + 0.5 + ((E - A - 0.7) * i) / N, thick = (i: number) => 0.1 + 0.3 * Math.sin((Math.PI * i) / N);
    b.paint(SKY, "plain").glow(0.4).tube(curve(N, (t) => { const x = A + 0.5 + (E - A - 0.7) * t; return [s * x, lo(x), z] as V3; }), 0.055, 5);
    b.paint(MILK, "plain").glow(0.6).tube(curve(N, (t) => { const i = t * N, x = X(i); return [s * x, lo(x) + thick(i), z] as V3; }), 0.045, 5);
    for (let i = 0; i < N; i++) { b.paint(SKY, "plain").glow(0.3).beam([s * X(i), lo(X(i)) + (i % 2 ? thick(i) : 0), z], [s * X(i + 1), lo(X(i + 1)) + (i % 2 ? 0 : thick(i + 1)), z], 0.035); if (i) b.paint(MILK, "plain").glow(0.44).beam([s * X(i), lo(X(i)), z], [s * X(i), Y, z], 0.024); if (i % 2) b.paint(LAMP, "plain").glow(1).box(s * X(i), lo(X(i)) + thick(i) + 0.03, z, 0.05, 0.05, 0.05, { foot: 0 }); }
  }
  // Blue railings and the seam where the road opens.
  for (const z of [-0.93, 0.93]) { b.paint(SKY, "plain").glow(0.2); for (const [x0, x1] of [[-A + 0.65, A - 0.65], [A + 0.65, E - 0.35], [-E + 0.35, -A - 0.65]] as const) { b.box((x0 + x1) / 2, Y - 0.16, z, x1 - x0, 0.2, 0.06, { foot: 0 }); b.paint(MILK, "plain").glow(0.49).box((x0 + x1) / 2, Y + 0.17, z, x1 - x0, 0.04, 0.07, { foot: 0 }); b.paint(SKY, "plain").glow(0.2); for (let x = x0 + 0.1; x < x1; x += 0.3) b.box(x, Y + 0.04, z, 0.035, 0.14, 0.04, { foot: 0 }); } }
  // Curved ribs under the opening half.
  for (const z of [-0.86, 0.86]) for (const s of [-1, 1]) b.paint(SKY, "plain").glow(0.25).tube(curve(8, (t) => [s * (A - 0.8) * (1 - t), 0.02 + 0.26 * Math.sin((t * Math.PI) / 2), z] as V3), 0.05, 5);
};

/** Slim observation wheel that leans over the river (towards −z); its legs stand on the bank. */
const riverWheel: ModelFn = (b, c) => {
  const R = 3.3, H = 4.05, Z = -0.75, WHITE = "#f4f6f4", STEEL = "#dfe8ec", N = 40;
  // Rounded landing stage and a small round pavilion.
  const oval = (w: number, d: number): P2[] => Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return [Math.cos(a) * w, Math.sin(a) * d] as P2; });
  b.push().move(0, 0, 0.75).paint(c.style.ground.plaza, "paving").prism(oval(2.9, 1.15), 0, 0.06, { foot: 0 }); b.paint("#7fae5c", "leaf"); for (const s of [-1, 1]) b.box(s * 2.1, 0.06, 0.35, 0.8, 0.12, 0.2, { foot: 0 }); b.pop();
  b.paint("#c9bda6", "wood").box(0, 0.04, Z - 0.1, 3.6, 0.08, 0.9); b.paint(STEEL, "plain"); for (const z of [Z - 0.52, Z + 0.32]) b.box(0, 0.12, z, 3.6, 0.13, 0.025, { foot: 0 });
  for (const x of [-1.6, -0.6, 0.6, 1.6]) b.paint("#8f9aa2", "plain").box(x, -0.6, Z - 0.35, 0.14, 0.64, 0.14, { foot: 0 });
  b.push().move(1.75, 0.06, 1.1); b.paint("#cfe6ee", "glass").glow(0.5).cyl(0, 0, 0, 0.4, 0.34, { seg: 14, bays: 8, floors: 1 }); b.paint(WHITE, "plain").glow(0.3).cyl(0, 0.34, 0, 0.5, 0.06, { seg: 14 }); b.pop();
  // Legs lean from the bank to the hub; cables hold them back.
  b.paint(WHITE, "plain").glow(0.3); for (const s of [-1, 1]) b.beam([s * 1.55, 0.05, 1.2], [s * 0.12, H, Z + 0.32], 0.22, 0.15);
  b.paint(WHITE, "plain").glow(0.3).beam([0, H, Z - 0.42], [0, H, Z + 0.62], 0.24); b.paint("#5fc4e8", "plain").glow(1); b.push().move(0, H, Z + 0.64).tilt(Math.PI / 2).cyl(0, 0, 0, 0.2, 0.05, { seg: 14 }).pop();
  b.paint(STEEL, "plain").glow(0.15); for (const s of [-1, 1]) b.beam([0, H, Z + 0.5], [s * 0.55, 0.06, 1.7], 0.035);
  // Rim: two rings with lattice between them.
  const P = (i: number, r: number, z: number): V3 => { const a = (i / N) * Math.PI * 2; return [Math.sin(a) * r, H + Math.cos(a) * r, z]; };
  b.paint(WHITE, "plain").glow(0.75); for (const [r, z, t] of [[R, Z - 0.12, 0.04], [R, Z + 0.12, 0.04], [R - 0.24, Z, 0.034]] as const) b.tube(Array.from({ length: N + 1 }, (_, i) => P(i, r, z)), t, 5);
  b.paint("#a9d7ea", "plain").glow(0.55); for (let i = 0; i < N; i++) { b.beam(P(i, R, Z + 0.12), P(i + 0.5, R - 0.24, Z), 0.02).beam(P(i + 0.5, R - 0.24, Z), P(i + 1, R, Z + 0.12), 0.02).beam(P(i, R, Z - 0.12), P(i, R, Z + 0.12), 0.02); }
  // Thin spokes.
  b.paint("#cfdde2", "plain").glow(0.12); for (let i = 0; i < 32; i++) b.beam([0, H, Z + (i % 2 ? 0.3 : -0.3)], P((i * N) / 32, R - 0.24, Z), 0.013);
  // Egg shaped capsules on the outside.
  for (let i = 0; i < 24; i++) {
    const [x, y] = P((i * N) / 24, R + 0.17, Z); b.push().move(x, y, Z).tilt(Math.PI / 2);
    b.paint("#bfe3ef", "plain").glow(0.8).lathe(0, 0, 0, [[0.001, -0.2], [0.09, -0.15], [0.115, 0], [0.09, 0.15], [0.001, 0.2]], 8); b.paint(WHITE, "plain").glow(0.3).cyl(0, -0.03, 0, 0.122, 0.06, { seg: 8, cap: false }); b.pop();
  }
};

/** Monuments of London. */
export const london: Partial<Record<LandmarkId, ModelFn>> = { clock_tower: clockTower, tower_bridge: towerBridge, river_wheel: riverWheel };
