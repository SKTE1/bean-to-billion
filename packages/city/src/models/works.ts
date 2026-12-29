import { FLOOR } from "../buildings";
import { MeshBuilder, lighten } from "../mesh";
import { GOLD, IRON, LAMP, around, bit, clamp, court, deck, slab } from "./kit";
import type { ModelCtx, ModelFn } from "./types";

const YELLOW = "#f0b53c", CONCRETE = "#cfc6b8", NET = "#7fb8a4";

/** Boards around a building site, with a gate in the front. */
export function fence(b: MeshBuilder, w: number, d: number, color: string, gate = true): void {
  const h = 0.17, x = w / 2 - 0.03, z = d / 2 - 0.03, g = gate ? Math.min(0.32, w * 0.16) : 0, gx = w * 0.16;
  const run = (x0: number, x1: number, zz: number) => { const n = Math.max(1, Math.round((x1 - x0) / 0.42)), s = (x1 - x0) / n; for (let i = 0; i < n; i++) bit(b.paint(i % 2 ? "#f6f0e2" : color), x0 + (i + 0.5) * s, 0.03, zz, s - 0.02, h, 0.022); };
  if (g) { run(-x, gx - g, z); run(gx + g, x, z); } else run(-x, x, z);
  run(-x, x, -z);
  for (const s of [-1, 1]) { b.push().move(s * x, 0, 0).turn(Math.PI / 2); run(-z, z, 0); b.pop(); }
}

/** Tower crane: mast at x, z, arm over the site towards the front right. */
export function crane(b: MeshBuilder, x: number, z: number, h: number, reach: number, turn: number): void {
  b.push().move(x, 0.03, z).turn(turn);
  bit(b.paint(CONCRETE), 0, 0, 0, 0.32, 0.07, 0.32);
  const m = 0.055, n = clamp(Math.round(h / 0.3), 3, 14), s = h / n;
  b.paint(YELLOW).glow(0.06);
  for (const px of [-m, m]) for (const pz of [-m, m]) b.beam([px, 0, pz], [px, h, pz], 0.022);
  for (let i = 0; i < n; i++) { const k = i % 2 ? 1 : -1; b.beam([-m * k, i * s, m], [m * k, (i + 1) * s, m], 0.014); b.beam([m, i * s, m * k], [m, (i + 1) * s, -m * k], 0.014); }
  // Cab, top and arm.
  slab(b.paint("#f7f1e4"), 0.11, h - 0.04, 0.05, 0.13, 0.15, 0.13); b.paint("#6d9db8").glow(0.6).box(0.18, h, 0.05, 0.01, 0.08, 0.1, { foot: 0 });
  b.paint(YELLOW).glow(0.06).beam([0, h, 0], [0, h + 0.42, 0], 0.05);
  const y = h + 0.13, k = Math.max(3, Math.round(reach / 0.26));
  b.beam([-0.42, y, 0], [reach, y, 0.035], 0.024).beam([0, y, -0.035], [reach, y, -0.035], 0.024).beam([0, y + 0.09, 0], [reach * 0.96, y + 0.07, 0], 0.02);
  for (let i = 0; i < k; i++) { const a = (i / k) * reach, e = ((i + 1) / k) * reach; b.beam([a, y, 0.03], [(a + e) / 2, y + 0.08, 0], 0.012).beam([(a + e) / 2, y + 0.08, 0], [e, y, 0.03], 0.012); }
  b.paint(IRON).beam([0, h + 0.42, 0], [reach * 0.66, y + 0.09, 0], 0.01).beam([0, h + 0.42, 0], [-0.4, y, 0], 0.01);
  slab(b.paint(CONCRETE), -0.36, y - 0.12, 0, 0.15, 0.15, 0.12);
  const q = reach * 0.68, drop = Math.min(0.5, h * 0.25); b.paint(IRON).beam([q, y, 0], [q, y - drop, 0], 0.01); slab(b.paint("#c98a5a"), q, y - drop - 0.06, 0, 0.22, 0.05, 0.08);
  b.paint("#ff6b57").glow(1).ball(0, h + 0.45, 0, 0.035, 5, 3); b.ball(reach, y + 0.04, 0, 0.026, 5, 3);
  b.pop();
}

/** Small excavator, digging to the right. */
export function digger(b: MeshBuilder, x: number, y: number, z: number, turn: number): void {
  b.push().move(x, y, z).turn(turn);
  b.paint("#4b4e55"); for (const s of [-1, 1]) bit(b, 0, 0, s * 0.085, 0.3, 0.07, 0.055);
  bit(b.paint(YELLOW), -0.03, 0.08, 0, 0.27, 0.1, 0.19); bit(b.paint("#5f6670"), -0.13, 0.18, 0, 0.09, 0.05, 0.16);
  bit(b.paint("#f8dc8a"), 0.04, 0.18, 0.045, 0.11, 0.11, 0.09); b.paint("#77a9c2").glow(0.3).box(0.04, 0.2, 0.045, 0.116, 0.07, 0.096, { foot: 0, open: true });
  b.paint(YELLOW).beam([0.08, 0.14, -0.04], [0.26, 0.36, -0.04], 0.045).beam([0.26, 0.36, -0.04], [0.4, 0.18, -0.04], 0.036);
  bit(b.paint("#5f6670"), 0.4, 0.09, -0.04, 0.1, 0.09, 0.11); b.pop();
}

function cabin(b: MeshBuilder, x: number, z: number, color: string): void {
  bit(b.paint(color), x, 0.05, z, 0.44, 0.21, 0.24); bit(b.paint(lighten(color, 0.45)), x, 0.26, z, 0.47, 0.025, 0.27);
  bit(b.paint(LAMP).glow(0.8), x - 0.1, 0.13, z + 0.122, 0.13, 0.08, 0.006); bit(b.paint("#5b6470"), x + 0.12, 0.05, z + 0.122, 0.08, 0.16, 0.006);
}
function pallets(b: MeshBuilder, x: number, z: number): void {
  bit(b.paint("#b98a5b"), x, 0.03, z, 0.2, 0.025, 0.16); bit(b.paint("#c9714d", "brick"), x, 0.055, z, 0.17, 0.09, 0.13);
  bit(b.paint("#d9a868", "wood"), x + 0.25, 0.03, z, 0.2, 0.05, 0.13); bit(b, x + 0.24, 0.08, z, 0.17, 0.03, 0.1);
}
export function heap(b: MeshBuilder, x: number, z: number, r: number, color = "#e0bf86"): void { b.paint(color, "sand").lathe(x, 0.03, z, [[r, 0], [r * 0.72, r * 0.3], [r * 0.3, r * 0.58], [0.001, r * 0.66]], 9); }

/** Poles, planks and nets before a wall `len` wide at z, up to h. */
export function scaffold(b: MeshBuilder, len: number, z: number, h: number, net: string | null): void {
  const n = Math.max(1, Math.round(len / 0.5)), m = Math.max(1, Math.round(h / FLOOR));
  if (net) b.paint(net, "nets").quad([-len / 2, 0.03, z + 0.09], [len / 2, 0.03, z + 0.09], [len / 2, h, z + 0.09], [-len / 2, h, z + 0.09], [0, 0, n, m]);
  b.paint("#e3e7e8"); for (let i = 0; i <= n; i++) b.beam([(i / n - 0.5) * len, 0.03, z + 0.1], [(i / n - 0.5) * len, h + 0.09, z + 0.1], 0.016);
  for (let k = 1; k <= Math.min(m, 14); k++) { const y = (k / m) * h; if (y > h + 0.01) break; bit(b.paint("#cf9f63"), 0, y - 0.02, z + 0.05, len, 0.016, 0.1); if (!net) b.paint("#e3e7e8").beam([-len / 2, y + 0.09, z + 0.1], [len / 2, y + 0.09, z + 0.1], 0.012); }
  if (!net) for (let i = 0; i < n; i += 2) b.beam([(i / n - 0.5) * len, 0.03, z + 0.1], [((i + 1) / n - 0.5) * len, Math.min(h, FLOOR * 2), z + 0.1], 0.012);
}

/**
 * Any building of the game while it goes up. `finished` draws the building when it is ready; c.progress says how far
 * the work is: a pit, then a concrete frame that rises floor by floor, then the façade behind scaffolding.
 * From progress 1 on (or without progress) this is simply the finished building.
 */
export function works(b: MeshBuilder, c: ModelCtx, finished: ModelFn): void {
  const p = c.progress ?? 1, { w, d, style: st } = c;
  if (p >= 1) { finished(b, c); return; }
  const done: ModelCtx = { ...c, progress: undefined };
  // How high will it be? Draw it once on the side.
  const probe = new MeshBuilder(); probe.seed = b.seed; finished(probe, done);
  const tall = Math.max(0.4, probe.top), floors = clamp(Math.round(c.floors ?? (tall - 0.2) / FLOOR), 1, 40), high = floors >= 3, side = c.accent ?? "#3f8f86";
  const bw = w * 0.78, bd = d * 0.6, zc = -d * 0.08, zf = zc + bd / 2, mast = [-w / 2 + 0.24, -d / 2 + 0.24] as const, reach = Math.min(w * 0.8, 3), arm = (y: number) => { if (high) crane(b, mast[0], mast[1], y, reach, 0.1); };
  if (p >= 0.72) {
    finished(b, done);
    const h = Math.min(tall * 0.8, 0.36 + (floors - 1) * FLOOR) * (p > 0.88 ? 0.6 : 1), z = Math.min(d / 2 - 0.12, d * 0.36);
    b.push().move(-w * 0.2, 0, 0); scaffold(b, w * 0.5, z, h, p > 0.88 ? null : NET); b.pop();
    b.push().turn(Math.PI / 2); scaffold(b, d * 0.55, w / 2 - 0.08, h * 0.8, null); b.pop();
    if (p < 0.9) arm(tall + 0.35);
    pallets(b, w * 0.22, d / 2 - 0.12);
    return;
  }
  court(b, c, st.ground.dirt, [[0, d / 2 - 0.4]], "gravel"); fence(b, w, d, side);
  cabin(b, -w / 2 + 0.34, d / 2 - 0.24, side); if (w > 1.7) pallets(b, w / 2 - 0.46, d / 2 - 0.17);
  const pw = bw * 0.95, pd = bd * 0.95;
  if (p < 0.2) {
    // The pit: planked walls above a dark floor, so that it reads as deep.
    deck(b, 0, 0.038, zc, pw, pd, "#80644c", "gravel"); deck(b, pw * 0.03, 0.042, zc + pd * 0.05, pw * 0.8, pd * 0.72, "#6b523f", "gravel");
    b.paint("#c49a68", "wood"); for (const s of [-1, 1]) { bit(b, 0, 0.03, zc + (s * pd) / 2, pw + 0.06, 0.06, 0.035); bit(b, (s * pw) / 2, 0.03, zc, 0.035, 0.06, pd); }
    b.paint(CONCRETE); const n = Math.max(2, Math.round(pw / 0.55)); for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * pw * 0.86; bit(b, x, 0.04, zc - pd * 0.36, 0.11, p > 0.08 ? 0.15 : 0.05, 0.11); b.paint("#c86f45"); for (const k of [-0.03, 0.03]) bit(b, x + k, 0.05, zc - pd * 0.36, 0.012, 0.25, 0.012); b.paint(CONCRETE); }
    digger(b, -pw * 0.12, 0.045, zc + pd * 0.12, -0.35); heap(b, w / 2 - 0.32, -d / 2 + 0.36, Math.min(0.26, w * 0.13), "#b58c62"); if (w > 2.4) heap(b, w / 2 - 0.72, -d / 2 + 0.3, 0.19);
    return;
  }
  const up = clamp(Math.ceil(((p - 0.2) / 0.52) * floors), 1, floors), H = up * FLOOR, clad = Math.max(0, up - (floors > 6 ? 4 : 2));
  b.push().move(0, 0.04, zc);
  b.paint(lighten(CONCRETE, 0.1), "bare").box(0, 0, 0, bw - 0.06, H, bd - 0.06, { floors: up, bay: 0.44, open: true, foot: 0 });
  for (let f = 1; f <= up; f++) slab(b.paint(CONCRETE), 0, f * FLOOR - 0.035, 0, bw + 0.04, 0.045, bd + 0.04);
  // Bars and columns for the next floor, workers' lamps and the shuttering.
  if (up < floors) { const m = clamp(Math.round(bw / 0.55), 2, 6); for (let i = 0; i < m; i++) for (const k of [-0.4, 0, 0.4]) { const x = ((i + 0.5) / m - 0.5) * bw * 0.94, tallCol = (i + (k ? 1 : 0)) % 2; bit(b.paint(tallCol ? CONCRETE : "#c86f45"), x, H, k * bd, tallCol ? 0.075 : 0.022, tallCol ? 0.24 : 0.17, tallCol ? 0.075 : 0.022); } bit(b.paint("#d9a868", "wood"), bw * 0.2, H + 0.01, bd * 0.1, bw * 0.3, 0.04, bd * 0.24); }
  b.paint(LAMP).glow(1); for (let f = 0; f < Math.min(up, 8); f++) bit(b, ((f * 0.37) % 0.8 - 0.4) * bw, f * FLOOR + 0.2, bd / 2 + 0.01, 0.05, 0.035, 0.02);
  if (clad) around(b, bw, bd, (len, z, s) => { if (s >= 0) scaffold(b, len * 0.96, z + 0.02, clad * FLOOR, NET); });
  bit(b.paint(GOLD), 0, H + 0.01, bd / 2 + 0.01, bw + 0.04, 0.016, 0.012);
  b.pop();
  arm(Math.max(H + 0.6, Math.min(tall + 0.35, H + 1.4)));
  if (zf < d / 2 - 0.6 && w > 2.6) { heap(b, w * 0.12, d / 2 - 0.42, 0.2); digger(b, -w * 0.08, 0.03, d / 2 - 0.36, 0.2); }
}
