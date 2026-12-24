import { shell, FLOOR } from "../buildings";
import type { LayerName } from "../layers";
import { darken, lighten, mix, type MeshBuilder, type P2, type V3 } from "../mesh";
import { GOLD, IRON, LAMP, bench, bit, clamp, court, disc, hedge, lamp, lights, lit, shrub, sign, slab, table, topiary, tree, vault, type Color } from "./kit";
import { works } from "./works";
import type { ModelCtx, ModelFn, ModelId } from "./types";

const CREAM = "#fbf1df", WOOD = "#c08a58", DARK = "#363a42";

/** Where the house stands: at the back of the lot, with a terrace before it. */
interface Plot { w: number; d: number; z: number; front: number; t: number }
function plot(b: MeshBuilder, c: ModelCtx, floor: Color, o: { deep?: number; wide?: number; layer?: LayerName } = {}): Plot {
  const t = clamp(c.d * (o.deep ?? 0.29), 0.4, 0.95), d = c.d - t - 0.04, w = c.w * (o.wide ?? 0.95);
  court(b, c, floor, [[0, c.d / 2 - 0.3]], o.layer);
  return { w, d, t, z: -c.d / 2 + 0.04 + d / 2, front: c.d / 2 - t };
}
const bays = (w: number, bay = 0.52) => Math.max(1, Math.round(w / bay));

/** Walls that are always lit in the evening: front and both sides. */
function front(b: MeshBuilder, w: number, d: number, y: number, h: number, color: Color, layer: LayerName, bay = 0.52, side: LayerName | null = layer): void {
  lit(b, () => {
    b.paint(color, layer).box(0, y, 0, w, h, d, { floors: 1, bay, foot: 0.04, open: true, skip: side === layer ? "b" : "brl" });
    if (side && side !== layer) b.paint(color, side).box(0, y, 0, w, h, d, { open: true, foot: 0.04, skip: "fb" });
  });
}
const upper = (b: MeshBuilder, ...a: Parameters<typeof shell> extends [unknown, ...infer R] ? R : never): void => lit(b, () => shell(b, ...a));
/** Awning whose cloth catches the light of the lamps under it. */
const cloth = (b: MeshBuilder, color: string): MeshBuilder => b.paint(color, "stripes").glow(0.22);
/** Door with a step, mat and a lamp on each side; z = the wall. */
function door(b: MeshBuilder, x: number, z: number, color: Color, h = 0.32): void {
  lit(b, () => b.paint(color, "cafe_door").box(x, 0.03, z + 0.008, 0.26, h, 0.03, { floors: 1, bay: 1, foot: 0, skip: "b" }));
  bit(b.paint("#d9cbb2", "stone"), x, 0.03, z + 0.07, 0.3, 0.018, 0.12);
  b.paint(LAMP).glow(1); for (const s of [-1, 1]) b.ball(x + s * 0.17, h * 0.86, z + 0.04, 0.026, 6, 4);
}
/** A coffee cup on a saucer: the sign of the house, on the roof or on a pole. */
export function cup(b: MeshBuilder, x: number, y: number, z: number, s: number, color: Color = "#fffaf0", band: Color = "#c9573f"): void {
  b.push().move(x, y, z).scale(s);
  b.paint(lighten(color, 0.1)).glow(0.5).lathe(0, 0, 0, [[0.3, 0], [0.62, 0.07], [0.66, 0.12], [0.3, 0.07]], 14);
  b.lathe(0, 0.06, 0, [[0.18, 0], [0.36, 0.12], [0.45, 0.34]], 14); b.paint(band).glow(0.4).lathe(0, 0.4, 0, [[0.45, 0], [0.47, 0.13]], 14); b.paint(color).glow(0.5).lathe(0, 0.53, 0, [[0.47, 0], [0.48, 0.1], [0.43, 0.1], [0.42, 0]], 14);
  b.paint("#6f4127").glow(0.15).flat(Array.from({ length: 12 }, (_, i) => [Math.cos((i / 12) * Math.PI * 2) * 0.43, Math.sin((i / 12) * Math.PI * 2) * 0.43] as P2), 0.57);
  b.paint(color).glow(0.35).push().turn(-Math.PI / 4 + 0.35).tube([[0.42, 0.52, 0], [0.62, 0.5, 0], [0.68, 0.36, 0], [0.58, 0.22, 0], [0.38, 0.22, 0]], 0.05, 5).pop();
  b.pop();
}
/** Tables over the width of the terrace; leaves the way to the door free. */
function terrace(b: MeshBuilder, c: ModelCtx, p: Plot, color: string | null, o: { door?: number; pots?: boolean } = {}): void {
  const z = p.front + p.t * 0.56, n = clamp(Math.floor(c.w / 0.62), 2, 5), dx = o.door ?? 9;
  for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * (c.w - 0.14); if (Math.abs(x - dx) > 0.24) table(b, x, z + (i % 2 ? 0.05 : -0.03), i % 2 && n > 2 ? null : color); }
  if (o.pots ?? true) for (const s of [-1, 1]) topiary(b, c, s * (c.w / 2 - 0.09), 0.03, c.d / 2 - 0.09, 0.27, "#d98a5e");
}
function planters(b: MeshBuilder, c: ModelCtx, n: number, w: number, y: number, z: number, box: Color, bloom = "#ef7f8e"): void {
  for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * w; bit(b.paint(box), x, y, z, (w / n) * 0.62, 0.055, 0.07); b.paint(c.style.leaves.bush[1], "leaf"); for (const k of [-1, 1]) b.ball(x + k * (w / n) * 0.14, y + 0.07, z, 0.045, 5, 3); b.paint(bloom); b.ball(x, y + 0.085, z + 0.02, 0.032, 5, 3); }
}
/** Outline of a block with round corners at the front. */
const round = (w: number, d: number, r: number, n = 5): P2[] => {
  const X = w / 2, Z = d / 2, out: P2[] = [[X, -Z], [-X, -Z]];
  for (let i = 0; i <= n; i++) { const a = (i / n) * (Math.PI / 2); out.push([-X + r - Math.cos(a) * r, Z - r + Math.sin(a) * r]); }
  for (let i = 0; i <= n; i++) { const a = (i / n) * (Math.PI / 2); out.push([X - r + Math.sin(a) * r, Z - r + Math.cos(a) * r]); }
  return out;
};
const line = (b: MeshBuilder, poly: readonly P2[], y: number, r: number) => b.tube(poly.slice(1).map(([x, z]) => [x, y, z] as V3), r, 4);

// ── Your cafés ──

/** Corner café: green painted front, striped awnings all round, a round tower with a cup on top. */
const classic: ModelFn = (b, c) => {
  const p = plot(b, c, "#ead9bd"), { w, d } = p, h = 0.42, green = "#2f6b5a", red = c.accent ?? "#c8503c", r = clamp(Math.min(w, d) * 0.2, 0.2, 0.34), dx = -w * 0.2;
  b.push().move(0, 0, p.z);
  front(b, w, d, 0.03, h, green, "cafe_wood"); door(b, dx, d / 2, green, 0.36);
  b.paint(GOLD).glow(0.3).box(0, h + 0.02, 0, w + 0.03, 0.018, d + 0.03, { foot: 0 });
  upper(b, w, d, h + 0.04, FLOOR + 0.04, "#f6e3bd", "win_balcony", "win_classic", 1, { bay: 0.46 });
  const y = h + FLOOR + 0.08; b.paint(CREAM).box(0, y - 0.02, 0, w + 0.09, 0.05, d + 0.09, { foot: 0 });
  b.paint("#5d7f8c", "slate").box(0, y + 0.03, 0, w + 0.02, 0.25, d + 0.02, { taper: 0.76, foot: 0, top: { color: "#7d99a3", layer: "metal" } });
  const n = bays(w * 0.7, 0.5); for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * w * 0.72 - r * 0.3; bit(b.paint(CREAM), x, y + 0.05, d / 2 - 0.08, 0.16, 0.16, 0.14); lit(b, () => b.paint("#ffdf9e").glow(0.8).quad([x - 0.05, y + 0.07, d / 2 - 0.005], [x + 0.05, y + 0.07, d / 2 - 0.005], [x + 0.05, y + 0.18, d / 2 - 0.005], [x - 0.05, y + 0.18, d / 2 - 0.005])); }
  // Tower on the corner that everybody sees.
  const tx = w / 2 - r * 0.72, tz = d / 2 - r * 0.72;
  lit(b, () => b.paint("#f6e3bd", "win_classic").cyl(tx, h + 0.04, tz, r, FLOOR + 0.16, { seg: 14, floors: 1, bays: 7, cap: false }));
  b.paint(CREAM).cyl(tx, y + 0.12, tz, r * 1.1, 0.04, { seg: 14 }); b.paint("#5d7f8c", "slate").cyl(tx, y + 0.16, tz, r * 1.06, r * 0.75, { r2: r * 0.42, seg: 14 }); cup(b, tx, y + 0.15 + r * 0.75, tz, 0.36);
  cloth(b, red).awning(-0.02, h + 0.01, d / 2, w * 0.9, 0.3, 0.13);
  for (const s of [-1, 1]) { b.push().turn((s * Math.PI) / 2); cloth(b, red).awning(0, h + 0.01, w / 2, d * 0.72, 0.13, 0.09); b.pop(); }
  b.pop();
  terrace(b, c, p, red, { door: dx }); lamp(b, c.w / 2 - 0.08, 0.03, p.front + p.t * 0.2, 0.4);
};

/** Brick workshop with tall steel windows, a saw-tooth roof and a chimney. */
const loft: ModelFn = (b, c) => {
  const p = plot(b, c, "#cbbfae", { layer: "cobble" }), { w, d } = p, h = 0.72, brick = "#c4694a", dx = w * 0.2;
  b.push().move(0, 0, p.z);
  front(b, w, d, 0.03, h, brick, "loft_window", 0.62); door(b, dx, d / 2, DARK, 0.38);
  bit(b.paint(DARK), dx, 0.43, d / 2 + 0.11, 0.62, 0.028, 0.24); b.paint(IRON).beam([dx - 0.27, 0.44, d / 2 + 0.2], [dx - 0.27, 0.62, d / 2], 0.012).beam([dx + 0.27, 0.44, d / 2 + 0.2], [dx + 0.27, 0.62, d / 2], 0.012);
  const y = h + 0.03; b.paint("#b9ab98").box(0, y - 0.01, 0, w + 0.06, 0.045, d + 0.06, { foot: 0 });
  // Saw teeth across the house: glass to the front, metal behind.
  const n = clamp(Math.round(w / 0.62), 2, 5), s = w / n, H = 0.27;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + i * s;
    lit(b, () => b.paint("#ffffff", "skylight").quad([x + s, y + 0.035, d / 2], [x + s, y + 0.035, -d / 2], [x + s, y + H, -d / 2], [x + s, y + H, d / 2], [0, 0, Math.max(1, Math.round(d)), 1]));
    b.paint("#5c6a72", "metal").quad([x, y + 0.035, d / 2], [x + s, y + H, d / 2], [x + s, y + H, -d / 2], [x, y + 0.035, -d / 2], [0, 0, 1, d * 2]);
    b.paint(brick, "brick").tri([x, y + 0.03, d / 2], [x + s, y + 0.03, d / 2], [x + s, y + H, d / 2]);
  }
  b.paint(darken(brick, 0.1), "brick").cyl(-w * 0.34, y, -d * 0.22, 0.12, 0.72, { r2: 0.085, seg: 9 }); b.paint(CREAM).cyl(-w * 0.34, y + 0.6, -d * 0.22, 0.1, 0.05, { seg: 9 }).cyl(-w * 0.34, y + 0.72, -d * 0.22, 0.1, 0.04, { seg: 9 });
  sign(b, "bean", -w * 0.24, h * 0.86, d / 2 + 0.05, 0.3, c.accent ?? "#e0913a");
  b.pop();
  const zl = c.d / 2 - 0.08, x0 = c.w / 2 - 0.07; b.paint(IRON); for (const s of [-1, 1]) bit(b, s * x0, 0.03, zl, 0.024, 0.52, 0.024);
  lights(b, [-x0, 0.54, zl], [x0, 0.54, zl], 9, 0.12); for (const s of [-1, 1]) lights(b, [s * x0, 0.54, zl], [s * w * 0.44, h * 0.9, p.front], 4, 0.06);
  terrace(b, c, p, null, { door: dx, pots: false });
  for (const s of [-1, 1]) { b.paint("#8a5e3d", "wood").cyl(s * (x0 - 0.12), 0.03, p.front + 0.14, 0.09, 0.15, { seg: 8 }); shrub(b, c, s * (x0 - 0.12), 0.16, p.front + 0.14, 0.09); }
};

/** Steep white gable with pale boards and one very large window. */
const nordic: ModelFn = (b, c) => {
  const p = plot(b, c, "#d9b98c", { layer: "wood" }), { d } = p, w = p.w, m = w > 2.1 ? w * 0.58 : w * 0.72, side = w - m, h = 0.52, H = Math.min(0.72, m * 0.58), x = -w / 2 + m / 2, z = d / 2, f = z + 0.004, dx = w / 2 - side / 2;
  b.push().move(0, 0, p.z);
  // Main house: its gable looks to the street.
  b.paint("#f8f3e8", "slats").box(x, 0.03, 0, m, h, d, { open: true, foot: 0.04, skip: "b" });
  b.tri([x - m / 2, h + 0.03, z], [x + m / 2, h + 0.03, z], [x, h + 0.03 + H, z], [0, 0, m, 0, m / 2, H]);
  b.paint("#4d565f", "metal").gable(x, h + 0.03, 0, m, d, H, { axis: "z", over: 0.055 });
  lit(b, () => {
    const g = m * 0.36, y0 = 0.09, y1 = h + 0.02, k = 1 - g / (m / 2), top = y1 + H * k * 0.94;
    b.paint("#e8c793").quad([x - g - 0.03, y0 - 0.03, f], [x + g + 0.03, y0 - 0.03, f], [x + g + 0.03, y1 + 0.05, f], [x - g - 0.03, y1 + 0.05, f]);
    b.paint("#ffffff", "clear_front").quad([x - g, y0, f + 0.008], [x + g, y0, f + 0.008], [x + g, y1, f + 0.008], [x - g, y1, f + 0.008], [0, 0, 2, 1]);
    b.paint("#ffe6ba", "win_wide").glow(0); b.paint("#e8c793").tri([x - g - 0.03, y1 + 0.02, f], [x + g + 0.03, y1 + 0.02, f], [x, top + 0.24 * H + 0.03, f]); b.paint("#ffe2ae").glow(0.85).tri([x - g, y1 + 0.045, f + 0.008], [x + g, y1 + 0.045, f + 0.008], [x, top + 0.2 * H, f + 0.008]);
    b.paint("#e8c793"); bit(b, x, y1 + 0.03, f + 0.012, 0.022, H * 0.62, 0.012);
  });
  // Low wing of pale wood with the door and a grass roof.
  b.paint("#e3bd86", "slats").box(dx, 0.03, -d * 0.03, side, h * 0.86, d * 0.9, { open: true, foot: 0.04, skip: "bl" }); b.paint(c.style.ground.lawn, "grass").box(dx, h * 0.86 + 0.03, -d * 0.03, side + 0.04, 0.05, d * 0.9 + 0.04, { foot: 0 }); for (let i = 0; i < 3; i++) shrub(b, c, dx + (i - 1) * side * 0.25, h * 0.86 + 0.07, d * (0.2 - i * 0.18), 0.06);
  door(b, dx, d * 0.42, "#4e7f8c", 0.34);
  b.paint(DARK).cyl(x + m * 0.22, h + H * 0.45, -d * 0.18, 0.04, H * 0.85, { seg: 8 }).cyl(x + m * 0.22, h + H * 1.3, -d * 0.18, 0.06, 0.035, { seg: 8 });
  cup(b, dx, h * 0.86 + 0.09, d * 0.27, Math.min(0.36, side * 0.62), "#fffaf0", "#4e7f8c");
  b.pop();
  bench(b, x, p.front + 0.12); terrace(b, c, { ...p, front: p.front + 0.05 }, "#e8b04a", { door: dx, pots: false });
  for (const s of [-1, 1]) { bit(b.paint("#5a646c"), s * (c.w / 2 - 0.1), 0.03, c.d / 2 - 0.1, 0.13, 0.11, 0.13); shrub(b, c, s * (c.w / 2 - 0.1), 0.13, c.d / 2 - 0.1, 0.085); }
};

/** Planted façade with a winter garden beside it. */
const garden: ModelFn = (b, c) => {
  const p = plot(b, c, "#dccfa9"), { w, d } = p, h = 0.42, gw = clamp(w * 0.46, 0.58, 1.3), hw = w - gw, hx = -w / 2 + hw / 2, gx = w / 2 - gw / 2, H = h + FLOOR;
  b.push().move(0, 0, p.z);
  b.push().move(hx, 0, 0); front(b, hw, d, 0.03, h, "#4c7a52", "cafe_wood", 0.5); b.paint("#ffffff", "greenwall").box(0, h + 0.03, 0, hw + 0.05, FLOOR + 0.03, d + 0.05, { foot: 0, open: true, skip: "b" });
  const n = bays(hw, 0.44); lit(b, () => { for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * hw; bit(b.paint(CREAM), x, h + 0.09, d / 2 + 0.03, 0.2, 0.21, 0.02); b.paint("#ffdf9e").glow(0.8).box(x, h + 0.105, d / 2 + 0.042, 0.16, 0.18, 0.006, { foot: 0, skip: "b" }); } });
  b.paint(c.style.ground.lawn, "grass").box(0, H + 0.06, 0, hw + 0.03, 0.03, d + 0.03, { foot: 0 }); b.paint(CREAM).parapet(0, H + 0.07, 0, hw + 0.05, d + 0.05, 0.05, 0.04);
  for (let i = 0; i < 6; i++) shrub(b, c, (((i * 0.37) % 0.8) - 0.4) * hw, H + 0.08, (((i * 0.61) % 0.8) - 0.4) * d, 0.07 + (i % 3) * 0.02);
  b.pop(); tree(b, c, hx - hw * 0.12, -d * 0.16, 0.42, H + 0.07);
  // Winter garden.
  const gd = d + 0.12; b.push().move(gx, 0, 0.06);
  lit(b, () => b.paint("#ffffff", "winter").box(0, 0.03, 0, gw, 0.42, gd, { floors: 1, bay: 0.42, open: true, foot: 0, skip: "b" })); b.paint(CREAM).box(0, 0.44, 0, gw + 0.04, 0.03, gd + 0.04, { foot: 0 });
  b.push().move(0, 0.47, 0); vault(b, gw, gd, 0.36, { back: true }); b.pop();
  door(b, 0, gd / 2, "#fbf6ea", 0.34); b.pop();
  b.paint(GOLD).glow(0.4).ball(gx, 0.86, gd / 2, 0.035, 6, 4);
  sign(b, "bean", hx, h + 0.02, d / 2 + 0.07, 0.2, "#e08a4a"); planters(b, c, bays(hw, 0.4), hw, 0.03, d / 2 + 0.05, "#a8724a");
  b.pop();
  terrace(b, c, p, "#f0c14e", { door: gx }); hedge(b, c, -c.w / 2 + 0.05, 0.03, p.front + p.t * 0.5, 0.08, p.t * 0.7, 0.12);
};

/** Diner with a round corner, bright metal bands, a neon line and a cup on a tall sign. */
const retro: ModelFn = (b, c) => {
  const p = plot(b, c, "#d8dcd8"), { w, d } = p, h = 0.46, teal = "#2fa39b", red = c.accent ?? "#e2503f", o = (k: number) => round(w + k, d + k, Math.min(w, d) * 0.32 + k / 2);
  b.push().move(0, 0, p.z);
  b.paint("#59626a").prism(o(-0.05), 0.03, 0.07, { foot: 0, open: true });
  lit(b, () => b.paint(teal, "diner").prism(o(0), 0.06, h + 0.06, { floors: 1, bay: 0.4, open: true, foot: 0 }));
  b.paint("#f4f1e8").prism(o(0.14), h + 0.06, h + 0.13, { foot: 0, top: { color: "#e9ecea" } }); b.paint(red).prism(o(0.08), h + 0.13, h + 0.21, { foot: 0, top: { color: "#dfe3e0", layer: "gravel" } });
  b.paint("#ff7a5c").glow(1); line(b, o(0.17), h + 0.1, 0.018); b.paint("#7be8dc").glow(1); line(b, o(0.03), 0.075, 0.014);
  b.paint("#d8dedf", "metal").box(-w * 0.2, h + 0.21, -d * 0.2, 0.3, 0.14, 0.26);
  door(b, -w * 0.06, d / 2, red, 0.36);
  // Sign: a tall fin with bulbs and the cup.
  const x = w * 0.2, z = d * 0.3, y = h + 0.18; b.paint(teal).box(x, y, z, 0.09, 0.62, 0.2, { foot: 0 }); b.paint(red).box(x, y + 0.08, z, 0.1, 0.44, 0.13, { foot: 0 }); b.paint(LAMP).glow(1); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) bit(b, x + 0.052, y + 0.08 + i * 0.11, z + s * 0.085, 0.012, 0.03, 0.03);
  b.paint("#f4f1e8").cyl(x, y + 0.62, z, 0.2, 0.03, { seg: 14 }); cup(b, x, y + 0.65, z, 0.46, "#fffaf0", red);
  b.pop();
  terrace(b, c, p, red, { door: -w * 0.06, pots: false }); for (const s of [-1, 1]) lamp(b, s * (c.w / 2 - 0.08), 0.03, c.d / 2 - 0.08, 0.36);
};

/** Art deco: a stepped front with a golden sunburst, like an old cinema. */
const deco: ModelFn = (b, c) => {
  const p = plot(b, c, "#e8d6bd"), { w, d } = p, h = 0.5, wall = "#f0cfae", blue = "#1f5f6b", tw = clamp(w * 0.36, 0.44, 0.8);
  b.push().move(0, 0, p.z);
  front(b, w, d, 0.03, h, wall, "deco", 0.44); b.paint(blue).box(0, h + 0.03, 0, w + 0.05, 0.07, d + 0.05, { foot: 0 }); b.paint(GOLD).glow(0.35).box(0, h + 0.1, 0, w + 0.06, 0.02, d + 0.06, { foot: 0 });
  b.paint(wall).box(0, h + 0.12, 0, w, 0.09, d, { foot: 0, top: { color: "#d9b795", layer: "gravel" } });
  // Steps up to the tower in the middle.
  const zt = d / 2 - 0.16; [[tw * 1.9, 0.2], [tw * 1.42, 0.34], [tw, 0.56]].forEach(([W, H], i) => { const ww = Math.min(W!, w * (0.96 - i * 0.12)); b.paint(i === 1 ? lighten(wall, 0.2) : wall).box(0, h + 0.1, zt, ww, H!, 0.34 + i * 0.04, { foot: 0 }); b.paint(blue).box(0, h + 0.1 + H!, zt, ww + 0.025, 0.028, 0.365 + i * 0.04, { foot: 0 }); });
  const f = zt + 0.215, y = h + 0.33; b.paint(blue).glow(0.1); disc(b, 0, y, f, tw * 0.4, 0.015, 18);
  b.paint("#ffd27a").glow(0.9); for (let i = 0; i < 9; i++) { const a = ((i / 8) * 1.7 - 0.85) * Math.PI * 0.62; b.beam([Math.sin(a) * tw * 0.13, y + Math.cos(a) * tw * 0.13, f + 0.02], [Math.sin(a) * tw * 0.37, y + Math.cos(a) * tw * 0.37, f + 0.02], 0.02); }
  disc(b, 0, y, f + 0.01, tw * 0.12, 0.02, 12);
  b.paint(blue).box(0, h + 0.68, zt, 0.06, 0.1, 0.06, { foot: 0 }); cup(b, 0, h + 0.76, zt, 0.36, "#fffaf0", GOLD);
  // Curved canopy with a row of bulbs, and the door under it.
  const r = tw * 0.62; b.push().move(0, 0.41, d / 2); b.paint(blue).prism(Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * Math.PI; return [Math.cos(a) * r, Math.sin(a) * r * 0.62] as P2; }), 0, 0.05, { foot: 0, top: { color: GOLD } }); b.paint(LAMP).glow(1); for (let i = 1; i < 10; i++) { const a = (i / 10) * Math.PI; b.ball(Math.cos(a) * r * 1.02, 0.025, Math.sin(a) * r * 0.64, 0.016, 5, 3); } b.pop();
  door(b, 0, d / 2, blue, 0.34);
  b.pop();
  terrace(b, c, p, "#1f7f83", { door: 0 });
};

/** Seaside house: pastel walls, white arches, a shady pergola with flowers. */
const coastal: ModelFn = (b, c) => {
  const p = plot(b, c, "#efdfbf", { deep: 0.33 }), { w, d } = p, h = 0.42, pink = "#f3a98f", blue = "#4d9fc0", m = w * 0.62, dx = -w / 2 + m * 0.5;
  b.push().move(0, 0, p.z);
  front(b, w, d, 0.03, h, "#f9efdd", "cafe_wood", 0.5, "win_shutter_b"); b.paint(CREAM).box(0, h + 0.03, 0, w + 0.05, 0.035, d + 0.05, { foot: 0, top: { color: "#e9cfa8", layer: "paving" } });
  b.push().move(-w / 2 + m / 2, 0, 0); upper(b, m, d, h + 0.06, FLOOR + 0.02, pink, "win_shutter_b", "win_shutter_b", 1, { bay: 0.4 }); b.paint(CREAM).box(0, h + FLOOR + 0.07, 0, m + 0.06, 0.035, d + 0.06, { foot: 0 }); b.paint("#dd7d55", "tiles").hip(0, h + FLOOR + 0.1, 0, m, d, Math.min(m, d) * 0.3); b.pop();
  door(b, dx, d / 2, blue, 0.35);
  // Roof terrace on the lower part.
  const rw = w - m, rx = w / 2 - rw / 2; b.paint(CREAM).parapet(rx, h + 0.06, 0, rw, d, 0.08, 0.04); const pr = clamp(rw * 0.42, 0.14, 0.26); b.paint("#efe6d6").box(rx, h + 0.06, d * 0.14, 0.022, 0.32, 0.022, { foot: 0 }); b.paint(blue, "stripes").cyl(rx, h + 0.31, d * 0.14, pr, 0.1, { r2: 0.01, seg: 8, bays: 4 }); topiary(b, c, rx + rw * 0.25, h + 0.06, -d * 0.2, 0.26, "#f7f0e0");
  sign(b, "bean", w / 2 - rw * 0.5, h * 0.98, d / 2 + 0.06, 0.24, blue);
  b.pop();
  // Pergola.
  const z0 = p.front + 0.04, z1 = c.d / 2 - 0.07, y = 0.45, W = c.w * 0.9; b.paint("#fdf8ec"); for (const x of [-W / 2, 0, W / 2]) bit(b, x, 0.03, z1, 0.034, y - 0.03, 0.034); bit(b, 0, y, z1, W + 0.12, 0.028, 0.034); const n = clamp(Math.round(W / 0.17), 6, 16); for (let i = 0; i < n; i++) bit(b, ((i + 0.5) / n - 0.5) * W, y + 0.028, (z0 + z1) / 2, 0.026, 0.024, z1 - z0 + 0.1);
  // Bougainvillea climbs up the left post and spreads over the beams.
  const leaf = c.style.leaves.bush, bloom = ["#e4508a", "#ee7aa8", "#d9447c"];
  for (let i = 0; i < 26; i++) { const t = i / 25, a = i * 2.4, x = -W / 2 + t * W * 0.62 + Math.sin(a) * 0.05, z = z1 - 0.02 - (0.5 + Math.cos(a) * 0.5) * (z1 - z0) * (0.35 + t * 0.5), r = 0.1 - t * 0.035; b.paint(i % 4 === 3 ? leaf[1] : bloom[i % 3]!, "leaf").lathe(x, y + 0.05, z, [[r * 0.8, 0], [r, r * 0.45], [0.001, r]], 6); }
  for (let i = 0; i < 6; i++) b.paint(i % 3 === 2 ? leaf[1] : bloom[i % 3]!, "leaf").lathe(-W / 2 + (i % 2 ? 0.025 : -0.015), 0.08 + i * 0.06, z1 + 0.015, [[0.03, 0], [0.05, 0.03], [0.001, 0.07]], 6);
  terrace(b, c, p, null, { door: dx, pots: false }); lights(b, [-W / 2, y, z1 + 0.02], [W / 2, y, z1 + 0.02], 8, 0.08);
};

/** Glass pavilion under one thin floating roof with a round opening for a tree. */
const pavilion: ModelFn = (b, c) => {
  const p = plot(b, c, "#ddd6c8", { wide: 0.86 }), { w, d } = p, h = 0.56, R = clamp(Math.min(w, d) * 0.2, 0.2, 0.4), X = c.w / 2 - 0.02, z0 = -c.d / 2 + 0.02, z1 = p.front + p.t * 0.46, tx = w * 0.22, tz = p.z - d * 0.08;
  b.push().move(0, 0, p.z); front(b, w, d, 0.03, h, "#ffffff", "clear_front", 0.4); b.paint("#c98f5c", "slats").box(-w * 0.32, 0.03, 0.02, w * 0.26, h, d + 0.03, { open: true, foot: 0.05, skip: "bl" }); door(b, w * 0.1, d / 2, DARK, 0.4); sign(b, "bean", -w * 0.32, h * 0.62, d / 2 + 0.05, 0.22, c.accent ?? "#d9663f"); b.pop();
  // Roof: ring of sectors around the opening, so that the hole is really open.
  const y = h + 0.03, t = 0.07, seg = 20, outer = (a: number): P2 => { const x = Math.cos(a), z = Math.sin(a), k = Math.min(x > 0 ? (X - tx) / x : x < 0 ? (-X - tx) / x : 9, z > 0 ? (z1 - tz) / z : z < 0 ? (z0 - tz) / z : 9); return [tx + x * k, tz + z * k]; };
  const cuts = [...Array.from({ length: seg }, (_, i) => (i / seg) * Math.PI * 2), ...([[X, z1], [-X, z1], [-X, z0], [X, z0]] as const).map(([x, z]) => (Math.atan2(z - tz, x - tx) + Math.PI * 2) % (Math.PI * 2))].sort((q, e) => q - e);
  cuts.forEach((a, i) => {
    const e = cuts[(i + 1) % cuts.length]! + (i + 1 === cuts.length ? Math.PI * 2 : 0); if (e - a < 1e-4) return; const A = outer(a), E = outer(e), I: P2 = [tx + Math.cos(a) * R, tz + Math.sin(a) * R], J: P2 = [tx + Math.cos(e) * R, tz + Math.sin(e) * R];
    b.paint("#eee2cd").quad([E[0], y + t, E[1]], [A[0], y + t, A[1]], [I[0], y + t, I[1]], [J[0], y + t, J[1]]);
    b.paint("#e9dcc3").quad([A[0], y, A[1]], [E[0], y, E[1]], [J[0], y, J[1]], [I[0], y, I[1]]); b.paint(CREAM).glow(0.12).quad([E[0], y, E[1]], [A[0], y, A[1]], [A[0], y + t, A[1]], [E[0], y + t, E[1]]); b.paint("#d9a868").quad([I[0], y, I[1]], [J[0], y, J[1]], [J[0], y + t, J[1]], [I[0], y + t, I[1]]);
  });
  b.paint(LAMP).glow(1).box(0, y - 0.012, z1 - 0.02, X * 1.9, 0.014, 0.014, { foot: 0 });
  tree(b, c, tx, tz, clamp(R * 2.1, 0.5, 0.85), 0.2);
  b.paint("#f6f0e3"); for (const s of [-1, 1]) b.cyl(s * (X - 0.08), 0.03, z1 - 0.07, 0.022, h, { seg: 7, cap: false });
  // A few solar panels and a planted strip.
  b.paint(c.style.leaves.bush[0], "grass").box(-X * 0.5, y + t, z0 + 0.3, X * 0.7, 0.035, 0.36, { foot: 0 }); for (let i = 0; i < 4; i++) shrub(b, c, -X * 0.75 + i * X * 0.17, y + t + 0.02, z0 + 0.3, 0.065);
  // Shallow pool beside the terrace.
  const pw = c.w * 0.28; bit(b.paint("#cfc6b4"), -c.w / 2 + pw / 2 + 0.03, 0.03, c.d / 2 - p.t * 0.27, pw, 0.03, p.t * 0.46); b.paint("#6fc9da").glow(0.25).box(-c.w / 2 + pw / 2 + 0.03, 0.055, c.d / 2 - p.t * 0.27, pw - 0.05, 0.008, p.t * 0.46 - 0.05, { foot: 0 });
  const n = clamp(Math.floor((c.w - pw) / 0.6), 1, 4); for (let i = 0; i < n; i++) table(b, -c.w / 2 + pw + 0.2 + (i + 0.4) * ((c.w - pw - 0.15) / n), c.d / 2 - 0.2, i % 2 ? null : "#e0913a");
};

const OUTSIDE: Record<string, ModelFn> = { classic, loft, nordic, garden, retro, deco, coastal, pavilion };
/** Exterior styles that can be drawn. */
export const OUTSIDE_IDS = Object.keys(OUTSIDE);

// ── Restaurants ──

/** Small house around the corner: burgundy front, checked cloths, a menu on the pavement. */
const bistro: ModelFn = (b, c) => {
  const p = plot(b, c, "#e4d2b4", { layer: "cobble" }), { w, d } = p, h = 0.42, wine = "#8e2f3c", dx = w * 0.24;
  b.push().move(0, 0, p.z); front(b, w, d, 0.03, h, wine, "cafe_wood"); door(b, dx, d / 2, wine, 0.36);
  upper(b, w, d, h + 0.03, FLOOR * 2, "#f2d3a4", "win_shutter", "win_shutter", 2, { bay: 0.48 }); planters(b, c, bays(w, 0.48), w, h + 0.08, d / 2 + 0.045, "#8a5a3c", "#e4483f");
  const y = h + FLOOR * 2 + 0.03; b.paint(CREAM).box(0, y - 0.02, 0, w + 0.08, 0.05, d + 0.08, { foot: 0 }); b.paint("#b9603f", "tiles").gable(0, y + 0.03, 0, w, d, Math.min(w, d) * 0.34, { axis: "x", wall: "#f2d3a4" });
  b.paint("#c98f6a", "brick").box(-w * 0.3, y + 0.1, -d * 0.12, 0.13, Math.min(w, d) * 0.36, 0.13, { foot: 0 });
  cloth(b, wine).awning(0, h, d / 2, w * 0.92, 0.32, 0.14); sign(b, "cutlery", -w * 0.34, h + 0.26, d / 2 + 0.07, 0.24, wine); b.pop();
  terrace(b, c, p, "#b8394a", { door: dx }); b.push().move(c.w * 0.4, 0.03, c.d / 2 - 0.1).turn(0.3); bit(b.paint(DARK), 0, 0, 0, 0.13, 0.19, 0.03); bit(b.paint("#efe6d6"), 0, 0.05, 0.016, 0.08, 0.09, 0.004); b.pop();
};

/** Large and lively: tall arched windows, a glass canopy, globe lamps and a slate roof with a round window. */
const brasserie: ModelFn = (b, c) => {
  const p = plot(b, c, "#e6d8bf"), { w, d } = p, h = 0.62, wall = "#f3dcae", green = "#23544d", n = bays(w, 0.4);
  b.push().move(0, 0, p.z); lit(b, () => b.paint(wall, "tall_arch").box(0, 0.03, 0, w, h, d, { floors: 1, bay: 0.4, foot: 0.04, open: true, skip: "b" }));
  b.paint(green).box(0, h + 0.03, 0, w + 0.05, 0.09, d + 0.05, { foot: 0 }); b.paint(GOLD).glow(0.5).box(0, h + 0.065, 0, w * 0.56, 0.026, d + 0.062, { foot: 0 }); b.paint(CREAM).box(0, h + 0.12, 0, w + 0.1, 0.045, d + 0.1, { foot: 0 });
  upper(b, w, d, h + 0.16, FLOOR, wall, "win_balcony", "win_balcony", 1, { bay: 0.4 }); const y = h + 0.16 + FLOOR; b.paint(CREAM).box(0, y, 0, w + 0.1, 0.05, d + 0.1, { foot: 0 });
  b.paint("#54707c", "slate").box(0, y + 0.05, 0, w + 0.03, 0.34, d + 0.03, { taper: 0.74, foot: 0, top: { color: "#6f8b95", layer: "metal" } });
  for (const x of n > 3 ? [-w * 0.3, 0, w * 0.3] : [0]) { b.paint(CREAM).push().move(x, y + 0.2, d / 2 - 0.05); disc(b, 0, 0, 0.02, 0.12, 0.03, 12); b.paint("#ffdf9e").glow(0.9); disc(b, 0, 0, 0.045, 0.08, 0.01, 12); b.pop(); }
  // Glass canopy over the whole front.
  lit(b, () => b.paint("#ffffff", "skylight").quad([-w * 0.46, 0.43, d / 2 + 0.32], [w * 0.46, 0.43, d / 2 + 0.32], [w * 0.46, 0.52, d / 2], [-w * 0.46, 0.52, d / 2], [0, 0, Math.max(2, Math.round(w * 1.4)), 0.5])); b.paint(green).box(0, 0.405, d / 2 + 0.32, w * 0.93, 0.035, 0.025, { foot: 0 });
  sign(b, "cutlery", 0, h + 0.09, d / 2 + 0.09, 0.26, green); door(b, 0, d / 2, green, 0.38); b.pop();
  terrace(b, c, p, "#2f7a68", { door: 0 }); for (const s of [-1, 1]) { const x = s * (c.w / 2 - 0.1), z = p.front + 0.09; bit(b.paint(IRON), x, 0.03, z, 0.026, 0.42, 0.026); b.paint(LAMP).glow(1).ball(x, 0.5, z, 0.052, 7, 5); for (const k of [-1, 1]) b.ball(x + k * 0.07, 0.43, z, 0.036, 6, 4); }
};

/** Fine dining: a quiet white villa behind hedges, a lantern, a carpet to the door. */
const fine: ModelFn = (b, c) => {
  const p = plot(b, c, "#d9d3c6", { wide: 0.88, deep: 0.33 }), { w, d } = p, h = 0.56, wall = "#f7efe1", ink = "#2d3a4c", n = Math.max(2, Math.round(w / 0.5));
  b.push().move(0, 0, p.z); b.paint("#d8cfbf", "stone").box(0, 0.03, 0, w + 0.06, 0.07, d + 0.06, { foot: 0 }); lit(b, () => b.paint(wall, "win_arch").box(0, 0.1, 0, w, h, d, { floors: 1, bay: 0.42, foot: 0.03, open: true, skip: "b" }));
  b.paint("#fffaf0"); for (let i = 0; i <= n; i++) b.cyl((i / n - 0.5) * w * 0.98, 0.1, d / 2 + 0.03, 0.03, h - 0.02, { seg: 8, cap: false });
  b.paint(CREAM).box(0, 0.1 + h - 0.02, 0, w + 0.12, 0.08, d + 0.12, { foot: 0 }); b.paint(GOLD).glow(0.35).box(0, h + 0.15, 0, w + 0.125, 0.014, d + 0.125, { foot: 0 });
  b.paint(ink, "slate").hip(0, h + 0.18, 0, w, d, Math.min(w, d) * 0.34, { over: 0.03 }); const g = Math.min(w, d) * 0.15; lit(b, () => b.paint("#ffffff", "skylight").box(0, h + 0.18 + Math.min(w, d) * 0.28, 0, g * 2.2, 0.16, g * 1.7, { floors: 1, bay: 0.4, foot: 0, open: true })); b.paint(ink, "metal").hip(0, h + 0.34 + Math.min(w, d) * 0.28, 0, g * 2.2, g * 1.7, 0.12, { over: 0.03 }); b.paint(GOLD).glow(0.4).ball(0, h + 0.49 + Math.min(w, d) * 0.28, 0, 0.03, 6, 4);
  door(b, 0, d / 2 + 0.03, ink, 0.42); b.paint(ink).awning(0, 0.56, d / 2 + 0.03, 0.42, 0.3, 0.1); sign(b, "cutlery", w * 0.36, 0.34, d / 2 + 0.05, 0.17, "#a8803a"); b.pop();
  bit(b.paint("#a33a48"), 0, 0.031, p.front + p.t / 2, 0.2, 0.008, p.t); for (const s of [-1, 1]) { const x0 = 0.17, x1 = c.w / 2 - 0.03, z = c.d / 2 - 0.07; hedge(b, c, (s * (x0 + x1)) / 2, 0.03, z, x1 - x0, 0.09, 0.13); topiary(b, c, s * 0.19, 0.03, p.front + 0.13, 0.4, ink); topiary(b, c, s * 0.19, 0.03, z - 0.13, 0.33, ink); if (c.w > 1.7) table(b, s * (x0 + x1) * 0.55, p.front + p.t * 0.45, "#f7efe1"); }
};

/** A shop of a rival chain: one and the same colourful box everywhere, with a big frame and no terrace life. */
const rival: ModelFn = (b, c) => {
  const col = c.accent ?? "#59606e", p = plot(b, c, "#d3d3cf", { deep: 0.22 }), { w, d } = p, h = 0.46, light = lighten(col, 0.78);
  b.push().move(0, 0, p.z); front(b, w, d, 0.03, h, "#ffffff", "clear_front", 0.46, "stucco"); shell(b, w, d, h + 0.03, FLOOR, light, "win_wide", "stucco", 1, { bay: 0.5 });
  const y = h + FLOOR + 0.03; b.paint("#c9ccca", "gravel").box(0, y, 0, w, 0.03, d, { foot: 0 }); b.paint("#d8dcda", "metal").box(-w * 0.16, y + 0.03, -d * 0.18, 0.3, 0.13, 0.24).box(w * 0.2, y + 0.03, -d * 0.1, 0.2, 0.1, 0.2);
  // The frame: every shop of the chain has it.
  b.paint(col).glow(0.18); for (const s of [-1, 1]) b.box(s * (w / 2 - 0.02), 0.03, d / 2 + 0.03, 0.09, y + 0.14, 0.17, { foot: 0 }); b.box(0, y, d / 2 + 0.03, w + 0.05, 0.17, 0.17, { foot: 0 }); b.box(0, h - 0.01, d / 2 + 0.05, w, 0.09, 0.13, { foot: 0 });
  b.paint(lighten(col, 0.6)).glow(1).box(0, h + 0.018, d / 2 + 0.118, w * 0.8, 0.028, 0.008, { foot: 0 }); b.box(0, y + 0.07, d / 2 + 0.118, w * 0.34, 0.035, 0.008, { foot: 0 });
  b.paint(lighten(col, 0.1)).glow(0.5); disc(b, -w * 0.3, y + 0.085, d / 2 + 0.115, 0.055, 0.012, 12);
  door(b, w * 0.22, d / 2, darken(col, 0.2), 0.38); b.pop();
  // A totem in the colour of the chain and the same two tables everywhere.
  const x = -c.w / 2 + 0.1, z = c.d / 2 - 0.09; bit(b.paint(col).glow(0.3), x, 0.03, z, 0.1, 0.52, 0.06); bit(b.paint(lighten(col, 0.75)).glow(0.9), x, 0.4, z + 0.005, 0.07, 0.08, 0.062);
  for (const s of [0, 1]) { const tx = -c.w * 0.16 + s * c.w * 0.3; b.paint("#eceae4").cyl(tx, 0.11, c.d / 2 - 0.17, 0.07, 0.014, { seg: 7 }); bit(b.paint(mix(col, "#808488", 0.3)), tx - 0.12, 0.03, c.d / 2 - 0.17, 0.055, 0.08, 0.055); bit(b, tx + 0.12, 0.03, c.d / 2 - 0.17, 0.055, 0.08, 0.055); }
};

const RESTAURANT: Record<string, ModelFn> = { bistro, brasserie, fine };
const shown = (all: Record<string, ModelFn>, other: ModelFn): ModelFn => (b, c) => works(b, { ...c, floors: 2 }, all[c.look ?? ""] ?? other);

/** Where people eat and drink: your cafés and restaurants, and those of the rival chains. */
export const food = {
  cafe: shown(OUTSIDE, classic), restaurant: shown(RESTAURANT, bistro), rival: (b, c) => works(b, { ...c, floors: 2 }, rival),
} satisfies Partial<Record<ModelId, ModelFn>>;
