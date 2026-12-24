import type { LandmarkId } from "@b2b/plan";
import { type MeshBuilder, type P2, type V3 } from "../mesh";
import type { ModelFn } from "../models/types";
import { CORAL, SUN, TEAL, WARM, WHITE, fanPalm, slope } from "../styles/los_angeles_things";
import { curve, disc, flag } from "./shapes";

const CREAM = "#f8ecd4", COPPER = "#6fae98", COPPER2 = "#8cc4ab", STONE = "#efe0c2", WOOD = "#d3ad7c";
const ring = (r: number, n: number, turn = 0): P2[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + turn; return [Math.cos(a) * r, Math.sin(a) * r]; });

/** Copper dome with ribs, a dark slit for the telescope and a small knob. */
function copperDome(b: MeshBuilder, x: number, y: number, z: number, r: number, slit: boolean): void {
  b.paint(WHITE, "plain").glow(0.17).cyl(x, y, z, r * 1.06, r * 0.1, { seg: 26 }); b.paint(COPPER, "metal").glow(0.14).dome(x, y + r * 0.1, z, r, r * 0.96, 26, 7);
  b.paint(COPPER2, "plain").glow(0.17); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + 0.13; b.tube(curve(6, (t) => { const q = (t * Math.PI) / 2.1; return [x + Math.cos(a) * Math.cos(q) * r * 1.004, y + r * 0.1 + Math.sin(q) * r * 0.965, z + Math.sin(a) * Math.cos(q) * r * 1.004]; }), r * 0.018, 4); }
  if (slit) b.paint("#35525a", "plain").glow(0.90).tube(curve(6, (t) => { const q = 0.25 + t * 1.0; return [x + Math.cos(0.8) * Math.cos(q) * r, y + r * 0.1 + Math.sin(q) * r * 0.97, z + Math.sin(0.8) * Math.cos(q) * r]; }), r * 0.07, 5);
  b.paint(WHITE, "plain").glow(0.70).cyl(x, y + r * 1.04, z, r * 0.1, r * 0.14, { seg: 8 });
}

/** White observatory with three copper domes on a terrace above the city; the hill belongs to it. */
const observatory: ModelFn = (b) => {
  const R = 4.55, H = 2.9, S = 0.62, TOP = 1.62, r0 = 2.95, n = 30, ks = [1, 0.9, 0.8, 0.71];
  const at = (a: number, k: number): V3 => { const p = slope(R, H, S, a, k), y = Math.min(TOP - 0.05, Math.max(0, ((1 - k) / 0.29) ** 0.9 * 1.12)); return [p[0], k === 1 ? -0.05 : y, p[2]]; };
  b.paint("#ffffff", "grass").surface(ks.map((k) => Array.from({ length: n + 1 }, (_, i) => at((-i / n) * Math.PI * 2, k))), 18, 3, ["#a9b46c", "#b2b46c", "#c2b970", "#bdb56c"]);
  b.paint("#ffffff", "grass").surface([Array.from({ length: n + 1 }, (_, i) => at((-i / n) * Math.PI * 2, 0.71)), Array.from({ length: n + 1 }, (_, i) => { const a = (-i / n) * Math.PI * 2; return [Math.cos(a) * r0 * 0.98, 1.1, Math.sin(a) * r0 * 0.98] as V3; })], 18, 1, ["#bdb56c", "#a7b066"]);
  // The road up, bushes, a few pines.
  b.paint("#e4dac8", "plain").tube(curve(26, (t) => { const p = at(-0.75 + t * 3.0, 0.95 - 0.2 * t + 0.02 * Math.sin(t * 12)); return [p[0], p[1] - 0.01, p[2]]; }), 0.09, 4);
  for (let i = 0; i < 40; i++) { const q = Math.abs(Math.sin(i * 12.99) * 43758.5) % 1, a = -1 + (i / 40) * 3.6, p = at(a, 0.76 + q * 0.17), s = 0.12 + q * 0.12; b.soft(p[0], p[1], p[2]).paint(q > 0.5 ? "#7d9550" : "#94a65a", "leaf").sway(0.3).lathe(p[0], p[1], p[2], [[s * 0.8, -s * 0.4], [s, s * 0.2], [s * 0.6, s * 0.7], [0.002, s * 0.9]], 6).soft(); }
  for (const a of [-0.7, -0.35, 2.0, 2.3]) { const p = at(a, 0.8); b.paint("#416e4a", "leaf").sway(0.4).lathe(p[0], p[1], p[2], [[0.06, 0], [0.17, 0.35], [0.02, 1.15]], 7); }
  // Terrace on tall arches.
  b.paint(CREAM, "arcade").glow(0.19).cyl(0, 1.0, 0, r0, TOP - 1.0, { seg: 40, floors: 1, bays: 34, capColor: "#eee0c2" }); b.paint(WHITE, "plain").glow(0.15).cyl(0, TOP, 0, r0 + 0.06, 0.05, { seg: 40, capColor: "#efe2c6" });
  b.paint(WHITE, "plain").glow(0.10); for (const [x, z] of ring(r0 - 0.02, 44)) if (x + z > -2.6) b.box(x, TOP + 0.05, z, 0.05, 0.14, 0.05, { foot: 0 }); b.tube([...ring(r0 - 0.02, 40), ring(r0 - 0.02, 40)[0]!].map(([x, z]) => [x, TOP + 0.21, z] as V3), 0.032, 4);
  b.push().move(0, TOP + 0.05, 0);
  // Lawn with paths and the white obelisk.
  b.paint("#a9cb70", "grass").prism(ring(1, 26).map(([x, z]) => [x * 1.45, 1.52 + z * 0.92] as P2), 0, 0.03); b.paint("#f1e4c8", "plain").box(0, 0.03, 1.5, 0.34, 0.01, 1.84, { foot: 0 }).box(0, 0.03, 1.5, 2.86, 0.01, 0.26, { foot: 0 }).cyl(0, 0.03, 1.5, 0.42, 0.015, { seg: 18 });
  b.paint(WHITE, "plain").glow(0.23).cyl(0, 0.04, 1.5, 0.26, 0.07, { seg: 6 }).cyl(0, 0.11, 1.5, 0.15, 0.78, { r2: 0.05, seg: 6 }); b.paint(SUN, "plain").glow(0.90).ball(0, 0.95, 1.5, 0.075, 8, 5);
  // Middle: a tall block with a stepped front, a big dome on a drum.
  const wall = (x: number, z: number, w: number, h: number, d: number, y = 0) => { b.paint(CREAM, "stucco").glow(0.11).box(x, y, z, w, h, d, { top: { color: "#e9dcc0", layer: "gravel" } }); b.paint(WHITE, "plain").glow(0.17).box(x, y + h - 0.02, z, w + 0.07, 0.07, d + 0.07, { foot: 0, top: { color: "#e9dcc0", layer: "gravel" } }); b.paint("#e4d3ae", "plain").glow(0.13).box(x, y + h * 0.78, z, w + 0.03, 0.035, d + 0.03, { foot: 0 }); };
  wall(0, -0.8, 2.3, 0.82, 1.7); wall(0, -0.75, 1.7, 1.02, 1.5);
  for (const x of [-0.93, -0.62, 0.62, 0.93]) b.paint("#5b7a84", "plain").glow(1).box(x, 0.2, 0.06, 0.13, 0.42, 0.02, { foot: 0 });
  b.paint(CREAM, "plain").glow(0.17).box(0, 0, 0.12, 0.92, 1.14, 0.26, { foot: 0 }); b.paint(WHITE, "plain").glow(0.21).box(0, 1.14, 0.12, 1.0, 0.07, 0.32, { foot: 0 }); b.paint("#b07a4a", "plain").glow(0.17).box(0, 0, 0.26, 0.34, 0.6, 0.03, { foot: 0 }); b.paint(WARM, "plain").glow(1).box(0, 0.62, 0.26, 0.4, 0.2, 0.02, { foot: 0 }); for (const x of [-0.32, 0.32]) b.paint(WHITE, "plain").glow(0.21).box(x, 0, 0.27, 0.07, 1.05, 0.05, { foot: 0 });
  for (let i = 0; i < 3; i++) b.paint("#f3e7cd", "plain").box(0, 0, 0.36 + i * 0.1, 1.0, 0.1 - i * 0.03, 0.1, { foot: 0 });
  b.paint(CREAM, "los_angeles_deco").glow(0.13).cyl(0, 1.02, -0.75, 0.88, 0.34, { seg: 28, floors: 1, bays: 14, cap: false }); copperDome(b, 0, 1.36, -0.75, 0.9, false);
  // Wings with a small rotunda at each end.
  for (const s of [-1, 1]) { wall(s * 1.6, -0.95, 1.1, 0.6, 0.85); for (const x of [1.32, 1.56, 1.8]) b.paint("#5b7a84", "plain").glow(1).box(s * x, 0.16, -0.52, 0.12, 0.28, 0.02, { foot: 0 }); b.paint(CREAM, "stucco").glow(0.13).cyl(s * 2.16, 0, -0.62, 0.5, 0.72, { seg: 20, cap: false }); b.paint("#5b7a84", "plain").glow(1); for (const a of [0.35, 0.95, 1.55, 2.15, 2.75]) b.push().move(s * 2.16 + Math.cos(a) * 0.5, 0.2, -0.62 + Math.sin(a) * 0.5).turn(Math.PI / 2 - a).box(0, 0, 0, 0.1, 0.3, 0.02, { foot: 0 }).pop(); copperDome(b, s * 2.16, 0.72, -0.62, 0.52, true); }
  b.paint(WARM, "plain").glow(1); for (const [x, z] of ring(r0 + 0.05, 34)) if (x + z > -2) b.box(x, -0.62, z, 0.09, 0.05, 0.09, { foot: 0 }); for (const s of [-1, 1]) for (const x of [0.75, 1.3, 1.75]) b.box(s * x, 0.02, -0.4 + (x < 1 ? 0.55 : 0), 0.14, 0.05, 0.06, { foot: 0 });
  // Lamps and visitors along the parapet.
  for (const a of [0.15, 0.55, 1.0, 1.57, 2.14, 2.6, 3.0]) { const x = Math.cos(a) * 2.62, z = Math.sin(a) * 2.62; b.paint("#6b6a6c", "plain").box(x, 0, z, 0.03, 0.42, 0.03, { foot: 0 }); b.paint(WARM, "plain").glow(1).ball(x, 0.46, z, 0.055, 6, 4); }
  for (let i = 0; i < 12; i++) { const a = 0.3 + i * 0.22, r = 2.2 + (i % 3) * 0.16; b.paint([CORAL, TEAL, SUN, WHITE][i % 4]!, "plain").box(Math.cos(a) * r, 0, Math.sin(a) * r, 0.055, 0.11, 0.05, { foot: 0 }).paint("#c08d6c", "plain").box(Math.cos(a) * r, 0.11, Math.sin(a) * r, 0.04, 0.045, 0.04, { foot: 0 }); }
  b.pop();
};

/** Wooden pier with a big wheel, a coaster around it, booths and a restaurant at the end. */
const pierWheel: ModelFn = (b) => {
  const Y = 0.42, W = 3.0, Z0 = -6.4, Z1 = 6.4;
  const deck: P2[] = [[-1.15, Z0], [1.15, Z0], [1.15, -4.6], [W, -4.1], [W, 5.2], [2.1, Z1], [-2.1, Z1], [-W, 5.2], [-W, -4.1], [-1.15, -4.6]];
  b.paint("#8c7256", "plain"); for (let z = -4; z < 6.3; z += 0.85) for (const x of [-2.8, -1.4, 0, 1.4, 2.8]) if (x > 2 || z > 5.2 || z + 0.85 > 6.3) b.cyl(Math.abs(z) > 5.3 ? x * 0.72 : x, -0.35, z, 0.075, Y + 0.33, { seg: 5, cap: false }); for (let x = -2.6; x < 2.7; x += 0.75) b.cyl(x * 0.8, -0.35, 6.25, 0.075, Y + 0.33, { seg: 5, cap: false });
  b.paint(WOOD, "wood").glow(0.05).prism(deck, Y - 0.02, Y + 0.08, { top: { color: "#dcb98a", layer: "wood" } }); b.paint("#a5835c", "plain").prism(deck.map(([x, z]) => [x * 0.985, z * 0.992] as P2), Y - 0.12, Y - 0.02);
  const y = Y + 0.08; b.paint(WHITE, "plain").glow(0.2); for (let i = 1; i < deck.length; i++) { const [ax, az] = deck[i]!, [bx, bz] = deck[(i + 1) % deck.length]!, l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 0.5)); b.beam([ax, y + 0.17, az], [bx, y + 0.17, bz], 0.035); for (let k = 0; k < n; k++) b.box(ax + ((bx - ax) * k) / n, y, az + ((bz - az) * k) / n, 0.03, 0.17, 0.03, { foot: 0 }); }
  // Lamps with a string of lights between them.
  for (const x of [-2.8, 2.8]) for (let z = -3.7; z < 5.2; z += 1.75) { b.paint("#5c8f92", "plain").box(x, y, z, 0.035, 0.7, 0.035, { foot: 0 }); b.paint("#fff0c4", "plain").glow(1).ball(x, y + 0.74, z, 0.07, 6, 4); if (z + 1.75 < 5.2) for (let k = 1; k < 5; k++) b.paint("#ffe3a0", "plain").glow(1).box(x, y + 0.68 - Math.sin((k / 5) * Math.PI) * 0.16, z + k * 0.35, 0.03, 0.03, 0.03, { foot: 0 }); }
  // Entrance arch over the bridge to the beach.
  b.push().move(0, y, -5.6); b.paint(TEAL, "plain").glow(0.35); for (const x of [-1, 1]) b.box(x, 0, 0, 0.12, 1.0, 0.12, { foot: 0 }); b.tube(curve(12, (t) => [-1 + 2 * t, 1.0 + Math.sin(t * Math.PI) * 0.42, 0]), 0.07, 5); b.paint(CORAL, "plain").glow(0.85).box(0, 1.0, 0, 1.6, 0.2, 0.08, { foot: 0 }); b.paint(SUN, "plain").glow(1); disc(b, 0, 1.36, 0.02, 0.16, 0.08, 14); b.pop();
  // The wheel stands crosswise, so that it is seen from the front.
  const R = 2.15, C = y + 2.75, N = 20, cols = [CORAL, SUN, TEAL, "#e4688c", "#8a70b4"];
  b.push().move(0.25, 0, -1.7).turn(Math.PI / 4); const P = (i: number, r: number, z: number): V3 => { const a = (i / N) * Math.PI * 2; return [Math.cos(a) * r, C + Math.sin(a) * r, z]; };
  for (const z of [-0.17, 0.17]) {
    b.paint("#fff6e2", "plain").glow(0.75).tube(Array.from({ length: N * 2 + 1 }, (_, i) => P(i / 2, R, z)), 0.042, 5); b.paint(CORAL, "plain").glow(0.8).tube(Array.from({ length: N * 2 + 1 }, (_, i) => P(i / 2, R * 0.62, z)), 0.03, 4);
    for (let i = 0; i < N; i++) b.paint(cols[i % 5]!, "plain").glow(0.75).beam([0, C, z], P(i, R, z), 0.032);
    b.paint("#fdf3e0", "plain").glow(0.35); for (const s of [-1, 1]) b.beam([s * 1.15, y, z * 3.4], [0, C, z * 1.2], 0.1); b.beam([-0.58, y + 1.38, z * 2.3], [0.58, y + 1.38, z * 2.3], 0.05);
  }
  for (let i = 0; i < N; i += 2) { const p = P(i + 0.5, R, 0); b.paint(cols[(i / 2) % 5]!, "plain").glow(0.45).box(p[0], p[1] - 0.27, 0, 0.26, 0.17, 0.27, { foot: 0 }); b.paint(cols[(i / 2 + 2) % 5]!, "stripes").glow(0.4).cyl(p[0], p[1] - 0.02, 0, 0.19, 0.09, { r2: 0.02, seg: 8 }); b.paint(WHITE, "plain").box(p[0], p[1] - 0.12, 0, 0.02, 0.12, 0.02, { foot: 0 }); }
  b.paint(SUN, "plain").glow(1); disc(b, 0, C, 0.22, 0.3, 0.06, 20); b.paint("#fffaf0", "plain").glow(1); disc(b, 0, C, 0.28, 0.17, 0.04, 14); b.paint("#fbe6c0", "plain").box(0, y, 0, 1.9, 0.14, 0.95, { foot: 0 }); b.pop();
  // Little coaster: a red track with hills on white trestles.
  const T = 48, track = (i: number): V3 => { const a = (i / T) * Math.PI * 2; return [Math.cos(a) * 2.35 + 0.05, y + 0.78 + 0.5 * Math.sin(a * 2 + 0.7) + 0.24 * Math.sin(a * 3 + 2), 2.3 + Math.sin(a) * 1.75]; }, loop = Array.from({ length: T + 1 }, (_, i) => track(i));
  for (const o of [-0.075, 0.075]) b.paint(CORAL, "plain").glow(0.55).tube(loop.map(([x, h, z], i) => { const a = (i / T) * Math.PI * 2; return [x + Math.cos(a) * o, h, z + Math.sin(a) * o] as V3; }), 0.03, 4);
  b.paint(WHITE, "plain").glow(0.2); for (let i = 0; i < T; i += 2) { const p = track(i), a = (i / T) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); b.beam([p[0] + c * 0.18, y, p[2] + s * 0.18], [p[0], p[1] - 0.03, p[2]], 0.03).beam([p[0] - c * 0.18, y, p[2] - s * 0.18], [p[0], p[1] - 0.03, p[2]], 0.03); const q = track(i + 2); if (i % 4 === 0) b.beam([p[0], y + 0.05, p[2]], [q[0], q[1] - 0.06, q[2]], 0.02); }
  for (let i = 0; i < 4; i++) { const p = track(9.5 + i * 1.05), q = track(10.2 + i * 1.05); b.push().move(p[0], p[1] + 0.02, p[2]).turn(Math.atan2(q[0] - p[0], q[2] - p[2])).paint(i ? TEAL : SUN, "plain").glow(0.3).box(0, 0, 0, 0.17, 0.12, 0.27, { foot: 0 }).paint("#c08d6c", "plain").box(0, 0.12, 0, 0.1, 0.06, 0.06, { foot: 0 }).pop(); }
  // Booths, a merry-go-round inside the track, the long hall and the restaurant at the end.
  const booth = (x: number, z: number, c: string, t = 0) => { b.push().move(x, y, z).turn(t); b.paint(WHITE, "los_angeles_shop").glow(0.2).box(0, 0, 0, 0.56, 0.34, 0.44, { floors: 1, bay: 0.56 }); b.paint(c, "stripes").glow(0.25).hip(0, 0.34, 0, 0.56, 0.44, 0.26, { over: 0.08 }); b.pop(); };
  booth(2.3, -3.4, CORAL); booth(2.35, -2.4, SUN); booth(2.35, -0.6, TEAL, 0); booth(-2.35, -0.9, "#e4688c", 0.1); booth(-1.5, -0.35, SUN);
  b.paint("#f8d9b4", "arcade").glow(0.15).box(-2.0, y, -2.75, 1.5, 0.5, 2.2, { floors: 1, bay: 0.4 }); b.paint("#5fb0b4", "metal").gable(-2.0, y + 0.5, -2.75, 1.5, 2.2, 0.38, { axis: "z", over: 0.07, wall: "#f8d9b4" }); for (const z of [-3.6, -1.9]) { b.paint(CREAM, "plain").glow(0.3).cyl(-1.35, y, z, 0.2, 0.92, { seg: 8, cap: false }); b.paint(CORAL, "plain").glow(0.4).cyl(-1.35, y + 0.92, z, 0.26, 0.36, { r2: 0.01, seg: 8 }); }
  b.push().move(0.05, y, 2.3); b.paint("#f8e3bd", "plain").glow(0.4).cyl(0, 0, 0, 0.85, 0.08, { seg: 18 }); b.paint(SUN, "plain").glow(0.8).cyl(0, 0.08, 0, 0.13, 0.55, { seg: 8, cap: false }); for (const [i, [x, z]] of ring(0.62, 8).entries()) { b.paint(SUN, "plain").glow(0.6).box(x, 0.08, z, 0.02, 0.5, 0.02, { foot: 0 }); b.paint(cols[i % 5]!, "plain").glow(0.3).box(x, 0.2, z, 0.09, 0.12, 0.2, { foot: 0 }); } b.paint(CORAL, "stripes").glow(0.4).lathe(0, 0.55, 0, [[0.92, 0], [0.9, 0.06], [0.35, 0.3], [0.02, 0.55]], 16, 8, 1); b.paint(SUN, "plain").glow(1).ball(0, 1.12, 0, 0.06, 6, 4); b.pop();
  b.push().move(0, y, 5.25); b.paint("#fbeacb", "los_angeles_modern").glow(0.35).box(0, 0, 0, 2.6, 0.42, 1.05, { floors: 1, bay: 0.42 }); b.paint(TEAL, "metal").glow(0.1).hip(0, 0.42, 0, 2.6, 1.05, 0.36, { over: 0.12 }); b.paint(CREAM, "los_angeles_deco").glow(0.3).cyl(0, 0.4, 0, 0.36, 0.5, { seg: 10, floors: 1, bays: 5, cap: false }); b.paint(CORAL, "metal").glow(0.2).cyl(0, 0.9, 0, 0.44, 0.34, { r2: 0.01, seg: 10 }); flag(b, 0, 1.15, 0, 0.55, 0.36, [CORAL, WHITE, TEAL]); b.pop();
  for (let i = 0; i < 26; i++) { const q = Math.abs(Math.sin(i * 7.13) * 951.7) % 1, z = -5 + (i / 26) * 9.6, x = i % 2 ? 1.75 + q * 0.3 : -0.6 + q * 0.6; if (z > 0 && Math.abs(x) < 1) continue; b.paint(cols[i % 5]!, "plain").box(x, y, z, 0.06, 0.12, 0.05, { foot: 0 }).paint(q > 0.5 ? "#c08d6c" : "#8f5f45", "plain").box(x, y + 0.12, z, 0.045, 0.05, 0.045, { foot: 0 }); }
};

/** White city hall: broad wings, a tall ribbed tower, an open colonnade and a stepped pyramid with a beacon. */
const cityHall: ModelFn = (b) => {
  const block = (x: number, y: number, z: number, w: number, h: number, d: number, f: number) => { b.paint(STONE, "win_classic").glow(0.04).box(x, y, z, w, h, d, { floors: f, bay: 0.34, top: { color: "#e6d9bd", layer: "gravel" } }); b.paint(WHITE, "plain").glow(0.15).box(x, y + h - 0.02, z, w + 0.09, 0.08, d + 0.09, { foot: 0, top: { color: "#e6d9bd", layer: "gravel" } }); };
  b.paint("#f3e6ca", "paving").prism([[-3.35, -2.3], [3.35, -2.3], [3.35, 1.5], [2.5, 2.35], [-2.5, 2.35], [-3.35, 1.5]], 0, 0.08);
  block(0, 0.08, -0.65, 6, 0.95, 2.9, 3); block(0, 1.03, -0.7, 4.3, 0.66, 2.3, 2); for (const s of [-1, 1]) block(s * 2.45, 0.08, -0.45, 1.0, 1.35, 3.0, 4);
  // Portico with columns and wide steps.
  b.paint(WHITE, "plain").glow(0.13).box(0, 0.08, 1.05, 2.5, 0.14, 0.6, { foot: 0 }); for (let i = 0; i < 7; i++) b.paint(WHITE, "plain").glow(0.19).cyl(-1.08 + i * 0.36, 0.22, 1.2, 0.07, 0.82, { seg: 9, cap: false }); b.paint(WARM, "plain").glow(1).box(0, 0.22, 0.81, 2.0, 0.6, 0.02, { foot: 0 }); b.paint(WHITE, "plain").glow(0.15).box(0, 1.04, 1.05, 2.6, 0.16, 0.62, { foot: 0 }); b.paint(STONE, "plain").glow(0.10).gable(0, 1.2, 1.05, 2.6, 0.62, 0.28, { axis: "z", over: 0.03, wall: WHITE }); for (let i = 0; i < 4; i++) b.paint("#f7ecd4", "plain").box(0, 0.08, 1.42 + i * 0.12, 2.4, 0.13 - i * 0.03, 0.12, { foot: 0 });
  // Tower with deep ribs between the windows.
  const T0 = 1.69, T1 = 5.75, w = 1.72; b.paint(STONE, "win_classic").glow(0.02).box(0, T0, -0.75, w, T1 - T0, w, { floors: 14, bay: 0.286, foot: 0 }); b.paint("#fbf1dc", "plain").glow(0.18); for (let i = 0; i <= 6; i++) { const o = -w / 2 + (i * w) / 6; b.box(o, T0, -0.75 + w / 2, 0.085, T1 - T0 + 0.05, 0.09, { foot: 0 }).box(w / 2, T0, -0.75 + o, 0.09, T1 - T0 + 0.05, 0.085, { foot: 0 }); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.paint("#fbf1dc", "plain").glow(0.15).box(x * (w / 2 - 0.04), T0, -0.75 + z * (w / 2 - 0.04), 0.26, T1 - T0 - 0.35, 0.26, { foot: 0 });
  b.push().move(0, T1, -0.75); b.paint(WHITE, "plain").glow(0.21).box(0, 0, 0, w + 0.14, 0.1, w + 0.14, { foot: 0 }); b.paint(WARM, "plain").glow(1).box(0, 0.1, 0, 0.98, 0.72, 0.98, { foot: 0 }); b.paint(WHITE, "plain").glow(0.23); for (let i = 0; i < 6; i++) { const o = -0.68 + i * 0.272; for (const s of [-1, 1]) b.cyl(o, 0.1, s * 0.68, 0.055, 0.72, { seg: 7, cap: false }).cyl(s * 0.68, 0.1, o, 0.055, 0.72, { seg: 7, cap: false }); } b.box(0, 0.82, 0, 1.56, 0.14, 1.56, { foot: 0 });
  for (let i = 0; i < 9; i++) b.paint(i % 2 ? "#fbf1dc" : "#efe0c0", "plain").glow(0.26).box(0, 0.96 + i * 0.125, 0, 1.36 - i * 0.135, 0.13, 1.36 - i * 0.135, { foot: 0 }); b.paint(SUN, "plain").glow(1).cyl(0, 2.08, 0, 0.09, 0.2, { seg: 8 }); b.paint("#fff3cc", "plain").glow(1).ball(0, 2.36, 0, 0.1, 8, 6); b.pop();
  b.paint(WARM, "plain").glow(1); for (const o of [-0.62, 0, 0.62]) b.box(o, 1.77, 0.32, 0.16, 0.05, 0.08, { foot: 0 }).box(1.07, 1.77, -0.75 + o, 0.08, 0.05, 0.16, { foot: 0 }); for (let i = 0; i < 8; i++) b.box(-2.1 + i * 0.6, 1.12, 0.6, 0.12, 0.05, 0.06, { foot: 0 });
  // Forecourt: two pools of light, flags, palms.
  for (const s of [-1, 1]) { b.paint("#b4cf7a", "grass").box(s * 2.15, 0.08, 1.75, 1.3, 0.04, 0.7, { foot: 0 }); b.paint("#5ccbd4", "plain").glow(0.21).box(s * 2.15, 0.12, 1.8, 0.75, 0.012, 0.3, { foot: 0 }); fanPalm(b, s * 1.62, 0.1, 1.75, 0.62, 0.3 + s * 0.2); fanPalm(b, s * 2.75, 0.1, 1.6, 0.66, 0.5 + s * 0.25); flag(b, s * 1.38, 0.08, 2.0, 1.1, 0.4, [s > 0 ? CORAL : TEAL, WHITE, SUN]); }
};

/** Monuments of Los Angeles: observatory, pier_wheel, city_hall. */
export const los_angeles: Partial<Record<LandmarkId, ModelFn>> = { observatory, pier_wheel: pierWheel, city_hall: cityHall };
