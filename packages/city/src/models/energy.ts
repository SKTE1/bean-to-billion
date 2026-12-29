import { ENERGY_FIELD } from "@b2b/plan";
import { darken, lighten, mix, type MeshBuilder } from "../mesh";
import { IRON, bit, deck, flag, lamp, lit, sign, slab, tree } from "./kit";
import { desert, meadow } from "./meadow";
import type { ModelFn } from "./types";
import { crane, digger, fence, heap } from "./works";

/** What stands on the power field of a city: how many of each, how many are still being built, and whether they are yours. */
export interface EnergyLook { sun: number; wind: number; atom: number; soon: { sun: number; wind: number; atom: number }; own: boolean }
export const energyLook = (l: EnergyLook): string => [l.sun, l.wind, l.atom, l.soon.sun, l.soon.wind, l.soon.atom, +l.own].join(".");
export function readEnergy(s?: string): EnergyLook { const [a, b, c, d, e, f, g] = (s ?? "").split(".").map((x) => Number(x) || 0); return { sun: a ?? 0, wind: b ?? 0, atom: c ?? 0, soon: { sun: d ?? 0, wind: e ?? 0, atom: f ?? 0 }, own: g === 1 }; }

const PALE = "#f4f2ec", W = ENERGY_FIELD.w, D = ENERGY_FIELD.d;
/** Where each block stands: sun in front on the left, windmills behind it, the big ones on the right. */
const SUN = [0, 1, 2, 3, 4, 5].map((i): [number, number] => [-5.6 + (i % 3) * 2.42, 1.35 + Math.floor(i / 3) * 2.45]);
const WIND = [0, 1, 2, 3].map((i): [number, number] => [-5.5 + i * 1.95, -3.05]), ATOM: [number, number][] = [[4.35, -3.1], [4.35, 0.95]];

/** Rows of panels that look at the sun. */
const sunPark: ModelFn = (b, c) => {
  const p = c.progress; deck(b, 0, 0.034, 0, 2.3, 2.3, p === undefined ? "#b9c08a" : "#d8c29a", "grass");
  if (p !== undefined && p < 0.95) { digger(b, 0.55, 0.04, 0.75, 0.4); heap(b, -0.7, 0.85, 0.24, "#c9a878"); }
  for (let r = 0; r < 4; r++) {
    const got = p === undefined ? 4 : Math.floor(Math.max(0, p * 16 - r * 4)); if (r === 3 && p !== undefined) break;
    const z = -0.84 + r * 0.56; b.push().move(0, 0.2, z).tilt(0.5);
    b.paint("#e6ebf0"); bit(b, 0, -0.012, 0, 2.12, 0.02, 0.4);
    for (let i = 0; i < Math.min(4, got); i++) { b.paint(i % 2 ? "#24457f" : "#2b5192").glow(0.04); bit(b, -0.795 + i * 0.53, 0.008, 0, 0.5, 0.014, 0.37); }
    b.pop(); b.paint(IRON); for (const x of [-0.8, 0, 0.8]) b.beam([x, 0.03, z - 0.05], [x, 0.2, z - 0.05], 0.03);
  }
};
/** One windmill: three long blades on a thin tower. */
function mill(b: MeshBuilder, x: number, z: number, h: number, turn: number, p?: number): void {
  const R = h * 0.4; deck(b, x, 0.036, z, 0.5, 0.5, "#cfcabb");
  if (p !== undefined) { // The tower goes up ring by ring; the blades wait on the grass.
    const up = Math.max(0.1, Math.min(1, p * 1.25)); b.paint(PALE).cyl(x, 0.03, z, 0.095, h * up, { r2: 0.095 - 0.045 * up, seg: 9 }); crane(b, x - 0.42, z - 0.2, h * up + 0.7, 0.8, 0.5);
    for (let i = 0; i < 3; i++) { b.paint(PALE); bit(b, x - 0.05, 0.045 + i * 0.03, z + 0.5 + i * 0.09, R * 0.95, 0.03, 0.08); } return;
  }
  b.paint(PALE).cyl(x, 0.03, z, 0.095, h, { r2: 0.05, seg: 9 });
  bit(b, x, h - 0.01, z + 0.04, 0.13, 0.13, 0.34); b.push().move(x, h + 0.055, z + 0.25).turn(0);
  b.paint("#e8e4da").ball(0, 0, 0, 0.075, 8, 6);
  for (let i = 0; i < 3; i++) { const a = turn + (i * 2 * Math.PI) / 3, c = Math.cos(a), s = Math.sin(a), n = (t: number, k: number): [number, number, number] => [c * t * R - s * k, s * t * R + c * k, 0.02]; b.paint(PALE).quad(n(0.04, -0.03), n(0.3, -0.075), n(1, -0.012), n(0.98, 0.02)).quad(n(0.04, -0.03), n(0.98, 0.02), n(0.3, 0.045), n(0.04, 0.03)); b.paint("#d9573f").quad(n(0.86, -0.024), n(1, -0.012), n(0.98, 0.02), n(0.86, 0.025)); }
  b.pop();
}
const windPark: ModelFn = (b, c) => { mill(b, 0.05, -0.85, 3.5, c.seed * 6, c.progress); mill(b, 0.75, 0.95, 2.95, c.seed * 9 + 1, c.progress === undefined ? undefined : c.progress * 0.7); };
/** A cooling tower with its cloud, a round house for the reactor and a hall for the turbines. */
const atomPlant: ModelFn = (b, c) => {
  const own = c.accent ?? "#2f7d6b", p = c.progress; deck(b, 0, 0.034, 0, 4.7, 3.8, p === undefined ? "#cfccc2" : c.style.ground.dirt, p === undefined ? "paving" : "gravel");
  const prof = Array.from({ length: 13 }, (_, i): [number, number] => { const t = i / 12, y = t * 2.7, k = (t - 0.74) / 0.74; return [0.78 * Math.sqrt(1 + k * k * 1.35), y + 0.03]; });
  if (p !== undefined) { // The big tower grows for years, between two cranes; the round house comes first.
    const n = Math.max(2, Math.round(2 + p * 10)), h = prof[n - 1]![1], hall = Math.min(1, p * 2.2);
    fence(b, 4.6, 3.7, own); b.paint("#d9d4c8").lathe(-1.2, 0, 0.1, prof.slice(0, n), 24); b.paint("#8f8a80").cyl(-1.2, h - 0.06, 0.1, prof[n - 1]![0] - 0.05, 0.02, { seg: 20 });
    b.paint("#c98a4a"); for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * Math.PI, r = prof[n - 1]![0] + 0.03; b.beam([-1.2 + Math.cos(a) * r, h - 0.12, 0.1 + Math.sin(a) * r], [-1.2 + Math.cos(a) * r, h + 0.14, 0.1 + Math.sin(a) * r], 0.025); }
    b.paint("#d9d4c8").cyl(0.75, 0.03, -0.75, 0.62, 0.12 + 0.73 * hall, { seg: 20, capColor: "#8f8a80" }); crane(b, -2.05, -1.25, h + 1.3, 1.7, 0.7); crane(b, 1.75, -1.35, 2.1, 1.3, -0.9);
    b.paint("#b9b3a6"); bit(b, 1.05, 0.03, 0.75, 1.9, 0.08, 0.95); b.paint(IRON); for (let i = 0; i < 5; i++) for (const k of [0.3, 1.2]) b.beam([0.15 + i * 0.45, 0.1, k], [0.15 + i * 0.45, 0.1 + 0.42 * hall, k], 0.03);
    digger(b, 0.1, 0.045, 1.35, 1.2); heap(b, -0.35, -1.35, 0.3, "#c9a878"); return;
  }
  b.paint("#e9e6de").lathe(-1.2, 0, 0.1, prof, 24, 1, 1, prof.map((_, i) => (i === 10 || i === 11 ? own : i < 2 ? "#cfcac0" : "#ece9e2"))); b.paint(darken("#cfcac0", 0.35)).cyl(-1.2, 2.5, 0.1, 0.72, 0.02, { seg: 20 });
  b.paint("#ffffff").glow(0.06).sway(0.25); for (const [x, y, z, r] of [[0, 2.85, 0, 0.5], [0.3, 3.2, 0.05, 0.56], [0.72, 3.58, 0.1, 0.5], [1.2, 3.86, 0.1, 0.36]] as const) { b.soft(-1.2 + x, y, 0.1 + z); b.ball(-1.2 + x, y, 0.1 + z, r, 12, 8); } b.soft();
  b.paint("#f3f0e8").cyl(0.75, 0.03, -0.75, 0.62, 0.85, { seg: 20, cap: false }); b.paint("#e4e0d5").dome(0.75, 0.88, -0.75, 0.62, 0.42, 20); b.paint(own); b.cyl(0.75, 0.72, -0.75, 0.632, 0.07, { seg: 20, cap: false });
  lit(b, () => b.paint("#ffffff", "lobby").box(1.05, 0.03, 0.75, 1.9, 0.52, 0.95, { floors: 0.99, bay: 0.4, foot: 0 })); slab(b.paint("#9fb0bf"), 1.05, 0.55, 0.75, 2, 0.07, 1.05); b.paint("#d9573f"); bit(b, 1.85, 0.03, -0.85, 0.16, 1.5, 0.16); b.paint(PALE); bit(b, 1.85, 1.2, -0.85, 0.165, 0.16, 0.165);
};
/** A tower that carries the wires away. */
function pylon(b: MeshBuilder, x: number, z: number, h = 1.7): void {
  b.paint("#8b949c"); for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) b.beam([x + i * 0.17, 0.03, z + k * 0.17], [x + i * 0.03, h, z + k * 0.03], 0.028);
  for (const [y, r] of [[h * 0.72, 0.5], [h * 0.9, 0.36]] as const) b.beam([x, y, z - r], [x, y, z + r], 0.03); for (const y of [h * 0.3, h * 0.55]) { const r = 0.17 - (y / h) * 0.14; b.beam([x - r, y, z + r], [x + r, y, z + r], 0.02); b.beam([x + r, y, z - r], [x + r, y, z + r], 0.02); }
}

/** The power field outside the city: at first only wires and grass, later what you build on it. */
export const energy: ModelFn = (b, c) => {
  const l = readEnergy(c.look), st = c.style, own = c.accent ?? "#7d8a99", grass = mix(st.ground.lawn, st.ground.grass, 0.55), p = Math.min(0.99, Math.max(0.02, c.progress ?? 0.5));
  // Nothing built yet: farmland, and the wires that run past it.
  const bare = !l.sun && !l.wind && !l.atom && !l.soon.sun && !l.soon.wind && !l.soon.atom;
  if (bare) { b.push().move(0, 0, -1); meadow(b, c, W, D - 2); b.pop(); } else {
    deck(b, 1.6, 0.036, 0, 0.5, D - 0.6, "#d3c8ae", "gravel"); deck(b, -2.6, 0.035, -0.35, 8.2, 0.42, "#d3c8ae", "gravel"); deck(b, 4.2, 0.035, 3.35, 5.2, 0.42, "#d3c8ae", "gravel"); }
  const put = (at: readonly [number, number][], n: number, soon: number, w: number, d: number, f: ModelFn) => at.slice(0, n + soon).forEach(([x, z], i) => {
    b.push().move(x, 0, z); const seed = (c.seed * 7.31 + i * 0.37) % 1;
    f(b, { ...c, w, d, seed, progress: i < n ? undefined : p });
    b.pop();
  });
  put(SUN, l.sun, l.soon.sun, 2.3, 2.3, sunPark); put(WIND, l.wind, l.soon.wind, 1.8, 3.4, windPark); put(ATOM, l.atom, l.soon.atom, 4.7, 3.8, atomPlant);
  // Where the power leaves: a small house, coils behind a fence, and the wires.
  const hx = 4.9, hz = 4.5; deck(b, hx - 0.4, 0.037, hz, 3.6, 1.6, "#c9c6bd", "paving"); lit(b, () => b.paint("#ffffff", "lobby").box(hx, 0.03, hz, 1.5, 0.48, 0.8, { floors: 0.99, bay: 0.5, foot: 0 })); slab(b.paint(l.own ? own : "#a9adb0"), hx, 0.51, hz, 1.62, 0.07, 0.92);
  for (let i = 0; i < 3; i++) { const x = hx - 1.95 + i * 0.42; bit(b.paint("#9aa6ae"), x, 0.04, hz, 0.24, 0.26, 0.42); b.paint("#c9824a"); for (const k of [-0.12, 0, 0.12]) b.cyl(x, 0.3, hz + k, 0.03, 0.16, { seg: 7 }); }
  for (let i = 0; i < 4; i++) pylon(b, -6 + i * 3.4, D / 2 - 0.45 + 0.05); b.detail("near"); b.paint("#5b6570"); for (let i = 0; i < 3; i++) for (const k of [-0.42, 0.42]) { const x = -6 + i * 3.4, z = D / 2 - 0.4 + k * 0.6; b.tube([[x, 1.24, z], [x + 1.7, 1.02, z], [x + 3.4, 1.24, z]], 0.008, 3); } b.detail("auto");
  if (l.own) { sign(b, "bean", hx, 0.95, hz + 0.44, 0.4, own); flag(b, hx + 1.05, 0.03, hz + 0.4, 1.2, own); }
  for (const x of [2.1, 3.1, 6.4]) lamp(b, x, 0.03, 3.75, 0.45);
  if (bare) return;
  // Where nothing stands yet: some trees and the tracks of a tractor.
  if (!l.atom && !l.soon.atom) for (const [x, z] of [[3.1, -4.3], [5.6, -3.4], [6.1, -0.8], [3.4, 0.7], [5.2, 1.6]] as const) tree(b, c, x, z, 0.8);
  if (!l.wind && !l.soon.wind) for (const [x, z] of [[-5.9, -4.6], [-3.6, -4.1], [-0.4, -4.7]] as const) tree(b, c, x, z, 0.75);
  if (!l.sun && !l.soon.sun && !desert(c)) for (let i = 0; i < 6; i++) deck(b, -3.2, 0.033, 0.75 + i * 0.62, 6.6, 0.24, i % 2 ? lighten(grass, 0.08) : darken(grass, 0.05), "grass");
};
