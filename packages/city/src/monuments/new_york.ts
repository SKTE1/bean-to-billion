import type { LandmarkId } from "@b2b/plan";
import { darken, lighten, type P2, type V3 } from "../mesh";
import type { ModelFn } from "../models/types";
import { car } from "../props";
import { curve, flag, gothicGate, octo } from "./shapes";

/** The lady with the torch, on her pedestal inside a star-shaped fort. */
const liberty: ModelFn = (b) => {
  const STONE = "#e2cfab", COPPER = "#9ad0b8", FOLD = "#83bda6", GOLD = "#f4c14f";
  const star = (R: number, q: number): P2[] => Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * Math.PI * 2 + Math.PI / 2; return [Math.cos(a) * (i % 2 ? q : R), Math.sin(a) * (i % 2 ? q : R)] as P2; });
  b.paint("#eadfc8", "paving").prism(star(3.72, 3.0), 0, 0.07, { foot: 0 });
  b.paint(STONE, "stone").glow(0.21).prism(star(3.3, 2.42), 0, 0.62, { foot: 0.2, top: { color: "#a9cf7c", layer: "grass" } });
  b.paint(lighten(STONE, 0.3), "plain").glow(0.25).prism(star(3.36, 2.47), 0.56, 0.64, { foot: 0, open: true });
  // Steps up to the pedestal, trees on the walls.
  b.paint(lighten(STONE, 0.12), "stone").glow(0.21).box(0, 0.6, 0, 3, 0.2, 3).box(0, 0.8, 0, 2.5, 0.2, 2.5); for (let i = 0; i < 4; i++) b.box(0, 0.6, 1.5 + i * 0.14, 1, 0.2 - i * 0.05, 0.14, { foot: 0 });
  for (const [x, z] of [[-1.9, 1.1], [1.9, 1.1], [-1.9, -1], [1.9, -1], [-1.1, 1.95], [1.1, 1.95]] as const) b.paint("#5d9d50", "leaf").sway(0.6).ball(x, 0.82, z, 0.22, 7, 5);
  // Pedestal: sloping walls, a loggia with light behind it, a gallery on top.
  b.paint(STONE, "stone").glow(0.37).box(0, 1, 0, 2.04, 0.9, 2.04, { taper: 0.9 });
  b.paint(lighten(STONE, 0.3), "plain").glow(0.41).box(0, 1.9, 0, 1.96, 0.1, 1.96, { foot: 0 });
  b.paint("#ffcf86", "plain").glow(0.7).box(0, 2, 0, 1.36, 0.86, 1.36, { foot: 0 });
  b.paint(STONE, "stone").glow(0.37); for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]] as const) b.box(x * 0.64, 2, z * 0.64, 0.42, 0.86, 0.42, { foot: 0 });
  for (const q of [-0.2, 0.2]) for (const s of [-1, 1]) { b.paint(lighten(STONE, 0.2), "plain").glow(0.33).box(q, 2, s * 0.77, 0.1, 0.86, 0.1, { foot: 0 }).box(s * 0.77, 2, q, 0.1, 0.86, 0.1, { foot: 0 }); }
  b.paint(STONE, "stone").glow(0.37).box(0, 2.86, 0, 1.72, 0.34, 1.72, { foot: 0 }); b.paint(lighten(STONE, 0.3), "plain").glow(0.45).box(0, 3.2, 0, 1.96, 0.1, 1.96, { foot: 0 }).parapet(0, 3.3, 0, 1.9, 1.9, 0.12, 0.06);
  b.paint(STONE, "stone").glow(0.37).box(0, 3.3, 0, 1.3, 0.24, 1.3);
  // The robe: rings with folds that run up and gather at the waist.
  b.push().move(0, 3.54, 0);
  const ring: [number, number, number, number, number][] = [[0, 0.62, 0.56, 0.09, 0], [0.25, 0.6, 0.53, 0.09, 0], [0.8, 0.55, 0.47, 0.085, 0.02], [1.35, 0.5, 0.42, 0.075, 0.03], [1.8, 0.45, 0.37, 0.06, 0.03], [2.1, 0.44, 0.35, 0.04, 0.02], [2.45, 0.47, 0.36, 0.03, 0.02], [2.75, 0.46, 0.31, 0.02, 0], [2.95, 0.34, 0.24, 0, 0], [3.04, 0.15, 0.14, 0, 0], [3.2, 0.13, 0.13, 0, 0]];
  const rows = ring.map(([y, rx, rz, f, fz]) => Array.from({ length: 41 }, (_, i) => { const a = (-i / 40) * Math.PI * 2, k = 1 + f * Math.sin(a * 11 + y * 1.4); return [Math.cos(a) * rx * k, y, Math.sin(a) * rz * k + fz] as V3; }));
  b.paint(COPPER, "plain").glow(0.42).surface(rows);
  // Cloak from the left shoulder across to the right hip.
  b.paint(FOLD, "plain").glow(0.3);
  for (let i = 0; i < 4; i++) b.tube(curve(6, (t) => { const a = 0.5 + t * 2.5; return [Math.cos(a) * (0.47 - i * 0.012), 2.86 - i * 0.12 - t * (0.86 + i * 0.05), Math.sin(a) * (0.36 + 0.03 * t)] as V3; }), 0.055, 5);
  // Head, hair and the crown with seven rays.
  b.paint(COPPER, "plain").glow(0.42).push().move(0, 3.42, 0.03).scale(0.88, 1.14, 0.96).ball(0, 0, 0, 0.21, 12, 8).pop();
  b.paint(FOLD, "plain").glow(0.3).push().move(0, 3.45, -0.05).scale(1.02, 1, 1).ball(0, 0, 0, 0.21, 10, 6).pop(); b.box(0, 3.36, 0.24, 0.04, 0.1, 0.05, { taper: 0.5, foot: 0 });
  b.paint(COPPER, "plain").glow(0.42).lathe(0, 3.52, 0.02, [[0.22, 0], [0.27, 0.05], [0.25, 0.12], [0.18, 0.13]], 14); b.paint("#ffe2a0", "plain").glow(1).box(0, 3.55, 0.255, 0.24, 0.045, 0.03, { foot: 0 });
  for (let i = 0; i < 7; i++) { const a = ((i - 3) / 3) * 1.25, x = Math.sin(a), y = Math.cos(a); b.paint(COPPER, "plain").glow(0.42).beam([x * 0.22, 3.58 + y * 0.12, 0.04], [x * 0.66, 3.6 + y * 0.5, 0.12], 0.05, 0.012); }
  // Right arm with the torch, high above everything.
  b.paint(COPPER, "plain").glow(0.42).tube([[-0.34, 2.72, 0], [-0.5, 3.0, 0.02], [-0.56, 3.34, 0.05]], 0.15, 8).tube([[-0.55, 3.26, 0.05], [-0.57, 3.7, 0.08], [-0.55, 4.14, 0.1]], 0.085, 8);
  b.paint(FOLD, "plain").glow(0.3).lathe(-0.55, 4.08, 0.1, [[0.05, 0], [0.07, 0.16], [0.17, 0.26], [0.18, 0.33], [0.1, 0.34]], 10);
  b.paint(GOLD, "plain").glow(1).lathe(-0.55, 4.42, 0.1, [[0.1, 0], [0.155, 0.1], [0.12, 0.26], [0.05, 0.4], [0.001, 0.5]], 9);
  // Left arm holds the tablet.
  b.paint(COPPER, "plain").glow(0.42).tube([[0.36, 2.72, 0], [0.54, 2.4, 0.08], [0.46, 2.16, 0.32]], 0.12, 8);
  b.push().move(0.5, 2.06, 0.34).turn(0.5).tilt(-0.16).paint(lighten(COPPER, 0.15), "plain").glow(0.18).box(0, 0, 0, 0.42, 0.64, 0.08, { foot: 0 }).paint(FOLD, "plain").box(0, 0.12, 0.042, 0.3, 0.03, 0.01, { foot: 0 }).box(0, 0.24, 0.042, 0.3, 0.03, 0.01, { foot: 0 }).box(0, 0.36, 0.042, 0.3, 0.03, 0.01, { foot: 0 }).pop();
  b.pop();
  for (const s of [-1, 1]) flag(b, s * 2.35, 0.62, 1.95, 1.05, 0.44, s < 0 ? ["#c8372f", "#fbf4e8", "#c8372f"] : ["#2c4f8f", "#fbf4e8", "#2c4f8f"]);
};

/** The tallest tower of the city: steps of stone, a crown of light and a mast. */
const empire: ModelFn = (b, c) => {
  const W = "#efe2c8", TRIM = "#fbf3e2", STEEL = "#dfe7ea";
  let y = 0;
  const tier = (w: number, d: number, h: number, floors: number, glow = 0, x = 0) => { b.paint(W, "new_york_deco").glow(glow).box(x, y, 0, w, h, d, { floors, bay: 0.5, foot: y ? 0 : 0.08, top: { color: "#d8cbb4", layer: "gravel" } }); b.paint(TRIM, "plain").glow(0.16 + glow).box(x, y + h, 0, w + 0.05, 0.05, d + 0.05, { foot: 0, top: { color: "#cfc2ab", layer: "gravel" } }); };
  // Street front with shops and a tall golden entrance.
  b.paint(W, "shopfront").box(0, 0, 0, c.w, 0.42, c.d, { floors: 1, bay: 0.62, open: true }); y = 0.42; tier(c.w, c.d, 1.08, 4);
  b.paint(TRIM, "stone").glow(0.3).box(0, 0, c.d / 2 + 0.04, 0.96, 1.62, 0.16, { foot: 0 }); b.paint("#ffcf7a", "plain").glow(0.95).box(0, 0.06, c.d / 2 + 0.13, 0.58, 1.2, 0.02, { foot: 0 }); b.paint("#8b6b42", "plain"); for (const q of [-0.15, 0.15]) b.box(q, 0.06, c.d / 2 + 0.145, 0.04, 1.2, 0.02, { foot: 0 });
  for (const q of [-1.6, 1.6]) flag(b, q, 0.9, c.d / 2 + 0.05, 0.9, 0.42, ["#c8372f", "#fbf4e8", "#2c4f8f"]);
  y = 1.5; tier(4.0, 2.86, 1.12, 4); y = 2.62; tier(3.3, 2.5, 0.84, 3); y = 3.46; tier(2.74, 2.26, 0.84, 3);
  // Main shaft: two boxes through each other give the stepped edges.
  y = 4.3; b.paint(W, "new_york_deco").box(0, y, 0, 2.3, 4.6, 1.56, { floors: 16, bay: 0.5, foot: 0, top: { color: "#d8cbb4", layer: "gravel" } }).box(0, y, 0, 1.62, 4.84, 1.98, { floors: 17, bay: 0.5, foot: 0, top: { color: "#d8cbb4", layer: "gravel" } });
  // From here on it shines.
  y = 8.9; b.paint(TRIM, "plain").glow(0.4).box(0, y, 0, 2.36, 0.06, 1.62, { foot: 0 });
  y = 9.14; tier(1.86, 1.52, 0.6, 2, 0.42); y = 9.74; tier(1.44, 1.24, 0.5, 2, 0.52); y = 10.24; tier(1.06, 0.96, 0.36, 1, 0.62);
  b.paint(STEEL, "plain").glow(0.55); for (const [w, d] of [[0.92, 0.2], [0.2, 0.92]] as const) b.box(0, 10.6, 0, w, 0.98, d, { taper: 0.62, foot: 0 });
  b.paint("#ffe9b8", "plain").glow(0.95).prism(octo(0.27), 10.6, 11.62, { foot: 0 }); b.paint(STEEL, "plain").glow(0.5).cyl(0, 11.6, 0, 0.36, 0.1, { seg: 12 }).lathe(0, 11.7, 0, [[0.3, 0], [0.27, 0.14], [0.15, 0.3], [0.09, 0.36]], 12);
  b.paint("#c9d2d8", "plain").glow(0.3).cyl(0, 12.02, 0, 0.075, 0.9, { r2: 0.04, seg: 7 }).cyl(0, 12.9, 0, 0.032, 0.86, { r2: 0.012, seg: 5 }); b.paint("#ff5b45", "plain").glow(1).ball(0, 12.92, 0, 0.07, 6, 4).ball(0, 13.78, 0, 0.05, 6, 4);
};

/** Two stone gates with pointed arches, a web of cables and a road that climbs over the river. Runs along x. */
const brooklyn: ModelFn = (b, c) => {
  const STONE = "#d8b98c", LIGHT = "#ecd6ae", STEEL = "#8c7a68", CABLE = "#efe7d8", L = c.w / 2, T = 4.5, A = 9.2, H = 5.5, half = 1.2;
  const deck = (x: number) => { const a = Math.abs(x); return a < T ? 1.3 + 0.16 * (1 - (a / T) ** 2) : a < A ? 1.3 - ((a - T) / (A - T)) * 0.22 : Math.max(0.02, 1.08 * (1 - (a - A) / (L - A))); };
  const N = 60, X = (i: number) => -L + (2 * L * i) / N;
  // Road, wooden footway in the middle, steel sides.
  for (let i = 0; i < N; i++) {
    const x0 = X(i), x1 = X(i + 1), y0 = deck(x0), y1 = deck(x1);
    b.paint("#8d8a8c", "asphalt").quad([x0, y0, half], [x1, y1, half], [x1, y1, -half], [x0, y0, -half], [x0, 0, x1, 2.4]);
    for (const z of [0.62, -0.62]) if (i % 2) b.paint("#f6f0e2", "plain").quad([x0, y0 + 0.008, z + 0.02], [x1 - 0.12, y1 + 0.008, z + 0.02], [x1 - 0.12, y1 + 0.008, z - 0.02], [x0, y0 + 0.008, z - 0.02]);
    if (Math.abs(x0 + x1) / 2 < A + 2) { b.paint("#c08a5a", "wood").quad([x0, y0 + 0.17, 0.24], [x1, y1 + 0.17, 0.24], [x1, y1 + 0.17, -0.24], [x0, y0 + 0.17, -0.24], [0, 0, 0.5, 0.5]); b.paint("#8a6446", "plain").quad([x0, y0, 0.24], [x1, y1, 0.24], [x1, y1 + 0.17, 0.24], [x0, y0 + 0.17, 0.24]); }
    const wall = Math.abs(x0 + x1) / 2 > A, col = wall ? STONE : STEEL, low0 = wall ? -0.06 : y0 - 0.2, low1 = wall ? -0.06 : y1 - 0.2;
    b.paint(col, wall ? "stone" : "plain").glow(wall ? 0.05 : 0.1).quad([x0, low0, half], [x1, low1, half], [x1, y1 + 0.02, half], [x0, y0 + 0.02, half], [x0, 0, x1, 1]);
    b.quad([x1, low1, -half], [x0, low0, -half], [x0, y0 + 0.02, -half], [x1, y1 + 0.02, -half]);
    b.paint(wall ? LIGHT : STEEL, "plain").glow(0.12); for (const z of [half, -half]) { b.beam([x0, y0 + 0.24, z], [x1, y1 + 0.24, z], 0.045); if (!wall) b.beam([x0, y0 + (i % 2 ? 0.02 : 0.24), z], [x1, y1 + (i % 2 ? 0.24 : 0.02), z], 0.028); else b.box((x0 + x1) / 2, (y0 + y1) / 2, z, 0.08, 0.24, 0.06, { foot: 0 }); }
  }
  // Vaults under the ramps, lit in the evening.
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = s * (A + 0.95 + i * 0.86), h = deck(x) - 0.2; if (h > 0.22) { b.paint("#ffcf8a", "plain").glow(0.75).box(x, 0, half + 0.005, 0.5, h * 0.72, 0.01, { foot: 0 }); b.paint("#7a5a44", "plain").box(x, h * 0.66, half + 0.012, 0.56, 0.05, 0.02, { foot: 0 }); } }
  for (const s of [-1, 1]) {
    // Anchorage on the bank.
    b.paint(STONE, "stone").glow(0.06).box(s * (A - 0.2), -0.4, 0, 1.3, 1.36, 2.9); b.paint(LIGHT, "plain").glow(0.1); for (const z of [1.38, -1.38]) b.box(s * (A - 0.2), 0.96, z, 1.4, 0.42, 0.2, { foot: 0 });
    // Tower: solid foot in the water, two pointed arches over the road, heavy cornice.
    b.push().move(s * T, 0, 0).turn(Math.PI / 2);
    b.paint(darken(STONE, 0.08), "stone").box(0, -0.5, 0, 3.3, 0.62, 1.4); b.paint(STONE, "stone").glow(0.08).box(0, 0.1, 0, 2.96, 1.16, 1.06, { taper: 0.96 });
    b.push().move(0, 1.22, 0).paint(STONE, "stone").glow(0.1); gothicGate(b, 2.82, H - 1.22, 0.84, [-0.62, 0.62], 0.74, 1.5, 2.62); b.pop();
    b.paint(STONE, "stone").glow(0.1); for (const x of [-1.33, 0, 1.33]) for (const z of [0.46, -0.46]) b.box(x, 1.2, z, 0.26, H - 1.66, 0.12, { foot: 0 });
    b.paint(LIGHT, "plain").glow(0.16).box(0, H - 0.52, 0, 2.98, 0.1, 1.06, { foot: 0 }).box(0, H - 0.1, 0, 3.06, 0.16, 1.14, { foot: 0 }); b.paint(LIGHT, "stone").glow(0.14).box(0, H + 0.06, 0, 2.86, 0.14, 0.94, { foot: 0 });
    b.pop();
    flag(b, s * T, H + 0.2, 0, 0.95, 0.52, ["#c8372f", "#fbf4e8", "#2c4f8f"]);
  }
  // Main cables with a string of lamps, hangers, and stays that fan out from the towers.
  const top = H - 0.02, low = deck(0) + 0.42, cable = (x: number) => { const a = Math.abs(x); return a < T ? low + (top - low) * (a / T) ** 2 : top - (top - deck(A) - 0.3) * ((a - T) / (A - T)) ** 0.86; };
  for (const z of [half - 0.02, -half + 0.02]) {
    b.paint(CABLE, "plain").glow(0.2).tube(curve(46, (t) => { const x = -A + 2 * A * t; return [x, cable(x), z] as V3; }), 0.042, 5);
    b.paint("#d9cfbd", "plain").glow(0.1); for (let x = -A + 0.5; x < A; x += 0.46) if (Math.abs(Math.abs(x) - T) > 0.5) b.beam([x, cable(x), z], [x, deck(x) + 0.24, z], 0.014);
    for (const s of [-1, 1]) for (let i = 1; i <= 6; i++) for (const q of [-1, 1]) b.beam([s * T, top - 0.3, z], [s * T + q * i * 0.62, deck(s * T + q * i * 0.62) + 0.2, z], 0.013);
    b.paint("#ffe9b0", "plain").glow(1); for (let x = -A + 0.3; x < A; x += 0.62) b.box(x, cable(x) + 0.03, z, 0.05, 0.05, 0.05, { foot: 0 });
  }
  // Morning traffic.
  const cars: [number, number, string][] = [[-12.4, 0.86, "#f2b632"], [-7.6, 0.86, "#f2b632"], [-2.2, 0.42, "#d9573f"], [1.6, 0.88, "#f2b632"], [6.4, 0.86, "#f3efe4"], [11.6, 0.86, "#3d6fa3"], [-10, -0.84, "#f2b632"], [-0.4, -0.84, "#3d6fa3"], [7.4, -0.84, "#f2b632"]];
  for (const [x, z, col] of cars) { const s = (deck(x + 0.2) - deck(x - 0.2)) / 0.4, right = z > 0; b.push().move(x, deck(x) + 0.01, z).tilt(0, Math.atan(s)).turn(right ? Math.PI / 2 : -Math.PI / 2); car(b, col); b.pop(); }
};

/** Monuments of New York. */
export const new_york: Partial<Record<LandmarkId, ModelFn>> = { liberty_statue: liberty, empire_tower: empire, brooklyn_bridge: brooklyn };
