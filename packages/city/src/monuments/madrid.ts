import type { LandmarkId } from "@b2b/plan";
import type { MeshBuilder, P2, V3 } from "../mesh";
import type { ModelFn } from "../models/types";
import { disc } from "./shapes";

const STONE = "#ece2cd", LIGHT = "#f7efde", GRANITE = "#cfc3ae", SLATE = "#64748a", GOLD = "#deb04a", BUFF = "#e8d3ab", GREEN = "#5f8f48", WATER = "#7fc6dc", FOAM = "#e8f7f9", WHITE = "#fbf8ee";
const figure = (b: MeshBuilder, x: number, y: number, z: number, s = 1, color = LIGHT, glow = 0.3) => { b.paint(color, "plain").glow(glow).box(x, y, z, 0.14 * s, 0.08 * s, 0.14 * s, { foot: 0 }).lathe(x, y + 0.08 * s, z, [[0.065 * s, 0], [0.045 * s, 0.14 * s], [0.06 * s, 0.24 * s], [0.02 * s, 0.29 * s], [0.035 * s, 0.33 * s], [0.001, 0.38 * s]], 5); };

/** Royal palace: four wings around a courtyard on a granite base, statues on the balustrade, a terraced garden in front. */
const royalPalace: ModelFn = (b) => {
  const W = 11, D = 6.8, cz = -2.7, t = 2, A = 0.34, G = A + 0.62, H = 2.7, F = cz + D / 2;
  // Terrace with a broad double stair down to the garden.
  b.paint("#e2d3b4", "paving").box(0, 0, cz + 0.35, 12.4, A, D + 1.3, { foot: 0, top: { color: "#e8d9ba", layer: "paving" } });
  b.paint(GRANITE, "stone").glow(0.1).box(0, 0, F + 1.02, 12.44, A, 0.06, { foot: 0 });
  b.paint(LIGHT, "plain").glow(0.22); for (const s of [-1, 1]) b.box(s * 3.85, A, F + 0.95, 4.7, 0.13, 0.08, { foot: 0 }); b.box(6.12, A, cz + 0.35, 0.08, 0.13, D + 1.2, { foot: 0 });
  for (let i = 0; i < 4; i++) b.paint(LIGHT, "plain").box(0, 0, F + 1.1 + i * 0.13, 2.9 + i * 0.12, A - i * 0.085, 0.14, { foot: 0 });
  const wing = (x: number, z: number, w: number, d: number, h: number) => {
    b.paint(GRANITE, "arcade").glow(0.12).box(x, A, z, w, G - A, d, { floors: 1, bay: 0.55 });
    b.paint(STONE, "madrid_stone").glow(0.24).box(x, G, z, w, 1.2, d, { floors: 1, bay: 0.55, foot: 0, open: true }).box(x, G + 1.2, z, w, h - G - 1.2, d, { floors: 1, bay: 0.55, foot: 0, open: true });
    b.paint(LIGHT, "plain").glow(0.3).box(x, G - 0.03, z, w + 0.08, 0.07, d + 0.08, { foot: 0 }).box(x, h, z, w + 0.2, 0.09, d + 0.2, { foot: 0, top: { color: "#c9bda8", layer: "paving" } });
    b.parapet(x, h + 0.09, z, w + 0.1, d + 0.1, 0.15, 0.06);
  };
  wing(0, cz - D / 2 + t / 2, W, t, H); wing(-W / 2 + t / 2, cz, t, D - 2 * t, H); wing(W / 2 - t / 2, cz, t, D - 2 * t, H); wing(0, F - t / 2, W, t, H);
  for (const [x, z] of [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const) { wing(x * (W / 2 - 1), cz + z * (D / 2 - 1), 2.3, 2.3, H + 0.16); b.paint(SLATE, "metal").hip(x * (W / 2 - 1), H + 0.26, cz + z * (D / 2 - 1), 1.9, 1.9, 0.42, { over: 0 }); }
  // Low lead roofs behind the balustrade.
  for (const [x, z, w, d] of [[0, F - 1, 6.4, 1.7], [0, cz - D / 2 + 1, 6.4, 1.7], [W / 2 - 1, cz, 1.7, 2.2], [-W / 2 + 1, cz, 1.7, 2.2]] as const) b.paint(SLATE, "metal").hip(x, H + 0.1, z, w, d, 0.34, { over: 0 });
  b.paint("#e6d7b8", "paving").box(0, A, cz, W - 2 * t, 0.02, D - 2 * t, { foot: 0 });
  // Middle front: four pairs of tall columns, balcony, attic with clock and bells.
  b.paint(STONE, "madrid_stone").glow(0.28).box(0, G, F + 0.06, 3.3, H - G, 0.3, { floors: 2, bay: 0.66, foot: 0 }); b.paint(LIGHT, "plain").glow(0.36).box(0, H, F + 0.1, 3.5, 0.1, 0.42, { foot: 0 });
  for (const s of [-1, 1]) for (const x of [0.42, 0.62, 1.3, 1.5]) b.cyl(s * x, G, F + 0.3, 0.075, H - G, { r2: 0.062, seg: 8, cap: false });
  for (let i = 0; i < 14; i++) { const x = -W / 2 + 2.5 + i * 0.46; if (Math.abs(x) > 1.75) b.paint(LIGHT, "plain").glow(0.3).box(x, G, F + 0.04, 0.09, H - G, 0.08, { foot: 0 }); }
  for (let i = 0; i < 4; i++) b.box(W / 2 + 0.04, G, cz - 0.9 + i * 0.6, 0.08, H - G, 0.09, { foot: 0 });
  b.paint("#5f6f7c", "plain").glow(0).box(0, A, F + 0.24, 0.52, 0.52, 0.03, { foot: 0 }); for (const x of [-1, 0, 1]) b.paint("#ffd98f", "plain").glow(0.9).box(x * 0.95, A + 0.04, F + 0.25, 0.34, 0.44, 0.02, { foot: 0 });
  b.paint(STONE, "stone").glow(0.26).box(0, H + 0.1, F - 0.1, 2.2, 0.62, 0.6, { foot: 0 }); b.paint(LIGHT, "plain").glow(0.36).box(0, H + 0.72, F - 0.1, 2.34, 0.08, 0.72, { foot: 0 }).gable(0, H + 0.8, F - 0.1, 1.2, 0.6, 0.36, { axis: "z", over: 0, wall: LIGHT });
  b.paint("#fff4d2", "plain").glow(1); disc(b, 0, H + 0.42, F + 0.2, 0.21, 0.03, 16); for (const s of [-1, 1]) { b.paint(LIGHT, "plain").glow(0.34).archway(s * 0.78, H + 0.8, F - 0.1, 0.42, 0.48, 0.2, 0.22, 0.24, 6); b.paint("#b98a3a", "plain").ball(s * 0.78, H + 1.02, F - 0.1, 0.07, 6, 4); }
  b.paint("#efe9dc", "plain").box(0, H + 1.1, F - 0.1, 0.03, 0.9, 0.03, { foot: 0 }); for (const [y, h, c] of [[1.62, 0.09, "#c8453b"], [1.71, 0.17, "#f0c24a"], [1.88, 0.09, "#c8453b"]] as const) b.paint(c, "plain").glow(0.12).sway(0.4).box(0.28, H + y, F - 0.1, 0.52, h, 0.015, { foot: 0 });
  // Statues along the balustrade.
  for (let i = 0; i < 13; i++) { const x = -W / 2 + 0.1 + (i * (W - 0.2)) / 12; if (Math.abs(x) > 1.3) figure(b, x, H + (Math.abs(x) > W / 2 - 2.2 ? 0.4 : 0.24), F + 0.04, 0.9); }
  for (let i = 0; i < 7; i++) figure(b, W / 2 + 0.04, H + (i < 2 || i > 4 ? 0.4 : 0.24), F - 0.3 - (i * (D - 0.5)) / 6, 0.9);
  // Dome of the chapel behind.
  const dz = cz - D / 2 + 1; b.paint(STONE, "win_arch").glow(0.24).cyl(0, H + 0.1, dz, 0.86, 0.62, { seg: 16, floors: 1, bays: 8, cap: false }); b.paint(LIGHT, "plain").glow(0.3).cyl(0, H + 0.7, dz, 0.96, 0.08, { seg: 16 }); b.paint(SLATE, "slate").dome(0, H + 0.78, dz, 0.88, 0.86, 16, 5); b.paint(LIGHT, "plain").glow(0.4).cyl(0, H + 1.6, dz, 0.18, 0.32, { seg: 8 }); b.paint(GOLD, "plain").glow(0.5).cyl(0, H + 1.92, dz, 0.12, 0.5, { r2: 0.004, seg: 6 });
  // Garden: gravel oval with clipped hedges, cones, beds and a long basin.
  const gz = 4.25, oval = (rx: number, rz: number): P2[] => Array.from({ length: 40 }, (_, i) => { const a = (-i / 20) * Math.PI, c = Math.cos(a), s = Math.sin(a), q = (Math.abs(c) ** 3 + Math.abs(s) ** 3) ** (-1 / 3); return [c * q * rx, gz + s * q * rz]; });
  b.paint("#ead9b4", "sand").prism(oval(6.2, 2.4), 0, 0.045, { foot: 0 });
  b.paint(LIGHT, "plain").box(0, 0.04, gz, 2.5, 0.14, 1.05, { foot: 0 }); b.paint(WATER, "plain").glow(0.25).box(0, 0.18, gz, 2.3, 0.012, 0.86, { foot: 0 });
  b.paint(FOAM, "plain").glow(0.5); for (const x of [-0.8, 0, 0.8]) b.lathe(x, 0.19, gz, [[0.05, 0], [0.03, 0.34], [0.07, 0.5 + (x ? 0 : 0.24)], [0.001, 0.62 + (x ? 0 : 0.24)]], 6);
  for (const s of [-1, 1]) for (const [x, w] of [[2.35, 1.5], [4.35, 1.7]] as const) for (const q of [-1, 1]) {
    const X = s * x, Z = gz + q * 0.88, d = x > 4 ? 0.92 : 1.1;
    b.paint("#a3bf67", "grass").box(X, 0.045, Z, w, 0.03, d, { foot: 0 }); b.paint(GREEN, "leaf"); b.box(X, 0.06, Z + d / 2, w, 0.13, 0.09, { foot: 0 }).box(X, 0.06, Z - d / 2, w, 0.13, 0.09, { foot: 0 }).box(X + w / 2, 0.06, Z, 0.09, 0.13, d, { foot: 0 }).box(X - w / 2, 0.06, Z, 0.09, 0.13, d, { foot: 0 });
    b.paint("#3f7044", "leaf").lathe(X, 0.07, Z, [[0.19, 0], [0.17, 0.14], [0.001, 0.62]], 7); for (let i = 0; i < 4; i++) b.paint((i + (q > 0 ? 1 : 0)) % 2 ? "#d9485a" : "#f3c14b", "plain").ball(X + (i % 2 ? 1 : -1) * w * 0.3, 0.12, Z + (i < 2 ? 1 : -1) * d * 0.26, 0.1, 6, 4);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) figure(b, s * (1.75 + i * 1.6), 0.045, F + 1.28 + 0.05, 1.05);
};

/** Triumphal gate in pale granite: three round arches, two square ones, trophies and a crowned attic. */
const alcalaGate: ModelFn = (b) => {
  const D = 1.15, H = 2.05, y0 = 0.16;
  // A round gravel ring between flowers and gate.
  b.paint("#ead9b8", "paving").cyl(0, 0, 0, 2.75, 0.05, { seg: 36 }); b.paint(LIGHT, "stone").box(0, 0.05, 0, 5.3, 0.11, D + 0.4, { foot: 0 });
  const span = [[-2.08, 0.92, 0], [-1.04, 1.16, 1], [0, 1.3, 1], [1.04, 1.16, 1], [2.08, 0.92, 0]] as const, X: number[] = []; let x = -2.55;
  for (const [i, [, w, round]] of span.entries()) {
    const c = x + w / 2 - (i === 0 ? 0.0 : 0), open = i === 2 ? 0.78 : round ? 0.68 : 0.46; X.push(x);
    b.paint(BUFF, "stone").glow(0.26);
    if (round) b.archway(c, y0, 0, w, H, D, open, i === 2 ? 1.3 : 1.16, 10); else { for (const s of [-1, 1]) b.box(c + s * (w + open) / 4, y0, 0, (w - open) / 2, H, D, { foot: 0.1 }); b.box(c, y0 + 1.2, 0, open, H - 1.2, D, { foot: 0 }); }
    b.paint("#ecd3a0", "plain").glow(0.5).box(c, y0, -0.1, open - 0.02, 0.012, D - 0.3, { foot: 0 });
    if (round) { const r = open / 2 + 0.05, s = i === 2 ? 1.3 : 1.16; b.paint(LIGHT, "plain").glow(0.36).tube(Array.from({ length: 11 }, (_, k) => { const a = Math.PI - (k / 10) * Math.PI; return [c + Math.cos(a) * r, y0 + s + Math.sin(a) * r, D / 2 + 0.015] as V3; }), 0.045, 5).box(c, y0 + s + r - 0.06, D / 2 + 0.03, 0.15, 0.24, 0.1, { foot: 0 }); }
    else { b.paint(LIGHT, "plain").glow(0.36).box(c, y0 + 1.18, D / 2 + 0.02, open + 0.18, 0.09, 0.08, { foot: 0 }); disc(b, c, y0 + 1.58, D / 2 + 0.01, 0.16, 0.05, 12); }
    x += w;
  }
  const L = -2.55, R = x, W = R - L, m = (L + R) / 2; X.push(R);
  // Half columns between the openings, and on the side you see.
  const col = (cx: number, z: number) => { b.paint(LIGHT, "plain").glow(0.32).box(cx, y0, z, 0.2, 0.2, 0.2, { foot: 0 }).cyl(cx, y0 + 0.2, z, 0.075, H - 0.42, { r2: 0.064, seg: 8, cap: false }).box(cx, y0 + H - 0.22, z, 0.2, 0.14, 0.2, { foot: 0 }); };
  X.forEach((q, i) => { const e = i === 0 ? 0.1 : i === X.length - 1 ? -0.1 : 0; if (i > 0 && i < X.length - 1) { col(q - 0.1, D / 2 + 0.09); col(q + 0.1, D / 2 + 0.09); } else col(q + e, D / 2 + 0.09); });
  for (const z of [-0.36, 0.36]) col(R + 0.06, z);
  b.paint(LIGHT, "plain").glow(0.34).box(m, y0 + H - 0.06, 0.02, W + 0.3, 0.1, D + 0.36, { foot: 0 }).box(m, y0 + H + 0.12, 0.02, W + 0.42, 0.08, D + 0.48, { foot: 0 }); b.paint(BUFF, "stone").glow(0.26).box(m, y0 + H + 0.03, 0.02, W + 0.2, 0.1, D + 0.26, { foot: 0 });
  // Attic with a curved pediment, shield and angels.
  const y = y0 + H + 0.2; b.paint(BUFF, "stone").glow(0.3).box(m, y, 0, 1.75, 0.72, D - 0.2, { foot: 0 }); b.paint("#f4e7c8", "plain").glow(0.4).box(m, y + 0.18, D / 2 - 0.09, 1.2, 0.36, 0.03, { foot: 0 });
  for (const s of [-1, 1]) for (const o of [0.7, 0.83]) b.paint(LIGHT, "plain").glow(0.36).box(m + s * o, y, D / 2 - 0.05, 0.08, 0.7, 0.08, { foot: 0 });
  b.box(m, y + 0.72, 0, 1.95, 0.08, D, { foot: 0 }); const arc: P2[] = Array.from({ length: 9 }, (_, i) => { const a = Math.PI - (i / 8) * Math.PI; return [m + Math.cos(a) * 0.85, y + 0.8 + Math.sin(a) * 0.32]; });
  for (let i = 0; i < 8; i++) { const p = arc[i]!, q = arc[i + 1]!, z = D / 2 - 0.12; b.paint(BUFF, "plain").glow(0.36).tri([m, y + 0.8, z], [q[0], q[1], z], [p[0], p[1], z]); b.paint(LIGHT, "plain").glow(0.3).quad([p[0], p[1], z], [q[0], q[1], z], [q[0], q[1], -z], [p[0], p[1], -z]); }
  b.paint(LIGHT, "plain").glow(0.42).box(m, y + 0.98, 0.3, 0.46, 0.52, 0.16, { taper: 0.8, foot: 0 }); b.paint(GOLD, "plain").glow(0.6).cyl(m, y + 1.5, 0.3, 0.13, 0.13, { r2: 0.18, seg: 8 }).ball(m, y + 1.68, 0.3, 0.05, 6, 4); for (const s of [-1, 1]) figure(b, m + s * 0.42, y + 0.92, 0.3, 1.35, LIGHT, 0.4);
  // Trophies and children on the cornice.
  for (const o of [1.12, 1.62, 2.12, 2.5]) for (const s of [-1, 1]) figure(b, m + s * o, y, 0.36, o === 2.5 || o === 1.12 ? 1.25 : 0.95, LIGHT, 0.36);
};

/** Glass palace: a tall nave and a round front hall under a glass dome, white iron ribs, steps down to the pond. */
const crystalPalace: ModelFn = (b) => {
  const K = "madrid_crystal" as const, z0 = -0.7;
  const glass = (g = 0.55) => b.paint("#ffffff", K).glow(g * 0.5), rib = (g = 0.3) => b.paint(WHITE, "plain").glow(g * 0.5);
  // Brick and tile base, cross-shaped like the hall.
  const base = (x: number, z: number, w: number, d: number) => { b.paint("#c78463", "brick").box(x, 0, z, w + 0.24, 0.2, d + 0.24, { foot: 0 }); rib(0.15).box(x, 0.2, z, w + 0.3, 0.05, d + 0.3, { foot: 0 }); };
  const nave = (x: number, z: number, w: number, d: number, h: number, vault: number, axis: "x" | "z") => {
    base(x, z, w, d); glass().box(x, 0.25, z, w, h - 0.25, d, { floors: Math.max(1, Math.round(h / 0.75)), bay: 0.5, foot: 0, open: true }); rib().box(x, h - 0.03, z, w + 0.08, 0.07, d + 0.08, { foot: 0 });
    const n = 8, along = axis === "x", L = (along ? w : d) / 2, S = (along ? d : w) / 2;
    b.push().move(x, h + 0.02, z); if (!along) b.turn(Math.PI / 2);
    const row = (q: number, k = 1): V3[] => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI; return [q, Math.sin(a) * vault * k, Math.cos(a) * S * k]; });
    glass(0.6).surface([row(L), row(-L)], 8, Math.round(L * 4)); const e = row(L), f = row(-L); for (let i = 0; i < n; i++) { glass(0.7).tri([L, 0, 0], e[i]!, e[i + 1]!); glass(0.7).tri([-L, 0, 0], f[i + 1]!, f[i]!); }
    const m = Math.round(L * 1.7); for (let i = 0; i <= m; i++) rib().tube(row(-L + (i * 2 * L) / m, 1.012), 0.026, 4); rib().box(0, vault, 0, 2 * L, 0.06, 0.07, { foot: 0 });
    for (let i = 0; i < 9; i++) b.cyl(-L + 0.1 + (i * (2 * L - 0.2)) / 8, vault + 0.05, 0, 0.022, 0.14, { r2: 0.002, seg: 4, cap: false }); b.pop();
  };
  nave(0, z0, 6.6, 2.1, 1.5, 0.72, "x"); nave(0, z0 - 0.5, 2.2, 3.6, 2, 0.85, "z");
  // Round front hall and main dome.
  const hz = z0 + 1.5, r = 1.32; b.paint("#c78463", "brick").cyl(0, 0, hz, r + 0.14, 0.2, { seg: 20 }); rib(0.15).cyl(0, 0.2, hz, r + 0.17, 0.05, { seg: 20 });
  glass(0.6).cyl(0, 0.25, hz, r, 1.95, { seg: 20, floors: 3, bays: 16, cap: false }); for (const y of [0.88, 1.52, 2.18]) rib().cyl(0, y, hz, r + 0.05, 0.06, { seg: 20 });
  for (let i = 0; i < 10; i++) { const a = ((i + 0.5) / 20) * Math.PI * 2 + 0; rib().box(Math.cos(a - 0.0) * (r + 0.01), 0.25, hz + Math.sin(a) * (r + 0.01), 0.06, 1.95, 0.06, { foot: 0 }); }
  const dome = (y: number, R: number, h: number, seg: number, ribs: number) => { const p: P2[] = Array.from({ length: 6 }, (_, i) => { const a = (i / 5) * 1.36; return [Math.cos(a) * R, Math.sin(a) * h]; }); glass(0.7).lathe(0, y, hz, p, seg, ribs, 4); for (let i = 0; i < ribs; i++) { const a = (i / ribs) * Math.PI * 2; rib(0.36).tube(p.map(([q, v]) => [Math.cos(a) * q * 1.01, y + v * 1.01, hz + Math.sin(a) * q * 1.01] as V3), 0.026, 4); } };
  dome(2.24, r * 0.98, 1.3, 20, 10); glass(0.9).cyl(0, 3.5, hz, 0.3, 0.32, { seg: 10, floors: 1, bays: 6 }); rib(0.4).cyl(0, 3.8, hz, 0.36, 0.05, { seg: 10 }).dome(0, 3.84, hz, 0.3, 0.26, 10, 4).cyl(0, 4.08, hz, 0.03, 0.5, { r2: 0.002, seg: 5 });
  // Portico with slim white columns, a door that shines, broad steps to the water.
  const pz = hz + r; for (const x of [-0.72, -0.26, 0.26, 0.72]) rib(0.4).cyl(x, 0.25, pz + 0.3, 0.045, 1.02, { seg: 7, cap: false }); b.paint("#c78463", "brick").box(0, 0, pz + 0.1, 1.8, 0.2, 0.8, { foot: 0 }); rib(0.3).box(0, 0.2, pz + 0.1, 1.84, 0.05, 0.84, { foot: 0 }).box(0, 1.27, pz + 0.12, 1.8, 0.09, 0.62, { foot: 0 }).gable(0, 1.36, pz + 0.12, 1.7, 0.55, 0.34, { axis: "z", over: 0.02, wall: WHITE });
  b.paint("#fff0c4", "plain").glow(1).box(0, 0.25, pz - 0.02, 0.62, 0.86, 0.05, { foot: 0 });
  for (let i = 0; i < 3; i++) b.paint("#eee0c4", "stone").box(0, 0, pz + 0.55 + i * 0.16, 2.3 + i * 0.3, 0.2 - i * 0.065, 0.2, { foot: 0 });
  // Urns, tubs with orange trees.
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x = s * (1.75 + i * 0.72), z = z0 + 1.45; b.paint("#c78463", "plain").cyl(x, 0, z, 0.1, 0.16, { r2: 0.13, seg: 8 }); b.paint("#4f8046", "leaf").ball(x, 0.36, z, 0.19, 8, 6); b.paint("#e8913f", "plain").ball(x + 0.1, 0.4, z + 0.12, 0.035, 4, 3).ball(x - 0.06, 0.32, z + 0.16, 0.035, 4, 3); }
};

/** Monuments of Madrid: royal_palace, alcala_gate, crystal_palace. */
export const madrid: Partial<Record<LandmarkId, ModelFn>> = { royal_palace: royalPalace, alcala_gate: alcalaGate, crystal_palace: crystalPalace };
