import { AIRFIELDS, STRIP_WIDTH, taxiZ, type AirHall, type AirStrip, type Airfield, type PlanCity } from "@b2b/plan";
import { darken, lighten, mix, type MeshBuilder, type P2, type V3 } from "../mesh";
import { jet } from "./air";
import { GOLD, IRON, bit, deck, disc, flag, lamp, lit, sign, slab, tree, vault } from "./kit";
import { desert } from "./meadow";
import type { ModelCtx, ModelFn } from "./types";
import { crane, digger, heap, works } from "./works";

/** What stands at an airport, as the map gets it in `look`. */
export type AirWork = "hall" | "runway" | "tower" | "shops" | "train";
export interface AirLook { city: PlanCity; /** All of them, the first one too. */ halls: number; runways: number; /** The tall new one. */ tower: boolean; shops: boolean; train: boolean; work?: AirWork; /** It is yours: it wears your colour. */ own: boolean }
export const airLook = (l: AirLook): string => [l.city, l.halls, l.runways, +l.tower, +l.shops, +l.train, +l.own, l.work ?? ""].join(".");
export function readLook(s: string | undefined, city: PlanCity = "lisbon"): AirLook {
  const [c, h, r, t, p, n, o, w] = (s ?? "").split("."), id = c && c in AIRFIELDS ? (c as PlanCity) : city, st = AIRFIELDS[id].start;
  return { city: id, halls: Number(h) || st.halls, runways: Number(r) || st.strips, tower: t ? t === "1" : !!st.tower, shops: p === "1", train: n ? n === "1" : !!st.train, own: o === "1", work: (w || undefined) as AirWork | undefined };
}

/** How each airport is built: the shape of its roofs, their colour, the line along the edge and the new tower. */
type RoofKind = "wing" | "waves" | "vaults" | "tents" | "gull" | "arch" | "saw";
type TowerKind = "cup" | "needle" | "flare" | "fins" | "pagoda" | "twist";
const DRESS: Record<PlanCity, { roof: RoofKind; color: string; edge: string; tower: TowerKind }> = {
  lisbon: { roof: "vaults", color: "#f7f0e2", edge: "#3f7fb5", tower: "flare" },
  brussels: { roof: "saw", color: "#8d99a6", edge: "#b5533f", tower: "cup" },
  madrid: { roof: "waves", color: "#e3c58a", edge: "#d9772e", tower: "needle" },
  sydney: { roof: "tents", color: "#fbf7ee", edge: "#2f8fae", tower: "needle" },
  osaka: { roof: "arch", color: "#b9c6d2", edge: "#c9483f", tower: "pagoda" },
  dubai: { roof: "arch", color: "#dfe7ee", edge: "#caa24c", tower: "fins" },
  paris: { roof: "vaults", color: "#c9ced6", edge: "#5f7391", tower: "flare" },
  los_angeles: { roof: "wing", color: "#f0e3cf", edge: "#e07a5f", tower: "fins" },
  london: { roof: "arch", color: "#9fb0bf", edge: "#3b4f73", tower: "twist" },
  new_york: { roof: "gull", color: "#f4f1ea", edge: "#c2473d", tower: "cup" },
};
const PALE = "#f6f1e6", LINE = "#fbf8ef", OTHERS = ["#c2556b", "#3a4fa3", "#2f8f7d", "#d98026", "#6b7a8f"], frac = (x: number) => x - Math.floor(x);

/** Height of a roof above the walls: `u` along the front and `k` from the back (0) to the front (1). */
const RISE: Record<RoofKind, (u: number, k: number, w: number) => number> = {
  wing: (_, k) => Math.sin(k * 2.5) * 0.2 + k * k * 0.26,
  waves: (u, k, w) => 0.1 + 0.15 * (1 - Math.cos(u * Math.round(w / 1.5) * 2 * Math.PI)) + k * 0.16,
  vaults: (u, _, w) => { const x = 2 * frac(Math.min(0.9999, u) * Math.round(w / 1.25)) - 1; return 0.04 + 0.42 * Math.sqrt(1 - x * x); },
  tents: (u, k, w) => { const t = 1 - Math.abs(2 * frac(Math.min(0.9999, u) * Math.round(w / 1.4)) - 1), q = 1 - Math.abs(2 * k - 1); return 0.05 + 0.85 * (t * Math.min(1, q * 1.3)) ** 1.6; },
  gull: (u, k) => 0.12 + 0.62 * Math.abs(2 * u - 1) ** 1.6 * (0.35 + 0.65 * k) + 0.34 * Math.max(0, 1 - Math.abs(2 * u - 1) * 3.2) * k,
  arch: (_, k) => 0.03 + 0.6 * Math.sqrt(Math.max(0, 1 - (2 * k - 1) ** 2)),
  saw: (u, _, w) => 0.03 + 0.34 * frac(Math.min(0.9999, u) * Math.round(w / 0.95)),
};
/** A glass hall under the roof of this city, front towards +z, its middle on the origin. */
function terminal(b: MeshBuilder, w: number, d: number, H: number, kind: RoofKind, color: string, edge: string): void {
  const zf = d / 2, rise = RISE[kind], over = 0.12, W = w + 2 * over, D = d + 0.42, z0 = -d / 2 - 0.1;
  lit(b, () => b.paint("#ffffff", "lobby").box(0, 0.03, 0, w, H, d, { floors: H > 0.6 ? 1.99 : 0.99, bay: 0.42, open: true, foot: 0 })); b.paint(PALE); bit(b, 0, H / 2, zf + 0.012, w + 0.03, 0.045, 0.03);
  // Points along the front: more of them where the roof bends, and a jump at every tooth.
  const us: number[] = [];
  if (kind === "saw") { const n = Math.round(w / 0.95); for (let i = 0; i < n; i++) us.push(i / n, (i + 0.999) / n); } else { const n = kind === "arch" || kind === "wing" ? 2 : kind === "gull" ? 22 : Math.round(w / (kind === "waves" ? 1.5 : kind === "vaults" ? 1.25 : 1.4)) * 10; for (let i = 0; i <= n; i++) us.push(i / n); }
  const N = kind === "tents" ? 8 : kind === "saw" || kind === "vaults" ? 1 : 10, y = (u: number, k: number) => H + 0.05 + rise(u, k, w), at = (u: number, k: number, dy = 0): V3 => [(u - 0.5) * W, y(u, k) + dy, z0 + k * D];
  b.paint(color).surface(us.map((u) => Array.from({ length: N + 1 }, (_, i) => at(u, i / N))));
  // The edge in front, light under the roof, and glass between the roof and the walls.
  for (let i = 0; i + 1 < us.length; i++) {
    const p = us[i]!, q = us[i + 1]!;
    b.paint(edge).glow(0.1).quad(at(p, 1, -0.085), at(q, 1, -0.085), at(q, 1, 0.012), at(p, 1, 0.012));
    if (kind !== "wing") lit(b, () => b.paint(lighten(edge, 0.86)).glow(0.3).quad([(p - 0.5) * w, H, zf + 0.004], [(q - 0.5) * w, H, zf + 0.004], [(q - 0.5) * w, y(q, 0.9) - 0.03, zf + 0.004], [(p - 0.5) * w, y(p, 0.9) - 0.03, zf + 0.004]));
  }
  for (let i = 0; i < N; i++) { const k = i / N, m = (i + 1) / N, zz = (t: number) => Math.min(zf, z0 + t * D); b.paint(lighten(edge, 0.8)).glow(0.2).quad([w / 2, H, zz(m)], [w / 2, H, zz(k)], [w / 2, y(1, k) - 0.03, zz(k)], [w / 2, y(1, m) - 0.03, zz(m)]); b.paint(edge).glow(0.1).quad(at(1, m, -0.07), at(1, k, -0.07), at(1, k, 0.012), at(1, m, 0.012)); }
  if (d > 1.4) { b.paint(PALE); const n = Math.max(2, Math.round(w / 0.95)); for (let i = 0; i <= n; i++) { const u = 0.02 + (i / n) * 0.96; b.beam([(u - 0.5) * w, 0.03, zf + 0.22], [(u - 0.5) * w, y(u, 0.96) - 0.06, zf + 0.22], 0.045); } }
  if (kind === "arch" && w > 6) { b.paint(lighten(color, 0.5)).glow(0.2); for (let i = 1; i < Math.round(w / 1.1); i++) { const u = i / Math.round(w / 1.1); for (let j = 1; j < N; j++) b.quad(at(u, j / N, 0.012), at(u + 0.07 / w, j / N, 0.012), at(u + 0.07 / w, (j + 1) / N, 0.012), at(u, (j + 1) / N, 0.012)); } }
}

function runway(b: MeshBuilder, c: ModelCtx, s: AirStrip, from = 0, to = 1): void {
  b.push().move(s.x, 0, s.z); if (s.side) b.turn(-Math.PI / 2);
  const L = s.length, W = STRIP_WIDTH, x0 = -L / 2 + from * L, x1 = -L / 2 + to * L, y = 0.052, tar = darken(c.style.ground.asphalt, 0.3);
  deck(b, (x0 + x1) / 2, y - 0.008, 0, x1 - x0 + 0.24, W + 0.2, mix(c.style.ground.dirt, "#b9b2a4", 0.6), "plain"); deck(b, (x0 + x1) / 2, y, 0, x1 - x0, W, tar, "asphalt");
  if (to >= 1) {
    b.paint(LINE).glow(0.12);
    const flat = (x: number, zz: number, w: number, d: number) => b.quad([x - w / 2, y + 0.008, zz + d / 2], [x + w / 2, y + 0.008, zz + d / 2], [x + w / 2, y + 0.008, zz - d / 2], [x - w / 2, y + 0.008, zz - d / 2]);
    for (const k of [-1, 1]) { flat(0, k * (W / 2 - 0.05), L - 0.3, 0.03); for (let i = 0; i < 6; i++) flat(k * (L / 2 - 0.5), ((i + 0.5) / 6 - 0.5) * (W - 0.2), 0.55, 0.07); for (const e of [-1, 1]) flat(k * (L / 2 - 2.6), e * 0.2, 0.7, 0.13); }
    for (let x = -L / 2 + 1.5; x < L / 2 - 1.4; x += 0.95) flat(x + 0.2, 0, 0.48, 0.045);
    b.detail("near"); for (const k of [-1, 1]) for (let i = 0; i <= 16; i++) { b.paint(i < 2 || i > 14 ? "#ff8f6b" : "#fff0b8").glow(1); bit(b, (i / 16 - 0.5) * L, y, k * (W / 2 + 0.09), 0.05, 0.035, 0.05); }
    b.detail("auto");
  }
  b.pop();
}
/** Grey strips with a yellow line where planes roll. */
function taxi(b: MeshBuilder, x0: number, z0: number, x1: number, z1: number, y = 0.047): void {
  const w = 0.5, dx = Math.abs(x1 - x0), dz = Math.abs(z1 - z0), x = (x0 + x1) / 2, z = (z0 + z1) / 2;
  deck(b, x, y, z, dx + w, dz + w, "#a3a5a6", "asphalt"); deck(b, x, y + 0.012, z, dx + 0.035, dz + 0.035, "#f2c14e", "plain");
}
/** Outline of the new towers from the ground up: how thick, at which part of the height. */
const STEM: Record<TowerKind, readonly P2[]> = {
  cup: [[0.27, 0], [0.19, 0.5], [0.16, 0.9], [0.3, 1]], needle: [[0.34, 0], [0.13, 0.22], [0.1, 0.86], [0.34, 1]], flare: [[0.42, 0], [0.24, 0.18], [0.13, 0.6], [0.2, 0.86], [0.36, 1]],
  fins: [[0.2, 0], [0.18, 0.9], [0.28, 1]], pagoda: [[0.24, 0], [0.2, 0.92], [0.28, 1]], twist: [[0.24, 0], [0.14, 0.3], [0.2, 0.62], [0.13, 0.86], [0.32, 1]],
};
function tower(b: MeshBuilder, x: number, z: number, kind: TowerKind | null, own: string): void {
  const T = kind ? 3 : 1.15, k = kind ? 1.15 : 0.72;
  if (!kind) b.paint(PALE).cyl(x, 0.03, z, 0.25 * k, T, { seg: 14, r2: 0.15 * k });
  else {
    b.paint(PALE).lathe(x, 0.03, z, STEM[kind].map(([r, h]): P2 => [r * k, h * T]), 16);
    bit(b.paint(PALE), x, 0.03, z + 0.05, 1.15, 0.42, 0.85); lit(b, () => b.paint("#ffffff", "win_wide").box(x, 0.06, z + 0.05, 1.16, 0.32, 0.86, { floors: 1, bay: 0.3, foot: 0, open: true }));
    if (kind === "fins") for (const s of [-1, 1]) { const f = (h: number): number => s * (0.62 * (1 - h) ** 1.5 + 0.24 + 0.16 * h); for (let i = 0; i < 8; i++) { const p = i / 8, q = (i + 1) / 8; b.paint(own).beam([x + f(p), 0.03 + p * T * 1.12, z], [x + f(q), 0.03 + q * T * 1.12, z], 0.1); } }
    else if (kind === "pagoda") for (const h of [0.3, 0.48, 0.66, 0.84]) b.paint(own).lathe(x, h * T, z, [[0.52 - h * 0.12, 0], [0.24, 0.13]], 8);
    else if (kind === "twist") for (let j = 0; j < 3; j++) b.paint(own).tube(Array.from({ length: 13 }, (_, i) => { const h = i / 12, a = (j / 3) * Math.PI * 2 + h * 3.4; return [x + Math.cos(a) * 0.29, 0.03 + h * T, z + Math.sin(a) * 0.29] as V3; }), 0.03, 4);
    else for (const h of kind === "needle" ? [0.5, 0.58, 0.66] : [0.4, 0.62]) b.paint(own).cyl(x, T * h, z, (kind === "needle" ? 0.17 : 0.24) * k, 0.09, { seg: 14 });
  }
  b.paint(PALE).cyl(x, T, z, 0.2 * k, 0.09, { seg: 16, r2: 0.34 * k });
  lit(b, () => b.paint("#ffffff", "lobby").cyl(x, T + 0.09, z, 0.31 * k, 0.29 * k, { seg: 16, floors: 0.99, bays: 10, cap: false, r2: 0.38 * k })); const y = T + 0.09 + 0.29 * k;
  b.paint(own).cyl(x, y, z, 0.43 * k, 0.07, { seg: 18 }); b.paint(PALE).cyl(x, y + 0.07, z, 0.18 * k, 0.08, { seg: 12 });
  b.paint(IRON).beam([x, y + 0.12, z], [x, y + (kind ? 0.75 : 0.45), z], 0.025); b.paint("#e2483d").glow(1).ball(x, y + (kind ? 0.78 : 0.47), z, 0.045, 8, 5);
}
/** A narrow building into the apron, with planes on both sides. */
function pier(b: MeshBuilder, len: number, color: string, edge: string): void {
  lit(b, () => b.paint("#ffffff", "lobby").box(0, 0.03, 0, 0.6, 0.42, len, { floors: 0.99, bay: 0.4, foot: 0, open: true })); slab(b.paint(color), 0, 0.45, 0, 0.78, 0.05, len + 0.14); slab(b.paint(edge), 0, 0.5, 0, 0.26, 0.07, len - 0.2);
}
/** A round hall on its own, with planes all around it. */
function round(b: MeshBuilder, r: number, color: string, edge: string): void {
  const H = r > 1.5 ? 0.85 : 0.5;
  lit(b, () => b.paint("#ffffff", "lobby").cyl(0, 0.03, 0, r, H, { seg: 28, floors: H > 0.6 ? 1.99 : 0.99, bays: 18, cap: false })); b.paint(edge).cyl(0, H + 0.03, 0, r + 0.1, 0.07, { seg: 28 });
  if (r > 1.5) { // A ring with a garden in the middle.
    b.paint(color).lathe(0, H + 0.1, 0, [[r + 0.04, 0], [r * 0.9, 0.12], [r * 0.6, 0.12], [r * 0.52, -0.1]], 28); disc(b.push().move(0, H + 0.06, 0).tilt(-Math.PI / 2).paint("#7fb069", "grass"), 0, 0, 0, r * 0.54, 0.02, 20); b.pop();
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.paint("#6fa257", "leaf").ball(Math.cos(a) * r * 0.3, H + 0.24, Math.sin(a) * r * 0.3, 0.17, 7, 5); }
  } else { b.paint(color).lathe(0, H + 0.08, 0, [[r + 0.05, 0], [r * 0.8, 0.17], [r * 0.45, 0.28], [0.22, 0.31]], 24); lit(b, () => b.paint("#ffffff", "skylight").cyl(0, H + 0.37, 0, 0.24, 0.12, { seg: 12, r2: 0.05 })); b.paint(GOLD).glow(0.4).ball(0, H + 0.52, 0, 0.05, 7, 5); }
}
function station(b: MeshBuilder, own: string): void {
  const L = 3.6;
  deck(b, -0.2, 0.045, 0, L + 1.2, 0.5, "#a59c90", "gravel"); b.paint("#7a6f66"); for (const s of [-1, 1]) bit(b, -0.2, 0.05, s * 0.09, L + 1.2, 0.02, 0.022);
  bit(b.paint(PALE), 0, 0.03, 0.36, L, 0.13, 0.26); bit(b.paint(GOLD), 0, 0.16, 0.25, L, 0.008, 0.03);
  for (let i = 0; i < 3; i++) { const x = -0.95 + i * 0.86; bit(b.paint(PALE), x, 0.07, 0, 0.82, 0.24, 0.21); bit(b.paint(own), x, 0.1, 0, 0.825, 0.05, 0.215); lit(b, () => b.paint("#5b7a94").glow(0.7).box(x, 0.18, 0, 0.7, 0.08, 0.217, { foot: 0 })); }
  b.push().move(0, 0.42, 0.16).turn(Math.PI / 2); vault(b, 1.05, L, 0.42, { rib: PALE, back: true }); b.pop(); b.paint(PALE); for (let i = 0; i < 5; i++) for (const k of [-0.36, 0.68]) b.beam([(i / 4 - 0.5) * (L - 0.2), 0.03, k], [(i / 4 - 0.5) * (L - 0.2), 0.44, k], 0.035);
}
/** Four arches that cross over a round restaurant: where the future of the sixties still lives. */
function saucer(b: MeshBuilder, x: number, z: number, edge: string): void {
  deck(b, x, 0.044, z, 2.5, 1.8, "#aecb7c", "grass"); b.paint(PALE).cyl(x, 0.03, z, 0.16, 0.62, { seg: 12 }).lathe(x, 0.6, z, [[0.2, 0], [0.72, 0.13], [0.72, 0.26], [0.3, 0.36]], 20); lit(b, () => b.paint("#ffffff", "lobby").cyl(x, 0.73, z, 0.73, 0.13, { seg: 20, floors: 0.9, bays: 16, cap: false }));
  for (let i = 0; i < 2; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; b.paint(i ? edge : PALE).tube(Array.from({ length: 15 }, (_, j) => { const t = (j / 14) * 2 - 1; return [x + Math.cos(a) * t * 1.15, 0.03 + (1 - t * t) * 1.2, z + Math.sin(a) * t * 1.15] as V3; }), 0.055, 5); }
}
/** Something that is still being built, on a piece of w × d around the origin. */
function site(b: MeshBuilder, c: ModelCtx, w: number, d: number, f: ModelFn): void { works(b, { ...c, w, d, progress: Math.min(0.99, Math.max(0.02, c.progress ?? 0.5)) }, f); }

/** Planes at the gates of every hall that stands, where nothing else is in the way. */
function gates(f: Airfield, halls: number, busy: number): [number, number, number][] {
  const out: [number, number, number][] = [], tz = taxiZ(f), size = (h: AirHall) => (h.side ? [h.d, h.w] : [h.w, h.d]), solid = [...f.halls.slice(0, busy), { x: f.tower[0], z: f.tower[1], w: 1.3, d: 1 } as AirHall, { x: f.w / 2 - 2.75, z: -f.d / 2 + 2.35, w: 4.5, d: 3.3 } as AirHall];
  const put = (x: number, z: number, a: number) => { if (Math.abs(x) < f.w / 2 - 0.9 && z < tz - 0.85 && z > -f.d / 2 + 0.9 && !solid.some((h) => { const [w, d] = size(h); return Math.abs(x - h.x) < w! / 2 + 0.72 && Math.abs(z - h.z) < d! / 2 + 0.72; }) && !out.some((o) => Math.hypot(o[0] - x, o[1] - z) < 1.45)) out.push([x, z, a]); };
  for (const h of f.halls.slice(0, halls)) {
    if (h.kind === "pier") for (const z of h.d > 2.7 ? [h.z - 0.35, h.z + 1.1] : [h.z + 0.3]) { put(h.x - 1.2, z, 0); put(h.x + 1.2, z, Math.PI); }
    else if (h.kind === "round") for (const a of [90, 25, 155]) { const t = (a * Math.PI) / 180, r = h.w / 2 + 0.95; put(h.x + Math.cos(t) * r, h.z + Math.sin(t) * r, t - Math.PI); }
    else { const n = Math.floor((h.w - 0.4) / 1.7); for (let i = 0; i < n; i++) { const q = ((i + 0.5) / n - 0.5) * h.w, r = h.d / 2 + 1.05; if (h.side) put(h.x + r, h.z - q, Math.PI); else put(h.x + q, h.z + r, Math.PI / 2); } }
  }
  return out;
}

/** An airport outside the city: runways, an apron, glass halls and a tower, laid out as in `AIRFIELDS`. What is added later has a place of its own, so that you see it grow. */
export const airport: ModelFn = (b, c) => {
  const { w, d, style: st } = c, l = readLook(c.look), f = AIRFIELDS[l.city], look = DRESS[l.city], livery = c.accent ?? "#2f6fb0", own = l.own ? livery : look.edge, edge = own, lawn = desert(c) ? mix(st.ground.sand, st.ground.lawn, 0.3) : mix(st.ground.lawn, st.ground.grass, 0.4), at = (k: AirWork) => l.work === k;
  const tz = taxiZ(f), half = w / 2 - 1.1, zb = -d / 2;
  deck(b, 0, 0.03, 0, w, d, lawn, "grass");
  const bands = Math.round(w / 1.8); b.detail("near"); for (let i = 0; i < bands; i++) deck(b, -w / 2 + ((i + 0.5) / bands) * w, 0.034, (tz + d / 2) / 2, w / bands / 2, d / 2 - tz, lighten(lawn, 0.09), "grass"); b.detail("auto");
  // Where the planes stand and roll.
  deck(b, 0, 0.038, (zb + 0.6 + tz - 0.35) / 2, w - 0.5, tz - 0.95 - zb, "#c3c2be", "paving"); taxi(b, -half, tz, half, tz);
  const strips = f.strips.slice(0, l.runways), rows = strips.filter((s) => !s.side).sort((p, q) => p.z - q.z);
  rows.forEach((s, i) => { const up = i ? rows[i - 1]!.z : tz, x0 = s.x - s.length / 2 + 0.4, x1 = s.x + s.length / 2 - 0.4; for (const x of i ? [x0, x1] : [x0, x0 + s.length * 0.33, x0 + s.length * 0.66, x1]) taxi(b, x, up, x, s.z); });
  for (const s of strips) if (s.side) taxi(b, s.x, tz, -half, tz);
  for (const s of strips) runway(b, c, s);
  const next = f.strips[l.runways];
  if (at("runway") && next) {
    const p = Math.min(0.96, Math.max(0.04, c.progress ?? 0.5)), L = next.length;
    b.push().move(next.x, 0, next.z); if (next.side) b.turn(-Math.PI / 2);
    deck(b, 0, 0.042, 0, L + 0.5, STRIP_WIDTH + 0.6, st.ground.dirt, "gravel"); if (p > 0.1) runway(b, c, { x: 0, z: 0, length: L }, 0, p);
    const x = -L / 2 + p * L; digger(b, Math.min(x + 0.8, L / 2 - 0.5), 0.045, -0.1, -0.3); if (x + 3 < L / 2) digger(b, x + 2.4, 0.045, 0.3, 2.6); for (let i = 0; i < 4; i++) if (x + 1.6 + i * 1.7 < L / 2) heap(b, x + 1.6 + i * 1.7, -0.62, 0.26, "#c9a878"); bit(b.paint("#f0b53c"), x - 0.35, 0.09, 0, 0.3, 0.16, 0.24); b.paint(IRON); for (const k of [-0.2, 0.2]) b.push().move(x - 0.35 + k, 0.13, 0).tilt(Math.PI / 2).cyl(0, -0.14, 0, 0.08, 0.28, { seg: 10 }).pop();
    b.pop();
  }
  // The halls. A long low one stands on its own between the planes.
  f.halls.slice(0, l.halls + (at("hall") ? 1 : 0)).forEach((h, i) => {
    const draw: ModelFn = (q) => { if (h.kind === "pier") pier(q, h.d, look.color, edge); else if (h.kind === "round") round(q, h.w / 2, look.color, edge); else terminal(q, h.w, h.d, h.d < 1.4 ? 0.46 : i ? 0.82 : 0.95, look.roof, look.color, edge); };
    b.push().move(h.x, 0, h.z); if (h.side) b.turn(Math.PI / 2);
    if (i >= l.halls) site(b, c, h.w + 0.35, h.d + 0.4, draw); else draw(b, c);
    b.pop();
  });
  const main = f.halls[0]!;
  if (l.own) sign(b, "bean", main.x, 1.35, main.z + main.d / 2 + 0.42, 0.46, own);
  // The tower, old or new, on its own piece of grass.
  const [tx, tw] = f.tower; deck(b, tx, 0.044, tw + 0.05, 1.5, 1.3, lawn, "grass");
  if (at("tower")) { tower(b, tx + 0.45, tw + 0.2, null, own); b.push().move(tx - 0.3, 0, tw - 0.1); site(b, c, 1, 1, (q) => tower(q, 0, 0, null, own)); b.pop(); crane(b, tx - 0.75, tw - 0.5, 2.2 + 1.1 * (c.progress ?? 0.5), 1.4, -0.4); } else tower(b, tx, tw, l.tower ? look.tower : null, own);
  // Your own cafés and stores: a glass street on top of the main hall, with light in it.
  const sw = Math.min(4.3, main.w * 0.72), sx = main.x, sz = main.z - 0.05, sy = 1.3;
  if (l.shops) { slab(b.paint(PALE), sx, 0.95, sz, sw + 0.1, sy - 0.95, 1.2); b.push().move(sx, sy, sz).turn(Math.PI / 2); vault(b, 1.15, sw, 0.5, { rib: GOLD, back: true }); b.pop(); b.paint(GOLD).glow(0.5); for (let i = 0; i < 4; i++) b.ball(sx + ((i + 0.5) / 4 - 0.5) * sw, sy + 0.55, sz, 0.05, 7, 5); }
  else if (at("shops")) { bit(b.paint("#cf9f63"), sx, sy, sz, sw, 0.03, 1.1); b.paint("#e3e7e8"); for (let i = 0; i < 8; i++) for (const k of [-0.5, 0.5]) b.beam([sx + (i / 7 - 0.5) * sw, 0.95, sz + k], [sx + (i / 7 - 0.5) * sw, sy + 0.5, sz + k], 0.02); crane(b, sx + sw / 2 + 0.6, sz - 1.1, 2.2, 2.6, 3); }
  const [qx, qz, turned] = f.train;
  if (l.train || at("train")) { b.push().move(qx, 0, qz); if (turned) b.turn(Math.PI / 2); if (l.train) station(b, own); else site(b, c, 3.9, 1.2, (q) => station(q, own)); b.pop(); }
  if (l.city === "los_angeles") saucer(b, 1.6, -3.1, look.edge);
  if (l.city === "dubai") for (let i = 0; i < 7; i++) tree(b, c, -3.4 + i * 1.9, zb + 0.55, 0.62);
  // Planes at the gates: with your own airline some of them are yours.
  gates(f, l.halls, l.halls + (at("hall") ? 1 : 0)).forEach(([x, z, a], i) => { if (l.city !== "los_angeles" || Math.hypot(x - 1.6, z + 3.1) > 1.9) jet(b, x, 0.045, z, 0.68, c.accent && i % (l.own ? 2 : 3) === 1 ? livery : OTHERS[(i + Math.floor(c.seed * 5)) % OTHERS.length]!, a); });
  // Small things: a fire station, buses, lamps, the sock that shows the wind.
  const fx = w / 2 - 1.3, fz = zb + 5.25; bit(b.paint("#d9573f"), fx, 0.03, fz, 1.1, 0.34, 0.7); bit(b.paint(PALE), fx, 0.37, fz, 1.2, 0.04, 0.8); b.paint("#fff0c8").glow(0.7); for (const k of [-0.33, 0, 0.33]) bit(b, fx + k, 0.05, fz + 0.355, 0.24, 0.24, 0.01);
  b.detail("near"); for (const [x, col] of [[-0.6, "#f2c14e"], [1.2, "#e9e4d8"], [5.6, "#f2c14e"], [-4.4, "#e9e4d8"], [-7.1, "#f2c14e"]] as const) { bit(b.paint(col), x, 0.06, tz - 0.62, 0.36, 0.13, 0.16); b.paint("#5b7a94").glow(0.4).box(x, 0.12, tz - 0.62, 0.3, 0.05, 0.165, { foot: 0 }); }
  const n = Math.round(w / 2.2); for (let i = 0; i < n; i++) lamp(b, -w / 2 + 0.6 + i * ((w - 1.2) / (n - 1)), 0.03, tz - 0.42, 0.5);
  b.detail("auto");
  const y = f.strips[0]!.z + 1.05, ex = w / 2 - 0.4; b.paint(IRON).beam([ex, 0.03, y], [ex, 0.62, y], 0.03); b.paint("#f08a3c").glow(0.2).beam([ex, 0.6, y], [ex - 0.37, 0.55, y + 0.1], 0.1, 0.05);
  // Behind the main hall: trees, and flags when it is yours.
  if (l.city !== "dubai") for (let x = main.x - main.w / 2 + 0.3; x < main.x + main.w / 2; x += 1.15) tree(b, c, x, zb + 0.5, 0.62);
  if (l.own) for (const s of [-1, 1]) flag(b, main.x + s * (main.w / 2 + 0.2), 0.03, main.z + main.d / 2 + 0.4, 1.35, livery);
};
