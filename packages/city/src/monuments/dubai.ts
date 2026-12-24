import type { LandmarkId } from "@b2b/plan";
import { mix, type MeshBuilder, type P2, type V3 } from "../mesh";
import type { ModelFn } from "../models/types";
import { curve } from "./shapes";

const SILVER = "#e6eef0", WHITE = "#fdf8ec", GOLD = "#e6b755", WARM = "#ffdc96", SAND = "#ecd6ac", LAWN = "#a9c873", POOL = "#55cddb", AQUA = "#8fe6ee";
const TAU = Math.PI * 2;
const ring = (r: number, n: number, turn = 0): P2[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + turn; return [Math.cos(a) * r, Math.sin(a) * r]; });
const oval = (a: number, b: number, n = 36): P2[] => ring(1, n).map(([x, z]) => [x * a, z * b]);

/** Date palm: slim trunk and one crown of arching leaves; cheap enough for a whole city of them. */
export function datePalm(b: MeshBuilder, x: number, z: number, s: number, seed = 0.5, y = 0): void {
  const h = (0.84 + seed * 0.34) * s, lean = (seed - 0.5) * 0.12 * s, L = 0.45 * s, w = 0.085 * s, n = 8;
  b.push().move(x, y, z);
  b.paint("#a9835c", "plain").cyl(0, 0, 0, 0.042 * s, h, { r2: 0.03 * s, seg: 4, cap: false });
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + seed * 6, c = Math.cos(a), k = Math.sin(a), up = i % 2 ? 0.12 : 0.05, m: V3 = [lean + c * L * 0.55, h + up * s, k * L * 0.55], e: V3 = [lean + c * L, h - (i % 2 ? 0.1 : 0.2) * s, k * L];
    b.paint(i % 2 ? "#79a94f" : "#4f8a4b", "leaf").sway(0.9).tri([lean, h, 0], [m[0] - k * w, m[1], m[2] + c * w], [m[0] + k * w, m[1], m[2] - c * w]).tri(e, [m[0] + k * w, m[1], m[2] - c * w], [m[0] - k * w, m[1], m[2] + c * w]);
  }
  b.detail("near").paint("#c8803f", "plain").ball(lean, h - 0.03 * s, 0, 0.05 * s, 5, 3).detail("auto");
  b.pop();
}

/** Super-tall tower with three wings around a core that step back one after the other, ending in a needle. */
const needleTower: ModelFn = (b) => {
  // Round garden with pools between the three wings.
  b.paint("#f2e2c2", "paving").cyl(0, 0, 0, 3.95, 0.05, { seg: 44 }); b.paint(LAWN, "grass").cyl(0, 0.05, 0, 3.75, 0.012, { seg: 40 }); b.paint("#f2e2c2", "paving").cyl(0, 0.055, 0, 2.95, 0.02, { seg: 40 });
  const H = 10.7, STEPS = 24, y = (s: number) => (s <= 0 ? 0.06 : 0.5 + (H - 0.5) * (s / STEPS) ** 0.94);
  for (let k = 0; k < 3; k++) {
    b.push().turn(Math.PI / 4 + (k * TAU) / 3);
    for (let i = 0; i < 8; i++) {
      const s = i * 3 + k, y0 = i ? y(s - 2) : 0.06, y1 = y(s + 1), t = s / STEPS, L = 2.05 * (1 - t) ** 0.82 + 0.4, W = 0.4 - 0.15 * t;
      const nose = (q: number): P2[] => [[-W - q, 0], [W + q, 0], ...[0, 0.25, 0.5, 0.75, 1].map((a): P2 => [Math.cos(a * Math.PI) * (W + q), L - W + Math.sin(a * Math.PI) * (W + q)])];
      b.paint(mix("#d7e6ec", "#f4f6f2", t), "dubai_needle").prism(nose(0), y0, y1, { floors: Math.max(1, Math.round((y1 - y0) / 0.2)), bay: 0.26, foot: 0 });
      // A shining rim on every terrace and a bright seam up the nose.
      b.paint(SILVER, "plain").glow(0.42).prism(nose(0.014), y1 - 0.03, y1 + 0.03, { foot: 0, top: { color: "#d8cbb0", layer: "paving" } });
      b.paint(WHITE, "plain").glow(0.55).box(0, y0, L + 0.012, 0.05, y1 - y0, 0.03, { foot: 0 }); for (const q of [-1, 1]) b.paint(SILVER, "plain").glow(0.12).box(q * (W + 0.008), y0, L - W, 0.03, y1 - y0, 0.05, { foot: 0 });
      if (i % 2 === 1) b.paint("#4a7288", "plain").glow(0).prism(nose(0.01), y0 + (y1 - y0) * 0.45, y0 + (y1 - y0) * 0.45 + 0.09, { foot: 0, open: true });
    }
    // Entrance under a glass canopy, a path, palms and a long pool.
    const L = 2.5; b.paint(WARM, "plain").glow(1).box(0, 0.07, L - 0.02, 0.5, 0.26, 0.08, { foot: 0 }); b.paint("#cfeaf0", "glass").glow(0.5).box(0, 0.36, L + 0.2, 1.05, 0.04, 0.62, { foot: 0 }); for (const q of [-1, 1]) b.paint(SILVER, "plain").box(q * 0.46, 0.07, L + 0.44, 0.03, 0.3, 0.03, { foot: 0 });
    b.paint("#f2e2c2", "paving").box(0, 0.05, 3.5, 0.9, 0.026, 1, { foot: 0 });
    b.turn(Math.PI / 3); b.paint(WHITE, "plain").box(0, 0.06, 1.75, 0.66, 0.07, 1.8, { foot: 0 }); b.paint(POOL, "plain").glow(0.6).box(0, 0.13, 1.75, 0.54, 0.008, 1.68, { foot: 0 }); for (let i = 0; i < 4; i++) b.paint("#f3fcfc", "plain").glow(0.8).cyl(0, 0.13, 1.15 + i * 0.4, 0.028, 0.34, { r2: 0.004, seg: 5, cap: false });
    b.paint("#e8f0ee", "dubai_fins").box(0, 0.06, 0.62, 0.9, 0.42, 0.5, { floors: 1, bay: 0.2, foot: 0 }); b.pop();
  }
  for (let i = 0; i < 30; i++) { const a = (i / 30) * TAU, m = ((a - Math.PI / 4 + TAU * 2) % (TAU / 3)) / (TAU / 3); if (m < 0.06 || m > 0.94) continue; if (i % 5 === 0) b.paint(WARM, "plain").glow(1).box(Math.sin(a) * 3.35, 0.06, Math.cos(a) * 3.35, 0.05, 0.3, 0.05, { foot: 0 }); else datePalm(b, Math.sin(a) * 3.35, Math.cos(a) * 3.35, 0.72, (i * 0.37) % 1, 0.06); }
  // The core rises above the wings and turns into the needle.
  let at = 0.06; for (const [r, top, n] of [[0.54, H + 0.15, 44], [0.4, 11.4, 3], [0.3, 12, 3], [0.2, 12.5, 2]] as const) {
    b.paint("#f0f5f4", "dubai_needle").glow(0).cyl(0, at, 0, r, top - at, { seg: 12, floors: n, bays: 12, cap: false }); b.paint(SILVER, "plain").glow(0.9).cyl(0, top - 0.03, 0, r * 1.05, 0.06, { seg: 12 }); at = top; }
  b.paint(WHITE, "plain").glow(0.7).cyl(0, at, 0, 0.12, 0.7, { r2: 0.07, seg: 8 }).cyl(0, at + 0.7, 0, 0.055, 1.1, { r2: 0.008, seg: 6 }); b.paint("#ff6b57", "plain").glow(1).ball(0, at + 1.8, 0, 0.045, 6, 4);
};

/** White sail on a slim mast, held by curved steel, on its own islet. */
const sailHotel: ModelFn = (b) => {
  // Round forecourt: drive, garden, pools, palms.
  b.paint("#f3e4c4", "paving").cyl(0, 0, 0, 3.2, 0.06, { seg: 40 }); b.paint(LAWN, "grass").cyl(0, 0.06, 0, 2.95, 0.012, { seg: 36 }); b.paint("#f3e4c4", "paving").cyl(0, 0.064, 0, 2.55, 0.014, { seg: 36 });
  for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU; if (i % 4 === 0) b.paint(WARM, "plain").glow(1).box(Math.sin(a) * 2.76, 0.07, Math.cos(a) * 2.76, 0.05, 0.28, 0.05, { foot: 0 }); else datePalm(b, Math.sin(a) * 2.76, Math.cos(a) * 2.76, 0.66, (i * 0.31) % 1, 0.06); }
  for (const x of [-1, 0.6]) { b.paint(WHITE, "plain").prism(oval(0.62, 0.3, 18).map(([p, q]) => [p + x, q + 1.98] as P2), 0.06, 0.13); b.paint(POOL, "plain").glow(0.7).flat(oval(0.54, 0.23, 18).map(([p, q]) => [p + x, q + 1.98] as P2), 0.136); }
  const H = 7.1, Y = 0.5, X = -1.45, N = 14, M = 5;
  const reach = (t: number) => 3.2 * Math.sqrt(Math.max(0, 1 - t ** 1.75)) * 0.985 + 0.05, deep = (t: number) => (0.16 + 0.98 * (reach(t) / 3.2)) ;
  const wall = (t: number, s: number, o = 0): V3 => [X + reach(t) * s, Y + t * H, 0.13 + (deep(t) - 0.13) * s ** 0.8 + o];
  const ts = Array.from({ length: N + 1 }, (_, i) => i / N), ss = Array.from({ length: M + 1 }, (_, i) => i / M);
  // Podium.
  b.paint(WHITE, "dubai_balcony").prism([[-1.9, -0.5], [2.05, -1.35], [2.3, 0], [2.05, 1.35], [-1.9, 0.5]], 0.06, Y, { floors: 1, bay: 0.4, foot: 0, top: { color: "#efe0c0", layer: "paving" } }); b.paint(WARM, "plain").glow(1).push().move(0.5, 0.08, 1.03).turn(-0.21).box(0, 0, 0, 0.62, 0.3, 0.05, { foot: 0 }).pop();
  // Rooms: storeys of blue glass between white floors, on both sides.
  b.paint("#f7f4ea", "dubai_balcony").surface(ts.map((t) => ss.map((s) => wall(t, s))), 9, 26); b.surface(ts.map((t) => [...ss].reverse().map((s) => { const p = wall(t, s); return [p[0], p[1], -p[2]] as V3; })), 9, 26);
  // The sail itself: white cloth stretched over the open side, softly lit in the evening from below.
  const cloth = (t: number, q: number): V3 => { const d = deep(t), a = (q - 0.5) * 2; return [X + reach(t) + 0.34 * (1 - a * a) * (0.35 + 0.65 * (reach(t) / 3.2)), Y + t * H, -a * d]; };
  b.paint("#fffaf0", "plain").glow(0.32).surface(ts.map((t) => [0, 0.2, 0.4, 0.6, 0.8, 1].map((q) => cloth(t, q))), 1, 1, ts.map((t) => mix("#ffe9c4", "#fdfcf6", Math.min(1, t * 1.6))));
  b.paint("#d9e4e4", "plain").glow(0.3); for (let i = 1; i < 7; i++) { const t = i / 7; b.tube([0, 0.2, 0.4, 0.6, 0.8, 1].map((q) => { const p = cloth(t, q); return [p[0] + 0.015, p[1], p[2]] as V3; }), 0.022, 4); }
  // Bowed steel along both edges and big crosses over the rooms.
  for (const s of [1, -1]) {
    b.paint(WHITE, "plain").glow(0.5).tube(curve(18, (t) => { const p = wall(t, 1); return [p[0] + 0.05 + 0.2 * Math.sin(t * Math.PI), p[1], s * (p[2] + 0.06)]; }), 0.062, 6);
    if (s > 0) for (let i = 0; i < 3; i++) { const t0 = i * 0.27 + 0.02, t1 = t0 + 0.25; for (const [a, e] of [[0.04, 1], [1, 0.04]] as const) b.paint(WHITE, "plain").glow(0.35).tube(curve(6, (q) => wall(t0 + (t1 - t0) * q, a + (e - a) * q, 0.05)), 0.036, 5); b.tube(curve(5, (q) => wall(t1 + 0.01, q, 0.05)), 0.03, 4); }
  }
  // Mast with its needle.
  b.paint(WHITE, "plain").glow(0.4).box(X - 0.1, 0.06, 0, 0.26, H + 0.9, 0.34, { taper: 0.62, foot: 0 }); b.cyl(X - 0.1, H + 0.94, 0, 0.055, 1.25, { r2: 0.008, seg: 6 }); b.paint(WARM, "plain").glow(1).ball(X - 0.1, H + 2.2, 0, 0.045, 6, 4); b.paint(AQUA, "plain").glow(1).box(X - 0.1, 0.6, 0.176, 0.05, H - 0.2, 0.02, { foot: 0 });
  // Landing deck high up on one side, the restaurant on the other.
  const hy = Y + H * 0.83, hx = X + reach(0.83) + 0.82; b.paint(WHITE, "plain").glow(0.3).beam([hx - 0.95, hy - 0.75, 0.1], [hx, hy - 0.02, 0.1], 0.07).beam([hx - 0.95, hy - 0.05, 0], [hx, hy - 0.03, 0], 0.09); b.cyl(hx, hy - 0.02, 0, 0.62, 0.07, { seg: 22, capColor: "#5fa58c" }); b.paint(WHITE, "plain").glow(0.9).cyl(hx, hy + 0.05, 0, 0.36, 0.006, { seg: 18 }); b.paint("#5fa58c", "plain").cyl(hx, hy + 0.052, 0, 0.29, 0.007, { seg: 18 });
  b.push().move(X - 0.62, Y + H * 0.8, 0).scale(1, 1, 0.55); b.paint(WHITE, "plain").glow(0.3).cyl(0, -0.16, 0, 0.2, 0.16, { r2: 0.62, seg: 16, cap: false }); b.paint(WARM, "plain").glow(1).cyl(0, 0, 0, 0.6, 0.13, { seg: 16, cap: false }); b.paint(WHITE, "plain").glow(0.3).cyl(0, 0.13, 0, 0.64, 0.05, { seg: 16 }); b.pop();
};

/** Two golden towers joined above and below: a picture frame around the city. */
const goldenFrame: ModelFn = (b) => {
  b.paint("#f2e2c2", "paving").prism(oval(3.6, 2.45, 44), 0, 0.05); b.paint(LAWN, "grass").prism(oval(3.35, 2.2, 40), 0.05, 0.06); b.paint("#f2e2c2", "paving").prism(oval(2.9, 1.8, 40), 0.055, 0.075);
  const X = 2, W = 0.72, D = 0.74, H = 8.4;
  b.paint(SAND, "arcade").glow(0.2).box(0, 0.07, 0, 2 * X + W + 0.5, 0.5, 1.15, { floors: 1, bay: 0.4, foot: 0, top: { color: "#e9d3a3", layer: "paving" } }); b.paint(GOLD, "plain").glow(0.5).box(0, 0.57, 0, 2 * X + W + 0.58, 0.06, 1.22, { foot: 0, top: { color: "#e9d3a3", layer: "paving" } });
  b.paint(GOLD, "dubai_gold").glow(0.42);
  for (const s of [-1, 1]) b.box(s * X, 0.6, 0, W, H - 0.6, D, { foot: 0, floors: 13, bay: 0.36, open: true }); b.box(0, H, 0, 2 * X + W, 0.92, D, { foot: 0, floors: 2, bay: 0.46, open: true });
  b.paint("#f0cf84", "plain").glow(0.3).box(0, H + 0.92, 0, 2 * X + W + 0.06, 0.07, D + 0.06, { foot: 0 });
  // Glass on the inner edges, the lit walkway in the bridge, and light along the frame.
  b.paint("#a9dbe2", "dubai_fins").box(-X + W / 2 + 0.03, 0.62, 0, 0.06, H - 0.62, D * 0.7, { floors: 26, bay: 0.2, foot: 0, open: true }); b.paint("#dff3f2", "plain").glow(0.95).box(0, H + 0.34, D / 2 + 0.02, 2 * X - 0.5, 0.3, 0.05, { foot: 0 }); b.paint(GOLD, "plain").glow(0.2); for (let i = 0; i <= 10; i++) b.box(-1.7 + i * 0.34, H + 0.32, D / 2 + 0.05, 0.03, 0.34, 0.03, { foot: 0 });
  b.paint("#fff0c0", "plain").glow(1); const z = D / 2 + 0.03; for (const s of [-1, 1]) { b.box(s * (X - W / 2), 0.63, z, 0.045, H - 0.6, 0.03, { foot: 0 }); b.box(s * (X + W / 2), 0.63, z, 0.045, H + 0.3, 0.03, { foot: 0 }); } b.box(0, H - 0.02, z, 2 * X - W, 0.045, 0.03, { foot: 0 }).box(0, H + 0.87, z, 2 * X + W, 0.045, 0.03, { foot: 0 });
  b.paint(WARM, "plain").glow(1).box(0, 0.08, 0.585, 0.9, 0.34, 0.03, { foot: 0 });
  // A long pool with jets in front, flower beds and palms.
  b.paint(WHITE, "plain").box(0, 0.07, 1.2, 2.6, 0.07, 0.62, { foot: 0 }); b.paint(POOL, "plain").glow(0.6).box(0, 0.14, 1.2, 2.44, 0.008, 0.48, { foot: 0 }); for (let i = 0; i < 9; i++) { const h = 0.3 + 0.32 * Math.sin((i / 8) * Math.PI); b.paint("#f3fcfc", "plain").glow(0.85).cyl(-1.08 + i * 0.27, 0.14, 1.2, 0.032, h, { r2: 0.004, seg: 5, cap: false }); }
  for (const s of [-1, 1]) { b.paint("#e86f8c", "leaf").prism(oval(0.42, 0.24, 14).map(([p, q]) => [p + s * 1.95, q + 1.2] as P2), 0.07, 0.15); b.paint("#f5c74f", "leaf").prism(oval(0.24, 0.13, 12).map(([p, q]) => [p + s * 1.95, q + 1.2] as P2), 0.15, 0.2); }
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; if (Math.abs(Math.cos(a)) < 0.16) continue; datePalm(b, Math.cos(a) * 3.12, Math.sin(a) * 2, 0.68, (i * 0.43) % 1, 0.06); }
};

/** Monuments of Dubai: needle_tower, sail_hotel, golden_frame. */
export const dubai: Partial<Record<LandmarkId, ModelFn>> = { needle_tower: needleTower, sail_hotel: sailHotel, golden_frame: goldenFrame };
