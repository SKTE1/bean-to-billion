import type { LandmarkId } from "@b2b/plan";
import { darken, type MeshBuilder, type P2, type V3 } from "../mesh";
import type { ModelFn } from "../models/types";
import { curve, flag } from "./shapes";

const SAIL = "#fbf5e6", GRANITE = "#d9b79c", PAVE = "#e6cdb4", WARM = "#ffdf9f", GOLD = "#eebb4a";

interface Sail { /** Mouth: how far forward its tip and its feet stand. */ tip: number; foot: number; /** Where the back runs out. */ back: number; h: number; low: number; w: number }

/** One pair of sails: ribs fan out from a foot on each side to the ridge, as in the real roof. */
function sail(b: MeshBuilder, y: number, s: Sail, glass = true): void {
  const R = 7, V = 8;
  const ridge = (t: number): V3 => { const q = 1 - t, cz = s.back + (s.tip - s.back) * 0.42, cy = s.low + (s.h - s.low) * 0.94; return [0, q * q * s.low + 2 * q * t * cy + t * t * s.h, q * q * s.back + 2 * q * t * cz + t * t * s.tip]; };
  const rib = (side: number, t: number, v: number, shrink = 1): V3 => {
    const [, ry, rz] = ridge(t), k = Math.sin(v * Math.PI) * (0.14 + 0.1 * t) * s.h * 0.62, e = v;
    return [side * (s.w * (1 - e) + k * 0.72) * shrink, y + ry * e + k * 0.42 * shrink, s.foot + (rz - s.foot) * e ** 1.12];
  };
  for (const side of [1, -1]) {
    const rows = Array.from({ length: V + 1 }, (_, i) => Array.from({ length: R + 1 }, (_, j) => rib(side, side > 0 ? 1 - j / R : j / R, i / V)));
    b.paint(SAIL, "sydney_sail").glow(0.5).surface(rows, 6, s.h * 1.5);
    // The inside, seen past the edge of the mouth.
    b.paint("#d9cdb8", "plain").glow(0.42).surface(rows.map((r) => r.map(([x, py, z]): V3 => [x * 0.965, py - 0.03, z]).reverse()), 6, 3);
  }
  const edge = (side: number) => Array.from({ length: V + 1 }, (_, i) => rib(side, 1, i / V));
  b.paint("#fffaf0", "plain").glow(0.55); for (const side of [1, -1]) b.tube(edge(side), 0.045, 5);
  b.paint("#efe6d2", "plain").glow(0.3).tube(Array.from({ length: R + 1 }, (_, j) => { const [, ry, rz] = ridge(j / R); return [0, y + ry + 0.01, rz] as V3; }), 0.035, 4);
  if (!glass) return;
  // Glass wall between the ribs, set back from the edge, leaning out at the foot like a visor.
  const wall = Array.from({ length: V }, (_, i) => { const v = i / V, l = rib(-1, 0.9, v, 0.94), r = rib(1, 0.9, v, 0.94), out = 0.42 * (1 - v) ** 2 * s.w; return Array.from({ length: 5 }, (_, j): V3 => { const q = j / 4; return [l[0] + (r[0] - l[0]) * q, l[1], l[2] + out * Math.sin(q * Math.PI) + 0.02]; }); });
  b.paint("#f0c98c", "sydney_foyer").glow(0.9).surface(wall, 4, 1);
}

/** The opera house: two halls of white sails side by side and a small restaurant, on a broad granite base with great steps. */
const opera: ModelFn = (b) => {
  b.push().scale(0.96);
  const base = (m: number): P2[] => [[-3.3 - m, -3.9 - m], [3.3 + m, -3.9 - m], [3.45 + m, 1.6], [2.9 + m, 4.2 + m * 0.6], [1.75, 5 + m], [0.4, 4.3 + m], [-0.5, 3.8 + m], [-1.7, 4.2 + m], [-2.7 - m * 0.7, 3.5 + m * 0.5], [-3.45 - m, 1.2]];
  // Forecourt ring and base in three steps: the lowest band stands open as a lit promenade.
  b.paint(PAVE, "paving").prism(base(0.22), 0, 0.12, { foot: 0.1 });
  b.paint("#c9a286", "sydney_foyer").glow(0.8).prism(base(-0.14), 0.12, 0.42, { floors: 1, bay: 0.7, foot: 0 });
  b.paint(GRANITE, "stone").glow(0.18).prism(base(0), 0.4, 0.86, { foot: 0.05, top: { color: PAVE, layer: "paving" } });
  b.paint("#f3dcc4", "plain").glow(0.35).prism(base(0.03), 0.8, 0.88, { top: { color: PAVE, layer: "paving" } });
  // The great steps, as wide as the whole house.
  for (let i = 0; i < 9; i++) b.paint(i % 2 ? GRANITE : "#e9cdb5", "plain").glow(0.15).box(0, 0, -3.95 - i * 0.14, 6.2, 0.86 - i * 0.092, 0.15, { foot: 0 });
  // Upper terraces under the halls.
  for (const [x, w, z0, z1] of [[1.62, 1.42, -3.1, 3.7], [-1.72, 1.16, -2.7, 2.7]] as const) b.paint(GRANITE, "stone").glow(0.22).prism([[x - w, z0], [x + w, z0], [x + w, z1 - 1], [x + w * 0.5, z1], [x - w * 0.5, z1], [x - w, z1 - 1]], 0.86, 1.08, { foot: 0.1, top: { color: PAVE, layer: "paving" } });
  const hall = (x: number, z: number, k: number, turn: number) => {
    b.push().move(x, 0, z).turn(turn);
    const S = (tip: number, foot: number, back: number, h: number, low: number, w: number): Sail => ({ tip: tip * k, foot: foot * k, back: back * k, h: h * k, low: low * k, w: w * k });
    sail(b, 1.06, S(4.25, 2.35, 0.7, 2.35, 0.7, 1.12));
    sail(b, 1.06, S(2.5, 0.75, -1.5, 3.85, 0.9, 1.38));
    sail(b, 1.06, S(0.05, -1.05, -2.9, 2.7, 0.5, 1.24));
    b.push().move(0, 0, -2.1 * k).turn(Math.PI); sail(b, 1.06, S(1.35, 0.5, -0.9, 1.75, 0.5, 1.12)); b.pop();
    // Side foyers: low bronze glass between the feet of the sails.
    b.paint("#e7c08a", "sydney_foyer").glow(0.85).box(0, 1.06, -0.55 * k, 2.3 * k, 0.4 * k, 4.6 * k, { floors: 1, bay: 0.8, foot: 0, top: { color: GRANITE, layer: "stone" } });
    b.pop();
  };
  hall(1.62, 0.15, 1, 0.05); hall(-1.72, -0.1, 0.8, -0.06);
  // The restaurant: two small pairs of sails back to back by the steps.
  b.push().move(-2.35, -0.2, -3.0).turn(-0.05); sail(b, 1.06, { tip: 0.62, foot: 0.2, back: -0.45, h: 0.95, low: 0.3, w: 0.52 }); b.push().move(0, 0, -0.25).turn(Math.PI); sail(b, 1.06, { tip: 0.55, foot: 0.2, back: -0.4, h: 0.75, low: 0.25, w: 0.46 }); b.pop(); b.pop();
  // Lamps along the edge of the terrace and people-sized parasols by the water.
  const rim = base(0.02);
  for (let i = 2; i < rim.length; i++) { const [ax, az] = rim[i]!, [bx, bz] = rim[(i + 1) % rim.length]!, n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 0.8)); if (i === rim.length - 1) break; for (let k = 0; k < n; k++) { const x = (ax + ((bx - ax) * k) / n) * 0.97, z = (az + ((bz - az) * k) / n) * 0.97; b.paint("#5b5148", "plain").box(x, 0.88, z, 0.025, 0.2, 0.025, { foot: 0 }).paint(WARM, "plain").glow(1).box(x, 1.08, z, 0.07, 0.06, 0.07, { foot: 0 }); } }
  b.pop();
};

/** Where the harbour bridge meets the water, measured from its middle; the plan's own arch bridge carries the road. */
const SPAN = { from: -5.4, to: 5.4 };
const deckY = (z: number): number => { const t = (z - SPAN.from) / (SPAN.to - SPAN.from); return 0.535 + 0.216 * Math.sin(Math.PI * Math.max(0, Math.min(1, t))); };

/** The great arch: a deep steel truss over the road, four stone pylons, flags on the crown. */
const bridge: ModelFn = (b) => {
  const STEEL = "#8794a0", LIGHT = "#a3afb8", N = 16, X = 1.08, len = SPAN.to - SPAN.from, rise = Math.min(3.4, 0.5 + len * 0.2);
  const z = (k: number) => SPAN.from - 0.1 + ((len + 0.2) * k) / N;
  const lo = (s: number, k: number): V3 => [s * X, deckY(z(k)) - 0.1 + Math.sin((k / N) * Math.PI) * rise, z(k)];
  const hi = (s: number, k: number): V3 => { const [x, y] = lo(s, k), q = Math.abs(k / N - 0.5) * 2; return [x, y + 0.86 + 1.1 * q ** 2.4, z(k)]; };
  b.detail("main");
  for (const s of [-1, 1]) {
    for (let k = 0; k < N; k++) {
      b.paint(STEEL, "plain").glow(0.5).beam(lo(s, k), lo(s, k + 1), 0.19).beam(hi(s, k), hi(s, k + 1), 0.17);
      b.paint(LIGHT, "plain").glow(0.42).beam(k < N / 2 ? hi(s, k) : lo(s, k), k < N / 2 ? lo(s, k + 1) : hi(s, k + 1), 0.075);
    }
    b.paint(LIGHT, "plain").glow(0.42); for (let k = 0; k <= N; k++) b.beam(lo(s, k), hi(s, k), k % N ? 0.08 : 0.17);
    // Hangers down to the road, and the girder along its edge.
    b.paint(STEEL, "plain").glow(0.2); for (let k = 2; k < N - 1; k++) { const p = lo(s, k); b.beam(p, [p[0], deckY(p[2]), p[2]], 0.05); }
    for (let k = 0; k < N; k++) b.beam([s * (X + 0.06), deckY(z(k)) - 0.1, z(k)], [s * (X + 0.06), deckY(z(k + 1)) - 0.1, z(k + 1)], 0.15);
  }
  // Struts and crosses between the two arches.
  b.paint(STEEL, "plain").glow(0.22);
  for (let k = 0; k <= N; k++) { b.beam(hi(-1, k), hi(1, k), 0.08); if (k > 3 && k < N - 3) b.beam(lo(-1, k), lo(1, k), 0.06); if (k < N) { b.beam(hi(-1, k), hi(1, k + 1), 0.045).beam(hi(1, k), hi(-1, k + 1), 0.045); } }
  b.detail("auto");
  // A string of lamps on the crown and warm lamps under the arch.
  b.paint(WARM, "plain").glow(1); for (const s of [-1, 1]) for (let k = 0; k <= N * 2; k++) { const a = hi(s, Math.floor(k / 2)), e = hi(s, Math.min(N, Math.ceil(k / 2))); b.box((a[0] + e[0]) / 2, (a[1] + e[1]) / 2 + 0.08, (a[2] + e[2]) / 2, 0.06, 0.06, 0.06, { foot: 0 }); }
  const top = hi(1, N / 2)[1]; flag(b, 0.5, top, 0, 0.95, 0.62, ["#3f9ac4", "#f7f2e4"]); flag(b, -0.6, top, 0.05, 0.95, 0.62, ["#2f7a55", "#f0b93e"]);
  // Pylons: four stone towers, narrower towards the top, with a stepped cap.
  for (const e of [-1, 1]) for (const s of [-1, 1]) {
    b.push().move(s * 1.52, -0.1, e * (len / 2 + 0.55));
    b.paint("#d8bf98", "stone").glow(0.42).box(0, 0, 0, 0.82, 1.15, 1.16, { taper: 0.94, foot: 0.12 }); b.paint("#efdcb8", "plain").glow(0.3).box(0, 1.15, 0, 0.86, 0.09, 1.2, { foot: 0 });
    b.paint("#dcc49e", "stone").glow(0.5).box(0, 1.24, 0, 0.7, 2.05, 1, { taper: 0.86, foot: 0.06 }); b.paint("#efdcb8", "plain").glow(0.4).box(0, 3.29, 0, 0.7, 0.1, 0.96, { foot: 0 }); b.paint("#dcc49e", "stone").glow(0.35).box(0, 3.39, 0, 0.5, 0.26, 0.74, { taper: 0.8, foot: 0 });
    b.paint("#5d5348", "plain"); for (const y of [1.6, 2.3]) { b.box(0, y, 0.475 - (y - 1.24) * 0.034, 0.1, 0.46, 0.03, { foot: 0 }); b.box(0.335 - (y - 1.24) * 0.024, y, 0, 0.03, 0.46, 0.14, { foot: 0 }); }
    b.paint(WARM, "plain").glow(1).box(0, 0.35, 0.565, 0.18, 0.34, 0.02, { foot: 0 }).box(0.4, 0.35, 0, 0.02, 0.34, 0.2, { foot: 0 }); b.pop();
  }
};

/** The slim tower: a white shaft in a net of cables, a golden turret above all roofs. */
const tower: ModelFn = (b) => {
  const H = 8.9;
  b.paint("#e9dcc2", "cobble").cyl(0, 0, 0, 1.95, 0.05, { seg: 30 });
  b.paint("#f1e2c2", "sydney_sandstone").glow(0.1).cyl(0, 0.05, 0, 1.55, 0.72, { seg: 20, floors: 2, bays: 18 }); b.paint("#fbf3e0", "plain").glow(0.4).cyl(0, 0.77, 0, 1.62, 0.07, { seg: 20 }); b.paint("#9cc673", "grass").cyl(0, 0.84, 0, 1.45, 0.03, { seg: 20 });
  b.paint("#cfe4ec", "glass").glow(0.5).cyl(0, 0.84, 0, 0.8, 0.5, { seg: 16, floors: 2, bays: 12, capColor: "#e9e2d2" });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; b.paint("#6f9a5e", "leaf").sway(0.4).ball(Math.cos(a) * 1.15, 1, Math.sin(a) * 1.15, 0.17, 6, 4); }
  b.paint("#f2ead8", "plain").glow(0.42).cyl(0, 1.3, 0, 0.24, H - 1.3, { seg: 12, cap: false }); b.paint("#d6a63f", "plain").glow(0.5); for (let i = 1; i < 9; i++) b.cyl(0, 1.3 + i * 0.9, 0, 0.262, 0.05, { seg: 12, cap: false });
  // The cable net: two sets of straight lines that turn against each other and make a waist.
  b.detail("main").paint("#e8e4d8", "plain").glow(0.3);
  const n = 14; for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const a = (i / n) * Math.PI * 2, e = a + s * 2.1; b.beam([Math.cos(a) * 0.78, 1.34, Math.sin(a) * 0.78], [Math.cos(e) * 0.62, H - 0.05, Math.sin(e) * 0.62], 0.028); }
  b.detail("auto").paint("#d6a63f", "plain").glow(0.5).cyl(0, 5.3, 0, 0.42, 0.07, { seg: 14 });
  // Turret: a golden drum of four storeys that grows wider, a lit gallery, then a white mast.
  const prof: P2[] = [[0.3, 0], [0.62, 0.22], [1.0, 0.5], [1.06, 0.62]];
  b.paint(darken(GOLD, 0.12), "metal").glow(0.4).lathe(0, H - 0.25, 0, prof, 22, 14, 1);
  for (const [i, r] of [1.1, 1.13, 1.08].entries()) { const y = H + 0.37 + i * 0.3; b.paint(WARM, "bands").glow(1).cyl(0, y, 0, r * 0.94, 0.17, { seg: 22, bays: 22, floors: 1, cap: false }); b.paint(GOLD, "plain").glow(0.55).cyl(0, y + 0.16, 0, r, 0.14, { seg: 22 }); }
  const t = H + 1.27; b.paint(GOLD, "metal").glow(0.5).lathe(0, t, 0, [[1.02, 0], [0.86, 0.22], [0.5, 0.3]], 22, 14, 1); b.paint("#fbf3e0", "plain").glow(0.5).cyl(0, t + 0.28, 0, 0.5, 0.36, { seg: 14 }).cyl(0, t + 0.64, 0, 0.3, 0.3, { seg: 12 });
  b.paint("#f2ead8", "plain").glow(0.4).tube(curve(2, (k) => [0, t + 0.9 + k * 1.5, 0]), 0.05, 6); b.paint("#ff5b45", "plain").glow(1).ball(0, t + 2.44, 0, 0.07, 6, 4);
};

/** Monuments of Sydney. */
export const sydney: Partial<Record<LandmarkId, ModelFn>> = { opera_house: opera, harbour_bridge: bridge, sydney_tower: tower };
