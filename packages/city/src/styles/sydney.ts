import type { Prop, PropKind } from "@b2b/plan";
import { mix, type MeshBuilder, type P2, type V3 } from "../mesh";
import { curve, flag, hull } from "../monuments/shapes";
import type { CityStyle } from "./types";

/** Sydney: golden sandstone, white iron lace, red tile roofs in gardens, blue glass, deep blue water, jacaranda and eucalyptus. */

const SAND = "#e6c48c", CREAM = "#fbf3df", LACE = "#f6f0e2", WARM = "#ffdf9f", TIN = "#9fb0ad", FERRY = "#2f7a55", BUFF = "#f3dfa6", BRICK = "#b7684f";
const GUM: [string, string] = ["#5d8a5e", "#a9c489"], JACARANDA: [string, string] = ["#8a68b8", "#c9a9e6"];

const ring = (r: number, n: number, turn = 0): P2[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + turn; return [Math.cos(a) * r, Math.sin(a) * r]; });
/** Loose crown of leaves in few triangles. */
function crown(b: MeshBuilder, x: number, y: number, z: number, r: number, c: [string, string], flatness = 0.72): void {
  const at = (a: number): P2 => [Math.cos(a) * r, Math.sin(a) * r * flatness];
  b.soft(x, y, z).paint("#ffffff", "leaf").sway(0.8).lathe(x, y, z, [at(-1.1), at(0.05), at(0.8), [0.004, r * flatness]], 6, 1, 1, [mix(c[0], c[1], 0.02), mix(c[0], c[1], 0.35), mix(c[0], c[1], 0.8), c[1]]).soft();
}
/** Little boat of the harbour fleet: green hull, cream decks, one funnel. */
function ferry(b: MeshBuilder, s: number): void {
  b.scale(s); hull(b, 2.5, 0.74, 0.26, FERRY, "#d8b98d"); b.paint(BUFF, "plain").box(0, 0.24, 0, 0.7, 0.03, 2, { foot: 0 });
  b.paint(BUFF, "bands").glow(0.5).box(0, 0.26, -0.05, 0.6, 0.2, 1.75, { floors: 1, bay: 0.2, foot: 0 }); b.paint(FERRY, "plain").box(0, 0.46, -0.05, 0.66, 0.03, 1.85, { foot: 0 });
  b.paint(BUFF, "bands").glow(0.5).box(0, 0.49, -0.05, 0.5, 0.17, 1.2, { floors: 1, bay: 0.2, foot: 0 }); b.paint(CREAM, "plain").box(0, 0.66, -0.05, 0.58, 0.03, 1.35, { foot: 0 });
  b.paint(BUFF, "bands").box(0, 0.69, 0.4, 0.3, 0.14, 0.24, { floors: 1, bay: 0.15, foot: 0 }).box(0, 0.69, -0.5, 0.3, 0.14, 0.24, { floors: 1, bay: 0.15, foot: 0 }); b.paint(FERRY, "plain").cyl(0, 0.69, -0.05, 0.085, 0.27, { seg: 9 }); b.paint(BUFF, "plain").cyl(0, 0.82, -0.05, 0.09, 0.05, { seg: 9 });
  b.paint(WARM, "plain").glow(1).box(0, 0.42, 0.92, 0.34, 0.05, 0.03, { foot: 0 });
}
function lighthouse(b: MeshBuilder): void {
  b.paint("#e9dcc2", "cobble").cyl(0, 0, 0, 1.3, 0.05, { seg: 24 }); b.paint(CREAM, "sydney_sandstone").glow(0.1).box(0, 0.05, 0, 1.5, 0.42, 0.62, { floors: 1, bay: 0.4 }); for (const s of [-1, 1]) b.paint("#d9583f", "metal").dome(s * 0.56, 0.47, 0, 0.27, 0.2, 10, 3);
  b.paint("#fdf8ec", "plain").glow(0.4).cyl(0, 0.05, 0, 0.36, 2.3, { r2: 0.23, seg: 14 }).cyl(0, 2.3, 0, 0.35, 0.09, { seg: 14 }); b.paint(TIN, "plain").glow(0.2); for (const [x, z] of ring(0.33, 8)) b.box(x, 2.39, z, 0.018, 0.13, 0.018, { foot: 0 }); b.cyl(0, 2.51, 0, 0.34, 0.02, { seg: 14, cap: false });
  b.paint("#fff1c4", "plain").glow(1).cyl(0, 2.39, 0, 0.19, 0.3, { seg: 10 }); b.paint("#d9583f", "metal").dome(0, 2.69, 0, 0.23, 0.2, 12, 3); b.paint("#fdf8ec", "plain").ball(0, 2.92, 0, 0.045, 6, 4);
}
const podium = (b: MeshBuilder, w: number, d: number) => { b.paint(SAND, "shopfront").glow(0).box(0, 0, 0, w, 0.42, d, { floors: 1, bay: 0.6, top: { color: "#d9d2c2", layer: "paving" } }); b.paint(CREAM, "plain").box(0, 0.42, 0, w + 0.04, 0.05, d + 0.04, { foot: 0, top: { color: "#d9d2c2", layer: "paving" } }); };
/** Glass body from a ring of points per level. */
const skin = (b: MeshBuilder, rows: readonly (readonly P2[])[], ys: readonly number[], u: number, v: number, color: string, layer: "glass" | "glass_dark" | "bands") => { b.paint(color, layer).surface(rows.map((o, i) => [...o, o[0]!].map(([x, z]) => [x, ys[i]!, -z] as V3)), u, v); };

const PROPS: Partial<Record<PropKind, (b: MeshBuilder, p: Prop) => void>> = {
  /** Eucalyptus: pale forked trunk, open grey-green clouds of leaves. */
  tree: (b, { s, seed }) => {
    const c: [string, string] = seed > 0.7 ? ["#3f7d50", "#8dbb68"] : GUM; b.paint("#d9c8b0", "plain").cyl(0, 0, 0, 0.04 * s, 0.62 * s, { seg: 3, cap: false });
    crown(b, 0.02, 0.74 * s, 0, 0.34 * s, c); if (seed > 0.3) crown(b, 0.2 * s, 0.58 * s, 0.14 * s, 0.22 * s, c); if (seed > 0.86) crown(b, -0.12 * s, 0.98 * s, 0.04, 0.2 * s, c);
  },
  /** Jacaranda: a wide purple umbrella and a carpet of petals. */
  tree2: (b, { s }) => {
    b.paint("#7d6455", "plain").cyl(0, 0, 0, 0.05 * s, 0.5 * s, { seg: 4, cap: false }); b.detail("near").paint("#c5a8dd", "plain").cyl(0, 0.012, 0, 0.42 * s, 0.006, { seg: 9 }).detail("auto");
    crown(b, 0, 0.66 * s, 0, 0.42 * s, JACARANDA, 0.62); crown(b, 0.2 * s, 0.56 * s, 0.17 * s, 0.24 * s, JACARANDA);
  },
  /** Norfolk pine: flat tiers of branches, one above the other. */
  pine: (b, { s }) => { b.paint("#7d5b42", "plain").cyl(0, 0, 0, 0.045 * s, 0.3 * s, { seg: 4, cap: false }); for (let i = 0; i < 6; i++) b.paint(mix("#2f6248", "#74a56b", i / 6), "leaf").sway(0.4).cyl(0, (0.22 + i * 0.2) * s, 0, (0.36 - i * 0.053) * s, 0.15 * s, { r2: 0.05 * s, seg: 7 }); },
  // ── On the water ──
  x_ferry: (b, { s }) => ferry(b, s),
  x_yacht: (b, { s }) => { hull(b, 0.95 * s, 0.28 * s, 0.13 * s, CREAM, "#c99b6b"); b.paint("#fffaf0", "plain").box(0, 0.12 * s, 0.02, 0.17 * s, 0.07 * s, 0.34 * s, { foot: 0 }).box(0, 0.1, 0.08 * s, 0.018, 1.05 * s, 0.018, { foot: 0 }); b.paint("#3d6fa3", "plain").box(0, 0.27 * s, -0.13 * s, 0.05, 0.04, 0.4 * s, { foot: 0 }); },
  x_wharf: (b) => {
    b.paint("#8d7a68", "plain"); for (const z of [-1.1, -0.35, 0.4, 1.15]) for (const x of [-0.26, 0.26]) b.box(x, -0.2, z, 0.08, 0.42, 0.08, { foot: 0 }); b.paint("#c9ac86", "wood").box(0, 0.2, 0, 0.72, 0.07, 2.7, { foot: 0 });
    b.paint(CREAM, "plain"); for (let i = 0; i < 5; i++) for (const x of [-0.27, 0.27]) b.box(x, 0.27, -1.1 + i * 0.52, 0.035, 0.34, 0.035, { foot: 0 }); b.paint(WARM, "plain").glow(1).box(0, 0.57, -0.05, 0.1, 0.03, 2, { foot: 0 }); b.paint(FERRY, "metal").gable(0, 0.61, -0.05, 0.62, 2.25, 0.2, { axis: "z", over: 0.06, wall: CREAM });
    b.paint("#f0c457", "plain").glow(0.7).box(0, 0.4, 1.32, 0.34, 0.16, 0.05, { foot: 0 });
  },
  x_fingerwharf: (b) => {
    b.paint("#8d7a68", "plain"); for (let i = 0; i < 9; i++) for (const x of [-0.8, 0.8]) b.box(x, -0.2, -3.2 + i * 0.8, 0.1, 0.4, 0.1, { foot: 0 }); b.paint("#c9ac86", "wood").box(0, 0.18, 0, 2, 0.08, 7, { foot: 0 });
    b.paint("#6f9d95", "win_wide").glow(0).box(0, 0.26, -0.1, 1.45, 0.62, 6.3, { floors: 2, bay: 0.42 }); b.paint(CREAM, "plain").box(0, 0.88, -0.1, 1.55, 0.05, 6.4, { foot: 0 }); b.paint("#c8d2d0", "metal").gable(0, 0.93, -0.1, 1.45, 6.3, 0.42, { axis: "z", over: 0.08, wall: "#6f9d95" });
    for (const z of [-2.2, 0, 2.2]) b.paint("#6f9d95", "win_wide").box(0.55, 0.26, z, 0.6, 0.86, 0.75, { floors: 2, bay: 0.4 }).paint("#c8d2d0", "metal").gable(0.55, 1.12, z, 0.6, 0.75, 0.24, { axis: "x", over: 0.05, wall: CREAM }); b.paint(WARM, "plain").glow(1).box(0, 0.3, 3.07, 0.4, 0.36, 0.02, { foot: 0 });
    for (let i = 0; i < 6; i++) { b.push().move(1.55, 0, -2.7 + i * 1.05).turn(Math.PI / 2).scale(0.85); PROPS.x_yacht!(b, { kind: "x_yacht", x: 0, z: 0, rot: 0, s: 1, seed: 0 }); b.pop(); }
  },
  /** Old harbour fort: a round stone tower on a rock with a sunny wall. */
  x_fort: (b) => {
    b.paint("#b59a72", "stone").lathe(0, -0.1, 0, [[2.1, 0], [1.85, 0.16], [1.6, 0.26]], 11); b.paint("#d9c295", "paving").cyl(0, 0.1, 0, 1.62, 0.07, { seg: 11 });
    b.paint(SAND, "stone").glow(0.3).box(-0.35, 0.16, -0.1, 1.9, 0.5, 0.7); b.paint("#d9b577", "stone").glow(0.38).cyl(0.75, 0.16, 0, 0.62, 1.02, { r2: 0.54, seg: 14 }); b.paint(CREAM, "plain").glow(0.3).cyl(0.75, 1.18, 0, 0.6, 0.12, { seg: 14, capColor: "#cdb68c" });
    b.paint("#5b4a3c", "plain"); for (const [x, z] of ring(0.585, 8, 0.2)) b.box(0.75 + x, 0.75, z, 0.09, 0.14, 0.09, { foot: 0 }); b.paint(WARM, "plain").glow(1); for (let i = 0; i < 3; i++) b.box(-1.05 + i * 0.45, 0.32, 0.26, 0.12, 0.18, 0.02, { foot: 0 });
    flag(b, 0.75, 1.25, 0, 0.75, 0.42, ["#3f9ac4", "#f7f2e4"]); for (const [x, z] of [[-1.2, 0.6], [-0.7, 0.9]] as const) crown(b, x, 0.5, z, 0.2, GUM); b.paint(WARM, "plain").glow(1).box(1.2, 0.17, 0.95, 0.07, 0.24, 0.07, { foot: 0 });
  },
  // ── Beach ──
  x_surf: (b, { s, seed }) => {
    // A curling line of foam, brighter at the crest, its ends running out into the sea.
    const n = 6, L = 1.15 * s, row = (o: number, y: number): V3[] => Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * 2 - 1, k = 1 - t * t * 0.85; return [o * k + Math.sin(t * 3 + seed * 6) * 0.1, 0.012 + y * k, t * L]; });
    const r = [row(-0.2, 0), row(-0.05, 0.045), row(0.05, 0.05), row(0.2, 0)];
    b.paint("#dff3f2", "plain").glow(0.12).surface(r, 1, 1, ["#8fd0d2", "#ffffff", "#f4fbf8", "#a9dcd9"]).surface(r.map((q) => [...q].reverse()), 1, 1, ["#8fd0d2", "#ffffff", "#f4fbf8", "#a9dcd9"]);
  },
  x_surfer: (b, { seed }) => { b.paint(["#f0b93e", "#ea6a4c", "#f7f2e4"][Math.floor(seed * 3)]!, "plain").box(0, 0.05, 0, 0.09, 0.02, 0.42, { foot: 0 }); b.paint("#2f3a4a", "plain").box(0, 0.07, 0, 0.05, 0.1, 0.07, { foot: 0 }); b.paint("#d9a27f", "plain").box(0, 0.17, 0, 0.13, 0.05, 0.05, { foot: 0 }).box(0, 0.21, 0, 0.035, 0.04, 0.035, { foot: 0 }); },
  x_towel: (b, { seed }) => { b.paint(["#58b6c4", "#f0b93e", "#ea6a4c", "#f2e8d2"][Math.floor(seed * 4)]!, "stripes").box(0, 0.005, 0, 0.13, 0.012, 0.3, { foot: 0 }); b.paint("#d9a27f", "plain").box(0, 0.017, 0, 0.05, 0.025, 0.2, { foot: 0 }); },
  x_seapool: (b) => {
    b.paint("#c9b48c", "stone").lathe(0, -0.3, 0, [[2, 0], [1.75, 0.3], [1.6, 0.36]], 10); b.paint("#f6eedd", "paving").box(0, 0.02, 0, 2.5, 0.12, 1.5, { foot: 0 }); b.paint("#4fc3d6", "plain").glow(0.35).box(0, 0.14, 0, 2.2, 0.01, 1.2, { foot: 0 }); b.paint("#e9f7f7", "plain").glow(0.3); for (const z of [-0.3, 0, 0.3]) b.box(0, 0.152, z, 2.1, 0.004, 0.03, { foot: 0 });
    b.paint("#fdf8ec", "plain").box(-1.05, 0.14, 1.05, 0.9, 0.3, 0.4, { foot: 0 }); b.paint("#3f8fc0", "metal").box(-1.05, 0.44, 1.05, 1, 0.04, 0.5, { foot: 0 }); b.paint(WARM, "plain").glow(1); for (const x of [-1.15, 0, 1.15]) b.box(x, 0.14, 0.68, 0.05, 0.2, 0.05, { foot: 0 });
  },
  x_surfclub: (b) => {
    b.paint(CREAM, "arcade").glow(0.1).box(0, 0, 0, 3, 0.42, 1.15, { floors: 1, bay: 0.4 }); b.paint("#fdf6e4", "win_arch").box(0, 0.42, -0.08, 2.8, 0.34, 0.95, { floors: 1, bay: 0.4 }); b.paint("#d4694a", "tiles").hip(0, 0.76, -0.08, 2.8, 0.95, 0.34, { over: 0.1 });
    b.paint("#fdf6e4", "win_arch").box(0, 0.42, 0, 0.7, 0.72, 0.75, { floors: 2, bay: 0.35 }); b.paint("#d4694a", "tiles").hip(0, 1.14, 0, 0.7, 0.75, 0.3, { over: 0.08 }); b.paint(CREAM, "plain").box(0, 1.4, 0, 0.03, 0.4, 0.03, { foot: 0 }); b.paint("#d9423a", "plain").sway(0.5).box(0.13, 1.7, 0, 0.24, 0.07, 0.01, { foot: 0 }).paint("#f3c33f", "plain").sway(0.5).box(0.13, 1.63, 0, 0.24, 0.07, 0.01, { foot: 0 });
  },
  x_lighthouse: (b, { s }) => { b.scale(s); lighthouse(b); },
  // ── Sights ──
  /** Fun park by the bridge: a wheel, a striped tent and two towers with painted caps. */
  x_fun: (b) => {
    b.paint("#eed9b4", "cobble").cyl(0, 0, 0, 2.4, 0.05, { seg: 26 }); const R = 1.35, C = 1.62, cols = ["#ea6a4c", "#f0b93e", "#58b6c4", "#c786c9"];
    b.push().move(-0.55, 0, -0.5); const P = (i: number, r = R): V3 => { const a = (i / 16) * Math.PI * 2; return [Math.cos(a) * r, C + Math.sin(a) * r, 0]; };
    for (const z of [-0.14, 0.14]) { b.paint(CREAM, "plain").glow(0.6); for (let i = 0; i < 16; i++) b.beam([P(i)[0], P(i)[1], z], [P(i + 1)[0], P(i + 1)[1], z], 0.05); b.glow(0.3); for (let i = 0; i < 16; i += 2) b.beam([0, C, z], [P(i)[0], P(i)[1], z], 0.025); for (const s of [-1, 1]) b.beam([s * 0.75, 0, z * 2.4], [0, C, z], 0.07); }
    for (let i = 0; i < 16; i += 2) { const [x, y] = P(i + 1); b.paint(cols[(i / 2) % 4]!, "plain").glow(0.55).box(x, y - 0.2, 0, 0.2, 0.18, 0.22, { foot: 0 }); } b.paint("#f0b93e", "plain").glow(1).ball(0, C, 0.2, 0.12, 8, 5); b.pop();
    b.push().move(1.15, 0, 0.75); b.paint("#d9583f", "stripes").glow(0.2).cyl(0, 0, 0, 0.62, 0.42, { seg: 12, bays: 6, cap: false }); b.paint("#f0b93e", "stripes").glow(0.4).lathe(0, 0.42, 0, [[0.72, -0.05], [0.35, 0.24], [0.02, 0.62]], 12, 6, 1); b.paint("#58b6c4", "plain").glow(0.8).ball(0, 1.08, 0, 0.06, 6, 4); b.pop();
    for (const x of [-0.95, -0.05]) { b.paint("#f6e2b0", "plain").glow(0.5).box(x, 0, 1.55, 0.26, 1, 0.26, { foot: 0 }); b.paint("#58b6c4", "plain").glow(0.6).cyl(x, 1, 1.55, 0.22, 0.4, { r2: 0.01, seg: 4 }); } b.paint("#ea6a4c", "plain").glow(0.9).box(-0.5, 0.62, 1.55, 0.72, 0.18, 0.12, { foot: 0 }); b.paint(WARM, "plain").glow(1); for (const [x, z] of ring(2.2, 10)) b.box(x, 0, z, 0.05, 0.3, 0.05, { foot: 0 });
  },
  /** Palm house and a glass wing in the botanic garden. */
  x_glasshouse: (b) => {
    b.paint("#eadfc6", "paving").cyl(0, 0, 0, 1.75, 0.04, { seg: 24 }); b.paint(SAND, "stone").box(0, 0.04, 0, 2.3, 0.16, 1); const v = (w: number, d: number, h: number, y: number) => b.paint("#cfe9e4", "glass").glow(0.55).surface([-w / 2, w / 2].map((x) => curve(8, (t) => [x, y + Math.sin(t * Math.PI) * h, Math.cos(t * Math.PI) * d * 0.5])).reverse(), 8, 5);
    v(2.2, 0.9, 0.62, 0.2); b.push().turn(Math.PI / 2); v(1.2, 0.9, 0.62, 0.2); b.pop(); b.paint("#cfe9e4", "glass").glow(0.65).dome(0, 0.6, 0, 0.5, 0.66, 14, 4); b.paint(CREAM, "plain").glow(0.4).cyl(0, 1.24, 0, 0.09, 0.16, { seg: 8 }); for (const x of [-1.1, 1.1]) b.box(x, 0.2, 0, 0.04, 0.3, 0.88, { foot: 0 });
  },
  /** Sandstone cathedral with twin spires; its front looks along +z. */
  x_cathedral: (b) => {
    b.paint("#e6d6b8", "paving").prism([[-1.7, -2.4], [1.7, -2.4], [1.7, 2], [0.9, 2.7], [-0.9, 2.7], [-1.7, 2]], 0, 0.07); b.paint(SAND, "sydney_sandstone").glow(0.1).box(0, 0.07, -0.2, 1.9, 0.75, 4, { floors: 1, bay: 0.5 }).box(0, 0.07, -0.2, 1.05, 1.5, 4.1, { floors: 2, bay: 0.5 }).box(0, 0.07, -0.8, 2.7, 1.45, 0.95, { floors: 2, bay: 0.5 });
    b.paint("#8d9a9c", "slate").gable(0, 1.57, -0.2, 1.05, 4.1, 0.55, { axis: "z", over: 0.04, wall: SAND }).gable(0, 1.52, -0.8, 2.7, 0.95, 0.5, { axis: "x", over: 0.04, wall: SAND });
    b.paint(SAND, "sydney_sandstone").glow(0.15).box(0, 1.5, -0.8, 0.72, 0.95, 0.72, { floors: 2, bay: 0.36 }); b.paint(CREAM, "plain").glow(0.3).box(0, 2.45, -0.8, 0.78, 0.06, 0.78, { foot: 0 }); for (const x of [-0.33, 0.33]) for (const z of [-1.13, -0.47]) b.cyl(x, 2.5, z, 0.05, 0.24, { r2: 0.005, seg: 4 }); b.paint("#8d9a9c", "slate").hip(0, 2.51, -0.8, 0.6, 0.6, 0.42, { over: 0 });
    for (const s of [-1, 1]) { b.push().move(s * 0.68, 0, 1.8); b.paint(SAND, "sydney_sandstone").glow(0.2).box(0, 0.07, 0, 0.62, 2.1, 0.62, { floors: 4, bay: 0.31 }); b.paint(CREAM, "plain").glow(0.3).box(0, 2.17, 0, 0.68, 0.06, 0.68, { foot: 0 }); b.paint("#d8b880", "stone").glow(0.3).cyl(0, 2.23, 0, 0.3, 1.5, { r2: 0.01, seg: 8 }); for (const x of [-0.26, 0.26]) for (const z of [-0.26, 0.26]) b.cyl(x, 2.23, z, 0.05, 0.3, { r2: 0.005, seg: 4 }); b.pop(); }
    b.paint(WARM, "plain").glow(1).cyl(0, 0.07, 1.86, 0.18, 0.5, { seg: 8 }); b.push().move(0, 1.25, 1.87).tilt(Math.PI / 2).paint("#f0b77a", "plain").glow(1).cyl(0, 0, 0, 0.27, 0.03, { seg: 14 }).pop(); for (let i = 0; i < 3; i++) b.paint("#efe0c2", "plain").box(0, 0, 2.2 + i * 0.13, 1.5, 0.16 - i * 0.045, 0.15, { foot: 0 });
  },
  /** The long sandstone market hall with green copper domes (3 × 3 units, scaled to its lot). */
  x_market: (b, { s }) => {
    b.scale(s); b.paint(SAND, "arcade").glow(0.1).box(0, 0, 0, 2.7, 0.42, 2.7, { floors: 1, bay: 0.4 }); b.paint(SAND, "sydney_sandstone").glow(0.08).box(0, 0.42, 0, 2.6, 0.9, 2.6, { floors: 3, bay: 0.4 }); b.paint(CREAM, "plain").glow(0.2).box(0, 0.42, 0, 2.74, 0.05, 2.74, { foot: 0 }).box(0, 1.32, 0, 2.72, 0.09, 2.72, { foot: 0, top: { color: "#cdd3cf", layer: "metal" } });
    b.paint("#cfe4e6", "glass").glow(0.3).gable(0, 1.4, 0, 0.9, 2.4, 0.4, { axis: "z", over: 0 }); const dome = (x: number, z: number, r: number, y: number) => { b.paint(SAND, "sydney_sandstone").glow(0.3).cyl(x, y, z, r * 0.95, r * 0.8, { seg: 10, floors: 1, bays: 8 }); b.paint("#6fae97", "metal").glow(0.3).dome(x, y + r * 0.8, z, r, r * 1.1, 14, 4); b.paint(CREAM, "plain").glow(0.8).cyl(x, y + r * 1.86, z, r * 0.16, r * 0.4, { seg: 7 }); };
    dome(0, 0, 0.62, 1.4); for (const x of [-1.1, 1.1]) for (const z of [-1.1, 1.1]) dome(x, z, 0.24, 1.4); b.paint("#d9583f", "stripes").awning(0, 0.4, 1.35, 2.3, 0.3, 0.1);
  },
  /** Cricket oval: striped grass, white fence, a pavilion and two sight screens (4 × 4 units). */
  x_oval: (b, { s }) => {
    b.scale(s); b.paint("#b9d98a", "plain").cyl(0, 0, 0, 1.95, 0.035, { seg: 30 }); b.paint("#a8cd78", "plain"); for (const x of [-1.2, -0.4, 0.4, 1.2]) { const l = Math.sqrt(1.85 ** 2 - (Math.abs(x) + 0.2) ** 2); b.box(x, 0.036, 0, 0.4, 0.004, 2 * l, { foot: 0 }); }
    b.paint("#e6d3a0", "plain").box(0, 0.041, 0, 0.24, 0.006, 0.95, { foot: 0 }); b.paint("#fdf8ec", "plain").tube([...ring(1.93, 30), ring(1.93, 30)[0]!].map(([x, z]) => [x, 0.1, z] as V3), 0.02, 4); for (const z of [-1.75, 1.75]) b.box(0, 0.03, z, 0.5, 0.26, 0.03, { foot: 0 });
    b.push().move(-1.5, 0, -1.5).turn(Math.PI / 4); b.paint("#fdf8ec", "arcade").box(0, 0, 0, 1.1, 0.36, 0.46, { floors: 1, bay: 0.27 }); b.paint("#d4694a", "tiles").hip(0, 0.36, 0, 1.1, 0.46, 0.26, { over: 0.1 }); b.pop();
    b.paint("#fdf8ec", "plain"); for (const [x, z] of [[0.5, 0.6], [-0.7, 0.3], [0.9, -0.7], [-0.4, -0.9], [0.05, 0.35], [-0.05, -0.4]] as const) b.box(x, 0.04, z, 0.05, 0.12, 0.05, { foot: 0 });
  },
  /** Stadium by the big park: a white bowl with a floating roof ring and masts of light. */
  x_stadium: (b) => {
    const el = (k: number, n = 30): P2[] => ring(1, n).map(([x, z]) => [x * (2.05 + k), z * (1.65 + k)] as P2), o = (k: number, y: number): V3[] => [...el(k), el(k)[0]!].map(([x, z]) => [x, y, -z]);
    b.paint("#e6d6b8", "paving").prism(el(0.75), 0, 0.03); b.paint("#efe4cc", "win_wide").glow(0.2).surface([o(0.5, 0.03), o(0.62, 0.85)], 26, 2); b.paint("#5b93b8", "plain").glow(0.1).surface([o(-0.35, 0.12), o(0.5, 0.8)].map((q) => q), 30, 6);
    b.paint("#a9d27c", "plain").glow(0.35).flat(el(-0.35), 0.1); b.paint("#b9dd8c", "plain").glow(0.35); for (const x of [-1.05, -0.35, 0.35, 1.05]) b.box(x, 0.1, 0, 0.34, 0.004, 1.9, { foot: 0 }); b.paint("#fbf6ea", "plain").glow(0.4).surface([o(0.72, 0.98), o(0.1, 1.16)], 20, 1); b.surface([o(0.7, 0.88), o(0.72, 0.98)], 20, 1);
    for (const [x, z] of [[-1.95, -1.5], [1.95, -1.5], [1.95, 1.5], [-1.95, 1.5]] as const) { b.paint("#e6ebea", "plain").glow(0.2).box(x, 0, z, 0.08, 2.1, 0.08, { foot: 0 }); b.paint("#fff6dc", "plain").glow(1).push().move(x, 2.1, z).turn(Math.atan2(-x, -z)).box(0, 0, 0, 0.5, 0.28, 0.06, { foot: 0 }).pop(); }
  },
  // ── Towers of the business quarter (3 × 3 units) ──
  /** Glass leaf that turns as it rises. */
  x_twist: (b, { s }) => {
    b.scale(s); podium(b, 2.7, 2.7); const H = 9.6, n = 10, o = (t: number): P2[] => ring(1, 20).map(([x, z]) => { const px = x * (1.12 - 0.3 * t * t), pz = z * (0.82 - 0.24 * t * t), a = t * 1.15; return [px * Math.cos(a) - pz * Math.sin(a), px * Math.sin(a) + pz * Math.cos(a)]; });
    const ts = Array.from({ length: n + 1 }, (_, i) => i / n); skin(b, ts.map(o), ts.map((t) => 0.47 + t * H), 14, 32, "#d3e8f0", "glass"); const top = o(1); b.paint(CREAM, "plain").glow(0.8).prism(top, 0.47 + H, 0.55 + H); b.paint("#8fbf62", "grass").flat(top.map(([x, z]) => [x * 0.88, z * 0.88] as P2), 0.57 + H);
  },
  /** A slab with a sail-shaped roof line and sandstone fins. */
  x_sailtower: (b, { s, seed }) => {
    b.scale(s); podium(b, 2.7, 2.7); const h = 6 + seed * 1.6, W = 1.05, n = 7, line = curve(n, (t) => [-W + 2 * W * t, h + Math.sin(t * 1.9) * 1.25, 0.72 + Math.sin(t * Math.PI) * 0.28]);
    for (let i = 0; i < n; i++) { const p = line[i]!, q = line[i + 1]!; b.paint("#c3dfea", "glass").quad([p[0], 0.47, p[2]], [q[0], 0.47, q[2]], q, p, [i * 0.7, 0, i * 0.7 + 0.7, 24]); b.paint(CREAM, "plain").glow(0.5).beam(p, q, 0.07); b.paint("#cdd5d3", "metal").quad(p, q, [q[0], q[1], -0.8], [p[0], p[1], -0.8]); }
    const e = line[n]!; b.paint("#8fbfd2", "glass_dark").quad([W, 0.47, e[2]], [W, 0.47, -0.8], [W, e[1], -0.8], e, [0, 0, 4, 24]); b.paint(SAND, "plain").glow(0.25); for (let i = 0; i <= n; i += 1) { const p = line[i]!; b.box(p[0], 0.47, p[2] + 0.03, 0.045, p[1] - 0.5, 0.08, { foot: 0 }); }
  },
  /** Three slim blocks of different height with gardens on their roofs. */
  x_steps: (b, { s }) => {
    b.scale(s); podium(b, 2.8, 2.8); for (const [x, z, w, d, n, c, l] of [[-0.55, -0.5, 1.2, 1.3, 26, "#dfeaec", "glass"], [0.62, -0.3, 1.05, 1.5, 19, "#f0dfbd", "grid"], [-0.3, 0.72, 1.5, 0.9, 11, "#e9efee", "bands"]] as const) { const h = n * 0.28; b.paint(c, l).box(x, 0.47, z, w, h, d, { floors: n, bay: 0.42, foot: 0 }); b.paint(CREAM, "plain").glow(0.4).box(x, 0.47 + h, z, w + 0.05, 0.08, d + 0.05, { foot: 0, top: { color: "#94c068", layer: "grass" } }); for (const k of [-1, 1]) crown(b, x + k * w * 0.25, 0.7 + h, z + 0.1, 0.17, GUM); }
  },
  /** Round white tower with deep ribs. */
  x_drum: (b, { s }) => {
    b.scale(s); podium(b, 2.7, 2.7); const H = 8.2; b.paint("#e3eaea", "bands").cyl(0, 0.47, 0, 1.08, H, { seg: 22, floors: 29, bays: 22, cap: false }); b.paint(CREAM, "plain").glow(0.22); for (const [x, z] of ring(1.1, 20)) b.box(x, 0.47, z, 0.06, H, 0.06, { foot: 0 }); for (const y of [H * 0.5, H]) b.cyl(0, 0.4 + y, 0, 1.17, 0.18, { seg: 22, capColor: "#d9d2c2" }); b.paint(WARM, "plain").glow(1).cyl(0, 0.58 + H, 0, 0.8, 0.2, { seg: 18, cap: false }); b.paint("#d9d2c2", "plain").cyl(0, 0.76 + H, 0, 0.84, 0.05, { seg: 18 });
  },
};

export const sydney: CityStyle = {
  looks: {
    // Terraces with iron lace, now and then a sandstone house.
    old_town: { walls: ["#f3dcae", "#e9c38f", "#cfdcd6", "#f6ead2", "#e6b79c", "#c8d6c0", "#e3c48e", "#f0cfb4", "#b9cbd4"], windows: ["sydney_lace", "sydney_lace", "sydney_lace", "sydney_lace", "sydney_sandstone"], ground: ["sydney_door", "sydney_door", "sydney_door", "shopfront"], roof: { flat: 6, gable: 5 } },
    shopping: { walls: ["#e8c78f", "#f1dcb2", "#dfb98a", "#f6ead2", "#c97f61", "#d9cdb8"], windows: ["sydney_sandstone", "sydney_sandstone", "win_arch", "win_wide", "sydney_lace"], ground: ["shopfront"], roof: { flat: 5, terrace: 3, hip: 1.5 } },
    business: { walls: ["#e9cd98", "#f3e6cb", "#dfe6e4", "#e2b987", "#cfdadc"], windows: ["sydney_sandstone", "bands", "win_wide", "grid"], ground: ["shopfront", "arcade"], roof: { flat: 6, terrace: 2 } },
    university: { walls: ["#e6c48c", "#eacb98", "#dcb67c", "#f0dcb4", "#c98568"], windows: ["sydney_sandstone"], ground: ["arcade", "sydney_door"], roof: { gable: 6, hip: 3 } },
    residential: { walls: ["#c67c5c", "#b7684f", "#f4e4c4", "#fbf3df", "#d99a78", "#e9d3b0", "#cddad2"], windows: ["sydney_bungalow", "sydney_bungalow", "win_wide"], ground: ["sydney_door"], roof: { hip: 7, gable: 3 } },
  },
  roofs: ["#cf5f3f", "#c65338", "#d96f4a", "#bd5540", "#d4694a", "#a9705c"],
  roofLayer: "tiles",
  flats: ["#d9d2c2", "#cfd3cf", "#e3d9c4", "#c9c6bc"],
  towers: { layers: ["glass", "glass", "glass_dark", "bands", "grid"], walls: ["#dcebf0", "#c9e0ea", "#eef0ea", "#f0dfbd", "#b9d6e2"], crowns: [CREAM, "#dfe9ec", "#eed9ae"] },
  trim: "#fbf3df",
  accents: ["#2f7fa8", "#f0b93e", "#ea6a4c", "#4fa58f", "#c786c9"],
  ground: { asphalt: "#8b8f94", paving: "#e6d6b8", plaza: "#ecdab8", cobble: "#d8c29a", lawn: "#a5cb74", grass: "#8fc069", forest: "#7aa765", sand: "#f7e6b6", dirt: "#d8b988", dock: "#cdbb9c", quay: "#e2c592", line: "#fbf6e8" },
  leaves: { tree: GUM, tree2: JACARANDA, cypress: ["#2f6547", "#5f9463"], palm: ["#4d8a4a", "#a6cb67"], pine: ["#2f6248", "#74a56b"], bush: ["#4f8f55", "#a4cf74"] },
  water: { deep: "#14619c", shallow: "#4fb8cc" },
  sun: "#fff3dc",
  sky: "#bfe2f2",
  touch: (b, lot, { w, d, h }, r) => {
    if (lot.form === "villa") {
      // Veranda on white posts with its own roof, a hedge along the street.
      const x = w * 0.2, vw = w * 0.52; b.paint(TIN, "metal").quad([x - vw / 2, 0.27, d / 2 + 0.42], [x + vw / 2, 0.27, d / 2 + 0.42], [x + vw / 2, 0.38, d / 2], [x - vw / 2, 0.38, d / 2], [0, 0, vw * 2, 1]);
      b.paint(LACE, "plain"); for (const k of [-1, 1]) b.box(x + k * (vw / 2 - 0.03), 0, d / 2 + 0.4, 0.035, 0.27, 0.035, { foot: 0 }); b.paint(r.chance(0.5) ? "#5e9a55" : "#d9869c", "leaf").box(0, 0, d / 2 + 0.56, w * 0.9, 0.12, 0.1, { foot: 0 }); return;
    }
    if (lot.form === "row" && lot.district === "old_town" && lot.face <= 1) {
      // Balconies: a slab, a lace railing, slim posts and a curved tin roof, all across the front.
      const n = lot.floors, z = d / 2, out = 0.2; for (let f = 1; f < n; f++) { const y = 0.36 + (f - 1) * 0.3; b.paint(LACE, "plain").box(0, y - 0.03, z + out / 2, w * 0.96, 0.035, out, { foot: 0 }); b.paint("#5f7f78", "sydney_lace").quad([-w * 0.48, y + 0.005, z + out], [w * 0.48, y + 0.005, z + out], [w * 0.48, y + 0.1, z + out], [-w * 0.48, y + 0.1, z + out], [0, 0.03, Math.round(w / 0.4), 0.34]); }
      const y = 0.36 + (n - 1) * 0.3; if (n > 1) { b.paint(r.pick([TIN, "#c9d3ce", "#a86552", "#7f9b94"]), "stripes").quad([-w * 0.49, y - 0.09, z + out + 0.06], [w * 0.49, y - 0.09, z + out + 0.06], [w * 0.49, y + 0.02, z], [-w * 0.49, y + 0.02, z], [0, 0, Math.round(w * 4), 1]); b.paint(LACE, "plain"); for (const s of [-1, 1]) b.box(s * w * 0.47, 0, z + out, 0.028, y - 0.08, 0.028, { foot: 0 }); }
      // A scalloped parapet hides the roof of every other house.
      if (r.chance(0.5)) { b.paint(LACE, "plain").glow(0.05).box(0, h, z - 0.05, w * 0.98, 0.2, 0.08, { foot: 0 }); b.push().move(0, h + 0.2, z - 0.09).tilt(Math.PI / 2).cyl(0, 0, 0, Math.min(0.2, w * 0.28), 0.08, { seg: 8 }).pop(); }
      // Party walls with chimneys between the houses.
      b.paint(BRICK, "plain").box(w / 2 - 0.05, h, -d * 0.1, 0.1, 0.42, 0.34, { foot: 0 }); return;
    }
    if (lot.form === "block" && r.chance(0.3)) { b.paint("#a3b6ba", "plain").box(w * 0.22, h, -d * 0.2, 0.3, 0.26, 0.3, { foot: 0 }); }
  },
  props: PROPS,
  vehicles: [{ kind: "car", color: "#f3efe4", weight: 4 }, { kind: "car", color: "#3f86b4", weight: 2 }, { kind: "car", color: "#d9583f", weight: 1.5 }, { kind: "taxi", color: "#f3f1ea", weight: 1.5 }, { kind: "bus", color: "#58aee0", weight: 1.3 }, { kind: "van", color: "#dfe3e0", weight: 1 }],
};
