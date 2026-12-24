import type { Prop, PropKind } from "@b2b/plan";
import { mix, type MeshBuilder, type P2, type V3 } from "../mesh";
import { datePalm } from "../monuments/dubai";
import { curve } from "../monuments/shapes";
import type { CityStyle } from "./types";

/** Dubai: sand and white plaster, turquoise water and glass, date palms, dark wood, a little gold. */

const WHITE = "#fdf8ec", PLASTER = "#e7c691", WARM = "#ffdc96", GOLD = "#e6b755", WOOD = "#8a5d3b", TEAK = "#b98454", POOL = "#55cddb", STEEL = "#dfe8ea", SLAB = "#f0e0c0", LAWN = "#a9c873";
const TAU = Math.PI * 2;
const ring = (r: number, n: number, turn = 0): P2[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + turn; return [Math.cos(a) * r, Math.sin(a) * r]; });
/** Props stand on the pavement; boats lie lower. */
const afloat = (b: MeshBuilder) => b.move(0, -0.32, 0);
const podium = (b: MeshBuilder, w: number, d: number) => { b.paint(WHITE, "shopfront").box(0, 0, 0, w, 0.42, d, { floors: 1, bay: 0.6, top: { color: SLAB, layer: "paving" } }); b.paint(WHITE, "plain").box(0, 0.42, 0, w + 0.04, 0.05, d + 0.04, { foot: 0, top: { color: SLAB, layer: "paving" } }); };
/** Onion dome with a golden tip. */
function dome(b: MeshBuilder, x: number, y: number, z: number, r: number, color = "#f3e6c8"): void {
  b.paint(color, "plain").glow(0.4).lathe(x, y, z, [[r * 0.94, 0], [r * 1.04, r * 0.28], [r * 0.95, r * 0.68], [r * 0.6, r * 1.06], [r * 0.2, r * 1.3], [0.004, r * 1.46]], 14); b.paint(GOLD, "plain").glow(0.8).cyl(x, y + r * 1.4, z, r * 0.05 + 0.008, r * 0.5, { r2: 0.003, seg: 5 });
}
/** Wind tower: open slots near the top catch the breeze from every side. */
export function windTower(b: MeshBuilder, x: number, y: number, z: number, w: number, h: number, color: string): void {
  b.push().move(x, y, z); b.paint(color, "stucco").box(0, 0, 0, w, h, w, { foot: 0 }); b.paint(mix(color, WHITE, 0.4), "plain").box(0, h * 0.42, 0, w + 0.05, 0.035, w + 0.05, { foot: 0 }).box(0, h, 0, w + 0.06, 0.05, w + 0.06, { foot: 0 });
  for (let f = 0; f < 4; f++) { b.push().turn((f * Math.PI) / 2); b.paint("#6b4a34", "plain").glow(0.25); for (const k of [-1, 0, 1]) b.box(k * w * 0.28, h * 0.5, w / 2 + 0.004, w * 0.16, h * 0.42, 0.012, { foot: 0 }); b.pop(); }
  b.paint(WOOD, "plain"); for (const k of [-0.25, 0.25]) b.box(k * w, h * 0.34, 0, 0.025, 0.025, w + 0.2, { foot: 0 }); b.pop();
}
function hull(b: MeshBuilder, len: number, wid: number, h: number, side: string, deck: string, rise = 0): void {
  // Sheer: the sides sweep up towards the bow and a little towards the stern.
  const n = 8, half = (t: number) => (wid / 2) * Math.min(1, (0.72 + t * 0.6), ((1 - t) * 2.6) ** 0.7), y = (t: number) => h + rise * (Math.max(0, t - 0.45) / 0.55) ** 2 + rise * 0.45 * (Math.max(0, 0.25 - t) / 0.25) ** 2, z = (t: number, k: number) => -len / 2 + len * (t * (0.88 + 0.12 * k) + 0.03 * (1 - k));
  const row = (s: number, k: number, f: number): V3[] => curve(n, (t) => [s * half(t) * f, k ? y(t) : -0.08, z(t, k)]);
  b.paint(side, "plain").surface([[...row(1, 0, 0.6)].reverse(), [...row(1, 1, 1)].reverse()], len, 1).surface([row(-1, 0, 0.6), row(-1, 1, 1)], len, 1);
  b.paint(deck, "wood").surface([row(1, 1, 0.92), row(-1, 1, 0.92)].map((q) => q.map(([x, yy, zz]) => [x, yy - 0.03, zz] as V3)).reverse(), len, 1);
  b.paint(side, "plain").quad([-half(0) * 0.6, -0.08, z(0, 0)], [-half(0), y(0), z(0, 1)], [half(0), y(0), z(0, 1)], [half(0) * 0.6, -0.08, z(0, 0)]).quad([half(0) * 0.6, -0.08, z(0, 0)], [half(0), y(0), z(0, 1)], [-half(0), y(0), z(0, 1)], [-half(0) * 0.6, -0.08, z(0, 0)]);
}
/** Smooth hill of sand with a sharp curved crest. */
function dune(b: MeshBuilder, s: number, seed: number): void {
  const n = 9, m = 8, at = (i: number, j: number): V3 => {
    const x = (i / n) * 2 - 1, z = (j / m) * 2 - 1, bend = 0.28 * Math.cos(x * 1.7 + seed), r = Math.min(1, x * x + z * z), k = z - bend + 0.18, side = k > 0 ? Math.exp(-k * 3.4) : Math.exp(k * 1.7);
    return [x * 2.2 * s, Math.max(-0.03, 0.62 * s * side * (1 - r) ** 0.9 - 0.02), z * 1.75 * s];
  };
  b.paint("#f3d59b", "sand").surface(Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i) => at(i, m - j))), 4 * s, 3 * s);
}

const PROPS: Partial<Record<PropKind, (b: MeshBuilder, p: Prop) => void>> = {
  palm: (b, { s, seed }) => datePalm(b, 0, 0, s, seed),
  /** Desert shade tree: thin trunk, flat grey-green umbrella. */
  tree: (b, { s, seed }) => { b.paint("#9b7a58", "plain").cyl(0, 0, 0, 0.04 * s, 0.46 * s, { seg: 4, cap: false }); for (const [x, z, r, y] of [[0, 0, 0.36, 0.56], [0.2, 0.12, 0.22, 0.47]] as const) b.soft(x, y * s, z).paint("#fff", "leaf").sway(0.7).lathe(x * s, y * s, z * s, [[r * 0.55 * s, -0.09 * s], [r * s, 0], [r * 0.7 * s, 0.13 * s], [0.004, 0.19 * s]], 7, 1, 1, ["#64874f", "#75994f", "#9dbb66", "#b2cb76"]).soft(); void seed; },
  bush: (b, { s, seed }) => { b.soft(0, 0.08, 0).paint(seed > 0.93 ? "#e07a9a" : "#8fae5e", "leaf").sway(0.5).lathe(0, 0, 0, [[0.13 * s, 0], [0.17 * s, 0.09 * s], [0.1 * s, 0.17 * s], [0.004, 0.2 * s]], 6).soft(); },
  pool: (b, { s }) => { b.scale(s); b.paint(WHITE, "paving").box(0, 0, 0, 1.5, 0.05, 0.95, { foot: 0 }); b.paint(POOL, "plain").glow(0.55).box(0, 0.05, 0, 1.24, 0.008, 0.68, { foot: 0 }); b.paint("#c8f1f2", "plain").glow(0.4).box(-0.2, 0.059, 0.1, 0.5, 0.003, 0.05, { foot: 0 }); },
  umbrella: (b, { seed }) => { b.paint(WHITE, "plain").box(0, 0, 0, 0.03, 0.3, 0.03, { foot: 0 }); b.paint(["#fdf3dc", "#38b2bd", "#f1b34c", "#fdf3dc"][Math.floor(seed * 4)]!, "plain").cyl(0, 0.27, 0, 0.27, 0.11, { r2: 0.01, seg: 8 }); b.paint("#f7efe0", "plain").box(0.2, 0.03, 0.02, 0.1, 0.035, 0.32, { foot: 0 }); },
  x_lounger: (b) => { b.paint("#fdf3dc", "plain").box(-0.1, 0.03, 0, 0.11, 0.03, 0.34, { foot: 0 }).box(0.1, 0.03, 0, 0.11, 0.03, 0.34, { foot: 0 }); b.paint("#38b2bd", "plain").box(-0.1, 0.06, -0.1, 0.11, 0.03, 0.08, { foot: 0 }).box(0.1, 0.06, -0.1, 0.11, 0.03, 0.08, { foot: 0 }); },
  /** Beach villa: white cubes, a shaded terrace, a strip of lawn and a pool. */
  x_villa: (b, { s, seed }) => {
    b.scale(s); const f = seed > 0.45, w = 0.62; b.paint(LAWN, "grass").box(0, 0, 0, 0.94, 0.02, 1.5, { foot: 0 }); b.paint(seed > 0.7 ? "#f1dcb2" : WHITE, "dubai_lattice").box(-0.06, 0.02, -0.04, w, f ? 0.6 : 0.34, 0.62, { floors: f ? 2 : 1, bay: 0.31, foot: 0, top: { color: SLAB, layer: "gravel" } }).box(0.24, 0.02, 0.12, 0.34, 0.32, 0.5, { floors: 1, bay: 0.3, foot: 0, top: { color: SLAB, layer: "gravel" } });
    b.paint(WHITE, "plain").parapet(-0.06, f ? 0.62 : 0.36, -0.04, w + 0.03, 0.65, 0.05, 0.04); b.paint(POOL, "plain").glow(0.6).box(-0.12, 0.025, 0.54, 0.46, 0.012, 0.22, { foot: 0 }).box(-0.12, 0.025, -0.58, 0.4, 0.012, 0.18, { foot: 0 });
    if (seed > 0.6) { b.paint(seed > 0.8 ? "#d98d5c" : "#e2bd86", "tiles").hip(-0.06, 0.66, -0.04, w, 0.62, 0.16, { over: 0.03 }); }
  },
  x_jetty: (b, { s }) => { afloat(b); b.scale(s); b.paint(TEAK, "wood").box(0, 0.16, 0, 0.16, 0.03, 0.9, { foot: 0 }); b.push().move(0.22, 0, 0.1).scale(0.55); PROPS.x_yacht!(b, { kind: "x_yacht", x: 0, z: 0, rot: 0, s: 1, seed: 0.2 }); b.pop(); },
  /** Pink hotel at the head of the palm: two wings and a great arch between them. */
  x_atlantis: (b) => {
    const C = "#f0c0a0"; b.paint(SLAB, "paving").box(0, 0, 0, 6, 0.03, 1.5, { foot: 0 });
    for (const s of [-1, 1]) { b.paint(C, "dubai_lattice").box(s * 1.75, 0.03, 0, 1.7, 1.24, 0.8, { floors: 4, bay: 0.32, foot: 0 }).box(s * 0.92, 0.03, 0, 0.62, 2.1, 0.86, { floors: 7, bay: 0.31, foot: 0 }); b.paint(WHITE, "plain").glow(0.2).box(s * 1.75, 1.27, 0, 1.76, 0.05, 0.86, { foot: 0 }).box(s * 0.92, 2.13, 0, 0.68, 0.05, 0.92, { foot: 0 }); b.paint("#5fb3ad", "metal").glow(0.3).cyl(s * 0.92, 2.18, 0, 0.3, 0.42, { r2: 0.02, seg: 8 }).cyl(s * 2.45, 1.32, 0, 0.26, 0.34, { r2: 0.02, seg: 8 }); }
    b.paint(C, "stucco").glow(0.2).archway(0, 0.03, 0, 1.3, 1.95, 0.8, 0.74, 0.95, 8); b.paint(WHITE, "plain").glow(0.3).box(0, 1.98, 0, 1.34, 0.05, 0.86, { foot: 0 }); b.paint(WARM, "plain").glow(1).box(0, 0.06, 0.42, 0.5, 0.05, 0.03, { foot: 0 }); for (const s of [-1, 1]) b.paint(POOL, "plain").glow(0.6).box(s * 1.7, 0.035, 0.6, 1.3, 0.01, 0.22, { foot: 0 });
  },
  // ── Water ──
  /** Dancing fountains: a ring, two bows and tall jets in the middle, all lit. */
  x_fountain: (b) => {
    afloat(b); const jet = (x: number, z: number, h: number, r = 0.05, c = "#f2fbfb") => b.paint(c, "plain").glow(0.9).cyl(x, 0, z, r, h, { r2: 0.008, seg: 5, cap: false }), n = 22;
    b.paint("#d9f4f4", "plain").glow(0.5); for (const [x, z, r] of [[0, 0, 1.15], [-2.5, 0.2, 0.75], [2.5, 0.2, 0.75]] as const) b.tube([...ring(r, 24), ring(r, 24)[0]!].map(([p, q]) => [p + x, 0.01, q + z] as V3), 0.035, 4);
    ring(1.15, 18).forEach(([x, z], i) => jet(x, z, i % 2 ? 0.75 : 1.05)); ring(0.5, 8).forEach(([x, z]) => jet(x, z, 1.7, 0.06)); jet(0, 0, 2.7, 0.1);
    for (const s of [-1, 1]) { ring(0.75, 12).forEach(([x, z], i) => jet(x + s * 2.5, z + 0.2, i % 2 ? 0.4 : 0.65, 0.04, "#fff0cf")); jet(s * 2.5, 0.2, 1.35, 0.07, "#fff0cf"); }
    // Bows of water that lean towards each other.
    for (let i = 0; i < n; i++) { const t = (i / (n - 1)) * 2 - 1, x = t * 3.3, z = 1.35 - t * t * 0.55, h = 0.55 + 0.35 * Math.cos(t * 9); b.paint("#f2fbfb", "plain").glow(0.8).tube([[x, 0, z], [x + 0.05, h, z - 0.12], [x + 0.1, h * 0.9, z - 0.3], [x + 0.12, 0, z - 0.46]], 0.018, 3); }
    b.paint("#e9fafa", "plain").glow(0.5).cyl(0, 0, 0, 0.75, 0.05, { r2: 0.5, seg: 12 });
  },
  /** Wooden trading dhow: high curved bow, cabin at the stern, slanting mast. */
  x_dhow: (b, { s, seed }) => {
    afloat(b); b.scale(s); hull(b, 2.4, 0.72, 0.24, seed > 0.5 ? "#7d4f32" : "#935f3a", "#c99a68", 0.4); b.paint(["#4fa9b4", "#e9dcc0", "#d98d4c"][Math.floor(seed * 3)]!, "plain").box(0, 0.22, -0.72, 0.5, 0.3, 0.56, { foot: 0 }); b.paint(WHITE, "plain").box(0, 0.52, -0.72, 0.58, 0.035, 0.66, { foot: 0 }); b.paint(WARM, "plain").glow(0.9).box(0, 0.34, -0.435, 0.34, 0.1, 0.02, { foot: 0 });
    b.paint(TEAK, "plain").beam([0, 0.2, 0.05], [0, 1.45, 0.28], 0.05, 0.03).beam([0, 0.62, 0.86], [0, 1.62, -0.52], 0.035, 0.02); b.paint(["#c9a06a", "#d9b98a", "#b06f4a"][Math.floor(seed * 7) % 3]!, "wood"); for (const [x, z] of [[-0.13, 0.3], [0.13, 0.36], [0, -0.1]] as const) b.box(x, 0.2, z, 0.22, 0.17, 0.22, { foot: 0 });
    if (seed > 0.35) { b.paint("#fbf0d6", "plain").glow(0.12).sway(0.3).tri([0.03, 0.62, 0.86], [0.03, 0.55, -0.4], [0.03, 1.6, -0.5]).tri([-0.03, 0.55, -0.4], [-0.03, 0.62, 0.86], [-0.03, 1.6, -0.5]); }
  },
  x_abra: (b) => { afloat(b); hull(b, 1, 0.36, 0.12, "#8f6442", "#d2a878", 0.08); b.paint(WOOD, "plain"); for (const x of [-0.13, 0.13]) for (const z of [-0.26, 0.2]) b.box(x, 0.1, z, 0.02, 0.24, 0.02, { foot: 0 }); b.paint("#f7ecd2", "plain").box(0, 0.33, -0.03, 0.36, 0.025, 0.64, { foot: 0 }); b.paint(WARM, "plain").glow(1).box(0, 0.3, -0.03, 0.06, 0.02, 0.3, { foot: 0 }); },
  x_yacht: (b, { s, seed }) => {
    afloat(b); b.scale(s * 0.95); hull(b, 1.15, 0.34, 0.15, "#fbfaf4", "#d8b184", 0.07); b.paint(WHITE, "plain").box(0, 0.13, -0.1, 0.24, 0.09, 0.56, { foot: 0, taper: 0.92 }); b.paint("#2f4f60", "plain").glow(0.7).box(0, 0.16, -0.09, 0.246, 0.04, 0.55, { foot: 0 }); b.paint(WHITE, "plain").box(0, 0.22, -0.16, 0.2, 0.07, 0.32, { foot: 0 });
    if (seed > 0.4) b.paint("#2f4f60", "plain").glow(0.6).box(0, 0.24, -0.15, 0.206, 0.03, 0.31, { foot: 0 }).paint(WHITE, "plain").box(0, 0.3, -0.18, 0.22, 0.02, 0.26, { foot: 0 }); else b.box(0, 0.28, -0.2, 0.015, 0.2, 0.015, { foot: 0 });
  },
  x_flamingo: (b, { seed }) => { afloat(b); for (let i = 0; i < 4; i++) { const x = Math.cos(i * 2.2 + seed * 6) * 0.42, z = Math.sin(i * 2.2 + seed * 6) * 0.42; b.paint("#e98f9c", "plain").box(x, 0, z, 0.02, 0.17, 0.02, { foot: 0 }); b.paint("#f6a5ad", "plain").ball(x, 0.21, z, 0.075, 6, 4); b.beam([x, 0.23, z + 0.05], [x, 0.38, z + 0.1], 0.025).box(x, 0.37, z + 0.12, 0.03, 0.03, 0.06, { foot: 0 }); } },
  // ── The road and its railway ──
  x_rail: (b) => { b.paint("#efe6d2", "plain").box(0, 0.86, 0, 4.02, 0.09, 0.42, { foot: 0 }).box(0, 0.95, 0.19, 4.02, 0.06, 0.035, { foot: 0 }).box(0, 0.95, -0.19, 4.02, 0.06, 0.035, { foot: 0 }); b.paint("#a9adb0", "plain").box(0, 0.952, 0, 4.02, 0.008, 0.2, { foot: 0 }); b.paint("#7fe0e6", "plain").glow(0.8).box(0, 0.885, 0.216, 4.02, 0.025, 0.01, { foot: 0 }); },
  x_pier: (b) => { b.paint("#e6dcc6", "plain").cyl(0, 0, 0, 0.085, 0.72, { seg: 7, cap: false }).cyl(0, 0.68, 0, 0.085, 0.18, { r2: 0.2, seg: 7 }); },
  /** Station: a golden shell over the tracks. */
  x_station: (b) => { b.paint(WHITE, "shopfront").box(0, 0, 0.14, 1.5, 0.42, 0.42, { floors: 1, bay: 0.4, foot: 0 }); const L = 1.25, rows = curve(8, (t) => [0, 0.72 + Math.sin(t * Math.PI) * 0.62, Math.cos(t * Math.PI) * 0.42]); b.paint("#e3b04d", "metal").glow(0.45).surface(Array.from({ length: 9 }, (_, i) => { const x = (i / 8) * 2 - 1, k = Math.sqrt(1 - x * x * 0.72); return rows.map(([, y, z]) => [x * L, 0.72 + (y - 0.72) * k, z * (0.6 + 0.4 * k)] as V3); }).reverse(), 6, 6); b.paint(WARM, "plain").glow(1).box(0, 0.74, 0.32, 1.9, 0.14, 0.05, { foot: 0 }); },
  x_metro: (b) => { for (const x of [-1.02, 0, 1.02]) { b.paint("#f3f6f5", "plain").box(x, 0.98, 0, 0.98, 0.2, 0.22, { foot: 0 }); b.paint("#2f5566", "plain").glow(0.9).box(x, 1.05, 0, 0.9, 0.07, 0.226, { foot: 0 }); b.paint("#38b2bd", "plain").box(x, 1, 0, 0.985, 0.025, 0.228, { foot: 0 }); } },
  x_median: (b, { seed }) => { b.paint("#f1e5c9", "plain").box(0, -0.07, 0, 1.52, 0.09, 0.34, { foot: 0, top: { color: LAWN, layer: "grass" } }); datePalm(b, 0, 0, 0.78, seed, 0.02); b.detail("near").paint(seed > 0.5 ? "#e86f8c" : "#f5c74f", "leaf").box(0.5, 0.02, 0, 0.44, 0.05, 0.16, { foot: 0 }).detail("auto"); },
  /** Round garden bed: lawn, a ring of flowers, three palms (2.8 units across). */
  x_bed: (b, { s }) => { b.scale(s); b.paint("#f7ecd2", "plain").cyl(0, 0, 0, 1.4, 0.07, { seg: 26 }); b.paint(LAWN, "grass").cyl(0, 0.07, 0, 1.3, 0.012, { seg: 26 }); ring(1.12, 16).forEach(([x, z], i) => b.paint(["#e86f8c", "#f5c74f", "#fdf3dc"][i % 3]!, "leaf").cyl(x, 0.08, z, 0.1, 0.07, { r2: 0.05, seg: 6 })); for (const [x, z] of ring(0.52, 3, 0.4)) datePalm(b, x, z, 1.15, 0.5 + x * 0.5, 0.08); b.paint(WARM, "plain").glow(1).cyl(0, 0.08, 0, 0.09, 0.16, { seg: 8 }); },
  // ── Desert ──
  x_dune: (b, { s, seed }) => dune(b, s, seed * 3),
  x_camel: (b, { s, seed }) => {
    b.scale(s); const c = seed > 0.5 ? "#c99a62" : "#d8ae78"; b.paint(c, "plain"); for (const [x, z] of [[-0.06, 0.16], [0.06, 0.13], [-0.06, -0.15], [0.06, -0.18]] as const) b.box(x, 0, z, 0.035, 0.26, 0.035, { foot: 0 }); b.push().move(0, 0.32, 0).scale(0.8, 0.85, 1.7).ball(0, 0, 0, 0.14, 8, 5).pop(); b.ball(0, 0.44, -0.02, 0.09, 7, 4); b.beam([0, 0.34, 0.2], [0, 0.56, 0.36], 0.06).box(0, 0.53, 0.4, 0.06, 0.06, 0.13, { foot: 0 });
    b.paint(["#d9583f", "#38b2bd", "#e6b755"][Math.floor(seed * 9) % 3]!, "stripes").box(0, 0.35, -0.02, 0.27, 0.1, 0.2, { foot: 0 }); b.paint(WHITE, "plain").box(0, 0.5, -0.02, 0.09, 0.14, 0.08, { foot: 0 }).ball(0, 0.68, -0.02, 0.04, 6, 4);
  },
  /** Camp under dark tents with carpets around a fire. */
  x_camp: (b) => {
    const tent = (x: number, z: number, w: number, a: number, c: string) => { b.push().move(x, 0, z).turn(a); b.paint(c, "stripes").gable(0, 0.34, 0, w, 1.05, 0.38, { axis: "x", over: 0.18, wall: "#e9d6b0" }); b.paint("#e9d6b0", "plain").box(0, 0, -0.45, w, 0.36, 0.05, { foot: 0 }); b.paint(WARM, "plain").glow(0.9).box(0, 0.05, -0.4, w * 0.8, 0.22, 0.03, { foot: 0 }); b.paint(WOOD, "plain"); for (const k of [-1, 1]) b.box(k * w * 0.46, 0, 0.5, 0.035, 0.36, 0.035, { foot: 0 }); b.pop(); };
    tent(-1.7, -1.3, 1.9, 0.5, "#7b4a3a"); tent(1.3, -1.7, 1.7, -0.3, "#a5553e"); tent(-2.2, 1.2, 1.4, 1.3, "#8a6a4a"); b.paint("#c9503f", "stripes").box(0, 0, 0.1, 1.5, 0.015, 1, { foot: 0 }); b.paint("#2f8f98", "stripes").box(1.5, 0, 0.7, 0.8, 0.017, 1.1, { foot: 0 });
    b.paint("#8a7a68", "plain").cyl(0, 0.015, 0.1, 0.2, 0.06, { seg: 9 }); b.paint("#ff9a3c", "plain").glow(1).cyl(0, 0.07, 0.1, 0.13, 0.32, { r2: 0.01, seg: 6 }); b.paint(WARM, "plain").glow(1); for (const [x, z] of ring(2.8, 9)) b.box(x, 0, z, 0.06, 0.2, 0.06, { foot: 0 }); for (const [x, z] of [[-3.2, -0.4], [2.9, -0.8], [2.6, 1.7]] as const) datePalm(b, x, z, 1.1, 0.4);
  },
  // ── Old town ──
  /** Mosque with one great dome, four small ones and two slim minarets (3 × 3 units). */
  x_mosque: (b, { s }) => {
    b.scale(Math.min(1.25, s)); const C = "#fbf1da"; b.paint("#efdfbd", "paving").box(0, 0, 0, 2.9, 0.06, 2.9, { foot: 0 }); b.paint(C, "arcade").glow(0.1).box(0, 0.06, 0.85, 2.3, 0.42, 1, { floors: 1, bay: 0.32, foot: 0, top: { color: SLAB, layer: "paving" } }); b.paint(C, "dubai_lattice").box(0, 0.06, -0.35, 2, 0.78, 1.5, { floors: 2, bay: 0.4, foot: 0 }); b.paint(WHITE, "plain").glow(0.25).box(0, 0.84, -0.35, 2.08, 0.06, 1.58, { foot: 0, top: { color: SLAB, layer: "plain" } });
    for (let i = 0; i < 9; i++) b.box(-0.96 + i * 0.24, 0.9, 0.42, 0.12, 0.1, 0.05, { foot: 0 }); for (let i = 0; i < 7; i++) b.box(1.02, 0.9, -1.08 + i * 0.24, 0.05, 0.1, 0.12, { foot: 0 });
    b.paint(C, "dubai_lattice").glow(0).cyl(0, 0.9, -0.35, 0.6, 0.3, { seg: 16, floors: 1, bays: 16, cap: false }); b.paint(GOLD, "plain").glow(0.6).cyl(0, 1.18, -0.35, 0.62, 0.035, { seg: 16 }); dome(b, 0, 1.21, -0.35, 0.58); for (const x of [-0.74, 0.74]) for (const z of [-0.88, 0.16]) dome(b, x, 0.9, z, 0.18);
    for (const x of [-1.2, 1.2]) { b.push().move(x, 0, 1.2); b.paint(C, "stucco").glow(0.18).box(0, 0.06, 0, 0.32, 1.05, 0.32, { foot: 0 }); b.paint(WHITE, "plain").glow(0.5).box(0, 1.11, 0, 0.42, 0.06, 0.42, { foot: 0 }); b.paint(C, "stucco").glow(0.25).cyl(0, 1.17, 0, 0.135, 0.85, { r2: 0.12, seg: 9, cap: false }); b.paint(WHITE, "plain").glow(0.7).cyl(0, 2.02, 0, 0.13, 0.08, { r2: 0.21, seg: 9 }); b.paint(C, "plain").glow(0.4).cyl(0, 2.1, 0, 0.085, 0.4, { seg: 8, cap: false }); dome(b, 0, 2.48, 0, 0.11); b.pop(); }
    b.paint(WHITE, "plain").glow(0.2).box(0, 0.06, 1.36, 0.62, 0.72, 0.1, { foot: 0 }); b.paint("#2f9aa4", "plain").glow(0.6).box(0, 0.06, 1.42, 0.36, 0.5, 0.03, { foot: 0 });
  },
  /** Souk: two rows of stalls under a roof of palm beams, lanterns and carpets (3 × 3 units). */
  x_souk: (b, { s }) => {
    b.scale(s); b.paint("#e2c594", "paving").box(0, 0, 0, 2.9, 0.03, 2.9, { foot: 0 }); for (const x of [-0.98, 0.98]) { b.paint(PLASTER, "shopfront").box(x, 0.03, -0.05, 0.9, 0.42, 2.6, { floors: 1, bay: 0.5, foot: 0 }); b.paint(PLASTER, "dubai_coral").box(x, 0.45, -0.05, 0.9, 0.32, 2.6, { floors: 1, bay: 0.4, foot: 0, top: { color: "#e6cd9e", layer: "gravel" } }); b.paint("#f3dfb4", "plain").parapet(x, 0.77, -0.05, 0.92, 2.62, 0.08, 0.06); }
    b.paint(WOOD, "plain"); for (let i = 0; i < 11; i++) b.box(0, 0.8, -1.28 + i * 0.25, 1.2, 0.05, 0.07, { foot: 0 }); b.paint(TEAK, "plain"); for (const x of [-0.36, 0, 0.36]) b.box(x, 0.85, -0.05, 0.05, 0.035, 2.7, { foot: 0 }); windTower(b, -0.98, 0.77, -0.75, 0.52, 0.95, PLASTER); windTower(b, 0.98, 0.77, 0.4, 0.46, 0.8, "#dfba80");
    b.paint(WARM, "plain").glow(1); for (let i = 0; i < 5; i++) b.box(0, 0.62, -1.05 + i * 0.52, 0.09, 0.13, 0.09, { foot: 0 }); (["#d9583f", "#38b2bd", "#e6b755", "#c25b86"] as const).forEach((c, i) => b.paint(c, "stripes").box(i % 2 ? 0.42 : -0.42, 0.03, 0.5 + (i >> 1) * 0.52, 0.2, 0.18, 0.34, { foot: 0 })); b.paint("#d9583f", "stripes").awning(-0.98, 0.42, 1.25, 0.86, 0.26, 0.1).paint("#38b2bd", "stripes").awning(0.98, 0.42, 1.25, 0.86, 0.26, 0.1);
  },
  // ── Flagships (3 × 3 units) ──
  /** Silver ring with an open middle on a green hill; curved windows without meaning run around it. */
  x_ring: (b) => {
    b.paint(SLAB, "paving").cyl(0, 0, 0, 2, 0.05, { seg: 28 }); b.paint("#8fbf62", "grass").lathe(0, 0.05, 0, [[1.8, 0], [1.6, 0.26], [1.05, 0.52], [0.5, 0.6], [0.004, 0.61]], 22); b.push().move(0, 1.72, 0);
    const n = 30, m = 12, A = 1.02, B = 1.28, at = (i: number, j: number, o = 0): V3 => { const a = (i / n) * TAU, q = (j / m) * TAU, thick = 0.3 + 0.09 * Math.cos(a - 0.9), wide = 0.52, r = Math.cos(q) * (thick + o); return [Math.sin(a) * (A * 0.86 + r), Math.cos(a) * (B * 0.9 + r), Math.sin(q) * (wide + o)]; };
    b.paint("#dfe7ea", "plain").glow(0.12).surface(Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i) => at(i, j))).reverse(), 1, 1); b.paint("#2f5a6b", "plain").glow(1);
    for (let k = 0; k < 40; k++) { const i = (k * 7.3) % n, j = 1.5 + ((k * 2.7) % 3), len = 0.7 + ((k * 13) % 5) * 0.24, slant = ((k * 5) % 3) - 1; b.tube(curve(3, (t) => at(i + t * len, j + Math.sin(t * Math.PI) * 0.4 + slant * t * 0.4, 0.006)), 0.032, 3); } b.pop();
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; datePalm(b, Math.cos(a) * 1.78, Math.sin(a) * 1.78, 0.62, (i * 0.37) % 1); }
  },
  /** Pair of slim triangular towers with cut tops. */
  x_twins: (b, { s }) => { b.scale(s); podium(b, 2.6, 2.6); for (const [x, z, h] of [[-0.58, -0.42, 7.2], [0.62, 0.35, 5.9]] as const) { const W = 0.52, o: P2[] = [[x - W, z - W], [x + W, z - W], [x + W, z + W * 0.5], [x + W * 0.5, z + W], [x - W, z + W]]; b.paint("#e9f1f0", "dubai_fins").prism(o, 0.47, h, { floors: Math.round(h / 0.28), bay: 0.34, foot: 0, open: true }); b.paint("#e6eeee", "metal").glow(0.2).cyl(x, h, z, W * 1.36, 1.3, { r2: 0.02, seg: 4 }); b.paint(WHITE, "plain").glow(0.8).box(x, h - 0.02, z, W * 2.04, 0.05, W * 2.04, { foot: 0 }).cyl(x, h + 1.2, z, 0.03, 0.9, { r2: 0.005, seg: 5 }); } },
  /** White tower that turns a quarter on its way up. */
  x_twist: (b, { s }) => {
    b.scale(s); podium(b, 2.5, 2.5); const H = 8, n = 14, o = (t: number): P2[] => { const a = (t * Math.PI) / 2, c = Math.cos(a), q = Math.sin(a), r = 0.86 - 0.1 * t; return ([[-1, -1], [-0.33, -1.06], [0.33, -1.06], [1, -1], [1.06, -0.33], [1.06, 0.33], [1, 1], [0.33, 1.06], [-0.33, 1.06], [-1, 1], [-1.06, 0.33], [-1.06, -0.33]] as P2[]).map(([x, z]) => [(x * c - z * q) * r, (x * q + z * c) * r] as P2); };
    b.paint("#f6f3e8", "dubai_balcony").surface(Array.from({ length: n + 1 }, (_, i) => { const p = o(i / n); return [...p, p[0]!].map(([x, z]) => [x, 0.47 + (i / n) * H, -z] as V3); }), 16, 28); const top = o(1).map(([x, z]) => [x, -z] as P2); b.paint(WHITE, "plain").glow(0.85).prism(top, 0.47 + H, 0.57 + H, { foot: 0 }); b.paint(POOL, "plain").glow(0.6).flat(top.map(([x, z]) => [x * 0.7, z * 0.7] as P2), 0.58 + H);
  },
  /** Slim tower with a golden ball held between two horns. */
  x_ball: (b, { s }) => { b.scale(s); podium(b, 2.5, 2.5); const H = 6.6; b.paint("#eef0e8", "dubai_fins").box(0, 0.47, 0, 1.35, H, 1.35, { floors: 23, bay: 0.4, foot: 0, taper: 0.8, top: { color: SLAB, layer: "paving" } }); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { b.paint(WHITE, "plain").glow(0.5).beam([x * 0.66, 0.47, z * 0.66], [x * 0.54, H + 0.47, z * 0.54], 0.13).beam([x * 0.54, H + 0.45, z * 0.54], [0, H + 2.1, 0], 0.13, 0.05); } b.paint(GOLD, "plain").glow(0.75).ball(0, H + 1.02, 0, 0.36, 14, 8); b.paint(WHITE, "plain").glow(0.8).cyl(0, H + 2.05, 0, 0.035, 0.8, { r2: 0.005, seg: 5 }); },
  /** Giant wheel on its island by the sea. */
  x_wheel: (b) => {
    const R = 2.75, C = 3.2, n = 28, P = (i: number, r = R): V3 => { const a = (i / n) * TAU; return [Math.cos(a) * r, C + Math.sin(a) * r, 0]; }; b.paint(SLAB, "paving").cyl(0, 0, 0, 2.5, 0.05, { seg: 30 }); b.paint(WHITE, "dubai_lattice").box(0, 0.05, 0.1, 2.6, 0.42, 1, { floors: 1, bay: 0.36, foot: 0, top: { color: SLAB, layer: "paving" } });
    for (const z of [-0.16, 0.16]) { b.paint(WHITE, "plain").glow(0.75).tube([...Array.from({ length: n }, (_, i) => P(i)), P(0)].map(([x, y]) => [x, y, z] as V3), 0.05, 5); b.glow(0.2); for (let i = 0; i < n; i += 2) b.beam([0, C, z * 1.4], [P(i)[0], P(i)[1], z], 0.016); for (const s of [-1, 1]) b.paint(WHITE, "plain").glow(0.45).beam([s * 1.5, 0.05, z * 5.4], [s * 0.05, C, z * 1.6], 0.2, 0.12); }
    for (let i = 0; i < n; i++) { const [x, y] = P(i, R + 0.17); b.paint(i % 2 ? "#dff3f2" : "#38b2bd", "plain").glow(0.8).box(x, y - 0.1, 0, 0.19, 0.2, 0.3, { foot: 0 }); } b.push().move(0, C, 0).tilt(Math.PI / 2); b.paint(GOLD, "plain").glow(0.8).cyl(0, -0.34, 0, 0.24, 0.68, { seg: 14 }); b.pop(); for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU; datePalm(b, Math.cos(a) * 2.2, Math.sin(a) * 2.2, 0.72, (i * 0.41) % 1); }
  },
};

export const dubai: CityStyle = {
  looks: {
    old_town: { walls: [PLASTER, "#dfba80", "#ecd2a2", "#d9b178", "#f0dcb4", "#e3c08a"], windows: ["dubai_coral", "dubai_coral", "dubai_coral", "dubai_lattice"], ground: ["dubai_coral", "dubai_coral", "arcade", "doors"], roof: { flat: 9, terrace: 2 } },
    shopping: { walls: [WHITE, "#f6e8ca", "#f0dcb4", "#fdf3dc", "#ead0a0"], windows: ["dubai_lattice", "dubai_balcony", "dubai_lattice", "win_arch"], ground: ["shopfront", "shopfront", "arcade"], roof: { flat: 6, terrace: 4 } },
    business: { walls: [WHITE, "#f3ead6", "#e9f0ee", "#f0dfbd"], windows: ["dubai_balcony", "dubai_fins", "dubai_lattice"], ground: ["shopfront", "arcade"], roof: { flat: 5, terrace: 4 } },
    university: { walls: ["#f3dfb4", "#ecd2a2", WHITE, "#f6e8ca"], windows: ["dubai_lattice", "win_arch"], ground: ["arcade"], roof: { flat: 7, terrace: 2 } },
    residential: { walls: [WHITE, "#fbf1da", "#f3e0b8", "#ecd2a2", "#fdf3dc", "#f0d5b0"], windows: ["dubai_lattice", "win_wide", "dubai_balcony"], ground: ["dubai_lattice", "doors"], roof: { flat: 9, hip: 0.8 } },
  },
  roofs: ["#e2bd86", "#d9ad74", "#e9c998", "#d9a06a"],
  roofLayer: "tiles",
  flats: ["#f0e2c4", "#ead7b0", "#f5ead2", "#e4cfa6"],
  towers: { layers: ["dubai_fins", "dubai_fins", "dubai_balcony", "glass", "dubai_needle"], walls: ["#f4f6f0", "#e3eeee", "#fbf3df", "#d3e6ea", "#f1ddb0"], crowns: [WHITE, "#e3eeee", GOLD] },
  trim: WHITE,
  accents: ["#38b2bd", "#e6a944", "#d9674a", "#f3e6c8", "#2f8f98"],
  ground: { asphalt: "#9a948b", paving: "#efdcb6", plaza: "#f2e2c2", cobble: "#e2c594", lawn: "#bccd86", grass: "#a9c873", forest: "#92b468", sand: "#f3d9a3", dirt: "#dcb986", dock: "#d9c096", quay: "#e9cd9a", line: "#fdf6e6" },
  leaves: { tree: ["#64874f", "#b2cb76"], tree2: ["#64874f", "#b2cb76"], cypress: ["#4f7a4f", "#86a95c"], palm: ["#4f8a4b", "#a6cb67"], pine: ["#4f7a4f", "#86a95c"], bush: ["#6f9450", "#b0cb70"] },
  water: { deep: "#0d86ab", shallow: "#5cdcd3" },
  sun: "#fff0d2",
  sky: "#f3e3c4",
  touch: (b, lot, { w, d, h }, r) => {
    if (lot.form === "tower") {
      // Slender tops: a needle, a pyramid of light or a blade.
      const k = r.next(), m = Math.min(w, d); if (lot.floors < 12) return;
      if (k < 0.4) { b.paint(WHITE, "plain").glow(0.6).cyl(0, h, 0, m * 0.1, 0.5, { r2: 0.05, seg: 7 }).cyl(0, h + 0.5, 0, 0.045, 0.8 + k * 2, { r2: 0.006, seg: 5 }); }
      else if (k < 0.62) { b.paint(k < 0.5 ? GOLD : "#8fcfd6", "metal").glow(0.5).hip(0, h + 0.1, 0, m * 0.42, m * 0.42, 1.05, { over: 0 }); }
      else if (k < 0.82) for (const s of [-1, 1]) b.paint(WHITE, "plain").glow(0.4).box(s * m * 0.16, h, 0, 0.07, 0.75 + (s > 0 ? 0.35 : 0), m * 0.36, { foot: 0 });
      return;
    }
    if (lot.district === "old_town" && lot.form !== "hall" && lot.form !== "empty") {
      const t = Math.min(0.5, w * 0.34); if (r.chance(0.42)) windTower(b, (r.next() - 0.5) * w * 0.4, h, -d * 0.18, t, 0.62 + r.next() * 0.35, r.pick([PLASTER, "#dfba80", "#f0dcb4"]));
      else if (r.chance(0.3)) { b.paint(TEAK, "plain"); for (let i = 0; i < 4; i++) b.box(-w * 0.24 + i * w * 0.16, h + 0.26, 0, 0.035, 0.03, d * 0.5, { foot: 0 }); for (const x of [-0.26, 0.26]) for (const z of [-0.2, 0.2]) b.box(x * w, h, z * d, 0.03, 0.27, 0.03, { foot: 0 }); }
      return;
    }
    if (lot.form === "villa") { b.paint("#f6ead0", "plain").box(0, 0, d / 2 + 0.44, w * 0.9, 0.13, 0.05, { foot: 0 }); if (r.chance(0.12)) windTower(b, -w * 0.22, h, -d * 0.2, 0.3, 0.45, "#f3e0b8"); return; }
    // A pool or a pergola on the roof of the bigger houses.
    if ((lot.form === "block" || lot.form === "row") && Math.min(w, d) > 1.35 && r.chance(0.3)) { b.paint(WHITE, "plain").box(-w * 0.1, h, d * 0.16, w * 0.5, 0.1, d * 0.3, { foot: 0 }); b.paint(POOL, "plain").glow(0.6).box(-w * 0.1, h + 0.1, d * 0.16, w * 0.5 - 0.1, 0.008, d * 0.3 - 0.1, { foot: 0 }); }
  },
  props: PROPS,
  vehicles: [{ kind: "car", color: "#f7f3e8", weight: 5 }, { kind: "car", color: "#3a3f48", weight: 1.6 }, { kind: "taxi", color: "#f3e3bd", weight: 2.4 }, { kind: "car", color: "#d9a441", weight: 1.2 }, { kind: "car", color: "#c9473a", weight: 1 }, { kind: "bus", color: "#d9503f", weight: 1 }, { kind: "van", color: "#eef0ec", weight: 1 }],
};
