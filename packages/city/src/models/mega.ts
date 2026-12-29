import { ISLE, MEGA_FIELD } from "@b2b/plan";
import { mix, type MeshBuilder } from "../mesh";
import { GOLD, IRON, WATER, bit, deck, disc, flag, lamp, lit, sign, slab, tree } from "./kit";
import type { ModelCtx, ModelFn } from "./types";
import { crane, digger, heap } from "./works";

/** 0 = not there, 1 = being built, 2 = ready. */
export type Stage = 0 | 1 | 2;
/** The look of the field for big plans: "rail.<lines that are open>.<a line being built>", "space.<pads>.<halls>.<rocket>.<big rocket>.<a rocket waits>" or nothing. */
export const readMega = (s?: string): { kind: "" | "rail" | "space"; n: number[] } => { const [k, ...r] = (s ?? "").split("."); return { kind: k === "rail" || k === "space" ? k : "", n: r.map((x) => Number(x) || 0) }; };
/** The look of an island: "<beach|homes|port>.<sand>.<streets>.<east>.<west>.<tower>". */
export const readIsle = (s?: string): { style: "beach" | "homes" | "port"; n: Stage[] } => { const [k, ...r] = (s ?? "").split("."); return { style: k === "beach" || k === "homes" ? k : "port", n: [0, 1, 2, 3, 4].map((i) => (Number(r[i]) || 0) as Stage) }; };

const W = MEGA_FIELD.w, D = MEGA_FIELD.d, WHITE = "#f7f5ef", STONE = "#e6dfd0";
const part = (c: ModelCtx) => Math.min(0.99, Math.max(0.03, c.progress ?? 0.5));

// ───────────────────────── The station ─────────────────────────

/** A white train with a long nose, looking along +x. */
function train(b: MeshBuilder, x: number, z: number, cars: number, color: string): void {
  for (let i = 0; i < cars; i++) {
    const cx = x - i * 1.62; lit(b, () => { bit(b.paint(WHITE), cx, 0.09, z, 1.56, 0.3, 0.36); b.paint("#31435c").glow(0.5).box(cx, 0.22, z, 1.4, 0.09, 0.366, { foot: 0, open: true }); });
    b.paint(color); bit(b, cx, 0.13, z, 1.57, 0.05, 0.37); b.paint("#dfe3e6"); bit(b, cx, 0.39, z, 1.5, 0.03, 0.26);
  }
  for (const s of [1, -1]) {
    const nx = s > 0 ? x + 0.78 : x - (cars - 1) * 1.62 - 0.78, y0 = 0.09;
    b.paint(WHITE); const p = (dx: number, y: number, dz: number): [number, number, number] => [nx + s * dx, y, z + dz];
    const f = (a: [number, number, number], q: [number, number, number], r: [number, number, number], t: [number, number, number]) => (s > 0 ? b.quad(a, q, r, t) : b.quad(t, r, q, a));
    f(p(0, 0.39, 0.18), p(0.62, 0.17, 0.09), p(0.62, 0.17, -0.09), p(0, 0.39, -0.18)); f(p(0, y0, 0.18), p(0.62, y0, 0.09), p(0.62, 0.17, 0.09), p(0, 0.39, 0.18)); f(p(0, 0.39, -0.18), p(0.62, 0.17, -0.09), p(0.62, y0, -0.09), p(0, y0, -0.18)); f(p(0.62, y0, 0.09), p(0.62, y0, -0.09), p(0.62, 0.17, -0.09), p(0.62, 0.17, 0.09));
    b.paint("#2b3a50").glow(0.35); f(p(0.1, 0.366, 0.12), p(0.34, 0.281, 0.09), p(0.34, 0.281, -0.09), p(0.1, 0.366, -0.12));
  }
}
function rails(b: MeshBuilder, x0: number, x1: number, z: number): void {
  if (x1 - x0 < 0.3) return;
  deck(b, (x0 + x1) / 2, 0.036, z, x1 - x0, 0.62, "#a59d90", "gravel"); b.paint("#7b7266"); b.detail("near"); for (let x = x0 + 0.15; x < x1; x += 0.36) bit(b, x, 0.038, z, 0.1, 0.018, 0.5); b.detail("main"); b.paint("#d5d8da"); for (const k of [-0.15, 0.15]) bit(b, (x0 + x1) / 2, 0.056, z + k, x1 - x0, 0.022, 0.03);
}
/** Four tracks under one long roof of glass, and a hall with a clock. */
const railField = (b: MeshBuilder, c: ModelCtx, open: number, going: boolean): void => {
  const own = c.accent ?? "#7a4d8f", p = part(c), up = open ? 1 : p, Z = [-3.55, -2.75, -1.25, -0.45], span = (k: number) => Math.min(1, Math.max(0, up * 1.5 - k));
  deck(b, 0, 0.034, -2, W - 0.4, 5.4, c.style.ground.plaza ?? STONE, "paving");
  Z.forEach((z, i) => rails(b, -W / 2 + 0.05, -W / 2 + 0.05 + (W - 0.1) * Math.min(1, up * (1.7 - i * 0.18)), z));
  for (const z of [-4.35, -2, 0.42]) { const l = 9.4 * span(0); if (l > 0.4) { bit(b.paint("#d9d3c6"), -4.7 + l / 2 + 0.2, 0.03, z, l, 0.14, 0.72); bit(b.paint("#f2d36b"), -4.7 + l / 2 + 0.2, 0.17, z + 0.33, l, 0.006, 0.04); bit(b, -4.7 + l / 2 + 0.2, 0.17, z - 0.33, l, 0.006, 0.04); } }
  // The roof: thin white ribs, with glass between them, that go up one after the other.
  const n = 11, X = (i: number) => -4.5 + i * 0.94, arc = (t: number): [number, number] => [Math.sin(t) * 2.22, 0.34 + Math.cos(t) * 1.55], A = 1.5, ribs = Math.round(n * span(0.35)), glass = Math.round((n - 1) * span(0.55));
  b.paint(WHITE); for (let i = 0; i < ribs; i++) { const pts = Array.from({ length: 13 }, (_, k): [number, number, number] => { const [z, y] = arc(-A + (k / 12) * 2 * A); return [X(i), y, z - 2]; }); b.tube(pts, i === 0 || i === n - 1 ? 0.07 : 0.042, 5); for (const s of [-1, 1]) b.beam([X(i), 0.03, -2 + s * 2.21], [X(i), 0.46, -2 + s * 2.21], 0.09); }
  for (let i = 0; i < glass; i++) for (let k = 0; k < 8; k++) { if (k === 3 || k === 4) continue; const [z0, y0] = arc(-A + (k / 8) * 2 * A), [z1, y1] = arc(-A + ((k + 1) / 8) * 2 * A); b.paint(k % 2 ? "#bfe0ea" : "#d3ebf0").glow(0.12); b.quad([X(i), y0, z0 - 2], [X(i), y1, z1 - 2], [X(i + 1), y1, z1 - 2], [X(i + 1), y0, z0 - 2]); b.quad([X(i + 1), y0 - 0.01, z0 - 2], [X(i + 1), y1 - 0.01, z1 - 2], [X(i), y1 - 0.01, z1 - 2], [X(i), y0 - 0.01, z0 - 2]); }
  // The hall in front, with a square.
  deck(b, 0.2, 0.036, 3.15, 10.4, 3.9, STONE, "paving"); const h = 0.95 * span(0.25);
  if (h > 0.08) { lit(b, () => b.paint("#ffffff", "lobby").box(0.2, 0.03, 1.55, 6.6, h, 1.15, { floors: 2 * span(0.25), bay: 0.5, foot: 0 })); if (span(0.7) > 0.2) { slab(b.paint(WHITE), 0.2, 0.03 + h, 1.62, 7.3, 0.09, 1.6); b.paint(own); bit(b, 0.2, 0.1 + h, 2.43, 7.3, 0.05, 0.02); for (const x of [-3, -1.4, 0.2, 1.8, 3.4]) b.paint(WHITE).cyl(x, 0.03, 2.3, 0.05, h, { seg: 7, cap: false }); } }
  if (open) {
    b.paint(WHITE).box(4.7, 0.03, 1.6, 0.62, 2.5, 0.62, { foot: 0 }); b.paint(own).hip(4.7, 2.53, 1.6, 0.7, 0.7, 0.4); for (const s of [0, 1]) { b.push().move(4.7, 0, 1.6).turn(s * Math.PI / 2); b.paint(GOLD); disc(b, 0, 2.05, 0.3, 0.25, 0.03); b.paint("#fffdf6").glow(0.5); disc(b, 0, 2.05, 0.318, 0.21, 0.03); b.paint("#3b3f48").beam([0, 2.05, 0.35], [0, 2.2, 0.35], 0.022).beam([0, 2.05, 0.35], [0.11, 2.0, 0.35], 0.022); b.pop(); }
    train(b, 3.4, Z[1]!, 4, own); if (open > 1) train(b, 1.2, Z[2]!, 4, own); if (open > 1 || c.seed > 0.5) train(b, 6, Z[3]!, 3, GOLD);
    sign(b, "bean", 0.2, 1.36, 2.36, 0.42, own); for (const x of [-4.2, -2.2, 2.6]) flag(b, x, 0.03, 4.7, 1.25, own);
    for (const [x, z] of [[-4.5, 3.4], [-4.5, 4.4], [5, 3.5], [5, 4.5], [-1, 4.4], [1.4, 4.4]] as const) tree(b, c, x, z, 0.75); for (const x of [-3.2, -0.2, 2.9]) lamp(b, x, 0.03, 3.6, 0.45);
    b.paint("#ffffff"); for (let i = 0; i < 4; i++) { bit(b.paint(i % 2 ? "#f0c04a" : "#e8e4da"), -3 + i * 0.62, 0.05, 3.05, 0.4, 0.13, 0.2); bit(b.paint("#42566d"), -3 + i * 0.62, 0.18, 3.05, 0.24, 0.07, 0.17); }
  } else { crane(b, -5.6, 0.9, 3.4, 2.6, 0.5); crane(b, 5.7, -1.6, 2.9, 2.3, 2.6); digger(b, 2.6, 0.04, 3.4, 0.6); digger(b, -2.4, 0.04, 4.1, 2.4); heap(b, 4.4, 4.2, 0.5, "#c9a878"); heap(b, -4.5, 4.1, 0.4); }
  // Another line on its way: new rails wait next to the old ones.
  if (going && open) { crane(b, -6.2, 1.1, 2.6, 1.9, 0.3); heap(b, -6.1, 2.4, 0.36, "#a59d90"); b.paint("#d5d8da"); for (let i = 0; i < 5; i++) bit(b, -5.4, 0.04 + (i % 2) * 0.05, 2.9 + i * 0.12, 1.7, 0.045, 0.05); }
};

// ───────────────────────── The spaceport ─────────────────────────

/** A rocket on its feet. `h` high, `r` thick. */
export function rocket(b: MeshBuilder, x: number, z: number, h: number, r: number, color: string, y = 0.2): void {
  b.paint("#3c4048").cyl(x, y - 0.09, z, r * 0.55, 0.1, { r2: r * 0.4, seg: 10 });
  b.paint(WHITE).cyl(x, y, z, r, h * 0.72, { seg: 14, cap: false }); b.paint(color).cyl(x, y + h * 0.2, z, r * 1.02, h * 0.07, { seg: 14, cap: false }).cyl(x, y + h * 0.66, z, r * 1.02, h * 0.06, { seg: 14, cap: false });
  b.paint(WHITE).lathe(x, y + h * 0.72, z, [[r, 0], [r * 1.12, h * 0.03], [r * 1.12, h * 0.13], [r * 0.86, h * 0.2], [r * 0.45, h * 0.26], [0.001, h * 0.285]], 14);
  b.paint("#39424f"); for (let i = 0; i < 4; i++) { const a = (i / 4) * 2 * Math.PI + 0.4; b.beam([x + Math.cos(a) * r, y + h * 0.12, z + Math.sin(a) * r], [x + Math.cos(a) * r * 2.1, y - 0.12, z + Math.sin(a) * r * 2.1], r * 0.22); }
}
/** A round pad with a tower of steel next to it. */
function pad(b: MeshBuilder, x: number, z: number, r: number, h: number, p: number, color: string): void {
  b.paint("#cfcac0").cyl(x, 0.03, z, r, 0.05, { seg: 28 }); if (p < 1) { b.paint("#c9a878").cyl(x, 0.08, z, r * 0.8 * (1 - p), 0.01, { seg: 20 }); }
  if (p < 0.4) { digger(b, x - r * 0.3, 0.09, z + r * 0.4, 0.8); heap(b, x + r * 0.5, z + r * 0.2, 0.3, "#c9a878"); return; }
  b.paint("#8f959b").cyl(x, 0.08, z, r * 0.36, 0.03, { seg: 18 }); b.paint("#f2d36b").cyl(x, 0.082, z, r * 0.78, 0.004, { seg: 28 }); b.paint("#d8d3c9").cyl(x, 0.084, z, r * 0.73, 0.004, { seg: 28 });
  const H = h * Math.min(1, (p - 0.4) / 0.55), tx = x - r * 0.62, q = 0.13; b.paint(p < 1 ? "#f0b53c" : color);
  for (const i of [-q, q]) for (const k of [-q, q]) b.beam([tx + i, 0.08, z + k], [tx + i, 0.08 + H, z + k], 0.035);
  for (let y = 0; y < H - 0.2; y += 0.36) { b.beam([tx - q, 0.08 + y, z + q], [tx + q, 0.4 + y, z + q], 0.02); b.beam([tx + q, 0.08 + y, z + q], [tx + q, 0.4 + y, z - q], 0.02); slab(b, tx, 0.4 + y, z, 0.32, 0.025, 0.32); }
  if (p >= 1) { b.paint("#c4cad0"); for (const f of [0.5, 0.82]) b.beam([tx + q, H * f, z], [x - r * 0.14, H * f, z], 0.055); b.paint("#ff6b57").glow(1).ball(tx, 0.16 + H, z, 0.05, 6, 4); }
  for (const a of [0.7, 2.4, 5.2]) { const lx = x + Math.cos(a) * r * 1.02, lz = z + Math.sin(a) * r * 1.02; b.paint(IRON).beam([lx, 0.05, lz], [lx, 0.9, lz], 0.03); b.paint("#fff3c9").glow(0.9); bit(b, lx, 0.88, lz, 0.14, 0.09, 0.05); }
}
const spaceField = (b: MeshBuilder, c: ModelCtx, n: readonly number[]): void => {
  const [ground = 0, halls = 0, small = 0, big = 0, wait = 0] = n, own = c.accent ?? "#7a4d8f", p = part(c), k = (x: number) => (x === 2 ? 1 : x === 1 ? p : 0);
  deck(b, 0.3, 0.034, 0.9, 13, 0.55, "#8e8f8d", "gravel"); deck(b, -2.9, 0.035, -1.2, 0.5, 4.2, "#8e8f8d", "gravel"); deck(b, 3.5, 0.035, -1.2, 0.5, 4.2, "#8e8f8d", "gravel");
  if (ground) { pad(b, -3.6, -3, 1.75, 2.5, k(ground), own); pad(b, 3.3, -2.75, 2.25, 4.1, k(ground) * (ground === 2 ? 1 : 0.8), own); }
  if (halls) {
    const h = k(halls), H = 2 * h;
    // The tall hall where a rocket is put together, the control room, a dish and round tanks.
    b.paint(h < 1 ? "#d9d2c4" : WHITE).box(-4.7, 0.03, 3.1, 2.5, H, 2.3, { foot: 0 }); if (h === 1) { slab(b.paint(own), -4.7, 2.03, 3.1, 2.62, 0.1, 2.42); b.paint("#cdd3d8"); for (let i = 0; i < 5; i++) bit(b, -4.7, 0.05 + i * 0.36, 4.26, 1.5, 0.33, 0.02); sign(b, "bean", -4.7, 1.93, 4.3, 0.34, own); } else crane(b, -3.1, 2.1, 3, 1.7, 2.6);
    if (h > 0.4) { lit(b, () => b.paint("#ffffff", "lobby").box(0.2, 0.03, 3.2, 3.4, 0.62 * Math.min(1, h * 1.2), 1.3, { floors: 0.99, bay: 0.42, foot: 0 })); slab(b.paint("#dfe4e8"), 0.2, 0.65, 3.2, 3.6, 0.07, 1.5); }
    if (h === 1) {
      lit(b, () => b.paint("#ffffff", "lobby").cyl(0.2, 0.72, 3.1, 0.52, 0.4, { seg: 16, floors: 0.99, bays: 10, cap: false })); b.paint(own).cyl(0.2, 1.12, 3.1, 0.6, 0.06, { seg: 16 });
      b.paint(IRON).cyl(3.1, 0.03, 3.4, 0.13, 0.75, { r2: 0.08, seg: 8 }); b.push().move(3.1, 0.95, 3.4).turn(-0.6).tilt(-0.75); b.paint(WHITE).lathe(0, 0, 0, [[0.05, 0], [0.4, 0.06], [0.68, 0.22], [0.8, 0.4]], 18); b.paint("#cfd6da").lathe(0, 0.012, 0, [[0.8, 0.4], [0.68, 0.23], [0.4, 0.07], [0.001, 0.01]], 18); b.paint(IRON).beam([0, 0.05, 0], [0, 0.62, 0], 0.03).ball(0, 0.64, 0, 0.06, 6, 4); b.pop();
      for (const [x, z] of [[5.2, 2.6], [5.2, 3.7], [6.2, 3.1]] as const) { b.paint("#dfe4e8"); for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.28; b.beam([x + Math.cos(a) * 0.28, 0.03, z + Math.sin(a) * 0.28], [x + Math.cos(a) * 0.28, 0.4, z + Math.sin(a) * 0.28], 0.03); } b.paint(WHITE).ball(x, 0.62, z, 0.42, 14, 9); b.paint(own).cyl(x, 0.6, z, 0.425, 0.05, { seg: 16, cap: false }); }
      for (const x of [-2.1, 2.4]) flag(b, x, 0.03, 4.7, 1.3, own);
    }
  }
  // A rocket that is being made lies on its side in front of the hall; a ready one stands up.
  if (small === 1) { b.push().move(-1.5, 0.32, 1.95).tilt(0, Math.PI / 2 - 0.0001); b.paint(WHITE).cyl(0, -1.5, 0, 0.2, 2.6 * Math.max(0.25, p), { seg: 12 }); b.pop(); for (const x of [-0.6, 0.6]) bit(b.paint("#f0b53c"), x - 0.2, 0.03, 1.95, 0.1, 0.14, 0.5); }
  if (small === 2) rocket(b, -3.6, -3, 2.35, 0.2, own);
  if (big === 1) { const h = 3.6 * Math.max(0.15, p); b.paint(WHITE).cyl(3.3, 0.2, -2.75, 0.4, h * 0.72, { seg: 16 }); b.paint("#3c4048").cyl(3.3, 0.1, -2.75, 0.3, 0.12, { seg: 12 }); crane(b, 4.7, -3.9, h + 1.2, 1.9, 2.5); }
  if (big === 2) rocket(b, 3.3, -2.75, 3.9, 0.4, own, 0.24);
  if (wait) { // Steam at its feet: somebody is about to press a button.
    const [x, z] = wait === 2 ? [3.3, -2.75] : [-3.6, -3]; b.paint("#ffffff").glow(0.1).sway(0.3); for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3, r = 0.5 + (i % 2) * 0.22; b.ball(x + Math.cos(a) * r, 0.22 + (i % 3) * 0.05, z + Math.sin(a) * r, 0.2 + (i % 2) * 0.06, 9, 6); } b.sway(0);
  }
  if (!halls) for (const [x, z] of [[-5.6, 3.4], [-4.4, 4.3], [0.4, 4.2], [5.7, 3.8]] as const) tree(b, c, x, z, 0.7);
};

/** The field for big plans outside a city: grass with sticks and strings, later a station or a spaceport. */
export const mega: ModelFn = (b, c) => {
  const l = readMega(c.look), st = c.style, grass = l.kind === "space" ? mix(st.ground.sand, st.ground.lawn, 0.35) : mix(st.ground.lawn, st.ground.grass, 0.5), own = c.accent ?? "#7d8a99";
  deck(b, 0, 0.03, 0, W, D, grass, "grass");
  if (l.kind === "rail") return railField(b, c, l.n[0] ?? 0, !!l.n[1]);
  if (l.kind === "space") return spaceField(b, c, l.n);
  if (c.look === undefined) { for (const [x, z] of [[-5.6, 3.9], [-3.1, -3.6], [1.2, -4.2], [5.4, -2.2], [3.6, 3.7], [-0.6, 1.1], [-5.9, -1.2]] as const) tree(b, c, x, z, 0.8); return; }
  // Nothing yet: a drawing on the ground, and a hut of somebody with a plan.
  b.paint("#e9785a"); const P: [number, number][] = [[-5, -3.5], [4.6, -3.5], [4.6, 2.6], [-5, 2.6]];
  P.forEach(([x, z], i) => { const [q, w] = P[(i + 1) % 4]!; b.beam([x, 0.03, z], [x, 0.34, z], 0.05); b.beam([x, 0.27, z], [q, 0.27, w], 0.012); for (let k = 1; k < 5; k++) bit(b, x + ((q - x) * k) / 5, 0.03, z + ((w - z) * k) / 5, 0.045, 0.2, 0.045); });
  bit(b.paint("#f4f0e6"), 3.1, 0.03, 4.1, 1.3, 0.48, 0.6); slab(b.paint(own), 3.1, 0.51, 4.1, 1.42, 0.06, 0.72); b.paint(IRON).beam([-0.6, 0.03, 4.2], [-0.6, 0.62, 4.2], 0.04).beam([1.1, 0.03, 4.2], [1.1, 0.62, 4.2], 0.04); bit(b.paint("#fffdf6"), 0.25, 0.36, 4.2, 1.9, 0.62, 0.04); bit(b.paint(mix("#8fc3d9", own, 0.3)), 0.25, 0.42, 4.225, 1.7, 0.5, 0.01);
  for (const [x, z] of [[-6, 4.3], [-4.7, 4.6], [6, -4.5], [-6.1, -4.6], [5.9, 0.4]] as const) tree(b, c, x, z, 0.8); digger(b, -1.6, 0.04, -0.6, 0.6); heap(b, -0.6, -1.1, 0.36, "#c9a878");
};

// ───────────────────────── The island ─────────────────────────

/** The coast of the island, as a part of its full size. */
const coast = (k: number, r = 1): [number, number][] => Array.from({ length: 44 }, (_, i) => { const a = (i / 44) * 2 * Math.PI, w = 1 + 0.055 * Math.sin(a * 3 + 0.8) + 0.035 * Math.sin(a * 5 + 2); return [Math.cos(a) * (ISLE.w / 2 - 0.35) * w * k * r * 0.93, -Math.sin(a) * (ISLE.d / 2 - 0.35) * w * k * r * 0.93] as [number, number]; }).reverse();
const HOUSES = ["#f6e3c5", "#f3c9b0", "#cfe0d8", "#f2d98f", "#dfe6ee", "#eeb9a4"];
function block(b: MeshBuilder, x: number, z: number, w: number, d: number, h: number, wall: string, top: string): void {
  lit(b, () => b.paint(wall, "win_wide").box(x, 0.12, z, w, h, d, { floors: Math.max(1, Math.round(h / 0.36)), bay: 0.36, foot: 0 })); slab(b.paint(top), x, 0.12 + h, z, w + 0.07, 0.05, d + 0.07);
}
/** One side of the island: hotels with pools, homes with gardens or a harbour with boxes. `p` 0..1. */
function side(b: MeshBuilder, c: ModelCtx, style: "beach" | "homes" | "port", s: 1 | -1, p: number): void {
  const own = c.accent ?? "#7a4d8f", pop = (i: number, n: number) => p >= 1 || p * n > i, rise = (i: number, n: number) => Math.min(1, Math.max(0.12, p >= 1 ? 1 : p * n - i));
  if (style === "beach") {
    const H: [number, number, number, number, number][] = [[2.1, -2.6, 1.3, 0.8, 1.9], [4.1, -2.1, 0.85, 1.4, 1.35], [3.7, 0.9, 1.5, 0.75, 1.65], [2, 2.75, 0.8, 1.2, 1.05]];
    H.forEach(([x, z, w, d, h], i) => { if (!pop(i, 4)) return; const k = rise(i, 4); block(b, s * x, z, w, d, h * k, i % 2 ? "#fbf4e6" : "#ffffff", k < 1 ? "#cfc6b8" : i % 2 ? "#e98d6b" : own); if (k < 1) crane(b, s * x - 0.7, z - 0.6, h + 0.9, 1.1, 0.7); });
    if (p >= 1) { for (const [x, z] of [[2.7, -1], [2.2, 1.55]] as const) { b.paint("#fffaf0").cyl(s * x, 0.12, z, 0.52, 0.04, { seg: 16 }); b.paint(WATER).glow(0.05).cyl(s * x, 0.165, z, 0.42, 0.004, { seg: 16 }); } b.detail("near"); for (let i = 0; i < 7; i++) { const a = -0.95 + i * 0.32, x = s * Math.cos(a) * 6.05, z = Math.sin(a) * 5.1; b.paint(i % 2 ? "#f0c04a" : "#e96f5a").cyl(x, 0.34, z, 0.2, 0.09, { r2: 0.01, seg: 8 }); b.paint("#ffffff").beam([x, 0.05, z], [x, 0.36, z], 0.018); } b.detail("main"); }
  }
  if (style === "homes") {
    const L: [number, number][] = [[1.7, -3.2], [3, -3.1], [4.3, -2.4], [1.7, -1.7], [3.1, -1.5], [4.7, -0.8], [1.7, 1.6], [3.1, 1.6], [4.6, 1.2], [1.8, 3.1], [3.2, 2.9]];
    L.forEach(([x, z], i) => { if (!pop(i, L.length)) return; const wall = HOUSES[(i * 3 + (s > 0 ? 1 : 0)) % HOUSES.length]!, h = 0.42 + (i % 3) * 0.16; deck(b, s * x, 0.125, z, 1.12, 1.05, "#a9cc86", "grass"); lit(b, () => b.paint(wall, "win_wide").box(s * x - 0.1, 0.12, z - 0.12, 0.72, h, 0.6, { floors: h > 0.6 ? 2 : 1, bay: 0.3, foot: 0 })); b.paint(i % 2 ? "#c9694a" : "#8a5f52", "tiles").hip(s * x - 0.1, 0.12 + h, z - 0.12, 0.84, 0.72, 0.26); if (p >= 1 && i % 3 === 0) { b.paint(WATER).glow(0.05).box(s * x + 0.3, 0.13, z + 0.3, 0.34, 0.01, 0.24, { foot: 0 }); } });
    if (p < 1) crane(b, s * 2.4, 0.3, 2.1, 1.7, 0.6);
  }
  if (style === "port") {
    const col = ["#c9573f", "#3f7fae", "#e0a93c", "#4d9a5b", "#8c8f99"]; deck(b, s * 3.2, 0.125, 0, 3.7, 6.6, "#bdb9b0", "paving");
    for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { if (!pop(i * 3 + j, 18)) continue; const x = s * (2 + j * 0.98), z = -2.9 + i * 0.52, n = 1 + ((i * 7 + j * 5 + (s > 0 ? 2 : 0)) % 3); for (let k = 0; k < n; k++) bit(b.paint(col[(i + j * 2 + k) % 5]!), x, 0.13 + k * 0.23, z, 0.9, 0.22, 0.36); }
    if (p > 0.5) { block(b, s * 2.5, 1.5, 1.9, 1, 0.55, "#e9e4d8", own); block(b, s * 2.6, 2.75, 1.5, 0.8, 0.45, "#dfe4e8", "#8fa0ad"); }
    for (const z of [-2.1, 0.6]) if (p > 0.7) { const x = s * 5.15; b.paint(own); for (const i of [-0.32, 0.32]) for (const k of [-0.3, 0.3]) b.beam([x + i, 0.1, z + k], [x + i, 1.55, z + k], 0.06); b.beam([x - s * 1.1, 1.55, z], [x + s * 1.35, 1.55, z], 0.09); b.beam([x, 1.55, z], [x, 2, z], 0.06); b.beam([x, 2, z], [x + s * 1.2, 1.6, z], 0.03); }
  }
}
/** An island in the sea: sand first, then streets, both sides, and a tower for the postcards. Before that there is only sea. */
export const isle: ModelFn = (b, c) => {
  const { style, n } = readIsle(c.look), [sand = 0, shore = 0, east = 0, west = 0, tower = 0] = n, p = part(c), own = c.accent ?? "#7a4d8f"; if (!sand) return;
  const k = sand === 2 ? 1 : 0.22 + 0.76 * Math.sqrt(p), S = "#f0dcae", G = mix(c.style.ground.grass, c.style.ground.lawn, 0.5);
  b.paint(mix(S, "#8fd0d8", 0.45), "sand").flat(coast(k, 1.07), 0.012, 1); b.paint(S, "sand").prism(coast(k), 0, 0.045, { foot: 0, top: { color: S, layer: "sand" } });
  if (sand === 1) {
    // Two ships spray an arc of sand; the hill grows under it.
    heap(b, 0.4, -0.5, 1.5 * k + 0.4, "#ecd5a2"); heap(b, -1.6 * k, 0.9 * k, 0.9 * k + 0.2, "#e6cd98"); if (p > 0.3) digger(b, 1.4 * k, 0.05, 1.4 * k, 2);
    for (const [x, z, t] of [[-6.1, 4.6, 0.6], [6.2, 3.8, 2.5]] as const) { b.push().move(x, 0.02, z).turn(t); b.paint("#b5443a").box(0, 0, 0, 1.9, 0.2, 0.55, { foot: 0 }); b.paint("#f4f0e6"); bit(b, -0.55, 0.2, 0, 0.45, 0.42, 0.4); b.paint("#d9b877"); bit(b, 0.28, 0.2, 0, 0.95, 0.06, 0.4); b.paint(IRON).beam([0.9, 0.2, 0], [1.05, 0.55, 0], 0.06); b.pop(); const d = Math.hypot(x, z), q = [x - (x / d) * 1, z - (z / d) * 1]; b.paint("#e9cf98"); b.tube(Array.from({ length: 9 }, (_, i): [number, number, number] => { const u = i / 8, m = 1 - u * (1 - (k * 2.6) / d); return [q[0]! * m, 0.55 + Math.sin(Math.PI * (0.12 + u * 0.88)) * 1.35 - u * 0.35, q[1]! * m]; }), 0.075, 6); }
    return;
  }
  const green = shore === 2 ? 1 : shore === 1 ? 0.25 + 0.7 * p : 0;
  if (green) { b.paint(G, "grass").prism(coast(0.84 * Math.sqrt(green)), 0.045, 0.12, { foot: 0, top: { color: G, layer: "grass" } });
    const L = green; deck(b, 0, 0.128, 0, 0.62, 9.3 * L, "#8e8f8d", "gravel"); deck(b, 0, 0.129, 0.1, 11 * L, 0.5, "#8e8f8d", "gravel"); b.detail("near"); b.paint("#f3eedd"); for (let i = -4; i <= 4; i++) bit(b, 0, 0.13, i * 1.0 * L, 0.04, 0.004, 0.36); b.detail("main"); }
  if (shore === 1) { crane(b, 1.4, 1.5, 2.2, 1.7, 0.5); digger(b, -1.4, 0.13, 1.1, 1.8); digger(b, 1.9, 0.13, -1.5, 3.6); heap(b, -2.2, -1.6, 0.5, "#c9a878"); }
  if (shore === 2) {
    // A white bridge that ends at a small harbour, palms along the beach.
    b.paint(WHITE).beam([0, 0.2, 4.4], [0, 0.34, 6.45], 0.05).beam([-0.34, 0.2, 4.4], [-0.34, 0.34, 6.45], 0.05); deck(b, 0, 0.13, 5.35, 0.62, 2.2, "#c6b08a", "wood"); b.paint("#f7f3e8"); for (const [x, z, t] of [[0.75, 5.6, 0.2], [-0.8, 5.9, -0.3], [0.8, 6.2, 0.1]] as const) { b.push().move(x, 0.03, z).turn(t); bit(b, 0, 0, 0, 0.5, 0.1, 0.2); b.paint(IRON).beam([0, 0.1, 0], [0, 0.72, 0], 0.018); b.paint("#ffffff").tri([0.02, 0.16, 0], [0.24, 0.16, 0], [0.02, 0.7, 0]).tri([0.02, 0.7, 0], [0.24, 0.16, 0], [0.02, 0.16, 0]); b.pop(); }
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * Math.PI + 0.2; if (Math.abs(Math.cos(a)) < 0.2 && Math.sin(a) < 0) continue; const x = Math.cos(a) * 5.35, z = -Math.sin(a) * 4.45; if (style === "port" && Math.abs(x) > 4) continue; palm(b, x, z, 0.8 + (i % 3) * 0.12, i); }
  }
  if (east) side(b, c, style, 1, east === 2 ? 1 : p); if (west) side(b, c, style, -1, west === 2 ? 1 : p);
  if (tower) {
    const H = 5.4, h = tower === 2 ? 1 : Math.max(0.08, p), N = 18, m = Math.max(2, Math.round(N * h)); b.paint("#efe9dc").cyl(0, 0.12, -2.9, 1.15, 0.12, { seg: 24 });
    for (let i = 0; i < m; i++) { const t = i / N, r = 0.74 - 0.42 * t; b.push().move(0, 0.24 + i * (H / N), -2.9).turn(t * 2.4); lit(b, () => b.paint("#ffffff", "glass").box(0, 0, 0, r * 1.42, H / N - 0.035, r * 1.42, { floors: 0.99, bay: 0.4, foot: 0 })); slab(b.paint(i % 6 === 5 ? own : WHITE), 0, H / N - 0.035, 0, r * 1.5, 0.035, r * 1.5); b.pop(); }
    if (tower === 2) { b.paint(GOLD).cyl(0, 0.24 + H, -2.9, 0.09, 0.9, { r2: 0.012, seg: 8 }); b.paint("#ff6b57").glow(1).ball(0, 1.16 + H, -2.9, 0.05, 6, 4); sign(b, "bean", 0, 0.62, -1.9, 0.4, own); } else crane(b, 1.15, -3.7, 0.24 + H * h + 1.3, 1.5, 2.2);
  } else if (shore === 2) for (const [x, z] of [[-0.7, -3.1], [0.7, -3.4], [0.8, -2.3]] as const) tree(b, c, x, z, 0.7, 0.12);
  if (east === 2) flag(b, 0.6, 0.12, 3.9, 1.2, own);
};
function palm(b: MeshBuilder, x: number, z: number, h: number, i: number): void {
  const t = i * 1.7, tx = x + Math.cos(t) * 0.12, tz = z + Math.sin(t) * 0.12, y = 0.08 + h * 0.78; b.paint("#a57f56").beam([x, 0.05, z], [tx, y, tz], 0.05, 0.035); b.paint(i % 2 ? "#5f9a4c" : "#6fab55").sway(0.3);
  for (let k = 0; k < 6; k++) { const a = t + (k / 6) * 2 * Math.PI, cx = Math.cos(a), cz = Math.sin(a), r = 0.36 * h; b.tri([tx, y + 0.02, tz], [tx + cx * r * 0.55 - cz * 0.075, y + 0.06, tz + cz * r * 0.55 + cx * 0.075], [tx + cx * r, y - 0.1, tz + cz * r]).tri([tx, y + 0.02, tz], [tx + cx * r, y - 0.1, tz + cz * r], [tx + cx * r * 0.55 + cz * 0.075, y + 0.06, tz + cz * r * 0.55 - cx * 0.075]); }
  b.sway(0);
}
