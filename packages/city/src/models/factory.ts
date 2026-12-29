import { INDUSTRY_FIELD } from "@b2b/plan";
import { darken, lighten, mix, type MeshBuilder, type P2, type Rgb } from "../mesh";
import { stack, tank, truck } from "../edgeworks";
import { jet } from "./air";
import { IRON, bit, deck, disc, flag, lamp, lit, slab, tree } from "./kit";
import type { ModelCtx, ModelFn } from "./types";
import { crane, digger, heap } from "./works";

export type FactoryKind = "stone" | "goods" | "chips" | "planes";
/** What stands on the field: which factory, how many of its three parts are ready, whether the next one is being built, and whether it runs. */
export interface FactoryLook { kind?: FactoryKind; level: number; busy: boolean; runs: boolean }
export const factoryLook = (l: FactoryLook): string => [l.kind ?? "plan", l.level, +l.busy, +l.runs].join(".");
export function readFactory(s?: string): FactoryLook { const [k, n, b, r] = (s ?? "").split("."); return { kind: k && k !== "plan" ? (k as FactoryKind) : undefined, level: Number(n) || 0, busy: b === "1", runs: r === "1" }; }

const W = INDUSTRY_FIELD.w, D = INDUSTRY_FIELD.d, STEEL = "#cfd4d6", WHITE = "#f6f4ee", TINT: Record<FactoryKind, string> = { stone: "#c9703a", goods: "#4d9a5b", chips: "#7a5fb8", planes: "#3a7db0" };
/** The three parts: x, z, width and depth. The first in front, the second on the right, the last and highest at the back. */
const PART = [[-2.75, 0.75, 7.2, 4], [4.25, -0.3, 4.6, 6.6], [-2.1, -3.45, 8.9, 3.2]] as const;
type Part = (b: MeshBuilder, c: ModelCtx, w: number, d: number, own: string, runs: boolean) => void;

/** White clouds above a chimney or a cooler. */
function puff(b: MeshBuilder, x: number, y: number, z: number, r: number): void {
  b.paint("#ffffff").glow(0.05).sway(0.5); for (const [a, h, k] of [[0, 0.1, 0.8], [0.22, 0.42, 1.1], [0.5, 0.78, 1.3]] as const) { b.soft(x + a, y + h, z - a * 0.3); b.ball(x + a, y + h, z - a * 0.3, r * k, 9, 6); } b.soft(); b.sway(0);
}
const chimney = (b: MeshBuilder, x: number, z: number, h: number, r: number, runs: boolean, wall = "#d9d2c4") => { if (runs) { stack(b, x, z, h, r, wall); return; } b.paint(wall, "brick").cyl(x, 0, z, r, h, { r2: r * 0.72, seg: 10 }); b.paint("#d9573f").cyl(x, h * 0.86, z, r * 0.8, 0.09, { seg: 10 }); };
/** A hall under a roof like the teeth of a saw. */
function saw(b: MeshBuilder, x: number, z: number, w: number, d: number, H: number, wall: string, own: string | Rgb, n: number, t = 0.42): void {
  const s = w / n, x0 = x - w / 2; b.paint(wall, "metal").box(x, 0.03, z, w, H, d, { open: true, foot: 0 }); b.paint(own); bit(b, x, 0.03 + H - 0.2, z, w + 0.04, 0.14, d + 0.04); b.paint(darken(wall, 0.16)); bit(b, x, 0.03, z, w + 0.05, 0.1, d + 0.05);
  for (let i = 0; i < n; i++) {
    const a = x0 + i * s, e = a + s, y = H + 0.03, q = y + t, f = z + d / 2, g = z - d / 2;
    b.paint(i % 2 ? "#c3cacc" : STEEL, "metal").quad([a, y, f + 0.03], [e, q, f + 0.03], [e, q, g - 0.03], [a, y, g - 0.03], [0, 0, s * 2, d]);
    b.paint("#9ccbdc", "glass").glow(0.35).quad([e, y, f], [e, y, g], [e, q, g], [e, q, f], [0, 0, d * 2, 1]); b.paint(wall).tri([a, y, f], [e, y, f], [e, q, f]).tri([e, y, g], [a, y, g], [e, q, g]);
  }
}
/** Doors for trucks along the front, some with a truck. */
function docks(b: MeshBuilder, x: number, zf: number, w: number, n: number, own: string, runs: boolean): void {
  for (let i = 0; i < n; i++) { const q = x - w / 2 + ((i + 0.5) * w) / n; b.paint("#5c646c"); bit(b, q, 0.03, zf + 0.012, 0.42, 0.44, 0.03); b.paint("#f4f1e8", "stripes"); bit(b, q, 0.07, zf + 0.03, 0.32, 0.34, 0.012); if (runs && i % 3 !== 1) truck(b, q, zf + 0.5, i % 2 ? own : "#e9e2d2"); }
}
/** A long round roof on low walls, open to the front. `inside` is how it glows. */
function hangar(b: MeshBuilder, x: number, z: number, w: number, d: number, low: number, high: number, roof: string | Rgb, inside: string, open = 0.8): void {
  const n = 12, at = (i: number, k = 1): P2 => { const a = Math.PI * (1 - i / n); return [x + (Math.cos(a) * w * k) / 2, low + 0.03 + Math.sin(a) * (high - low) * k]; }, f = z + d / 2, g = z - d / 2;
  b.paint(WHITE, "metal").box(x, 0.03, z, w, low, d, { open: true, foot: 0 });
  for (let i = 0; i < n; i++) { const [a, c] = at(i), [e, h] = at(i + 1); b.paint(i % 4 === 1 ? lighten(roof, 0.16) : roof, "metal").quad([a, c, f + 0.1], [e, h, f + 0.1], [e, h, g], [a, c, g], [0, 0, 1, d]); b.paint(WHITE).tri([x, low + 0.03, f], [e, h, f], [a, c, f]).tri([x, low + 0.03, g], [a, c, g], [e, h, g]); }
  b.paint(darken(roof, 0.12)).tube(Array.from({ length: n + 1 }, (_, i) => [...at(i, 1.01), f + 0.1] as [number, number, number]), 0.045, 5);
  // The open door, with light inside.
  const dw = w * open, dh = low + (high - low) * 0.5; b.paint(inside).glow(0.55); bit(b, x, 0.035, f + 0.004, dw, dh, 0.012); b.paint(darken(inside, 0.28)).glow(0.3); for (let i = 1; i < 6; i++) bit(b, x - dw / 2 + (dw * i) / 6, 0.035, f + 0.012, 0.03, dh, 0.012);
  b.paint(lighten(roof, 0.45), "metal"); for (const s of [-1, 1]) bit(b, x + s * (dw / 2 - dw * 0.07), 0.035, f + 0.03, dw * 0.14, dh, 0.03);
}

// ───────────────────────── Steel and cement ─────────────────────────

/** A long oven that turns, a tower that warms the stone, and silos. */
const oven: Part = (b, _c, w, d, own, runs) => {
  const x0 = -w / 2, z = -0.35; deck(b, 0, 0.034, 0, w, d, "#cbbfa9", "gravel");
  b.paint("#b9a68d", "metal").tube([[x0 + 2.3, 0.72, z], [w / 2 - 1.05, 1.12, z]], 0.36, 14); b.paint(own); for (const k of [0.16, 0.5, 0.84]) { const x = x0 + 2.3 + (w - 3.35) * k, y = 0.72 + 0.4 * k; b.tube([[x - 0.09, y - 0.01, z], [x + 0.09, y + 0.01, z]], 0.41, 14); }
  b.paint("#9d9486"); for (const k of [0.16, 0.5, 0.84]) bit(b, x0 + 2.3 + (w - 3.35) * k, 0.03, z, 0.34, 0.36 + 0.4 * k, 0.8);
  // Where the fire is.
  b.paint("#e6dccb", "metal"); bit(b, x0 + 1.75, 0.03, z, 1.15, 1.15, 1.5); slab(b.paint(own), x0 + 1.75, 1.18, z, 1.25, 0.08, 1.6); b.paint(runs ? "#ffb14a" : "#6d655c").glow(runs ? 0.9 : 0); bit(b, x0 + 1.75, 0.18, z + 0.756, 0.66, 0.42, 0.012);
  // The tower, floor above floor.
  const tx = w / 2 - 0.75; b.paint("#8f8a80"); for (const i of [-0.5, 0.5]) for (const k of [-0.5, 0.5]) b.beam([tx + i, 0.03, z + k], [tx + i, 2.7, z + k], 0.07); for (const y of [0.95, 1.75, 2.62]) slab(b.paint("#d8d2c6"), tx, y, z, 1.16, 0.06, 1.16);
  b.paint(STEEL, "metal"); for (const [y, k] of [[1.02, -0.2], [1.82, 0.2]] as const) b.lathe(tx + k * 0.6, y, z - k * 0.4, [[0.04, 0], [0.3, 0.32], [0.3, 0.6], [0.05, 0.66]], 12); chimney(b, tx - 0.1, z - 1.05, 3.5, 0.17, runs);
  for (let i = 0; i < 2; i++) { b.paint("#ece5d6", "metal").cyl(x0 + 0.5, 0.03, z - 1 + i * 1.12, 0.46, 1.75, { seg: 14, cap: false }); b.paint(own).cyl(x0 + 0.5, 1.78, z - 1 + i * 1.12, 0.48, 0.24, { r2: 0.06, seg: 14 }); }
  heap(b, -0.9, d / 2 - 0.55, 0.52, "#d8c7a4"); heap(b, 0.25, d / 2 - 0.45, 0.4, "#b7a58c"); if (runs) { truck(b, 1.6, d / 2 - 0.5, own); truck(b, 2.25, d / 2 - 0.55, "#e9e2d2"); }
};
/** Where iron melts: a round tower in pipes, three stoves, and a belt that brings the ore up. */
const furnace: Part = (b, _c, w, d, own, runs) => {
  deck(b, 0, 0.034, 0, w, d, "#c4b8a5", "gravel"); const x = 0.35, z = -1.1;
  b.paint("#b5654a", "brick").lathe(x, 0.03, z, [[0.86, 0], [0.86, 0.5], [0.7, 0.75], [0.78, 1.2], [0.56, 2.15], [0.42, 2.5], [0.42, 2.8]], 16); b.paint(own).cyl(x, 1.02, z, 0.8, 0.12, { seg: 16, cap: false }).paint("#8f8a80").cyl(x, 2.83, z, 0.46, 0.1, { seg: 14 });
  b.paint(runs ? "#ffa53d" : "#6d655c").glow(runs ? 0.95 : 0); for (const a of [0.35, 0.95, 1.55]) { bit(b, x + Math.cos(a) * 0.87, 0.12, z + Math.sin(a) * 0.87, 0.2, 0.26, 0.2); }
  b.paint("#d8d2c6", "metal"); for (let i = 0; i < 3; i++) { b.cyl(-1.55, 0.03, -2.4 + i * 0.9, 0.33, 1.7, { seg: 12, cap: false }); b.dome(-1.55, 1.73, -2.4 + i * 0.9, 0.33, 0.28, 12); }
  b.paint("#a9a197", "metal").tube([[-1.55, 2, -1.5], [-1.55, 2.6, -1.4], [-0.6, 3.15, z], [x, 3.1, z], [x, 2.9, z]], 0.12, 8);
  // The belt from the ore in front to the top.
  b.paint("#8d857a").beam([1.55, 0.2, 2.5], [0.62, 2.72, -0.75], 0.2, 0.14); b.paint(own).beam([1.55, 0.32, 2.5], [0.62, 2.84, -0.75], 0.24, 0.04); b.paint(IRON); for (const k of [0.3, 0.62]) b.beam([1.55 - 0.93 * k, 0.03, 2.5 - 3.25 * k], [1.55 - 0.93 * k, 0.2 + 2.52 * k, 2.5 - 3.25 * k], 0.05);
  heap(b, 1.35, d / 2 - 0.62, 0.55, "#a5643f"); heap(b, 0.15, d / 2 - 0.6, 0.45, "#6f6a66"); heap(b, -1.1, d / 2 - 0.6, 0.5, "#d0b98c"); chimney(b, 1.75, -2.65, 3.9, 0.2, runs, "#c98a68");
};
/** Where steel becomes beams: a long hall full of light, with chimneys behind it. */
const mill: Part = (b, _c, w, d, own, runs) => {
  deck(b, 0, 0.034, 0, w, d, "#cbbfa9", "paving"); const H = 1.25; for (let i = 0; i < 3; i++) chimney(b, -w / 2 + 1.4 + i * 2.9, -d / 2 + 0.32, 4.3 - i * 0.35, 0.21, runs, "#c98a68");
  b.paint("#c06f4e", "brick").box(0, 0.03, 0.12, w - 0.3, H, 2.3, { open: true, foot: 0 }); b.paint(darken(own, 0.12), "metal").gable(0, H + 0.03, 0.12, w - 0.3, 2.3, 0.62, { axis: "x", over: 0.1, wall: "#c06f4e" }); b.paint("#a9d3e6").glow(0.4); bit(b, 0, H + 0.63, 0.12, w - 1.4, 0.13, 0.4);
  b.paint(runs ? "#ffb14a" : "#7a7067").glow(runs ? 0.85 : 0); for (let i = 0; i < 9; i++) bit(b, -w / 2 + 0.75 + i * ((w - 1.5) / 8), 0.24, 1.282, 0.44, 0.62, 0.012);
  b.paint("#9aa4ab", "metal"); for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) b.beam([-3 + i * 1.9, 0.09 + k * 0.1, 1.45 + (k % 2) * 0.08], [-1.7 + i * 1.9, 0.09 + k * 0.1, 1.45 + (k % 2) * 0.08], 0.07);
};

// ───────────────────────── Goods for stores ─────────────────────────

const lines: Part = (b, _c, w, d, own, runs) => {
  deck(b, 0, 0.034, 0, w, d, "#cfcabb", "paving"); const h = d - 1.25; saw(b, -0.55, -0.6, w - 1.5, h, 1.02, "#f0e8d6", own, 5); docks(b, -0.55, -0.6 + h / 2, w - 1.7, 6, own, runs);
  b.paint("#d8cdb4", "metal"); for (let i = 0; i < 2; i++) { b.cyl(w / 2 - 0.55, 0.03, -1.35 + i * 1.05, 0.42, 1.8, { seg: 14, cap: false }); b.paint(own).cyl(w / 2 - 0.55, 1.83, -1.35 + i * 1.05, 0.44, 0.2, { r2: 0.05, seg: 14 }).paint("#d8cdb4", "metal"); }
  chimney(b, -w / 2 + 0.5, -1.6, 2.7, 0.15, runs, "#c98a68");
};
const moreLines: Part = (b, _c, w, d, own, runs) => {
  deck(b, 0, 0.034, 0, w, d, "#cfcabb", "paving"); saw(b, 0, -1.55, w - 0.5, 3.1, 1.12, "#dfe9dc", own, 3, 0.5); saw(b, 0, 1.35, w - 0.5, 2.2, 0.92, "#f0e8d6", mix(own, "#e6b450", 0.55), 4, 0.36); docks(b, 0, 2.45, w - 0.7, 4, own, runs);
  for (let i = 0; i < 4; i++) { b.paint("#aeb6b9"); bit(b, -1.5 + i, 1.72, -1.7, 0.34, 0.2, 0.5); }
};
/** A store room as high as a church, and boxes everywhere. */
const store: Part = (b, _c, w, d, own, runs) => {
  deck(b, 0, 0.034, 0, w, d, "#cfcabb", "paving"); const H = 2.65, bw = w - 1.9; b.paint("#eef0ea", "metal").box(-0.75, 0.03, -0.2, bw, H, 2.4, { top: { color: "#dfe3e2", layer: "gravel" }, foot: 0 });
  const col = [own, mix(own, "#ffffff", 0.3), "#e6b450", mix(own, "#1e3a2a", 0.25)]; for (let i = 0; i < 12; i++) { b.paint(col[(i * 5) % 4]!); bit(b, -0.75 - bw / 2 + (bw * (i + 0.5)) / 12, 0.05, 1.012, bw / 12 - 0.04, H - 0.1, 0.02); }
  b.paint("#ffffff", "plain").parapet(-0.75, H + 0.03, -0.2, bw, 2.4, 0.09, 0.07); b.paint(own); for (let i = 0; i < 4; i++) bit(b, w / 2 - 1.58, 0.05, -1.1 + i * 0.6, 0.03, H - 0.1, 0.3);
  tank(b, w / 2 - 0.62, -0.7, 0.55, 1.5, own); tank(b, w / 2 - 0.62, 0.75, 0.55, 1.2, own); if (runs) puff(b, w / 2 - 0.62, 1.9, -0.7, 0.16);
};

// ───────────────────────── Chips ─────────────────────────

/** A white block with a band of coloured glass, and machines on the roof that keep the air clean. */
function clean(b: MeshBuilder, x: number, z: number, w: number, d: number, H: number, own: string, runs: boolean, k = 5): void {
  b.paint("#fbfaf7", "metal").box(x, 0.03, z, w, H, d, { top: { color: "#e6e9ea", layer: "gravel" }, foot: 0 }); b.paint(mix(own, "#cfe6f2", 0.35), "glass").glow(0.35).box(x, H * 0.52, z, w + 0.03, H * 0.24, d + 0.03, { foot: 0, open: true });
  b.paint(own); bit(b, x, H * 0.5, z, w + 0.05, 0.05, d + 0.05); bit(b, x, H * 0.77, z, w + 0.05, 0.05, d + 0.05); b.paint("#ffffff").parapet(x, H + 0.03, z, w, d, 0.1, 0.07);
  for (let i = 0; i < k; i++) for (let j = 0; j < 2; j++) { const X = x - w / 2 + ((i + 0.5) * w) / k, Z = z + (j - 0.5) * d * 0.44; b.paint("#cdd4d7"); bit(b, X, H + 0.03, Z, (w / k) * 0.62, 0.22, d * 0.28); b.paint("#8a949b"); b.cyl(X, H + 0.25, Z, Math.min(w / k, d * 0.4) * 0.22, 0.02, { seg: 12 }); if (runs && j === 0 && i % 2 === 0) puff(b, X, H + 0.3, Z, 0.1); }
}
const lab: Part = (b, c, w, d, own, runs) => {
  deck(b, 0, 0.034, 0, w, d, "#dcdfdc", "paving"); clean(b, 0.25, -0.5, w - 1.4, d - 1.3, 1.5, own, runs, 6); lit(b, () => b.paint("#ffffff", "lobby").cyl(-w / 2 + 0.95, 0.03, 0.95, 0.72, 1.05, { seg: 18, floors: 1.99, bays: 12 })); b.paint(own).cyl(-w / 2 + 0.95, 1.08, 0.95, 0.8, 0.07, { seg: 18 });
  for (const x of [-0.8, 0.5, 1.8, 3.1]) tree(b, c, x, d / 2 - 0.35, 0.6);
};
const moreLab: Part = (b, _c, w, d, own, runs) => {
  deck(b, 0, 0.034, 0, w, d, "#dcdfdc", "paving"); clean(b, 0.1, -1.45, w - 0.8, 3, 1.95, own, runs, 4); clean(b, 0.1, 1.5, w - 0.8, 2.1, 1.35, own, runs, 4); b.paint("#cdd4d7", "metal").tube([[-0.9, 1.05, -0.1], [-0.9, 1.05, 0.6]], 0.17, 10); b.tube([[0.9, 1.05, -0.1], [0.9, 1.05, 0.6]], 0.17, 10);
};
/** The big one, with a slice of what they make on the wall. */
const whiteCity: Part = (b, _c, w, d, own, runs) => {
  deck(b, 0, 0.034, 0, w, d, "#dcdfdc", "paving"); clean(b, -0.9, -0.15, w - 2, 2.6, 2.7, own, runs, 8); const x = w / 2 - 1.05;
  lit(b, () => b.paint("#ffffff", "win_wide").cyl(x, 0.03, 0, 0.85, 3.7, { seg: 22, floors: 9, bays: 16 })); b.paint(own).cyl(x, 3.73, 0, 0.92, 0.1, { seg: 22 }); b.paint("#fbfaf7").cyl(x, 3.83, 0, 0.5, 0.25, { seg: 16 });
  for (const [r, col] of [[0.86, "#e8e4f4"], [0.74, mix(own, "#7fd0e0", 0.45)], [0.5, mix(own, "#f0c0d8", 0.5)], [0.26, own]] as const) { b.paint(col).glow(0.12); disc(b, -3.2, 1.35, 1.17 + (0.86 - r) * 0.08, r, 0.03, 22); }
};

// ───────────────────────── Planes ─────────────────────────

const RAW = "#b9c79a";
const oneHall: Part = (b, _c, w, d, own, runs) => {
  deck(b, 0, 0.034, 0, w, d, "#c9ccca", "paving"); hangar(b, -0.35, -0.75, 5.6, d - 1.9, 0.75, 2.1, own, runs ? "#ffe2a0" : "#6f7a84", 0.8); lit(b, () => b.paint("#ffffff", "lobby").box(w / 2 - 0.42, 0.03, -0.75, 0.75, 1, d - 1.9, { floors: 1.99, bay: 0.35, foot: 0 })); slab(b.paint(own), w / 2 - 0.42, 1.03, -0.75, 0.85, 0.07, d - 1.8);
  jet(b, -0.5, 0.035, d / 2 - 0.75, 1.35, runs ? "#d9573f" : RAW, -0.42);
};
const moreHalls: Part = (b, _c, w, d, own, runs) => {
  deck(b, 0, 0.034, 0, w, d, "#c9ccca", "paving"); hangar(b, 0, -1.75, w - 0.4, 2.9, 0.85, 2.3, mix(own, "#ffffff", 0.18), runs ? "#ffe2a0" : "#6f7a84"); hangar(b, -0.55, 1.05, w - 1.7, 1.7, 0.6, 1.55, own, runs ? "#ffe2a0" : "#6f7a84"); jet(b, 0.1, 0.035, d / 2 - 0.7, 1.15, RAW, 0.35);
};
/** So long that they cycle inside. */
const horizon: Part = (b, _c, w, d, own, runs) => {
  deck(b, 0, 0.034, 0, w, d, "#c9ccca", "paving"); for (let i = 0; i < 3; i++) hangar(b, -w / 2 + 1.55 + i * 2.9, -0.15, 2.8, 2.7, 1.35, 2.75, i % 2 ? own : mix(own, "#ffffff", 0.18), runs ? "#ffe2a0" : "#6f7a84", 0.76);
  b.paint(WHITE); bit(b, 0, 0.03, -1.52, w - 0.1, 2.05, 0.12);
};
const BUILD: Record<FactoryKind, readonly [Part, Part, Part]> = { stone: [oven, furnace, mill], goods: [lines, moreLines, store], chips: [lab, moreLab, whiteCity], planes: [oneHall, moreHalls, horizon] };

/** A part that goes up: earth, a frame that grows, walls that follow, and cranes. */
function site(b: MeshBuilder, c: ModelCtx, w: number, d: number, own: string, p: number): void {
  const H = 1.7, up = Math.max(0.1, Math.min(1, p * 1.3)), n = Math.round(w / 1.05), W2 = w - 1.1, D2 = d - 1.2; deck(b, 0, 0.034, 0, w, d, c.style.ground.dirt, "gravel"); deck(b, 0, 0.04, -0.15, W2 + 0.2, D2 + 0.2, "#c9c4b8", "paving");
  b.paint(IRON); for (let i = 0; i <= n; i++) for (const k of [-0.5, 0, 0.5]) b.beam([-W2 / 2 + (W2 * i) / n, 0.04, -0.15 + D2 * k], [-W2 / 2 + (W2 * i) / n, 0.04 + H * up, -0.15 + D2 * k], 0.055);
  if (up > 0.5) for (const k of [-0.5, 0, 0.5]) b.beam([-W2 / 2, H * up, -0.15 + D2 * k], [W2 / 2, H * up, -0.15 + D2 * k], 0.06);
  if (p > 0.4) { const q = Math.min(1, (p - 0.4) / 0.55), len = W2 * q; b.paint("#efe9dc", "metal"); bit(b, -W2 / 2 + len / 2, 0.05, -0.15 - D2 / 2, len, H * 0.92, 0.06); bit(b, -W2 / 2 + len / 2, 0.05, -0.15 + D2 / 2, len, H * 0.45, 0.06); b.paint(own); bit(b, -W2 / 2 + len / 2, H * 0.45, -0.12 + D2 / 2, len, 0.08, 0.07); }
  crane(b, -w / 2 + 0.55, -d / 2 + 0.5, H + 2.1, 2.2, 0.5); if (w > 6) crane(b, w / 2 - 0.6, -d / 2 + 0.6, H + 1.4, 1.7, -0.7); digger(b, w / 2 - 1, 0.045, d / 2 - 0.45, 0.9); heap(b, -w / 2 + 0.8, d / 2 - 0.5, 0.36, "#c9a878");
}

/** The field for a factory outside a city: grass and a sign at first, then a part more with every size. */
export const industry: ModelFn = (b, c) => {
  const l = readFactory(c.look), st = c.style, grass = mix(st.ground.lawn, st.ground.grass, 0.5), own = l.kind ? TINT[l.kind] : c.accent ?? "#7d8a99", p = Math.min(0.99, Math.max(0.03, c.progress ?? 0.5)), have = l.level + (l.busy ? 1 : 0);
  deck(b, 0, 0.03, 0, W, D, grass, "grass");
  if (!l.kind) { for (const [x, z] of [[-5.6, 3.9], [-3.1, -3.6], [1.2, -4.2], [5.4, -2.2], [3.6, 3.7], [-5.9, -1.2], [-1.2, -0.4], [4.4, -4.4]] as const) tree(b, c, x, z, 0.8); if (c.look !== undefined) { b.paint(IRON).beam([1.1, 0.03, 4.2], [1.1, 0.62, 4.2], 0.04).beam([-0.5, 0.03, 4.2], [-0.5, 0.62, 4.2], 0.04); bit(b.paint("#fffdf6"), 0.3, 0.34, 4.2, 1.8, 0.6, 0.04); bit(b.paint(own), 0.3, 0.4, 4.225, 1.6, 0.48, 0.01); } return; }
  // The road through the gate, with a sign and lamps.
  deck(b, 0, 0.032, 4.15, W - 0.5, 1.5, "#b9b4a8", "asphalt"); deck(b, 1.2, 0.0325, 0.4, 0.75, 7, "#b9b4a8", "asphalt"); b.paint("#fffaf0"); for (let i = 0; i < 9; i++) deck(b, -6 + i * 1.5, 0.036, 4.15, 0.6, 0.06, "#fffaf0", "plain" as never);
  BUILD[l.kind].forEach((f, i) => {
    const [x, z, w, d] = PART[i]!; if (i >= have) { for (let k = 0; k < 4; k++) tree(b, c, x + (k - 1.5) * w * 0.23, z + (k % 2 ? 0.28 : -0.3) * d, 0.8); return; }
    b.push().move(x, 0, z); if (i < l.level) f(b, c, w, d, own, l.runs); else site(b, c, w, d, own, p); b.pop();
  });
  bit(b.paint(WHITE), 5.2, 0.03, 4.75, 1.9, 0.62, 0.12); bit(b.paint(own), 5.2, 0.12, 4.815, 1.7, 0.44, 0.012); flag(b, 6.45, 0.03, 4.75, 1.5, own); flag(b, 6.75, 0.03, 4.75, 1.25, c.accent ?? own);
  for (const x of [-6.2, -3.4, -0.6, 2.6]) lamp(b, x, 0.03, 5.05, 0.5);
};
