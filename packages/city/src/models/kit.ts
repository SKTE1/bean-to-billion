import { Rand } from "@b2b/plan";
import { parasol } from "../buildings";
import type { LayerName } from "../layers";
import { darken, lighten, mix, type MeshBuilder, type P2, type Rgb, type V3 } from "../mesh";
import { prop } from "../props";
import { STYLES } from "../styles";
import type { ModelCtx } from "./types";

/**
 * Parts the models of the game share. A lot faces +z, or +x after a quarter turn: the front and either side can be
 * seen, never the back. Shadows come from the faces that look away from the sun, so things that float need a bottom.
 */
export type Color = string | Rgb;
export const GOLD = "#e6b450", COPPER = "#cb7d4c", IRON = "#4a4f58", WATER = "#6fc9da", LAMP = "#ffdf9e";
/** The colour of the player's own houses, unless the game says otherwise. */
export const OWN = "#b5543c";

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const rand = (c: ModelCtx, salt = 0): Rand => new Rand(Math.floor(c.seed * 1e9) + salt * 7919);

/** Draw with windows that are always lit: of this seed the first nine tiles in a row light up at night. */
export function lit(b: MeshBuilder, draw: () => void): void { const s = b.seed; b.seed = 240; draw(); b.seed = s; }

/** The same thing on the front and both sides of a block of w × d around the origin: `f(length of the side, distance of its wall)`. */
export function around(b: MeshBuilder, w: number, d: number, f: (len: number, z: number, side: 0 | 1 | -1) => void): void {
  f(w, d / 2, 0);
  for (const s of [1, -1] as const) { b.push().turn((s * Math.PI) / 2); f(d, w / 2, s); b.pop(); }
}

// ── Surfaces and solids ──

export const deck = (b: MeshBuilder, x: number, y: number, z: number, w: number, d: number, color: Color, layer: LayerName = "paving"): MeshBuilder =>
  b.paint(color, layer).quad([x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2], [0, 0, w, d]);

/** Box that floats: with a bottom, so that it throws a full shadow. */
export function slab(b: MeshBuilder, x: number, y: number, z: number, w: number, h: number, d: number): MeshBuilder {
  return b.box(x, y, z, w, h, d, { foot: 0 }).quad([x - w / 2, y, z - d / 2], [x + w / 2, y, z - d / 2], [x + w / 2, y, z + d / 2], [x - w / 2, y, z + d / 2]);
}
/** Small box whose back nobody sees. */
export const bit = (b: MeshBuilder, x: number, y: number, z: number, w: number, h: number, d: number): MeshBuilder => b.box(x, y, z, w, h, d, { foot: 0, skip: "b" });

/** The lot itself: a low terrace. At `lights` lamps make pools of light at night. */
export function court(b: MeshBuilder, c: ModelCtx, color: Color, lights: readonly P2[] = [], layer: LayerName = "paving"): void {
  const { w, d } = c, y = 0.03, seed = b.seed;
  b.paint(darken(color, 0.08)).box(0, 0, 0, w, y, d, { foot: 0, skip: "b", top: { color, layer } });
  // One tile each, laid exactly on the joints of the paving. This seed is lit at night and leaves the colour alone by day.
  b.seed = 55;
  lights.forEach(([x, z], i) => {
    const x0 = clamp(Math.round((x + w / 2 - 0.5) * 4), 0, Math.max(0, Math.floor((w - 1) * 4))) / 4 - w / 2, z1 = d / 2 - clamp(Math.round((d / 2 - z - 0.5) * 4), 0, Math.max(0, Math.floor((d - 1) * 4))) / 4, h = y + 0.004 + i * 0.001;
    b.paint(color, "pool").quad([x0, h, z1], [x0 + 1, h, z1], [x0 + 1, h, z1 - 1], [x0, h, z1 - 1]);
  });
  b.seed = seed;
}

/** Round plate that faces the front; x, y = its middle. */
export const disc = (b: MeshBuilder, x: number, y: number, z: number, r: number, t: number, seg = 14): MeshBuilder => b.push().move(x, y, z).tilt(Math.PI / 2).cyl(0, 0, 0, r, t, { seg }).pop();

export function column(b: MeshBuilder, x: number, y: number, z: number, h: number, r: number, seg = 8): void {
  bit(b, x, y, z, r * 2.7, h * 0.05, r * 2.7);
  b.cyl(x, y + h * 0.05, z, r, h * 0.88, { r2: r * 0.84, seg, cap: false });
  bit(b, x, y + h * 0.93, z, r * 2.6, h * 0.07, r * 2.6);
}
/** Broad steps down to the front; the top one starts at z and is n · rise high. */
export function steps(b: MeshBuilder, x: number, z: number, w: number, n: number, rise: number, run: number, y = 0.03): void {
  for (let i = 0; i < n; i++) bit(b, x, y, z + (i + 0.5) * run, w, (n - i) * rise, run);
}
/** Dome with ribs, a lantern that shines and a golden top. Returns nothing higher than y + r · 1.75. */
export function dome(b: MeshBuilder, x: number, y: number, z: number, r: number, color: Color, seg = 16): void {
  const p: P2[] = [[1.03, 0], [1.03, 0.1], [0.97, 0.34], [0.82, 0.6], [0.56, 0.82], [0.2, 0.95]];
  b.paint(color, "metal").glow(0.1).lathe(x, y, z, p.map(([a, h]) => [a * r, h * r] as P2), seg, 3.2, 1);
  b.paint(LAMP).glow(1).cyl(x, y + r * 0.94, z, r * 0.17, r * 0.3, { seg: 8, cap: false });
  b.paint(color, "plain").cyl(x, y + r * 1.24, z, r * 0.24, r * 0.2, { r2: 0.008, seg: 8 });
  b.paint(GOLD).glow(0.4).ball(x, y + r * 1.5, z, r * 0.07, 5, 3);
}

/**
 * Glass barrel roof over w × len: the round ends look to the front and the back. Every pane is lit at night.
 * `back` also closes the far end, for a roof that lies across the lot.
 */
export function vault(b: MeshBuilder, w: number, len: number, h: number, o: { seg?: number; rib?: Color; back?: boolean } = {}): void {
  const n = o.seg ?? 8, m = clamp(Math.round(len / 0.8), 1, 5), at = (i: number, k = 1): P2 => { const a = Math.PI * (1 - i / n); return [(Math.cos(a) * w * k) / 2, Math.sin(a) * h * k]; };
  lit(b, () => {
    b.paint("#ffffff", "skylight");
    for (let i = 0; i < n; i++) {
      const [x0, y0] = at(i), [x1, y1] = at(i + 1);
      for (let k = 0; k < m; k++) { const z1 = len / 2 - (k * len) / m, z0 = z1 - len / m; b.quad([x0, y0, z1], [x1, y1, z1], [x1, y1, z0], [x0, y0, z0]); }
      const [a0, c0] = at(i, 0.42), [a1, c1] = at(i + 1, 0.42);
      for (const s of o.back ? [1, -1] : [1]) {
        const z = (s * len) / 2 - s * 0.03;
        if (s > 0) b.quad([a0, c0, z], [a1, c1, z], [x1, y1, z], [x0, y0, z]).tri([0, 0, z], [a1, c1, z], [a0, c0, z]);
        else b.quad([a1, c1, z], [a0, c0, z], [x0, y0, z], [x1, y1, z]).tri([0, 0, z], [a0, c0, z], [a1, c1, z]);
      }
    }
  });
  const arc = (z: number, k: number, r: number) => b.tube(Array.from({ length: n + 1 }, (_, i) => { const [x, y] = at(i, k); return [x, y, z] as V3; }), r, 4);
  b.paint(o.rib ?? "#f7f1e4").glow(0.08);
  for (let k = 0; k <= Math.min(m, 3); k++) arc(len / 2 - (k * len) / Math.min(m, 3), 1.01, k ? 0.02 : 0.036);
  arc(len / 2, 0.42, 0.018);
}

// ── Green ──

/** A tree as it grows in this city. */
export function tree(b: MeshBuilder, c: ModelCtx, x: number, z: number, s = 0.75, y = 0.03): void {
  prop(b, { kind: c.style === STYLES.dubai || c.style === STYLES.los_angeles ? "palm" : "tree", x, z, rot: 0, s, seed: (Math.abs(x * 7.3 + z * 3.1) + c.seed) % 1 }, c.style, y);
}
export function shrub(b: MeshBuilder, c: ModelCtx, x: number, y: number, z: number, r: number): void {
  const [dark, light] = c.style.leaves.bush;
  b.paint(mix(dark, light, 0.2), "leaf").sway(0.2).lathe(x, y, z, [[r * 0.75, 0], [r, r * 0.55]], 6);
  b.paint(light, "leaf").sway(0.2).lathe(x, y, z, [[r, r * 0.55], [r * 0.6, r * 1.1], [0.001, r * 1.3]], 6);
}
export function hedge(b: MeshBuilder, c: ModelCtx, x: number, y: number, z: number, w: number, d: number, h = 0.13): void {
  const [dark, light] = c.style.leaves.bush;
  b.paint(dark, "leaf").box(x, y, z, w, h, d, { foot: 0.15, skip: "b", top: { color: light, layer: "leaf" } });
}
/** Clipped evergreen in a pot. */
export function topiary(b: MeshBuilder, c: ModelCtx, x: number, y: number, z: number, h = 0.36, pot: Color = "#efe3cc"): void {
  b.paint(pot).cyl(x, y, z, h * 0.17, h * 0.26, { r2: h * 0.22, seg: 7 });
  b.paint(mix(c.style.leaves.cypress[0], c.style.leaves.bush[1], 0.35), "leaf").lathe(x, y + h * 0.24, z, [[h * 0.1, 0], [h * 0.24, h * 0.16], [0.001, h * 0.8]], 7);
}
/** Lawn or flower bed on a roof with a few bushes. */
export function garden(b: MeshBuilder, c: ModelCtx, x: number, y: number, z: number, w: number, d: number, n = 3, salt = 1): void {
  const r = rand(c, salt), bush = clamp(Math.min(w, d) * 0.2, 0.05, 0.13);
  b.paint(mix(c.style.ground.lawn, c.style.leaves.bush[0], 0.12), "grass").box(x, y, z, w, 0.04, d, { foot: 0, skip: "b" });
  for (let i = 0; i < n; i++) shrub(b, c, x + ((i + 0.5) / n - 0.5) * w * 0.85, y + 0.03, z + r.range(-0.28, 0.28) * d, bush * r.range(0.75, 1.15));
}

// ── Things to use ──

/** Table with chairs, under a parasol when it has a colour. */
export function table(b: MeshBuilder, x: number, z: number, color: string | null, y = 0.03): void {
  if (color) parasol(b, x, y + 0.02, z, 0.19, color);
  b.paint("#f3e7d0").cyl(x, y + 0.09, z, 0.075, 0.014, { seg: 7 });
  b.paint("#a8744a"); for (const [dx, dz] of [[-0.13, 0.03], [0.13, -0.02], [0.02, 0.13]] as const) bit(b, x + dx, y, z + dz, 0.055, 0.075, 0.055);
}
export function lamp(b: MeshBuilder, x: number, y: number, z: number, h = 0.42): void {
  b.paint(IRON).box(x, y, z, 0.026, h, 0.026, { foot: 0, skip: "b", open: true });
  b.paint(LAMP).glow(1).ball(x, y + h + 0.03, z, 0.046, 6, 4);
}
export function bench(b: MeshBuilder, x: number, z: number, y = 0.03): void { bit(b.paint("#b07f52", "wood"), x, y + 0.06, z, 0.34, 0.025, 0.1); bit(b, x, y + 0.085, z - 0.045, 0.34, 0.08, 0.018); bit(b.paint(IRON), x - 0.12, y, z, 0.02, 0.06, 0.09); bit(b, x + 0.12, y, z, 0.02, 0.06, 0.09); }
export function bike(b: MeshBuilder, x: number, z: number, color: Color, y = 0.03): void {
  b.push().move(x, y, z);
  for (const s of [-1, 1]) { b.paint("#3a3f48"); b.push().move(s * 0.075, 0.05, 0).tilt(Math.PI / 2).flat(Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * Math.PI * 2) * 0.05, Math.sin((i / 8) * Math.PI * 2) * 0.05] as P2), 0).pop(); }
  b.paint(color).quad([-0.075, 0.05, 0.004], [0.02, 0.05, 0.004], [0.045, 0.11, 0.004], [-0.035, 0.11, 0.004]).quad([0.055, 0.05, 0.005], [0.075, 0.05, 0.005], [0.055, 0.14, 0.005], [0.035, 0.14, 0.005]);
  b.pop();
}
/** Little lamps on a line that sags between two points. */
export function lights(b: MeshBuilder, a: V3, e: V3, n = 6, sag = 0.14): void {
  const at = (t: number): V3 => [a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (e[2] - a[2]) * t];
  b.paint("#5a5148").tube([a, at(0.25), at(0.5), at(0.75), e], 0.007, 3);
  b.paint(LAMP).glow(1);
  for (let i = 1; i <= n; i++) { const [x, y, z] = at(i / (n + 1)); bit(b, x, y - 0.045, z, 0.035, 0.04, 0.035); }
}
/** Flag with the bean of the house, or plain in a colour. */
export function flag(b: MeshBuilder, x: number, y: number, z: number, h: number, color: Color, o: { s?: number; plain?: boolean } = {}): void {
  const s = o.s ?? 1, W = 0.34 * s, H = 0.24 * s, t = y + h - 0.02, u: readonly [number, number] = o.plain ? [0.4, 0.98] : [0.5, 0.5], k = o.plain ? 0.01 : 0.25, v = o.plain ? 0.01 : 0.5;
  bit(b.paint("#efe8da"), x, y, z, 0.028, h, 0.028); bit(b.paint(GOLD).glow(0.4), x, y + h, z, 0.05, 0.05, 0.05);
  // The wind moves things more the higher they are; a flag must stay on its pole.
  b.paint(color, "emblems").glow(0.12).sway(clamp(0.35 / (y + h), 0, 0.5));
  const p: V3[][] = [0, 1, 2].map((i) => [[x + 0.014 + (i * W) / 2, t - H - i * 0.012, z + (i === 1 ? 0.045 : 0)], [x + 0.014 + (i * W) / 2, t - i * 0.012, z + (i === 1 ? 0.045 : 0)]] as V3[]);
  for (let i = 0; i < 2; i++) { const [a, d] = p[i]!, [e, f] = p[i + 1]!, q = [u[0] + i * k, u[1], u[0] + (i + 1) * k, u[1] + v] as const; b.quad(a!, e!, f!, d!, q).quad(e!, a!, d!, f!, [q[2], q[1], q[0], q[3]]); }
}

const EMBLEM = { key: [0, 0.5], bean: [0.5, 0.5], cutlery: [0, 0], house: [0.5, 0] } as const;
/** Lit sign with an emblem that faces the front; x, y = its middle. */
export function sign(b: MeshBuilder, kind: keyof typeof EMBLEM, x: number, y: number, z: number, s: number, color: Color): void {
  const [u, v] = EMBLEM[kind], h = s / 2;
  bit(b.paint(lighten(color, 0.25)), x, y - h * 1.12, z - 0.02, s * 1.12, s * 1.12, 0.035);
  lit(b, () => b.paint(color, "emblems").glow(0.2).quad([x - h, y - h, z + 0.02], [x + h, y - h, z + 0.02], [x + h, y + h, z + 0.02], [x - h, y + h, z + 0.02], [u, v, u + 0.5, v + 0.5]));
}
