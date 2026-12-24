import type { LandmarkId } from "@b2b/plan";
import { lighten, type MeshBuilder, type V3 } from "../mesh";
import type { ModelFn } from "../models/types";
import { DARK, GOLDEN, RED, WHITE, curved, lantern, noble, torii } from "../styles/osaka";
import { disc, octo } from "./shapes";

const COPPER = "#4c8b78", GRANITE = "#c2b295";

/** Pointed gable that sits on a sloping roof, facing +z. */
function dormer(b: MeshBuilder, x: number, y: number, z: number, w: number, d: number, h: number): void {
  b.paint(COPPER, "osaka_kawara").glow(0.2).gable(x, y, z - d / 2, w, d, h, { axis: "z", over: 0.09, wall: WHITE });
  b.paint(GOLDEN, "plain").glow(0.55); for (const s of [-1, 1]) b.beam([x + s * (w / 2 + 0.07), y - 0.05, z + 0.1], [x, y + h + 0.03, z + 0.1], 0.05); b.box(x, y + h * 0.3, z + 0.04, w * 0.16, h * 0.28, 0.04, { foot: 0 }).box(x, y + h, z + 0.08, 0.08, 0.16, 0.08, { foot: 0 });
}
/** White wall with dark shutters (or the dark and gold top floor) on the two sides one can see. */
function storey(b: MeshBuilder, y: number, w: number, d: number, h: number, dark = false): void {
  b.paint(dark ? "#33404a" : WHITE, "plain").glow(dark ? 0.1 : 0.48).box(0, y, 0, w, h, d, { foot: 0.06 });
  const row = (len: number, z: number) => {
    const n = Math.round(len / 0.62);
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * len;
      if (dark) { b.paint(GOLDEN, "plain").glow(0.7).box(x, y + h * 0.12, z + 0.012, 0.3, h * 0.2, 0.03, { foot: 0 }); b.paint("#ffe09a", "plain").glow(1).box(x, y + h * 0.42, z + 0.01, 0.34, h * 0.34, 0.02, { foot: 0 }); }
      else { b.paint("#4a5259", "plain").box(x, y + h * 0.3, z, 0.24, h * 0.36, 0.04, { foot: 0 }); b.paint("#ffdd94", "plain").glow(1).box(x, y + h * 0.36, z + 0.012, 0.07, h * 0.24, 0.03, { foot: 0 }); }
    }
  };
  row(w, d / 2); b.push().turn(Math.PI / 2); row(d, w / 2); b.pop();
  b.paint(dark ? GOLDEN : DARK, "plain").glow(dark ? 0.6 : 0).box(0, y, 0, w + 0.05, 0.07, d + 0.05, { foot: 0 });
}
/** The castle: a sloping stone base, green roofs with gables, white walls, a dark and gold top floor, golden fish. */
const castle: ModelFn = (b) => {
  // Inner court: eight-sided stone terrace with a low wall, pines and cherry trees.
  const court = (r: number): [number, number][] => { const k = r - 1.7; return [[-k, -r], [k, -r], [r, -k], [r, k], [k, r], [-k, r], [-r, k], [-r, -k]]; };
  b.paint(GRANITE, "stone").glow(0.16).prism(court(5.7), -0.1, 0.35, { foot: 0.2, top: { color: "#d9cfb9", layer: "gravel" } });
  const c = court(5.5);
  for (let i = 0; i < 8; i++) {
    const [ax, az] = c[i]!, [ex, ez] = c[(i + 1) % 8]!, parts = i === 4 ? [[0, 0.38], [0.62, 1]] as const : [[0, 1]] as const;
    for (const [s, e] of parts) { const x0 = ax + (ex - ax) * s, x1 = ax + (ex - ax) * e, z0 = az + (ez - az) * s, z1 = az + (ez - az) * e, L = Math.hypot(x1 - x0, z1 - z0); b.push().move((x0 + x1) / 2, 0.35, (z0 + z1) / 2).turn(Math.atan2(x1 - x0, z1 - z0)); b.paint(WHITE, "plain").glow(0.15).box(0, 0, 0, 0.18, 0.34, L); b.paint("#6d7f92", "osaka_kawara").gable(0, 0.34, 0, 0.2, L, 0.12, { axis: "z", over: 0.09 }); b.pop(); }
  }
  for (const s of [-1, 1]) { b.push().move(s * 1.55, 0.35, 5.35); b.paint(WHITE, "plain").glow(0.2).box(0, 0, 0, 1, 0.7, 0.95); noble(b, 0, 0.72, 0, 1, 0.95, 0.62, COPPER, { over: 0.2 }); b.pop(); }
  for (const [x, z, k] of [[-4.5, 2.6, 0], [-4.6, 0.6, 1], [-3.4, 4.4, 1], [3.5, 4.3, 0], [4.5, 2.9, 1], [4.6, 0.6, 0], [4.6, -1.6, 0], [4.4, -3.4, 1], [-4.5, -2.4, 0]] as const) { b.paint("#7a5a48", "plain").box(x, 0.35, z, 0.08, 0.5, 0.08, { foot: 0 }); const t: [string, string] = k ? ["#4f8250", "#76a55c"] : ["#ef9fba", "#ffd9e3"]; b.paint(t[0], "leaf").glow(0.3).sway(0.6).ball(x + 0.16, 0.95, z + 0.1, 0.36, 7, 5); b.paint(t[1], "leaf").glow(0.3).sway(0.6).ball(x - 0.06, 1.18, z, 0.42, 8, 5); }
  // Stone base with a curve, and stairs.
  let y = 0.35; const base = [[3.55, 0], [3.2, 0.55], [2.96, 1.2], [2.86, 1.8]] as const;
  for (let i = 0; i < 3; i++) { const [a, p] = base[i]!, [e, q] = base[i + 1]!; b.paint(i % 2 ? lighten(GRANITE, 0.06) : GRANITE, "stone").glow([0.42, 0.3, 0.24][i]!).box(0, y + p, 0, a * 2, q - p, a * 1.86, { taper: e / a, foot: i ? 0 : 0.2 }); }
  for (let i = 0; i < 9; i++) b.paint("#d8cfbd", "plain").glow(0.25).box(0, y, 4.75 - i * 0.2, 1.3, 0.16 + i * 0.16, 0.22, { foot: 0 }); b.paint(DARK, "plain").box(0, y + 1.25, 2.72, 0.9, 0.7, 0.3, { foot: 0 });
  y += 1.8;
  const L = [[5.3, 4.9, 0.95], [4.5, 4.1, 0.85], [3.6, 3.2, 0.8], [2.8, 2.4, 0.7]] as const;
  L.forEach(([w, d, h], i) => {
    storey(b, y, w, d, h); y += h; const [nw, nd] = L[i + 1] ?? [2.15, 1.8];
    curved(b, 0, y + 0.02, 0, w, d, 0.52, { over: 0.42, rx: nw / 2, rz: nd / 2, lift: 0.24, color: COPPER, rim: GOLDEN, n: 8, glow: 0.2 });
    if (i === 0) for (const s of [-1, 1]) dormer(b, s * 1.35, y + 0.02, d / 2 + 0.2, 1.4, 1, 0.75); else if (i === 1) dormer(b, 0, y + 0.02, d / 2 + 0.22, 2, 1.1, 1); else if (i === 2) dormer(b, 0, y + 0.02, d / 2 + 0.2, 1.1, 0.8, 0.55);
    b.push().turn(Math.PI / 2); if (i === 0) dormer(b, 0, y + 0.02, w / 2 + 0.22, 2, 1.2, 0.95); else if (i === 1) for (const s of [-1, 1]) dormer(b, s * 0.95, y + 0.02, w / 2 + 0.2, 1.1, 0.8, 0.6); else if (i === 2) dormer(b, 0, y + 0.02, w / 2 + 0.2, 1.2, 0.8, 0.62); b.pop();
    y += 0.46;
  });
  storey(b, y, 2.15, 1.8, 0.72, true); b.paint(RED, "plain").glow(0.3).box(0, y + 0.02, 0, 2.5, 0.05, 2.15, { foot: 0 }); for (const [x, z, w, d] of [[0, 1.05, 2.46, 0.04], [1.23, 0, 0.04, 2.1]] as const) b.box(x, y + 0.2, z, w, 0.04, d, { foot: 0 });
  y += 0.74; const top = noble(b, 0, y, 0, 2.3, 1.95, 1.15, COPPER, { over: 0.45, gold: true, glow: 0.2 });
  for (const s of [-1, 1]) { // the fish: head down, tail up
    const x = s * 0.82; b.paint("#f0bd48", "plain").glow(0.75).tube([[x + s * 0.1, top + 0.08, 0], [x + s * 0.02, top + 0.26, 0], [x - s * 0.03, top + 0.42, 0]], 0.085, 7).tube([[x - s * 0.03, top + 0.4, 0], [x + s * 0.04, top + 0.56, 0]], 0.05, 6); for (const k of [-1, 1]) b.beam([x + s * 0.03, top + 0.54, 0], [x + s * (0.1 + k * 0.08), top + 0.7, k * 0.05], 0.05);
  }
};

/** The lucky tower: four curved steel legs over a round gate, a shaft with bands of coloured light, three decks and a lamp on top. */
const lucky: ModelFn = (b) => {
  const steel = "#dfe3e2", H = 6.1, r = (y: number) => 1.28 * Math.exp(-y * 0.42) + 0.3;
  // Round forecourt that lies in the paving of the street.
  b.paint("#e2d9c6", "cobble").cyl(0, 0, 0, 2.05, 0.05, { seg: 32 }); b.paint("#c9553f", "plain").lathe(0, 0.052, 0, [[2.0, 0], [1.93, 0.002]], 32);
  b.paint("#efe6d3", "stone").box(0, 0.05, 0, 2.7, 0.75, 2.7, { taper: 0.95, foot: 0.1 });
  b.push(); for (let i = 0; i < 2; i++) { b.paint("#6b2f2a", "plain").box(0, 0.05, 1.33, 0.9, 0.52, 0.06, { foot: 0 }); b.paint("#ffd890", "plain").glow(1).box(0, 0.07, 1.35, 0.7, 0.4, 0.05, { foot: 0 }); b.paint(RED, "stripes").awning(0, 0.72, 1.33, 1.3, 0.3, 0.12); for (const s of [-1, 1]) lantern(b, s * 0.85, 0.24, 1.44, 0.12, "#ff5a3c", 9); b.turn(Math.PI / 2); } b.pop();
  // Legs and lattice.
  const n = 9, lv = Array.from({ length: n + 1 }, (_, i) => 0.75 + (i / n) * (H - 0.75));
  const P = (k: number, y: number): V3 => { const q = [[-1, 1], [1, 1], [1, -1], [-1, -1]][k % 4]!; return [q[0]! * r(y), y, q[1]! * r(y)]; };
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const y0 = lv[i]!, y1 = lv[i + 1]!; b.paint(steel, "metal").glow(0.25).beam(P(k, y0), P(k, y1), 0.12); if (k < 2) b.beam(P(k, y0), P(k + 1, y1), 0.05).beam(P(k + 1, y0), P(k, y1), 0.05).beam(P(k, y1), P(k + 1, y1), 0.06); }
  // Inner shaft that shines, one colour for each stretch.
  ["#ff5d6c", "#ff9d3d", "#ffd84f", "#5fd49a", "#4fb7ea", "#a679ea"].forEach((k, i) => b.paint(k, "plain").glow(0.95).cyl(0, 0.85 + i * 0.87, 0, 0.44 - i * 0.03, 0.8, { seg: 8, cap: false })); b.paint("#fff6e0", "plain").glow(0.7); for (let i = 1; i < 6; i++) b.cyl(0, 0.79 + i * 0.87, 0, 0.5 - i * 0.03, 0.06, { seg: 8 });
  // A round sign with a smiling face on two sides: the tower's own mascot.
  b.push();
  for (let i = 0; i < 2; i++) {
    const z = r(2.4) + 0.12, line = (f: (t: number) => V3, m: number, t: number) => { for (let j = 0; j < m; j++) b.beam(f(j / m), f((j + 1) / m), t); };
    b.paint(RED, "plain").glow(0.8); disc(b, 0, 2.4, z, 0.52, 0.05, 20); b.paint("#ffe9b4", "plain").glow(1); disc(b, 0, 2.4, z, 0.44, 0.07, 20); b.paint("#5a3426", "plain");
    for (const s of [-1, 1]) line((t) => [s * 0.17 + (t - 0.5) * 0.17, 2.46 + Math.sin(t * Math.PI) * 0.06, z + 0.08], 4, 0.028);
    line((t) => [(t - 0.5) * 0.42, 2.32 - Math.sin(t * Math.PI) * 0.13, z + 0.08], 6, 0.032); b.paint("#f09a6a", "plain"); disc(b, 0, 2.86, z, 0.07, 0.06, 8); b.turn(Math.PI / 2);
  }
  b.pop();
  // Decks and the lamp that tells tomorrow's weather.
  const plate = (y: number, R: number, h: number, w: string) => { b.paint(steel, "plain").prism(octo(R * 0.8), y - 0.22, y - 0.1).prism(octo(R), y - 0.1, y); b.paint("#ffe7ae", "glass_warm").glow(0.75).prism(octo(R * 0.93), y, y + h, { floors: 1, bay: 0.36, foot: 0 }); b.paint(w, "plain").glow(0.85).prism(octo(R * 1.05), y + h, y + h + 0.1, { top: { color: steel } }); };
  plate(H, 1.12, 0.44, RED); plate(H + 0.66, 0.92, 0.38, "#ffc23d"); b.paint(steel, "metal").prism(octo(0.6), H + 1.1, H + 1.5, { foot: 0 }); plate(H + 1.62, 0.58, 0.3, "#3fb5c9");
  ["#4fb7ea", "#ffd84f", "#ff5d6c"].forEach((k, i) => b.paint(k, "plain").glow(1).lathe(0, H + 2.02 + i * 0.2, 0, [[0.4 - i * 0.12, 0], [0.42 - i * 0.12, 0.09], [0.28 - i * 0.12, 0.2]], 12)); b.paint("#f4f2ea", "plain").cyl(0, H + 2.6, 0, 0.035, 1.1, { r2: 0.01, seg: 6 }); b.paint("#fff2b8", "plain").glow(1).ball(0, H + 3.72, 0, 0.08, 7, 5);
};

/** The harbour wheel: colourful cabins, light spokes in a star, a glass hall with a red gate below. */
const wheel: ModelFn = (b) => {
  const R = 4.55, Y = 5.75, N = 24, hues = ["#ff5d6c", "#ff9d3d", "#ffd84f", "#5fd49a", "#4fb7ea", "#a679ea"], hue = (i: number) => hues[i % 6]!;
  b.push().scale(1, 1, 0.42); b.paint("#d3c8b2", "cobble").cyl(0, 0, 0, 5, 0.05, { seg: 40 }); b.pop(); // oval forecourt
  b.paint("#eef2f0", "glass").glow(0.5).box(0, 0.05, 0.1, 5, 0.6, 2.1, { floors: 1, bay: 0.5 }); b.paint("#f3efe5", "plain").box(0, 0.65, 0.1, 5.4, 0.1, 2.5, { foot: 0 }); b.paint(RED, "plain").glow(0.8).box(0, 0.65, 1.36, 5.4, 0.1, 0.04, { foot: 0 }); b.push().move(0, 0.05, 1.5); torii(b, 0.85); b.pop();
  for (let i = 0; i < 8; i++) lantern(b, (i - 3.5) * 0.64, 0.42, 1.32, 0.07, i % 2 ? "#ffe0a4" : "#ff5f3f");
  const at = (a: number, q: number, z: number): V3 => [Math.sin(a) * q, Y + Math.cos(a) * q, z];
  for (const z of [-0.95, 0.95]) for (const s of [-1, 1]) b.paint("#f2f1ea", "plain").glow(0.25).tube([[s * 2.9, 0.05, z * 1.25], [0, Y, z * 0.5]], 0.13, 8);
  for (const z of [-0.34, 0.34]) {
    for (const [q, t] of [[R, 0.07], [R * 0.86, 0.045]] as const) b.paint("#f6f4ec", "plain").glow(0.5).tube(Array.from({ length: 49 }, (_, i) => at((i / 48) * Math.PI * 2, q, z)), t, 5);
    for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, e = ((i + 1) / N) * Math.PI * 2; b.paint("#f6f4ec", "plain").glow(0.4).beam(at(a, R * 0.86, z), at((a + e) / 2, R, z), 0.035).beam(at((a + e) / 2, R, z), at(e, R * 0.86, z), 0.035); if (z > 0) b.paint(hue(i >> 2), "plain").glow(1).beam(at(a, 0.4, z * 0.8), at(a, R * 0.86, z), 0.05, 0.075); else if (i % 2) b.paint("#e6e8e4", "plain").beam(at(a, 0.4, z), at(a, R * 0.86, z), 0.03); }
  }
  // Star of light on the spokes.
  const star = Array.from({ length: 25 }, (_, i) => at((i / 24) * Math.PI * 2, i % 2 ? R * 0.34 : R * 0.66, 0.37)); for (let i = 0; i < 24; i++) b.paint(hue(i >> 2), "plain").glow(1).beam(star[i]!, star[i + 1]!, 0.07);
  b.push().move(0, Y, -0.6).tilt(Math.PI / 2); b.paint("#f6f4ec", "plain").glow(0.5).cyl(0, 0, 0, 0.42, 1.2, { seg: 16 }); b.paint(RED, "plain").glow(1).cyl(0, 1.2, 0, 0.27, 0.05, { seg: 14 }); b.pop();
  for (let i = 0; i < N; i++) { const [x, y] = at((i / N) * Math.PI * 2, R + 0.02, 0); b.paint("#d8dcda", "plain").box(x, y - 0.03, 0, 0.05, 0.06, 0.8, { foot: 0 }); b.paint(hue(i), "plain").glow(0.35).lathe(x, y - 0.5, 0, [[0.12, 0], [0.22, 0.09], [0.24, 0.2]], 8).lathe(x, y - 0.18, 0, [[0.24, 0], [0.2, 0.1], [0.04, 0.17]], 8); b.paint("#fff0c0", "plain").glow(0.95).lathe(x, y - 0.3, 0, [[0.225, 0], [0.225, 0.12]], 8); }
};

/** Monuments of Osaka: osaka_castle, billiken_tower, harbor_wheel. */
export const osaka: Partial<Record<LandmarkId, ModelFn>> = { osaka_castle: castle, billiken_tower: lucky, harbor_wheel: wheel };
