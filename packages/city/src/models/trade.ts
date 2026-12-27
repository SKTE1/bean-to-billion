import { darken, lighten, mix, type P2, type V3 } from "../mesh";
import { GOLD, IRON, LAMP, OWN, bench, bit, clamp, court, deck, disc, dome, flag, hedge, lamp, lights, lit, rand, slab, topiary, tree } from "./kit";
import type { MeshBuilder } from "../mesh";
import type { ModelFn } from "./types";

/** A big paper shopping bag with handles: the sign of the stores. */
function bag(b: MeshBuilder, x: number, y: number, z: number, s: number, color: string): void {
  b.push().move(x, y, z).scale(s);
  b.paint(color).glow(0.3).box(0, 0, 0, 0.62, 0.72, 0.34, { foot: 0, taper: 1.06 }); b.paint(lighten(color, 0.55)).glow(0.4); bit(b, 0, 0.5, 0.175, 0.66, 0.09, 0.012);
  b.paint(GOLD).glow(0.4); for (const k of [0.13, -0.13]) b.tube(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return [Math.cos(a) * 0.16, 0.7 + Math.sin(a) * 0.26, k] as V3; }), 0.026, 5);
  b.pop();
}

/** Department store: three floors of big windows behind stone piers, striped awnings, a glass dome and a golden shopping bag on the roof. */
export const stores: ModelFn = (b, c) => {
  const { w, d, style: st } = c, stone = mix("#f6e6cd", st.trim, 0.35), pale = lighten(stone, 0.4), own = c.accent ?? "#c4577a", roof = "#6f8f8a";
  const fore = clamp(d * 0.24, 0.42, 1.1), bw = w * 0.95, bd = d - fore - 0.06, zf = d / 2 - fore, zc = zf - bd / 2, G = 0.5, F = 0.36, n = c.floors ? clamp(c.floors, 2, 5) - 1 : 2, H = G + n * F;
  court(b, c, lighten(st.ground.plaza, 0.1), [[0, d / 2 - 0.4], [-w * 0.34, d / 2 - 0.4], [w * 0.34, d / 2 - 0.4]]);
  lit(b, () => b.paint("#ffffff", "lobby").box(0, 0.03, zc, bw, G - 0.03, bd, { floors: 0.99, bay: 0.62, open: true, foot: 0 }));
  b.paint(stone, "grid").box(0, G, zc, bw, H - G, bd, { floors: n, bay: 0.5, open: true, foot: 0 });
  slab(b.paint(pale), 0, G - 0.03, zc, bw + 0.08, 0.06, bd + 0.08); slab(b.paint(pale), 0, H - 0.02, zc, bw + 0.14, 0.08, bd + 0.14); deck(b, 0, H + 0.066, zc, bw, bd, st.flats[0]!, "paving");
  const m = Math.max(3, Math.round(bw / 0.62)); b.paint(pale).glow(0.05);
  for (let i = 0; i <= m; i++) bit(b, (i / m - 0.5) * (bw - 0.06), 0.03, zf + 0.02, 0.07, H - 0.04, 0.06);
  for (let i = 0; i < m; i++) { const x = ((i + 0.5) / m - 0.5) * (bw - 0.06); if (Math.abs(x) > bw * 0.12) b.paint(own, "stripes").awning(x, G - 0.07, zf + 0.04, (bw / m) * 0.86, 0.26, 0.12); }
  // Round entrance with a canopy, a glass dome above the middle of the store.
  const R = clamp(bw * 0.13, 0.26, 0.5); lit(b, () => b.paint("#ffffff", "lobby").cyl(0, 0.03, zf, R, G - 0.06, { seg: 16, floors: 0.99, bays: 8, cap: false })); b.paint(GOLD).glow(0.2).cyl(0, G - 0.04, zf, R * 1.25, 0.05, { seg: 18 });
  const r = clamp(Math.min(bw, bd) * 0.26, 0.36, 0.85); b.paint(pale).cyl(0, H + 0.06, zc, r * 1.12, 0.13, { seg: 20 }); lit(b, () => dome(b, 0, H + 0.19, zc, r, "#a8dbe0", 18)); b.paint(GOLD).glow(0.3).cyl(0, H + 0.19 + r * 0.98, zc, 0.05, 0.16, { seg: 6, r2: 0.02 });
  b.paint(roof); for (const s of [-1, 1]) for (const t of [-1, 1]) { bit(b, s * (bw / 2 - 0.12), H + 0.06, zc + t * (bd / 2 - 0.12), 0.2, 0.2, 0.2); b.paint(GOLD).glow(0.2).ball(s * (bw / 2 - 0.12), H + 0.31, zc + t * (bd / 2 - 0.12), 0.05, 6, 4); b.paint(roof); }
  bag(b, 0, H + 0.06, zf - 0.24, clamp(bw * 0.24, 0.46, 0.74), own);
  for (const s of [-1, 1]) { flag(b, s * bw * 0.3, H + 0.06, zf - 0.1, 0.5, own); topiary(b, c, s * (R + 0.24), 0.03, zf + 0.18, 0.34); lamp(b, s * w * 0.42, 0.03, d / 2 - 0.1, 0.4); }
  if (fore > 0.6) { bench(b, -w * 0.2, d / 2 - 0.16); bench(b, w * 0.2, d / 2 - 0.16); } if (fore > 0.8) for (const s of [-1, 1]) tree(b, c, s * w * 0.32, d / 2 - 0.42, 0.6);
};

/** The seat of your sports clubs: a hall of glass and wood with a golden cup in front. */
export const sports: ModelFn = (b, c) => {
  const { w, d, style: st } = c, own = c.accent ?? "#2f6f9f", U = Math.min(w, d), r = rand(c), wood = "#c9925c";
  const fore = clamp(d * 0.36, 0.6, 1.6), bw = w * 0.94, bd = d - fore - 0.06, zf = d / 2 - fore, zc = zf - bd / 2, H = 0.92, rise = clamp(bd * 0.24, 0.24, 0.6);
  court(b, c, lighten(st.ground.paving, 0.18), [[0, d / 2 - 0.4], [-w * 0.34, d / 2 - 0.4], [w * 0.34, d / 2 - 0.4]]);
  lit(b, () => b.paint("#ffffff", "lobby").box(0, 0.03, zc, bw, H * 0.55, bd, { floors: 0.99, bay: 0.5, open: true, foot: 0 }));
  b.paint(own).box(0, 0.03 + H * 0.55, zc, bw + 0.04, H * 0.45, bd + 0.04, { foot: 0, open: true }); b.paint(lighten(own, 0.7)); for (const y of [0.62, 0.8]) bit(b, 0, 0.03 + H * y, zf + 0.026, bw + 0.05, 0.05, 0.012);
  // Curved roof on wooden arches.
  const arc = (k: number): P2 => { const a = Math.PI * k; return [-Math.cos(a) * (bw / 2 + 0.1), Math.sin(a) * rise]; }, N = 14;
  b.paint(lighten(st.trim, 0.35)).surface([1, -1].map((s) => Array.from({ length: N + 1 }, (_, i) => { const [x, y] = arc(i / N); return [x, H + 0.03 + y, zc + s * (bd / 2 + 0.1)] as V3; })));
  for (const s of [-1, 1]) { b.paint(lighten(own, 0.85)).glow(0.25); for (let i = 0; i < N; i++) { const [x1, y1] = arc(i / N), [x2, y2] = arc((i + 1) / N), zz = zc + s * (bd / 2 + 0.02), y0 = H + 0.03, q: [V3, V3, V3, V3] = [[x1, y0, zz], [x2, y0, zz], [x2, y0 + y2, zz], [x1, y0 + y1, zz]]; if (s > 0) b.quad(...q); else b.quad(q[1], q[0], q[3], q[2]); } }
  b.paint(wood, "wood"); for (let k = 0; k <= 4; k++) { const zz = zc + (k / 4 - 0.5) * (bd + 0.16); for (let i = 0; i < N; i++) { const [x1, y1] = arc(i / N), [x2, y2] = arc((i + 1) / N); b.beam([x1, H + 0.05 + y1, zz], [x2, H + 0.05 + y2, zz], 0.045); } }
  disc(b.paint(GOLD).glow(0.35), 0, H + rise * 0.42, zf + 0.05, clamp(rise * 0.42, 0.1, 0.24), 0.04, 18); disc(b.paint(own), 0, H + rise * 0.42, zf + 0.07, clamp(rise * 0.3, 0.07, 0.17), 0.04, 18);
  // A small field to play on, and the cup on its stone.
  const fw = w * 0.36, fd = fore * 0.62, fx = -w * 0.27, fz = d / 2 - fore * 0.42; deck(b, fx, 0.04, fz, fw, fd, "#76b955", "plain"); for (const s of [-1, 1]) { deck(b, fx, 0.05, fz + s * (fd / 2 - 0.03), fw - 0.04, 0.016, "#fff", "plain"); deck(b, fx + s * (fw / 2 - 0.03), 0.05, fz, 0.016, fd - 0.04, "#fff", "plain"); b.paint("#fff"); for (const q of [-1, 1]) bit(b, fx + s * (fw / 2 - 0.03), 0.04, fz + q * 0.09, 0.018, 0.12, 0.018); bit(b, fx + s * (fw / 2 - 0.03), 0.15, fz, 0.018, 0.018, 0.2); } deck(b, fx, 0.05, fz, 0.016, fd - 0.04, "#fff", "plain");
  const cx = w * 0.24, cz = d / 2 - fore * 0.45, s = clamp(U * 0.26, 0.5, 0.9); b.paint(lighten(st.trim, 0.2), "stone").cyl(cx, 0.03, cz, s * 0.34, 0.12, { seg: 14 }).cyl(cx, 0.15, cz, s * 0.24, 0.12, { seg: 14 });
  b.paint(GOLD).glow(0.3).lathe(cx, 0.27, cz, [[0.17, 0], [0.15, 0.05], [0.045, 0.1], [0.04, 0.22], [0.12, 0.3], [0.22, 0.45], [0.25, 0.72], [0.235, 0.72], [0.1, 0.4]].map(([x, y]) => [x! * s, y! * s] as P2), 14);
  for (const k of [-1, 1]) b.tube(Array.from({ length: 8 }, (_, i) => { const a = -Math.PI / 2 + (i / 7) * Math.PI; return [cx + k * s * (0.21 + Math.cos(a) * 0.13), 0.27 + s * (0.52 + Math.sin(a) * 0.14), cz] as V3; }), 0.02 * s + 0.008, 5);
  hedge(b, c, cx, 0.03, d / 2 - 0.08, w * 0.34, 0.1, 0.1); for (const k of [-1, 1]) { flag(b, k * w * 0.46, 0.03, d / 2 - 0.1, 0.95, k > 0 ? own : darken(own, 0.15)); }
  topiary(b, c, w * 0.46, 0.03, zf + 0.16, 0.34); if (w > 2.6) tree(b, c, w * 0.04, d / 2 - 0.36, 0.6 + r.range(0, 0.1)); lights(b, [-w * 0.46, 0.82, d / 2 - 0.1], [w * 0.46, 0.82, d / 2 - 0.1], 9, 0.16);
};
