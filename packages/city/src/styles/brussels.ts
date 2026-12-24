import { Rand, type Prop } from "@b2b/plan";
import type { LayerName } from "../layers";
import { darken, lighten, mix, type MeshBuilder, type P2, type Rgb } from "../mesh";
import type { CityStyle } from "./types";

const BRICK = ["#b9654b", "#a9563f", "#c47a5a", "#9c5244", "#b86f55"], PALE = ["#efe3c9", "#f4ecd9", "#e6d5b3", "#ead9bd"], PAINTED = ["#f0d9a2", "#dfe3d6", "#e9c3a6", "#cfdadb"];
const TRIM = "#f2e8d3", GOLD = "#dca93f", SLATE = "#5e6a78";

/** Outlines of gables from the eaves up: [half width, height], both as a share of the front. */
const STEPS = (n: number): P2[] => Array.from({ length: n * 2 }, (_, i) => { const k = i >> 1; return [1 - k / n, (k + (i % 2)) / n] as P2; });
const GABLES: P2[][] = [
  STEPS(4), STEPS(5), STEPS(3),
  [[1, 0], [1, 0.12], [0.86, 0.16], [0.68, 0.3], [0.6, 0.52], [0.58, 0.66], [0.42, 0.7], [0.36, 0.9], [0.16, 1]], // bell
  [[1, 0], [1, 0.1], [0.6, 0.22], [0.5, 0.36], [0.5, 0.74], [0.62, 0.76], [0.4, 0.9], [0.12, 1]], // neck
];
/** The wall of a gable: front, flanks and pale coping stones. */
export function gableWall(b: MeshBuilder, x: number, y: number, z: number, w: number, h: number, shape: readonly P2[], color: string | Rgb, layer: LayerName = "plain", trim: string = TRIM, t = 0.1, glow = 0): void {
  for (let i = 1; i < shape.length; i++) {
    const [a, p] = shape[i - 1]!, [c, q] = shape[i]!, h0 = (a * w) / 2, h1 = (c * w) / 2, y0 = y + p * h, y1 = y + q * h;
    if (y1 - y0 > 1e-6) {
      b.paint(color, layer).glow(glow).quad([x - h0, y0, z], [x + h0, y0, z], [x + h1, y1, z], [x - h1, y1, z], [-h0, y0, h1, y1]);
      b.quad([x + h0, y0, z], [x + h0, y0, z - t], [x + h1, y1, z - t], [x + h1, y1, z]).quad([x - h0, y0, z - t], [x - h0, y0, z], [x - h1, y1, z], [x - h1, y1, z - t]);
    }
    const n = shape[i + 1];
    if (!n || n[1] - q < 1e-6 || i === shape.length - 1) b.paint(trim, "plain").glow(glow).box(x, y1 - 0.012, z - t / 2 + 0.008, h1 * 2 + 0.03, 0.03, t + 0.02, { foot: 0, skip: "rbl" });
  }
}
const pane = (b: MeshBuilder, x: number, y: number, z: number, w: number, h: number, glow = 0.8) => { b.paint(TRIM, "plain").box(x, y - 0.02, z, w + 0.05, h + 0.04, 0.02, { foot: 0, skip: "lr" }); b.paint("#5f7d92", "plain").glow(glow).quad([x - w / 2, y, z + 0.012], [x + w / 2, y, z + 0.012], [x + w / 2, y + h, z + 0.012], [x - w / 2, y + h, z + 0.012]); };

/** One narrow house of the main square: glass and gilded stone, a curved gable, a golden figure on top. */
function guild(b: MeshBuilder, p: Prop): void {
  const w = p.s, d = 1.7, r = new Rand(Math.floor(p.seed * 1e6) + 7), n = 4, H = 0.44 + n * 0.36 + r.range(-0.1, 0.18), col = r.pick(["#ecd9ad", "#e3c88f", "#f1e4c4", "#d9bd87"]);
  b.seed = Math.floor(p.seed * 255);
  b.paint(darken(col, 0.08), "arcade").box(0, 0, 0, w - 0.02, 0.44, d, { floors: 1, bay: 0.44 });
  b.paint(col, "brussels_guild").glow(0.3).box(0, 0.44, 0, w - 0.02, H - 0.44, d, { floors: n, bay: 0.46, foot: 0, skip: "rl", open: true });
  b.paint(col, "stone").glow(0.22).box(0, 0.44, 0, w - 0.02, H - 0.44, d, { foot: 0, skip: "fb", open: true });
  b.paint(TRIM, "plain").box(0, H - 0.03, 0.03, w + 0.05, 0.07, d + 0.06, { foot: 0 });
  b.paint(GOLD, "plain").glow(0.35).box(0, 0.42, d / 2 + 0.01, w, 0.045, 0.06, { foot: 0 });
  const gh = r.range(0.78, 1.02);
  b.paint(SLATE, "slate").gable(0, H, -0.05, w - 0.06, d - 0.1, gh * 0.8, { axis: "z", over: 0, wall: col });
  gableWall(b, 0, H, d / 2, w - 0.04, gh, GABLES[3 + (Math.floor(p.seed * 10) % 2)]!, lighten(col, 0.1), "plain", TRIM, 0.1, 0.3);
  pane(b, 0, H + 0.12, d / 2 + 0.01, 0.2, 0.26); pane(b, 0, H + 0.5, d / 2 + 0.01, 0.12, 0.12);
  b.paint(GOLD, "plain").glow(0.55);
  for (const s of [-1, 1]) { b.lathe(s * (w / 2 - 0.08), H + 0.06, d / 2 - 0.03, [[0.05, 0], [0.03, 0.06], [0.055, 0.12], [0.001, 0.22]], 6); b.box(s * 0.24, H + 0.1, d / 2 + 0.012, 0.05, 0.24, 0.02, { foot: 0 }); }
  b.lathe(0, H + gh, d / 2 - 0.05, [[0.07, 0], [0.04, 0.05], [0.07, 0.14], [0.03, 0.2], [0.045, 0.25], [0.001, 0.31]], 7);
  b.paint(r.pick(["#8e2f36", "#2f5d50", "#294a6e"]), "plain").awning(0, 0.4, d / 2, w * 0.8, 0.28, 0.1);
  b.seed = 0;
}

/** The long palace: centre with columns and a low dome, two wings with corner pavilions, lawns in front. */
function palace(b: MeshBuilder): void {
  const c = "#efe4cd";
  const wing = (x: number, w: number, h: number, d: number, roof: number) => {
    b.paint(c, "arcade").box(x, 0, 0, w, 0.5, d, { floors: 1, bay: 0.5 });
    b.paint(c, "brussels_stone").box(x, 0.5, 0, w, h - 0.5, d, { floors: 2, bay: 0.5, foot: 0, open: true });
    b.paint(TRIM, "plain").box(x, h - 0.02, 0, w + 0.1, 0.09, d + 0.1, { foot: 0 });
    b.paint(SLATE, "slate").box(x, h + 0.07, 0, w, roof, d, { taper: 0.82, foot: 0, top: { color: "#77828c", layer: "metal" } });
    for (let i = 0, n = Math.round(w / 0.8); i < n; i++) pane(b, x - w / 2 + ((i + 0.5) * w) / n, h + 0.13, d / 2 - 0.04, 0.16, 0.2, 0.6);
  };
  wing(-3.1, 4.2, 1.5, 1.9, 0.38); wing(3.1, 4.2, 1.5, 1.9, 0.38);
  wing(-5.6, 1.5, 1.75, 2.3, 0.62); wing(5.6, 1.5, 1.75, 2.3, 0.62);
  wing(0, 2.6, 1.8, 2.3, 0.3);
  for (let i = 0; i < 6; i++) b.paint(TRIM, "plain").glow(0.12).cyl(-1.1 + i * 0.44, 0.5, 1.34, 0.07, 1.2, { seg: 8, cap: false });
  b.paint(TRIM, "stone").box(0, 0, 1.3, 2.6, 0.5, 0.5, { foot: 0.1 }); b.paint(TRIM, "plain").box(0, 1.7, 1.28, 2.6, 0.12, 0.5, { foot: 0 }).gable(0, 1.82, 1.28, 2.6, 0.5, 0.42, { axis: "z", wall: TRIM });
  b.paint(SLATE, "slate").box(0, 2.1, -0.1, 1.5, 0.7, 1.5, { taper: 0.55, foot: 0, top: { color: "#77828c", layer: "metal" } });
  b.paint("#e9e4d8", "plain").box(0, 2.8, -0.1, 0.04, 1, 0.04, { foot: 0 });
  for (const [i, k] of ["#2b2f38", "#f0c33c", "#cf3f3f"].entries()) b.paint(k, "plain").sway(0.6).box(0.12 + i * 0.17, 3.4, -0.1, 0.17, 0.36, 0.02, { foot: 0 });
  for (const s of [-1, 1]) { b.paint("#a6c471", "grass").box(s * 3.5, 0, 2.1, 4.2, 0.04, 1.1, { foot: 0 }); for (let i = 0; i < 6; i++) b.paint("#4f8a4c", "leaf").lathe(s * (1.7 + i * 0.72), 0.04, 2.45, [[0.13, 0], [0.12, 0.12], [0.001, 0.42]], 6); }
}

/** A gothic church with two square towers. */
function church(b: MeshBuilder): void {
  const c = "#e9ddc3";
  b.paint(c, "brussels_gothic").glow(0.06).box(0, 0, -0.4, 2, 1.7, 4.4, { floors: 2, bay: 0.55, open: true }); b.paint(SLATE, "slate").gable(0, 1.7, -0.4, 2, 4.4, 1, { axis: "z", wall: c });
  b.paint(c, "brussels_gothic").box(0, 0, -0.5, 3.2, 0.9, 3.8, { floors: 1, bay: 0.55, top: { color: SLATE, layer: "slate" } });
  for (let i = 0; i < 5; i++) b.paint(TRIM, "plain").box(1.62, 0, 1.2 - i * 0.85, 0.12, 1.2, 0.12, { foot: 0 }).beam([1.62, 1.15, 1.2 - i * 0.85], [1, 1.65, 1.2 - i * 0.85], 0.08);
  for (const s of [-1, 1]) {
    b.paint(c, "brussels_gothic").glow(0.06).box(s * 1.05, 0, 1.9, 1, 3.4, 1, { floors: 4, bay: 0.5, top: { color: "#cfc4ab", layer: "stone" } });
    b.paint(TRIM, "plain").parapet(s * 1.05, 3.4, 1.9, 1.06, 1.06, 0.14, 0.07);
    for (const q of [-1, 1]) for (const k of [-1, 1]) b.cyl(s * 1.05 + q * 0.47, 3.4, 1.9 + k * 0.47, 0.07, 0.5, { r2: 0.001, seg: 5, cap: false });
  }
  b.paint(c, "stone").box(0, 0, 1.9, 1.2, 2.3, 0.8); b.paint(TRIM, "plain").gable(0, 2.3, 1.9, 1.2, 0.8, 0.6, { axis: "z", wall: c });
  b.paint("#e9c787", "plain").glow(0.9).push().move(0, 1.65, 2.31).tilt(Math.PI / 2).cyl(0, 0, 0, 0.32, 0.02, { seg: 14 }).pop();
  for (const x of [-1.05, 0, 1.05]) b.paint("#6b4a3a", "plain").box(x, 0, 2.4, 0.36, 0.6, 0.06, { foot: 0 });
}

/** Palace greenhouse: a big glass dome with a lantern and two vaulted wings. */
function greenhouse(b: MeshBuilder): void {
  const rib = "#f1efe6", glass = "#bfe0dc";
  b.paint(TRIM, "stone").cyl(0, 0, 0, 1.75, 0.24, { seg: 22 });
  b.paint(glass, "glass").glow(0.35).cyl(0, 0.24, 0, 1.6, 0.6, { seg: 22, floors: 1, bays: 20, cap: false });
  b.lathe(0, 0.84, 0, Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * 1.35; return [Math.cos(a) * 1.6, Math.sin(a) * 1.35] as P2; }), 22, 20, 5);
  for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2; b.paint(rib, "plain").tube(Array.from({ length: 6 }, (_, k) => { const e = (k / 5) * 1.35; return [Math.cos(a) * Math.cos(e) * 1.62, 0.84 + Math.sin(e) * 1.37, Math.sin(a) * Math.cos(e) * 1.62] as const; }), 0.025, 4); }
  b.paint(rib, "plain").cyl(0, 0.82, 0, 1.66, 0.06, { seg: 22 }); b.paint(glass, "glass").glow(0.6).cyl(0, 2.14, 0, 0.36, 0.3, { seg: 10, floors: 1, bays: 10 }); b.paint(rib, "plain").dome(0, 2.44, 0, 0.38, 0.3, 10, 4).cyl(0, 2.7, 0, 0.03, 0.4, { r2: 0.001, seg: 5 });
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -3.6 : 1.5, x1 = s < 0 ? -1.5 : 3.6;
    const row = (x: number) => Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return [x, 0.3 + Math.sin(a) * 0.85, Math.cos(a) * 0.75] as const; });
    b.paint(TRIM, "stone").box((x0 + x1) / 2, 0, 0, 2.1, 0.3, 1.5);
    b.paint(glass, "glass").glow(0.35).surface([row(x1), row(x0)], 8, 4);
    if (s > 0) { const e = row(x1); for (let i = 0; i < 8; i++) b.tri([x1, 0.3, 0], e[i + 1]!, e[i]!).tri([x1, 0.3, 0], e[i]!, e[i + 1]!); }
    for (let i = 0; i < 4; i++) b.paint(rib, "plain").tube(row(x0 + 0.03 + (i * 2.04) / 3).map(([x, y, z]) => [x, y + 0.01, z * 1.02] as const), 0.025, 4);
  }
}

/** Brussels: brick and pale stone, stepped gables, slate, gilded details, deep green trees. */
export const brussels: CityStyle = {
  looks: {
    old_town: { walls: [...BRICK, ...PALE, ...PALE, "#f0d9a2", "#e9c3a6"], windows: ["brussels_brick", "brussels_brick", "brussels_stone", "win_brick", "win_classic"], ground: ["shopfront", "shopfront", "doors", "arcade"], roof: { gable: 6, hip: 1 } },
    shopping: { walls: [...PALE, ...PALE, ...BRICK, ...PAINTED], windows: ["brussels_stone", "brussels_stone", "brussels_brick", "win_balcony"], ground: ["shopfront"], roof: { gable: 5, mansard: 2 } },
    business: { walls: ["#e9e1d1", "#dfe3e2", "#d8cbb4", "#c98b6d"], windows: ["bands", "grid", "win_wide", "brussels_stone"], ground: ["shopfront", "arcade"], roof: { flat: 4, terrace: 2, mansard: 1 } },
    university: { walls: [...BRICK, ...BRICK, ...PALE], windows: ["brussels_brick", "win_brick", "brussels_stone"], ground: ["doors", "shopfront", "arcade"], roof: { gable: 5, mansard: 1 } },
    residential: { walls: [...BRICK, ...PALE, ...PAINTED], windows: ["brussels_brick", "win_brick", "brussels_stone", "win_arch"], ground: ["doors", "doors", "shopfront"], roof: { gable: 6, hip: 1, mansard: 1 } },
  },
  roofs: ["#66717d", "#5b6672", "#a4553f", "#94503f", "#70777d", "#b0614a"],
  roofLayer: "slate",
  flats: ["#d5cec0", "#c6c3ba", "#dcd6c9"],
  towers: { layers: ["glass", "glass", "glass_dark", "bands"], walls: ["#e6ebea", "#d9e2e4", "#e9e2d3"], crowns: ["#d5dfe2", "#e6e0d2", "#b9cad1"] },
  trim: TRIM,
  accents: ["#a63a3e", "#2f6a58", "#dda53a", "#335f8c", "#7a4a6b"],
  ground: { asphalt: "#85858b", paving: "#cfc7b9", plaza: "#e4d8c1", cobble: "#c9bba4", lawn: "#93bd66", grass: "#82b25d", forest: "#669a52", sand: "#e6d3a8", dirt: "#c9ae87", dock: "#b9aea0", quay: "#d9cdb8", line: "#f3efe4" },
  leaves: { tree: ["#5b8a3f", "#a9c65f"], tree2: ["#3f7a45", "#82b85c"], cypress: ["#2f6547", "#5f9463"], palm: ["#4d8a4a", "#a0c667"], pine: ["#2f6549", "#6a9f63"], bush: ["#4c8447", "#93bf65"] },
  water: { deep: "#3f7f94", shallow: "#7fb8b6" },
  sun: "#fff1d8",
  sky: "#cfe2ec",
  /** Narrow gabled fronts, side by side, on most terraced houses; now and then a painted side wall. */
  touch: (b, lot, { w, d, h }, r) => {
    if (lot.form !== "row" && (lot.form !== "block" || lot.floors > 5 || lot.district === "business")) return;
    const back = lot.face > 1, wall = new Rand(Math.floor(lot.seed * 2 ** 30)).pick(brussels.looks[lot.district].walls);
    const k = r.next(); if (k > 0.86) return;
    b.push(); if (back) b.turn(Math.PI);
    const n = lot.form === "block" ? Math.max(2, Math.round(w / 0.95)) : w > 1.3 && k < 0.6 ? 2 : 1, fw = w / n, deep = Math.min(d, 1.9), z = d / 2;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * fw, other = i % 2 === 1;
      const c = other ? r.pick([...BRICK, ...PALE, ...PAINTED]) : wall, up = other ? r.pick([0, 0.14, -0.12]) : 0, hy = h + 0.02 + Math.max(0, up), gh = fw * r.range(0.68, 0.9), pale = PALE.includes(c);
      if (other && !back && lot.floors > 1) b.paint(c, r.pick(pale ? ["brussels_stone", "win_classic"] as const : ["brussels_brick", "win_brick"] as const)).box(x, 0.4, z + 0.01, fw - 0.02, hy - 0.4, 0.07, { floors: lot.floors - 1, bay: fw / 2, foot: 0 });
      b.paint(brussels.roofs[Math.floor(r.next() * 6)]!, "slate").gable(x, hy - 0.02, (d - deep) / 2 + 0.02, fw - 0.06, deep - 0.06, gh * 0.8, { axis: "z", over: 0.02, wall: mix(c, "#6d6a68", 0.15) });
      const zf = z + (other ? 0.045 : 0.03);
      gableWall(b, x, hy, zf, fw - 0.02, gh, r.pick(GABLES), c, pale ? "plain" : "brick");
      if (!back) { pane(b, x, hy + 0.1, zf + 0.01, 0.15, 0.2, r.chance(0.6) ? 0.8 : 0); if (r.chance(0.16)) b.paint(GOLD, "plain").glow(0.3).ball(x, hy + gh + 0.06, zf - 0.05, 0.05, 6, 4); }
    }
    b.pop();
    if (lot.corner && lot.face === 0 && k < 0.13) { // a comic-style wall: hills, a sun, a striped balloon
      const X = w / 2 + 0.012, q = (z0: number, y0: number, z1: number, y1: number, c: string, o: number) => b.paint(c, "plain").glow(0.12).quad([X + o, y0, z1], [X + o, y0, z0], [X + o, y1, z0], [X + o, y1, z1]);
      const D = d / 2 - 0.12, disc = (z0: number, y0: number, s: number, c: string, o: number) => { b.paint(c, "plain").glow(0.15); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, e = ((i + 1) / 10) * Math.PI * 2; b.tri([X + o, y0, z0], [X + o, y0 + Math.sin(a) * s, z0 - Math.cos(a) * s], [X + o, y0 + Math.sin(e) * s, z0 - Math.cos(e) * s]); } };
      q(-D, 0.45, D, h - 0.1, "#7fc0cf", 0); q(-D, 0.45, D, 0.45 + h * 0.2, "#5c9a62", 0.004); disc(D * 0.45, h * 0.72, 0.17, "#f5c64c", 0.004); disc(-D * 0.35, h * 0.6, 0.27, "#d9503f", 0.004); disc(-D * 0.35, h * 0.6, 0.13, "#f7ecd6", 0.008);
      q(-D * 0.35 - 0.06, h * 0.6 - 0.44, -D * 0.35 + 0.06, h * 0.6 - 0.34, "#7a4a36", 0.006);
    }
  },
  props: {
    x_guild: guild, x_palace: palace, x_church: church, x_greenhouse: greenhouse,
    x_jet: (b) => { b.paint(TRIM, "stone").cyl(0, -0.2, 0, 0.42, 0.26, { seg: 14 }).cyl(0, 0.06, 0, 0.08, 0.3, { seg: 8 }); b.paint("#e6f6f8", "plain").glow(0.35).lathe(0, 0.36, 0, [[0.05, 0], [0.04, 0.7], [0.12, 0.9], [0.001, 1.05]], 7).lathe(0, 0.1, 0, [[0.36, 0], [0.24, 0.4], [0.05, 0.5]], 10); },
    x_carpet: (b) => { b.move(0, 0.035, 0).paint("#6f9a4c", "grass").box(0, 0, 0, 5.4, 0.03, 3.1, { foot: 0 }); b.paint("#f3e1b0", "plain").box(0, 0, 0, 5.1, 0.04, 2.8, { foot: 0 }); b.paint("#ffffff", "brussels_carpet").glow(0.12).quad([-2.4, 0.055, 1.25], [2.4, 0.055, 1.25], [2.4, 0.055, -1.25], [-2.4, 0.055, -1.25], [0, 0, 4, 2]); },
    x_barge: (b, p) => {
      const c = ["#7c2f33", "#2c5a4c", "#2f4d70"][Math.floor(p.seed * 3)]!;
      b.push().move(0, -0.3, 0); b.paint(c, "plain").prism([[-0.3, -1.25], [0.3, -1.25], [0.34, 0.9], [0, 1.4], [-0.34, 0.9]], 0, 0.26, { foot: 0, top: { color: "#b98a5e", layer: "wood" } });
      b.paint("#f1e6cf", "doors").box(0, 0.26, -0.7, 0.44, 0.24, 0.7, { floors: 1, bay: 0.35, top: { color: "#d9cdb4" } }); b.paint("#5f9450", "leaf").ball(0, 0.32, 0.7, 0.1, 6, 4); b.paint("#d9503f", "plain").ball(0.12, 0.32, 0.45, 0.07, 5, 4); b.pop();
    },
    kiosk: (b, p) => { // chip stand
      const c = ["#c8443c", "#e0ac3c", "#2f6a58"][Math.floor(p.seed * 3)]!;
      b.paint("#f3e8d2", "shopfront").box(0, 0, 0, 0.6, 0.36, 0.44, { floors: 1, bay: 0.6 }); b.paint(c, "stripes").awning(0, 0.36, 0.22, 0.66, 0.24, 0.1); b.paint(c, "plain").box(0, 0.36, 0, 0.64, 0.04, 0.48, { foot: 0 });
      b.paint("#c8443c", "plain").box(0, 0.4, 0, 0.16, 0.17, 0.12, { taper: 1.3, foot: 0 }); b.paint("#f6cf5a", "plain").glow(0.5); for (let i = 0; i < 4; i++) b.box(-0.06 + i * 0.04, 0.55, 0, 0.026, 0.1 + (i % 2) * 0.05, 0.03, { foot: 0 });
    },
  },
  vehicles: [{ kind: "tram", color: "#d8c27a", weight: 2 }, { kind: "car", color: "#8a929b", weight: 4 }, { kind: "car", color: "#a63a3e", weight: 2 }, { kind: "car", color: "#335f8c", weight: 2 }, { kind: "bus", color: "#d5d2c6", weight: 1 }, { kind: "van", color: "#f0e8d8", weight: 1 }],
};
