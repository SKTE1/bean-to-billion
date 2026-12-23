import { darken, lighten, mix } from "../mesh";
import { key } from "./emblems";
import { GOLD, IRON, OWN, around, bench, bike, bit, clamp, court, deck, disc, hedge, lamp, lights, lit, rand, shrub, sign, slab, table, topiary, tree } from "./kit";
import type { ModelFn } from "./types";

/** Market hall of brick and glass: striped awnings all around and tables set outside. */
export const dining: ModelFn = (b, c) => {
  const { w, d, style: st } = c, brick = mix("#cf8460", st.roofs[0]!, 0.15), pale = lighten(st.trim, 0.2), roof = "#5f9188", red = "#cb5440";
  const fore = clamp(d * 0.27, 0.48, 1.35), side = clamp(w * 0.05, 0.06, 0.26), bw = w - 2 * side - 0.06, bd = d - fore - 0.06, zf = d / 2 - fore, zc = zf - bd / 2, zb = zf - bd;
  const nw = clamp(bw * 0.46, 0.8, 2.3), aw = (bw - nw) / 2, Ha = 0.6, Hn = 1.02, rise = nw * 0.36, lean = 0.2, e = 0.07;
  court(b, c, mix(st.ground.plaza, "#ecd2ae", 0.4), [[0, d / 2 - 0.5], [-w * 0.32, d / 2 - 0.45], [w * 0.32, d / 2 - 0.45]]);
  // Aisles with leaning roofs.
  for (const s of [-1, 1]) {
    const xo = s * (bw / 2 + e), xi = (s * nw) / 2, y0 = Ha - 0.02, y1 = Ha + lean;
    b.paint(brick, "tall_arch").glow(0.04).box((s * (nw + aw)) / 2, 0.03, zc, aw, Ha - 0.03, bd, { floors: 1, bay: 0.46, open: true, foot: 0.12 });
    b.paint(roof, "metal"); if (s > 0) b.quad([xo, y0, zf + e], [xo, y0, zb], [xi, y1, zb], [xi, y1, zf + e], [0, 0, bd * 1.5, 1]); else b.quad([xo, y0, zb], [xo, y0, zf + e], [xi, y1, zf + e], [xi, y1, zb], [0, 0, bd * 1.5, 1]);
    b.paint(brick); if (s > 0) b.tri([xi, Ha - 0.02, zf], [bw / 2, Ha - 0.02, zf], [xi, y1, zf]); else b.tri([-bw / 2, Ha - 0.02, zf], [xi, Ha - 0.02, zf], [xi, y1, zf]);
    b.paint(pale).beam([xo, y0 + 0.01, zf + e], [xi, y1 + 0.01, zf + e], 0.045);
    b.paint(red, "stripes").awning((s * (nw + aw)) / 2, Ha - 0.1, zf, aw * 0.94, 0.36, 0.13);
    // High windows between the roofs light the hall.
    b.push().move(0, 0, zc).turn((s * Math.PI) / 2); lit(b, () => b.paint("#ffffff", "skylight").quad([-bd / 2, y1 - 0.02, nw / 2 + 0.012], [bd / 2, y1 - 0.02, nw / 2 + 0.012], [bd / 2, Hn, nw / 2 + 0.012], [-bd / 2, Hn, nw / 2 + 0.012], [0, 0.01, Math.min(9, Math.round(bd / 0.7)), 0.5]));
    const L = bd * 0.94; b.paint(red, "stripes").awning(0, Ha - 0.1, bw / 2, L, side + 0.16, 0.12); b.pop();
  }
  // Nave: brick front with a wide door, a round window with the sign, a glass lantern on the ridge.
  b.paint(brick, "brick").box(0, 0.03, zc, nw, Hn - 0.03, bd, { open: true, foot: 0.1 });
  b.paint(roof, "metal").gable(0, Hn, zc, nw, bd, rise, { axis: "z", over: 0.08, wall: brick });
  b.paint(pale); for (const s of [-1, 1]) b.beam([s * (nw / 2 + 0.1), Hn - 0.05, zf + 0.09], [0, Hn + rise + 0.03, zf + 0.09], 0.06);
  bit(b, 0, 0.03, zf + 0.004, nw * 0.8, 0.8, 0.03); lit(b, () => b.paint("#ffffff", "lobby").quad([-nw * 0.37, 0.05, zf + 0.022], [nw * 0.37, 0.05, zf + 0.022], [nw * 0.37, 0.79, zf + 0.022], [-nw * 0.37, 0.79, zf + 0.022], [0, 0.01, Math.max(2, Math.round(nw / 0.5)), 0.99]));
  b.paint(pale); for (const s of [-1, 1]) { b.paint(brick, "brick").box(s * (nw / 2 - 0.03), 0.03, zf + 0.02, 0.15, Hn + 0.12, 0.13, { foot: 0.1, skip: "b", top: { color: pale } }); b.paint(GOLD).glow(0.3).ball(s * (nw / 2 - 0.03), Hn + 0.2, zf + 0.02, 0.05, 6, 4); }
  const sy = Hn + rise * 0.28, sr = clamp(nw * 0.17, 0.15, 0.32); disc(b.paint(pale), 0, sy, zf - 0.02, sr * 1.18, 0.05, 18); disc(b.paint("#2f7f73").glow(0.25), 0, sy, zf + 0.02, sr, 0.03, 18);
  const q = sr * 0.72; lit(b, () => b.paint("#2f7f73", "emblems").glow(0.25).quad([-q, sy - q, zf + 0.056], [q, sy - q, zf + 0.056], [q, sy + q, zf + 0.056], [-q, sy + q, zf + 0.056], [0, 0, 0.5, 0.5]));
  lit(b, () => b.paint("#ffffff", "skylight").box(0, Hn + rise - 0.1, zc, nw * 0.26, 0.2, bd * 0.76, { floors: 0.5, bay: 0.6, open: true, foot: 0 })); b.paint(roof, "metal").gable(0, Hn + rise + 0.1, zc, nw * 0.26, bd * 0.76, nw * 0.09, { axis: "z", over: 0.04, wall: pale });
  // Crates with fruit under the awnings, then the tables.
  const r = rand(c); for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, x = s * (nw / 2 + 0.16 + Math.floor(i / 2) * 0.19); if (Math.abs(x) < bw / 2 - 0.08) b.paint("#b98555", "wood").box(x, 0.03, zf + 0.12, 0.16, 0.1 + (i % 3) * 0.025, 0.13, { foot: 0.1, skip: "b", top: { color: ["#f0913a", "#8fbf4f", "#d9493c", "#f3c14b"][(i + r.int(0, 3)) % 4]!, layer: "leaf" } }); }
  const n = Math.max(2, Math.floor(w / 0.58)), deep = fore > 1 ? 2 : 1;
  for (let k = 0; k < deep; k++) for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * (w - 0.24); if (Math.abs(x) < nw * 0.24) continue; table(b, x, d / 2 - 0.3 - k * 0.52, (i + k) % 2 ? red : "#e6a743"); }
  const post = 0.72; b.paint(IRON); for (const x of [-w / 2 + 0.06, w / 2 - 0.06]) bit(b, x, 0.03, d / 2 - 0.06, 0.028, post, 0.028);
  for (const s of [-1, 1]) lights(b, [s * (w / 2 - 0.06), post, d / 2 - 0.06], [s * nw * 0.4, Hn - 0.05, zf + 0.12], 6, 0.12);
  for (const s of [-1, 1]) topiary(b, c, s * nw * 0.48, 0.03, zf + 0.3, 0.34, "#c97a55");
};

/** White terraces full of plants, a golden key on top, and a model of a new quarter under an open glass roof. */
export const property: ModelFn = (b, c) => {
  const { w, d, style: st } = c, r = rand(c), U = Math.min(w, d), white = "#f8f2e6", n = U > 2.4 ? 6 : 5, F = 0.32, bloom = ["#e9788a", "#f3c14b", "#fff3e0"];
  const fore = clamp(d * 0.3, 0.5, 1.5), bw = w * 0.93, bd = d - fore - 0.05, zf = d / 2 - fore, zb = zf - bd, sx = bw * 0.066, sz = (bd * 0.62) / (n - 1);
  court(b, c, lighten(st.ground.paving, 0.22), [[-w * 0.2, d / 2 - 0.5], [w * 0.24, d / 2 - 0.5]]);
  for (let i = 0; i < n; i++) {
    const wi = bw - 2 * i * sx, di = bd - i * sz, y = 0.03 + i * F, z1 = zb + di, zc = zb + di / 2;
    if (!i) lit(b, () => b.paint(white, "lobby").box(0, y, zc, wi, F, di, { floors: 0.99, bay: 0.55, open: true, foot: 0 })); else b.paint(white, "planted").box(0, y, zc, wi, F, di, { floors: 1, bay: 0.5, open: true, foot: 0 });
    slab(b.paint(white).glow(0.03), 0, y + F - 0.035, zc, wi + 0.08, 0.045, di + 0.04);
    if (i === n - 1) break;
    // Every terrace: a wooden floor, a green edge, a few flowers.
    deck(b, 0, y + F + 0.013, z1 - sz / 2, wi - 0.04, sz, "#d3aa7b", "wood");
    hedge(b, c, 0, y + F + 0.008, z1 - 0.035, wi + 0.03, 0.09, 0.075); for (const s of [-1, 1]) hedge(b, c, s * (wi / 2 - 0.035), y + F + 0.008, zc - 0.04, 0.09, di - 0.12, 0.075);
    for (let k = 0; k < 3; k++) { const x = r.range(-0.44, 0.44) * wi; shrub(b, c, x, y + F + 0.03, z1 - 0.045, r.range(0.055, 0.09)); b.paint(bloom[(i + k) % 3]!).ball(x + 0.1, y + F + 0.09, z1 - 0.03, 0.028, 5, 3); }
  }
  const top = 0.03 + n * F, ti = bw - 2 * (n - 1) * sx, td = bd - (n - 1) * sz, tz = zb + td / 2;
  deck(b, 0, top + 0.012, tz, ti, td, st.ground.lawn, "grass"); for (const s of [-1, 1]) shrub(b, c, s * ti * 0.36, top, tz + td * 0.2, 0.11);
  b.paint(white).cyl(0, top, tz + td * 0.12, 0.26, 0.09, { r2: 0.22, seg: 14 }); key(b, 0, top + 0.09, tz + td * 0.12, clamp(U * 0.24, 0.62, 0.95));
  tree(b, c, -bw * 0.3, zf - sz * 0.55, 0.42, 0.03 + F); tree(b, c, bw * 0.24, zf - sz * 1.55, 0.42, 0.03 + 2 * F);
  // The next quarter, small enough to walk around.
  const mw = clamp(w * 0.36, 0.62, 1.5), md = clamp(fore * 0.52, 0.28, 0.75), mx = w / 2 - mw / 2 - 0.16, mz = d / 2 - md / 2 - 0.13, y = 0.17;
  b.paint("#a8744a", "wood").box(mx, 0.03, mz, mw, 0.13, md, { foot: 0.15, skip: "b" }); deck(b, mx, y - 0.006, mz, mw - 0.05, md - 0.05, st.ground.lawn, "plain"); deck(b, mx, y - 0.002, mz, mw - 0.05, 0.05, "#d8d3c8", "plain"); deck(b, mx - mw * 0.1, y - 0.001, mz, 0.05, md - 0.05, "#d8d3c8", "plain");
  const roofs = [st.roofs[0]!, "#f3e7cf", "#6ba6a0", "#e8b15a"], cols = Math.max(3, Math.round(mw / 0.24));
  for (let i = 0; i < cols; i++) for (const s of [-1, 1]) { const x = mx + ((i + 0.5) / cols - 0.5) * (mw - 0.12), z = mz + s * md * 0.25, h = r.range(0.05, 0.12) + (i === cols - 2 && s < 0 ? 0.12 : 0); b.paint("#fbf6ec").glow(0.35).box(x, y, z, 0.1, h, md * 0.24, { foot: 0, skip: "b", top: { color: roofs[(i * 2 + (s > 0 ? 1 : 0)) % 4]! } }); }
  b.paint("#fbf8f0").glow(0.12); const hy = 0.62, X = mw / 2 + 0.05, Z = md / 2 + 0.04;
  for (const sx2 of [-1, 1]) for (const sz2 of [-1, 1]) bit(b, mx + sx2 * X, 0.03, mz + sz2 * Z, 0.028, hy - 0.03, 0.028);
  for (const s of [-1, 1]) bit(b, mx, hy, mz + s * Z, 2 * X + 0.03, 0.03, 0.03); for (let i = 0; i <= 5; i++) bit(b, mx + (i / 5 - 0.5) * 2 * X, hy + 0.004, mz, 0.018, 0.022, 2 * Z);
  lamp(b, mx - X - 0.12, 0.03, d / 2 - 0.12, 0.34); if (w > 2.9) { bench(b, -w * 0.12, d / 2 - 0.16); tree(b, c, -w / 2 + 0.36, d / 2 - 0.36, 0.78); }
  sign(b, "key", -w * 0.02, 0.23, zf + 0.06, 0.2, OWN); topiary(b, c, -w * 0.3, 0.03, zf + 0.14, 0.32, darken(white, 0.1));
  if (fore > 1 && w > 3.2) { bike(b, -w / 2 + 0.86, d / 2 - 0.6, OWN); around(b, 0.01, 0.01, () => {}); }
};
