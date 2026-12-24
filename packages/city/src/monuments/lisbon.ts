import type { LandmarkId } from "@b2b/plan";
import { darken, lighten, mix, type MeshBuilder, type P2, type V3 } from "../mesh";
import type { ModelFn } from "../models/types";
import { arcade, balustrade, battlements, figure, flag, smallHouse } from "../stonework";
import { clockFace } from "./shapes";

const YELLOW = "#f3c55c", WHITE = "#fbf3e2", LIME = "#f6ecd8", OLD = "#e6cda0", TILE = "#d4683f", PASTEL = ["#fbf4e6", "#f6d9a2", "#f3c0ab", "#a9cbe2", "#fbf4e6", "#f5d3c4", "#cfe0c4"];
/** Jacaranda in bloom. */
export const LILAC: [string, string] = ["#9079c2", "#d2bfee"];
const GREEN: [string, string] = ["#4c8a4c", "#95c56c"];

/** Umbrella pine: a bare leaning trunk under a flat dark crown. */
export function umbrellaPine(b: MeshBuilder, x: number, y: number, z: number, s: number, r = 0.5): void {
  const h = (0.78 + r * 0.3) * s, lean = (r - 0.5) * 0.26 * s;
  b.paint("#8f6549", "plain").tube([[x, y, z], [x + lean * 0.4, y + h * 0.55, z], [x + lean, y + h, z]], 0.035 * s, 5);
  for (const [dx, dy, dz, k] of [[0, 0, 0, 0.4], [0.26, -0.05, 0.14, 0.25], [-0.25, -0.04, 0.05, 0.27]] as const) {
    const cx = x + lean + dx * s, cy = y + h + dy * s, cz = z + dz * s;
    b.paint(k > 0.3 ? "#5f9a52" : "#4b8449", "leaf").sway(0.5).soft(cx, cy - k * s * 0.4, cz).lathe(cx, cy, cz, [[0.001, -0.05 * s], [k * s * 0.85, -0.02 * s], [k * s, 0.05 * s], [k * s * 0.62, 0.17 * s], [0.001, 0.21 * s]], 8).soft();
  }
}
/** Round tree top of a few soft balls. */
export function crown(b: MeshBuilder, x: number, y: number, z: number, s: number, c: readonly [string, string]): void {
  b.paint("#8a6446", "plain").cyl(x, y, z, 0.04 * s, 0.45 * s, { seg: 5, cap: false });
  for (const [dx, dy, dz, k, t] of [[0, 0.66, 0, 0.32, 0.6], [0.2, 0.54, 0.12, 0.22, 0.85], [-0.2, 0.56, 0.06, 0.23, 0.35]] as const) b.paint(mix(c[0], c[1], t), "leaf").sway(0.7).soft(x + dx * s, y + (dy - 0.1) * s, z + dz * s).ball(x + dx * s, y + dy * s, z + dz * s, k * s, 7, 5).soft();
}

/** Yellow wing of the river square: white arcade, two rows of tall windows, red roof. The arcade faces +z. */
export function yellowWing(b: MeshBuilder, x: number, z: number, L: number, D: number, turn = 0): void {
  const a = 0.7, H = 1.72, n = Math.round(L / 0.5);
  b.push().move(x, 0, z).turn(turn);
  b.paint(YELLOW, "lisbon_pombal").glow(0.16).box(0, a, 0, L, H - a, D, { floors: 2, bay: 0.5, open: true, foot: 0 });
  b.paint(WHITE, "stone").box(0, 0, -0.15, L, a, D - 0.3, { open: true });
  arcade(b, -L / 2, L / 2, 0, D / 2, a, n, WHITE, { depth: 0.28, glow: 0.75, back: "#d9a766", seg: 6 });
  b.paint(WHITE, "plain").glow(0.12); for (const s of [-1, 1]) b.box(s * (L / 2 - 0.05), 0, D / 2 - 0.15, 0.1, a, 0.3, { foot: 0 });
  b.box(0, a - 0.02, 0, L + 0.05, 0.05, D + 0.06, { foot: 0 }).box(0, H - 0.02, 0, L + 0.12, 0.09, D + 0.12, { foot: 0 });
  b.paint(TILE, "tiles").hip(0, H + 0.07, 0, L, D, 0.44, { over: 0.04 });
  for (let i = 1; i < n / 2; i++) { const px = -L / 2 + (i * L) / (n / 2); b.paint(WHITE, "plain").box(px, H + 0.12, D / 2 - 0.24, 0.2, 0.2, 0.22, { foot: 0 }).paint("#6f8fa3", "plain").glow(0.7).box(px, H + 0.16, D / 2 - 0.125, 0.11, 0.12, 0.01, { foot: 0 }); }
  b.pop();
}

/** The arch between its two arcaded wings: columns, clock, and a group of statues that spreads its arms over the city. */
const triumphArch: ModelFn = (b, c) => {
  const W = 2.9, D = 1.75, H = 2.75, F = D / 2, side = (c.w - W) / 2;
  for (const s of [-1, 1]) yellowWing(b, s * (W / 2 + side / 2), 0, side, 1.6);
  b.paint(LIME, "stone").glow(0.14).archway(0, 0, 0, W, H, D, 1.24, 1.3, 12);
  b.paint(LIME, "plain").glow(0.22);
  for (const s of [-1, 1]) {
    for (const x of [0.86, 1.24]) { b.box(s * x, 0, F + 0.16, 0.3, 0.46, 0.3, { foot: 0.1 }).cyl(s * x, 0.46, F + 0.16, 0.105, 1.6, { r2: 0.09, seg: 9, cap: false }).box(s * x, 2.02, F + 0.16, 0.28, 0.1, 0.28, { foot: 0 }); }
    figure(b, s * 1.05, 2.24, F + 0.18, 0.5, LIME, { glow: 0.42 });
  }
  // Mouldings, keystone, lamps in the passage.
  for (const [y, h, o] of [[2.12, 0.12, 0.42], [2.68, 0.12, 0.3], [1.27, 0.07, 0.08]] as const) if (y > 2) b.paint(WHITE, "plain").glow(0.22).box(0, y, 0.06, W + o * 0.6, h, D + o, { foot: 0 });
  const ring = Array.from({ length: 13 }, (_, i): V3 => { const a = (i / 12) * Math.PI; return [Math.cos(a) * 0.68, 1.3 + Math.sin(a) * 0.68, F + 0.02]; });
  b.paint(WHITE, "plain").glow(0.4).tube(ring, 0.055, 5).box(0, 1.9, F + 0.05, 0.24, 0.3, 0.16, { taper: 1.2, foot: 0 });
  b.paint("#ffdf9e", "plain").glow(1).box(0, 1.55, 0, 0.12, 0.16, 0.12, { foot: 0 });
  // Attic with the clock and garlands, and the group on top.
  b.paint(LIME, "stone").glow(0.16).box(0, 2.8, -0.05, 2.3, 0.62, 1.2, { foot: 0 }); b.paint(WHITE, "plain").glow(0.24).box(0, 3.4, -0.05, 2.46, 0.09, 1.36, { foot: 0 });
  clockFace(b, 0, 3.1, 0.55, 0.21);
  for (const s of [-1, 1]) { b.paint(WHITE, "plain").glow(0.24).box(s * 0.72, 2.92, 0.56, 0.56, 0.34, 0.05, { foot: 0 }); b.paint("#e3b94f", "plain").glow(0.4).ball(s * 0.72, 3.09, 0.6, 0.09, 7, 5); for (const z of [0.45, -0.5]) b.paint(WHITE, "plain").glow(0.24).lathe(s * 1.36, 2.8, z, [[0.1, 0], [0.13, 0.12], [0.05, 0.3], [0.09, 0.42], [0.001, 0.56]], 7); }
  b.paint(LIME, "stone").glow(0.24).box(0, 3.49, -0.05, 1.1, 0.2, 0.66, { taper: 0.86, foot: 0 });
  figure(b, 0, 3.68, -0.05, 1.12, WHITE, { arms: "wide", seg: 9, glow: 0.46 });
  for (const s of [-1, 1]) { figure(b, s * 0.52, 3.49, 0.02, 0.62, WHITE, { seg: 7, glow: 0.42 }); b.paint("#e3b94f", "plain").glow(0.6).push().move(s * 0.58, 4.48, -0.05).tilt(Math.PI / 2).cyl(0, -0.015, 0, 0.13, 0.03, { seg: 12 }).pop(); }
  // A yellow tram has just come through: rails in the stone.
  b.paint("#8d8378", "plain").detail("near"); for (const x of [-0.17, 0.17]) b.box(x, 0, 0, 0.03, 0.018, D + 0.9, { foot: 0 }); b.detail("auto");
};

/** White tower in the river: a bastion like a ship's bow, watch turrets with ribbed domes, a balcony of lace. */
const belemTower: ModelFn = (b) => {
  const C = "#f8efdc", S = "#efe1c4", g = 0.14;
  const pepper = (x: number, y: number, z: number, r: number, h: number) => {
    b.paint(C, "plain").glow(g).lathe(x, y - r * 1.2, z, [[0.02, 0], [r, r * 1.2]], 8); b.paint(C, "win_arch").glow(g).cyl(x, y, z, r, h, { seg: 8, floors: 1, bays: 6, cap: false });
    b.paint(C, "plain").glow(g + 0.1).cyl(x, y + h - 0.02, z, r * 1.18, 0.05, { seg: 8 }).lathe(x, y + h + 0.03, z, [[r * 1.08, 0], [r * 1.05, r * 0.6], [r * 0.6, r * 1.25], [0.02, r * 1.55]], 8); b.paint("#e3b94f", "plain").glow(0.5).ball(x, y + h + r * 1.65, z, 0.035, 5, 4);
  };
  // Rocks and steps where the tide runs, a footbridge to the quay.
  for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 1 + (i % 3) * 0.1; b.paint(i % 2 ? "#cdbf9f" : "#dccfb2", "stone").box(Math.cos(a) * 1.5 * r, -0.4, 0.3 + Math.sin(a) * 1.75 * r, 0.42, 0.2 + (i % 4) * 0.03, 0.36, { taper: 0.6, foot: 0.3 }); }
  b.paint(S, "stone").box(0.2, -0.4, -2.17, 0.62, 0.42, 1, { top: { color: "#ead9b8", layer: "paving" } }); balustrade(b, [[0.5, 0.02, -2.5], [0.5, 0.02, -1.8]], 0.14, C);
  // Bastion.
  const base = (k: number): P2[] => [[-1.35 * k, -1.5 * k], [1.35 * k, -1.5 * k], [1.45 * k, 0.6 * k], [0.75 * k, 1.95 * k], [-0.75 * k, 1.95 * k], [-1.45 * k, 0.6 * k]];
  b.paint(darken(S, 0.08), "stone").prism(base(1.1), -0.5, -0.02, { foot: 0.35 }); b.paint(S, "stone").glow(0.16).prism(base(1), -0.05, 0.86, { foot: 0.12, top: { color: "#ecdcbd", layer: "paving" } });
  b.paint(C, "plain").glow(g); const e = base(1.02);
  e.forEach((p, i) => { const q = e[(i + 1) % 6]!; for (const y of [0.32, 0.84]) b.beam([p[0], y, p[1]], [q[0], y, q[1]], 0.07); battlements(b, [p[0], 0.86, p[1]], [q[0], 0.86, q[1]], C, { size: 0.17, h: 0.19, t: 0.09 }); const n = 3; for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; b.paint("#5b4a3c", "plain").glow(0.35).box(p[0] + (q[0] - p[0]) * t, 0.44, p[1] + (q[1] - p[1]) * t, 0.15, 0.15, 0.15, { foot: 0 }).paint(C, "plain").glow(g); } });
  for (const i of [2, 3, 4, 5, 1]) { const p = base(1)[i]!; pepper(p[0], 0.82, p[1], 0.17, 0.36); }
  // Tower.
  const T = 1.55, z = -0.72;
  b.paint(C, "stone").glow(g).box(0, 0.86, z, T, 2.24, T, { foot: 0.06, taper: 0.97 });
  b.paint(C, "lisbon_lace").glow(g + 0.06).box(0, 0.98, z, T + 0.02, 0.56, T + 0.02, { floors: 1, bay: 0.78, foot: 0 });
  // Loggia: a balcony with slim arches on the river side, small ones round the corner.
  b.paint(C, "plain").glow(0.3).box(0, 1.66, z + T / 2 + 0.1, 1.24, 0.09, 0.32, { foot: 0 }); for (let i = 0; i < 5; i++) b.box(-0.5 + i * 0.25, 1.56, z + T / 2 + 0.07, 0.07, 0.11, 0.2, { foot: 0 });
  arcade(b, -0.58, 0.58, 1.75, z + T / 2 + 0.22, 0.56, 6, C, { depth: 0.2, back: "#8c6a48", glow: 0.9, pier: 0.3 }); b.paint("#ecdcbd", "stone").glow(0.2).box(0, 2.3, z + T / 2 + 0.1, 1.3, 0.12, 0.32, { taper: 0.94, foot: 0 }); balustrade(b, [[-0.6, 1.75, z + T / 2 + 0.26], [0.6, 1.75, z + T / 2 + 0.26]], 0.13, WHITE);
  b.push().move(T / 2, 0, z).turn(Math.PI / 2); arcade(b, -0.32, 0.32, 1.78, 0.12, 0.5, 3, C, { depth: 0.16, back: "#8c6a48", glow: 0.9 }); b.paint(C, "plain").glow(0.3).box(0, 1.68, 0.06, 0.74, 0.1, 0.2, { foot: 0 }).box(0, 2.27, 0.06, 0.74, 0.08, 0.2, { foot: 0 }).pop();
  for (const y of [1.56, 2.5]) b.paint(WHITE, "plain").glow(0.32).box(0, y, z, T + 0.08, 0.06, T + 0.08, { foot: 0 });
  for (const s of [-1, 1]) { b.paint("#e3b94f", "plain").glow(0.4).push().move(s * 0.42, 2.78, z + T / 2 + 0.01).tilt(Math.PI / 2).cyl(0, 0, 0, 0.13, 0.04, { seg: 12 }).pop(); b.paint("#c9503f", "plain").box(s * 0.42, 2.7, z + T / 2 + 0.05, 0.05, 0.17, 0.012, { foot: 0 }).box(s * 0.42, 2.76, z + T / 2 + 0.05, 0.17, 0.05, 0.012, { foot: 0 }); }
  b.paint(C, "plain").glow(0.3).box(0, 3.08, z, T + 0.2, 0.1, T + 0.2, { foot: 0, top: { color: "#ecdcbd", layer: "paving" } });
  const h = T / 2 + 0.07; for (const [p, q] of [[[-h, h], [h, h]], [[h, h], [h, -h]], [[h, -h], [-h, -h]], [[-h, -h], [-h, h]]] as const) battlements(b, [p[0], 3.18, z + p[1]], [q[0], 3.18, z + q[1]], C, { size: 0.16, h: 0.18, t: 0.08 });
  for (const s of [-1, 1]) for (const q of [-1, 1]) pepper(s * h, 3.02, z + q * h, 0.17, 0.44);
  b.paint(C, "win_arch").glow(g).box(0, 3.18, z, 1, 0.56, 1, { floors: 1, bay: 0.33, foot: 0 }); b.paint(C, "plain").glow(0.32).box(0, 3.74, z, 1.1, 0.07, 1.1, { foot: 0, top: { color: "#ecdcbd", layer: "paving" } });
  for (const [p, q] of [[[-0.5, 0.5], [0.5, 0.5]], [[0.5, 0.5], [0.5, -0.5]]] as const) battlements(b, [p[0], 3.81, z + p[1]], [q[0], 3.81, z + q[1]], C, { size: 0.12, h: 0.13, t: 0.07 });
  flag(b, 0, 3.8, z, 0.95, ["#d8433a", "#3f8a4e"], 0.5, true);
};

const RX = 4.75, RZ = 5.15, STEP: P2[] = [[1, 0], [0.9, 0.55], [0.76, 1.25], [0.62, 2.15], [0.57, 2.45]];
const wob = (a: number) => 1 + 0.035 * Math.sin(3 * a + 1) + 0.025 * Math.sin(5 * a);
/** A point on the castle hill: angle and share of the radius. */
const hill = (a: number, k: number): V3 => {
  let i = 1; while (i < STEP.length - 1 && k < STEP[i]![0]) i++;
  const [k0, y0] = STEP[i - 1]!, [k1, y1] = STEP[i]!, t = Math.max(0, Math.min(1, (k0 - k) / (k0 - k1)));
  return [Math.cos(a) * RX * k * wob(a), y0 + (y1 - y0) * t, Math.sin(a) * RZ * k * wob(a)];
};

/** The castle on its hill: houses climb the slope along a winding road, pines above them, walls with ten towers on top. */
const castleHill: ModelFn = (b) => {
  const n = 40, top = STEP[STEP.length - 1]!;
  const rows = [...STEP.map(([k]) => k)].map((k) => Array.from({ length: n + 1 }, (_, i) => hill((-i / n) * Math.PI * 2, k)));
  b.paint("#9cc470", "grass").surface(rows, 14, 4, ["#a5ca76", "#97c06a", "#86b45f", "#93bd66", "#a5ca76"]);
  b.paint("#ead7ac", "cobble").flat(rows[4]!.slice(0, -1).map((p): P2 => [p[0], p[2]]), top[1], 1);
  // The road up: two turns from the front to the gate.
  const way: V3[] = Array.from({ length: 41 }, (_, i) => { const t = i / 40, a = 0.95 + Math.sin(t * Math.PI * 1.5) * 0.95 * (1 - t * 0.35) + (t > 0.66 ? (t - 0.66) * 0.6 : 0), p = hill(a, 0.985 - 0.4 * t); return [p[0], p[1] + 0.035, p[2]]; });
  b.paint("#f1e2c0", "cobble"); for (let i = 1; i < way.length; i++) { const p = way[i - 1]!, q = way[i]!, w = 0.17, l = (v: V3, s: number): V3 => { const m = Math.hypot(v[0], v[2]); return [v[0] + (v[0] / m) * s, v[1] - 0.004, v[2] + (v[2] / m) * s]; }; b.quad(l(p, w), l(q, w), l(q, -w), l(p, -w)).quad(l(q, w), l(p, w), l(p, -w), l(q, -w)); }
  // Retaining walls, houses in two rows and trees between them.
  let k = 0;
  const rowOf = (share: number, from: number, to: number, count: number, fl: number) => {
    for (let i = 0; i < count; i++) {
      const a = from + ((to - from) * (i + 0.5)) / count, p = hill(a, share), t = Math.atan2(Math.cos(a) / RX, Math.sin(a) / RZ), w = 0.62 + ((k * 7) % 5) * 0.05, wall = PASTEL[(k * 3 + 1) % 7]!;
      if (way.some((q) => Math.hypot(q[0] - p[0], q[2] - p[2]) < 0.4)) { const s = 0.62 + (k % 3) * 0.1; if (!way.some((q) => Math.hypot(q[0] - p[0], q[2] - p[2]) < 0.24)) crown(b, p[0], p[1] - 0.05, p[2], s, k % 4 === 1 ? LILAC : GREEN); k++; continue; }
      smallHouse(b, p[0], p[1] + 0.06, p[2], w, 0.62, fl + (k % 3 === 0 ? 1 : 0), wall, [TILE, "#dc7c50", "#c75d39"][k % 3]!, { turn: t, layer: (["win_shutter", "win_classic", "lisbon_azulejo", "win_balcony"] as const)[k % 4]!, deep: 0.5, axis: "x" });
      k++;
    }
  };
  rowOf(0.915, -1.3, 3.9, 27, 2); rowOf(0.81, -1.2, 3.7, 22, 2); rowOf(0.7, -0.9, 3.3, 14, 1);
  for (let i = 0; i < 24; i++) { const a = -1.5 + i * 0.235, p = hill(a, i % 2 ? 0.6 : 0.63); if (!way.some((q) => Math.hypot(q[0] - p[0], q[2] - p[2]) < 0.34)) { if (i % 3 === 1) crown(b, p[0], p[1], p[2], 0.62, i % 2 ? GREEN : LILAC); else umbrellaPine(b, p[0], p[1], p[2], 0.72, (i * 0.37) % 1); } }
  // The castle: an outer wall that follows the hilltop, a high inner keep.
  const Y = top[1], g = 0.3, pts: P2[] = [[-2.15, -1.8], [-0.3, -2.25], [1.7, -1.9], [2.2, -0.3], [2.05, 1.5], [0.55, 2.2], [-1.2, 2.1], [-2.25, 0.7]];
  const wall = (p: P2, q: P2, h: number, t: number, y = Y - 0.2) => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]); b.push().move(p[0], y, p[1]).turn(Math.atan2(q[0] - p[0], q[1] - p[1]) - Math.PI / 2);
    b.paint(OLD, "stone").glow(g).box(l / 2, 0, 0, l, h, t, { foot: 0.16, top: { color: lighten(OLD, 0.3), layer: "paving" } }).pop();
    battlements(b, [p[0], y + h, p[1]], [q[0], y + h, q[1]], lighten(OLD, 0.12), { size: 0.13, h: 0.13, t: 0.09 });
  };
  const tower = (x: number, z: number, s: number, h: number, y = Y - 0.2) => {
    b.paint(OLD, "stone").glow(g).box(x, y, z, s, h, s, { foot: 0.16, taper: 0.95, top: { color: lighten(OLD, 0.3), layer: "paving" } }); const r = s * 0.47;
    b.paint(lighten(OLD, 0.14), "plain").glow(g); for (const [p, q] of [[[-r, r], [r, r]], [[r, r], [r, -r]], [[r, -r], [-r, -r]], [[-r, -r], [-r, r]]] as const) battlements(b, [x + p[0], y + h, z + p[1]], [x + q[0], y + h, z + q[1]], lighten(OLD, 0.14), { size: 0.12, h: 0.13, t: 0.08 });
    b.paint("#4a3a30", "plain").glow(0.8).box(x, y + h * 0.66, z + s * 0.485, 0.05, 0.2, 0.02, { foot: 0 }).box(x + s * 0.485, y + h * 0.66, z, 0.02, 0.2, 0.05, { foot: 0 });
  };
  pts.forEach((p, i) => wall(p, pts[(i + 1) % pts.length]!, 0.78, 0.17)); pts.forEach((p, i) => tower(p[0], p[1], 0.5, i === 5 ? 1.35 : 1.12));
  const keep: P2[] = [[-1.15, -1.15], [0.95, -1.15], [0.95, 0.35], [-1.15, 0.35]]; keep.forEach((p, i) => wall(p, keep[(i + 1) % 4]!, 1.2, 0.17, Y)); keep.forEach((p, i) => tower(p[0], p[1], 0.52, i === 0 ? 2.1 : i === 2 ? 1.5 : 1.75, Y)); tower(-0.1, 0.4, 0.46, 1.55, Y);
  // Gate with lit passage, courtyard with pines and an old gun or two.
  b.push().move(1.3, Y - 0.2, 1.85).turn(0.44); b.paint(lighten(OLD, 0.1), "stone").glow(0.36).archway(0, 0, 0.1, 0.74, 0.92, 0.28, 0.4, 0.42, 8); b.paint("#6b4a30", "plain").glow(0.9).box(0, 0, 0.02, 0.4, 0.6, 0.02, { foot: 0 }).pop();
  for (const [x, z, s, r] of [[-1.55, 1.35, 0.95, 0.3], [0.2, 1.45, 0.9, 0.7], [1.55, 0.6, 0.95, 0.5], [1.5, -1.2, 0.85, 0.2], [-1.7, 0.1, 0.8, 0.8], [-0.5, 1.6, 0.75, 0.55]] as const) umbrellaPine(b, x, Y, z, s, r);
  flag(b, -1.15, Y + 2.08, -1.15, 0.95, ["#d8433a", "#3f8a4e"], 0.55, true); flag(b, 0.95, Y + 1.5, 0.35, 0.6, ["#fbf6ea", "#3a6fb0"], 0.36, true);
};

/** Monuments of Lisbon: belem_tower, castle_hill, triumph_arch. */
export const lisbon: Partial<Record<LandmarkId, ModelFn>> = { belem_tower: belemTower, castle_hill: castleHill, triumph_arch: triumphArch };
