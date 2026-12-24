import { darken, lighten, mix, type P2 } from "../mesh";
import { bull, scales } from "./emblems";
import { GOLD, IRON, LAMP, around, bench, bit, clamp, column, court, deck, disc, dome, flag, hedge, lamp, lit, rand, shrub, slab, steps, topiary, tree, vault } from "./kit";
import type { ModelFn } from "./types";

/** Temple front, coin in the pediment, copper-green dome. */
export const bank: ModelFn = (b, c) => {
  const { w, d, style: st } = c, U = Math.min(w, d), stone = mix(st.trim, "#ecd4a4", 0.45), pale = lighten(stone, 0.4), green = "#79b5a0";
  const fore = clamp(d * 0.28, 0.44, 1.2), bd = d - fore - 0.06, bw = w * 0.95, zf = d / 2 - fore, zc = zf - bd / 2;
  const P = 0.18, H = clamp(0.7 + U * 0.1, 0.84, 1.12), top = P + H, pw = clamp(bw * 0.62, 1.05, 2.6), out = clamp(fore * 0.42, 0.18, 0.46), n = pw > 1.7 ? 6 : 4, side = w / 2 - pw / 2;
  court(b, c, lighten(st.ground.plaza, 0.2), [[0, d / 2 - 0.4], [-w / 2 + 0.6, d / 2 - 0.5], [w / 2 - 0.6, d / 2 - 0.5]]);
  b.paint(stone, "stone").box(0, 0.03, zc, bw, P - 0.03, bd, { foot: 0.12, top: { color: pale, layer: "paving" } });
  b.push().move(0, 0, zc);
  b.paint(stone, "tall_arch").glow(0.07).box(0, P, 0, bw - 0.16, H, bd - 0.16, { floors: 1, bay: 0.46, open: true, foot: 0.12 });
  // Corner piers and pilasters give the long walls a rhythm of light and shade.
  around(b, bw - 0.16, bd - 0.16, (len, z) => { const m = Math.max(1, Math.round(len / 0.92)); b.paint(pale).glow(0.05); for (let i = 0; i <= m; i++) bit(b, (i / m - 0.5) * (len - 0.09), P, z + 0.012, i % m ? 0.075 : 0.13, H, 0.055); });
  slab(b.paint(pale).glow(0.05), 0, top - 0.03, 0, bw, 0.09, bd);
  b.paint(pale).parapet(0, top + 0.06, 0, bw - 0.1, bd - 0.1, 0.1, 0.06); deck(b, 0, top + 0.065, 0, bw - 0.1, bd - 0.1, st.flats[0]!, "gravel");
  b.pop();
  // Portico: a lit wall and a bronze door behind the columns.
  b.paint(stone, "stone").box(0, 0.03, zf + out / 2, pw + 0.18, P - 0.03, out, { foot: 0.1, skip: "b", top: { color: pale, layer: "paving" } });
  const wall = zf - 0.07;
  b.paint(mix(pale, "#ffcd85", 0.4)).glow(0.3).quad([-pw / 2, P, wall], [pw / 2, P, wall], [pw / 2, top - 0.03, wall], [-pw / 2, top - 0.03, wall]);
  bit(b.paint(pale), 0, P, wall + 0.01, 0.36, H * 0.76, 0.03); bit(b.paint("#8a5a36").glow(0.12), 0, P, wall + 0.02, 0.26, H * 0.68, 0.03);
  b.paint(GOLD).glow(0.5); for (const s of [-1, 1]) { bit(b, s * 0.02, P + H * 0.26, wall + 0.04, 0.014, 0.1, 0.012); disc(b, s * 0.065, P + H * 0.5, wall + 0.034, 0.03, 0.008, 8); }
  const r = clamp((pw / n) * 0.17, 0.045, 0.075);
  b.paint(pale).glow(0.06); for (let i = 0; i < n; i++) column(b, (i / (n - 1) - 0.5) * (pw - 0.06), P, zf + out - r * 1.7, H - 0.05, r);
  const pz = zf + out + 0.03, py = top + 0.09, ph = pw * 0.21, deep = out + bd * 0.32;
  slab(b.paint(pale).glow(0.05), 0, top - 0.06, pz - (out + 0.12) / 2, pw + 0.14, 0.15, out + 0.12);
  b.paint(green, "metal").gable(0, py, pz - 0.02 - deep / 2, pw + 0.06, deep, ph, { axis: "z", over: 0.05, wall: stone });
  b.paint(pale).glow(0.06); for (const s of [-1, 1]) b.beam([(s * (pw + 0.16)) / 2, py + 0.01, pz + 0.02], [0, py + ph + 0.035, pz + 0.02], 0.06);
  disc(b.paint(GOLD).glow(0.7), 0, py + ph * 0.42, pz - 0.02, ph * 0.33, 0.05, 16); disc(b.paint(darken(GOLD, 0.18)).glow(0.4), 0, py + ph * 0.42, pz + 0.02, ph * 0.24, 0.015, 16); disc(b.paint(lighten(GOLD, 0.45)).glow(0.8), 0, py + ph * 0.42, pz + 0.03, ph * 0.12, 0.012, 8);
  // Attic, drum and dome.
  const R = clamp(U * 0.25, 0.38, 0.86), y = top + 0.06;
  b.paint(stone).box(0, y, zc, Math.min(bw * 0.8, R * 2.7), 0.2, Math.min(bd * 0.8, R * 2.7), { foot: 0.1, top: { color: pale } });
  b.paint(pale).cyl(0, y + 0.2, zc, R * 1.12, 0.05, { seg: 18 });
  b.paint(stone, "tall_arch").glow(0.1).cyl(0, y + 0.25, zc, R, R * 0.55, { seg: 18, floors: 1, bays: Math.round(R * 17), cap: false });
  b.paint(pale).glow(0.08).cyl(0, y + 0.25 + R * 0.55, zc, R * 1.09, 0.06, { seg: 18 });
  dome(b, 0, y + 0.31 + R * 0.55, zc, R, green, 18);
  steps(b.paint(pale), 0, zf + out, pw + 0.1, 4, (P - 0.03) / 4, clamp((fore - out - 0.06) / 4, 0.03, 0.095));
  // Forecourt.
  for (const s of [-1, 1]) {
    b.paint(stone, "stone").box(s * (pw / 2 + 0.17), 0.03, zf + out * 0.8, 0.17, P + 0.05, out * 1.5, { foot: 0.1, skip: "b", top: { color: pale } }); lamp(b, s * (pw / 2 + 0.17), P + 0.08, zf + out * 1.25, 0.24);
    if (side > 0.62) { hedge(b, c, s * (w / 2 - (side - 0.3) / 2 - 0.04), 0.03, zf + 0.1, side - 0.42, 0.13); tree(b, c, s * (w / 2 - 0.36), d / 2 - 0.34, 0.8); if (fore > 0.85) bench(b, s * (w / 2 - 0.85), d / 2 - 0.3); }
    else topiary(b, c, s * (w / 2 - 0.16), 0.03, d / 2 - 0.16, 0.34);
  }
};

/** Court house: steps, square pillars, golden scales, and a round drum with a lantern. */
export const law: ModelFn = (b, c) => {
  const { w, d, style: st } = c, r = rand(c), wall = mix(r.pick(st.looks.old_town.walls), "#f0c896", 0.5), pale = lighten(st.trim, 0.25), roof = st.roofs[0]!, slate = "#8ba6b8";
  const fore = clamp(d * 0.26, 0.42, 1.1), bd = d - fore - 0.06, bw = w * 0.95, zf = d / 2 - fore, zc = zf - bd / 2;
  const P = 0.2, cw = clamp(bw * 0.44, 0.92, 2), ww = (bw - cw) / 2, Hw = clamp(bd * 0.12 + 0.5, 0.72, 0.95), H = Hw + 0.24, top = P + H, out = clamp(fore * 0.4, 0.17, 0.4), wd = bd - 0.26;
  court(b, c, lighten(st.ground.plaza, 0.12), [[0, d / 2 - 0.4]]);
  b.paint(pale, "stone").box(0, 0.03, zc, bw, P - 0.03, bd, { foot: 0.12, top: { color: pale, layer: "paving" } });
  // Two wings under the roofs of the town.
  for (const s of [-1, 1]) {
    b.push().move((s * (cw + ww)) / 2, 0, zc);
    b.paint(wall, "tall_arch").glow(0.05).box(0, P, 0, ww - 0.04, Hw, wd, { floors: 1, bay: 0.42, open: true, foot: 0.1 });
    b.paint(pale); for (const k of [-1, 1]) bit(b, k * (ww / 2 - 0.05), P, wd / 2 + 0.01, 0.09, Hw, 0.05); for (const k of [-1, 0, 1]) b.box(s * (ww / 2 - 0.02), P, k * (wd / 2 - 0.05), 0.05, Hw, 0.09, { foot: 0 });
    slab(b.paint(pale), 0, P + Hw - 0.02, 0, ww + 0.05, 0.07, wd + 0.1);
    b.paint(roof, st.roofLayer).hip(0, P + Hw + 0.05, 0, ww, wd, Math.min(ww, wd) * 0.34, { over: 0.06 });
    b.pop();
  }
  b.paint(pale, "tall_arch").glow(0.07).box(0, P, zc, cw, H, bd - 0.04, { floors: 1, bay: 0.4, open: true, foot: 0.08 });
  // Portico.
  const pw = cw * 0.96, pz = zf + out, wz = zf - 0.015, n = cw > 1.45 ? 6 : 4;
  b.paint(pale, "stone").box(0, 0.03, zf + out / 2, pw + 0.16, P - 0.03, out, { foot: 0.1, skip: "b", top: { color: pale, layer: "paving" } });
  b.paint(mix(wall, "#ffd08a", 0.4)).glow(0.32).quad([-pw / 2, P, wz], [pw / 2, P, wz], [pw / 2, top - 0.1, wz], [-pw / 2, top - 0.1, wz]);
  bit(b.paint("#7d4c30").glow(0.1), 0, P, wz + 0.01, 0.28, H * 0.62, 0.03); bit(b.paint(GOLD).glow(0.5), 0, P + H * 0.28, wz + 0.03, 0.012, 0.12, 0.012);
  b.paint(pale).glow(0.06); for (let i = 0; i < n; i++) { const x = (i / (n - 1) - 0.5) * (pw - 0.08); bit(b, x, P, pz - 0.08, 0.1, H - 0.08, 0.1); bit(b, x, P, pz - 0.08, 0.14, 0.05, 0.14); }
  slab(b.paint(pale).glow(0.05), 0, top - 0.08, pz - (out + 0.1) / 2 + 0.03, pw + 0.14, 0.13, out + 0.1);
  slab(b, 0, top - 0.02, zc, cw + 0.09, 0.07, bd + 0.04);
  b.paint(wall).box(0, top + 0.05, pz - out / 2 - 0.02, pw * 0.72, 0.15, out * 0.9, { foot: 0, skip: "b", top: { color: pale } }); bit(b.paint(pale), 0, top + 0.2, pz - out / 2 - 0.02, pw * 0.78, 0.035, out);
  scales(b, 0, top + 0.235, pz - out / 2, clamp(cw * 0.42, 0.44, 0.7));
  // Drum with a ring of columns around a lit room, low dome and lantern.
  const R = clamp(Math.min(cw * 0.46, bd * 0.3), 0.38, 0.8), y = top + 0.05, zd = zc - bd * 0.06, h = R * 0.62;
  deck(b, 0, y + 0.002, zc, cw, bd - 0.05, st.flats[0]!, "gravel");
  b.paint(pale).cyl(0, y, zd, R * 1.12, 0.16, { seg: 18 }).cyl(0, y + 0.16, zd, R * 0.8, h, { seg: 16, cap: false });
  lit(b, () => b.paint("#ffffff", "win_arch").cyl(0, y + 0.17, zd, R * 0.81, h - 0.02, { seg: 18, floors: 1, bays: 9, cap: false }));
  b.paint(pale).glow(0.08); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + 0.13; b.cyl(Math.cos(a) * R * 0.98, y + 0.16, zd + Math.sin(a) * R * 0.98, 0.032, h, { seg: 5, cap: false }); }
  b.paint(pale).glow(0.05).cyl(0, y + 0.16 + h, zd, R * 1.1, 0.07, { seg: 18 });
  b.paint(slate, "metal").glow(0.06).lathe(0, y + 0.23 + h, zd, [[R * 1.02, 0], [R * 0.86, R * 0.24], [R * 0.5, R * 0.44], [R * 0.24, R * 0.5]], 18, 3, 1);
  const yl = y + 0.23 + h + R * 0.48;
  b.paint(LAMP).glow(1).cyl(0, yl, zd, R * 0.2, R * 0.34, { seg: 8, cap: false }); b.paint(pale).cyl(0, yl, zd, R * 0.26, 0.03, { seg: 8 }); b.paint(slate).cyl(0, yl + R * 0.34, zd, R * 0.28, R * 0.26, { r2: 0.008, seg: 8 }); b.paint(GOLD).glow(0.5).cyl(0, yl + R * 0.56, zd, 0.018, 0.16, { r2: 0.004, seg: 4 });
  steps(b.paint(pale), 0, pz, pw + 0.06, 4, (P - 0.03) / 4, clamp((fore - out - 0.06) / 4, 0.03, 0.09));
  // Lawns and clipped trees on both sides of the steps.
  const gw = w / 2 - pw / 2 - 0.16;
  for (const s of [-1, 1]) {
    lamp(b, s * (pw / 2 + 0.1), 0.03, pz + 0.1, 0.42);
    if (gw > 0.4) { const x = s * (w / 2 - gw / 2 - 0.05), gd = fore - 0.16; deck(b, x, 0.042, zf + fore / 2 + 0.02, gw - 0.05, gd, st.ground.lawn, "grass"); hedge(b, c, x, 0.04, d / 2 - 0.1, gw - 0.05, 0.09, 0.1); if (gw > 0.75 && fore > 0.7) tree(b, c, s * (w / 2 - 0.38), zf + fore * 0.48, 0.72); else topiary(b, c, x, 0.04, zf + fore * 0.45, 0.36); if (gw > 1.1) bench(b, s * (pw / 2 + 0.5), d / 2 - 0.28); }
  }
};

/** Long colonnade, band of moving prices, glass hall behind it, golden bull in front. */
export const exchange: ModelFn = (b, c) => {
  const { w, d, style: st } = c, stone = mix(st.trim, "#e6d9bf", 0.5), pale = lighten(stone, 0.4), blue = "#2f4a78";
  const fore = clamp(d * 0.22, 0.42, 1), bd = d - fore - 0.06, bw = w * 0.95, zf = d / 2 - fore, zc = zf - bd / 2, P = 0.12, H = 0.8, E = 0.27, top = P + H, loggia = clamp(bd * 0.14, 0.2, 0.36), end = clamp(bw * 0.1, 0.24, 0.42);
  court(b, c, lighten(st.ground.plaza, 0.1), [[0, d / 2 - 0.45], [w / 2 - 0.7, d / 2 - 0.5]]);
  b.paint(stone, "stone").box(0, 0.03, zc, bw, P - 0.03, bd, { foot: 0.1, top: { color: pale, layer: "paving" } });
  b.paint(stone, "tall_arch").glow(0.06).box(0, P, zc - loggia / 2, bw - 0.1, H, bd - loggia, { floors: 1, bay: 0.44, open: true, foot: 0.1 });
  // The hall shines through behind the columns.
  const inner = bw - 2 * end, bays = Math.max(2, Math.round(inner / 0.55)), wz = zf - loggia + 0.01;
  lit(b, () => b.paint("#ffffff", "lobby").quad([-inner / 2, P, wz], [inner / 2, P, wz], [inner / 2, top, wz], [-inner / 2, top, wz], [0, 0.01, Math.min(9, bays), 0.99]));
  for (const s of [-1, 1]) { b.paint(stone, "stone").glow(0.05).box((s * (bw - end)) / 2, P, zf - loggia / 2 - 0.02, end, H, loggia, { open: true, foot: 0.08 }); bit(b.paint("#ffffff", "tall_arch"), (s * (bw - end)) / 2, P + 0.06, zf - 0.018, end * 0.72, H * 0.8, 0.012); }
  const n = clamp(Math.round(inner / 0.34), 4, 14);
  b.paint(pale).glow(0.07); for (let i = 0; i < n; i++) column(b, (i / (n - 1) - 0.5) * (inner - 0.16), P, zf - 0.09, H, 0.055);
  // Entablature with the ticker: little lit marks, up is green and down is red.
  slab(b.paint(stone).glow(0.04), 0, top, zc, bw + 0.02, E, bd + 0.02); slab(b.paint(pale), 0, top + E, zc, bw + 0.1, 0.05, bd + 0.1);
  b.push().move(0, 0, zc);
  const r = rand(c);
  around(b, bw + 0.02, bd + 0.02, (len, z) => {
    bit(b.paint("#1f2a44").glow(0.05), 0, top + 0.07, z + 0.006, len - 0.02, 0.14, 0.02);
    for (let i = 0, m = Math.floor((len - 0.1) / 0.15); i < m; i++) {
      const x = (i + 0.5 - m / 2) * 0.15, up = r.chance(0.62), y = top + 0.115, q = z + 0.019;
      b.paint(up ? "#46dba6" : "#ff7a63").glow(1);
      if (i % 3 === 1) { if (up) b.tri([x - 0.03, y, q], [x + 0.03, y, q], [x, y + 0.055, q]); else b.tri([x - 0.03, y + 0.055, q], [x, y, q], [x + 0.03, y + 0.055, q]); }
      else b.paint(i % 3 ? "#ffd27a" : "#e9f2ff").glow(0.9).quad([x - 0.05, y + 0.012, q], [x + r.range(0, 0.05), y + 0.012, q], [x + 0.045, y + 0.045, q], [x - 0.05, y + 0.045, q]);
    }
  });
  const y = top + E + 0.05, across = bd < bw * 0.62, hw = across ? bd * 0.74 : clamp(bw * 0.62, 1, 3.4), len = across ? bw * 0.84 : bd - 0.16, hh = clamp(hw * 0.4, 0.42, 1.15);
  deck(b, 0, y + 0.002, 0, bw, bd, st.flats[0]!, "gravel");
  if (across) b.turn(Math.PI / 2);
  b.paint(pale).box(0, y, 0, hw + 0.12, 0.12, len + 0.06, { foot: 0 }); b.push().move(0, y + 0.12, 0); vault(b, hw, len, hh, { seg: 10, back: across, rib: pale }); b.pop();
  if (across) b.turn(-Math.PI / 2);
  b.pop();
  // Flags on the corner blocks.
  for (const s of [-1, 1]) { b.paint(pale).box((s * (bw - end)) / 2, y, zf - end / 2, end, 0.14, end, { foot: 0 }); flag(b, (s * (bw - end)) / 2 - 0.1, y + 0.14, zf - end / 2, 0.72, s < 0 ? blue : "#c8953a", { plain: true, s: 1.1 }); }
  steps(b.paint(pale), 0, zf, bw * 0.9, 2, 0.045, 0.08);
  const roomy = fore > 0.55;
  if (roomy) bull(b, w * 0.24, d / 2 - (fore - 0.16) / 2, stone, clamp(fore * 1.05, 0.62, 1));
  for (const x of w > 3 ? [-0.42, -0.26, 0.42] : [-0.4]) { if (roomy) { b.paint(pale).box(x * w, 0.03, d / 2 - 0.26, 0.34, 0.1, 0.34, { foot: 0.1, skip: "b", top: { color: st.ground.lawn, layer: "grass" } }); tree(b, c, x * w, d / 2 - 0.26, 0.66, 0.12); } else topiary(b, c, x * w, 0.03, d / 2 - 0.14); }
  if (roomy && w > 3) { bench(b, -w * 0.34, d / 2 - 0.2); lamp(b, 0.02 * w, 0.03, d / 2 - 0.12); lamp(b, -0.17 * w, 0.03, d / 2 - 0.12); }
};

/** Outline of a block with cut corners, `e` larger on every side. */
export const octagon = (t: number, cut: number, e = 0): P2[] => { const h = t / 2 + e, k = cut + e * 0.6; return [[-h + k, h], [h - k, h], [h, h - k], [h, -h + k], [h - k, -h], [-h + k, -h], [-h, -h + k], [-h, h - k]]; };
export const greenery = { shrub, IRON };
