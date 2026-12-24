import type { Rand } from "@b2b/plan";
import { FLOOR, flatRoof, parasol } from "../buildings";
import { car, prop } from "../props";
import { darken, lighten, mix, type MeshBuilder } from "../mesh";
import { stars } from "./emblems";
import { GOLD, IRON, LAMP, OWN, WATER, around, bike, bit, clamp, court, deck, dome, flag, garden, hedge, lamp, lights, lit, rand, shrub, slab, steps, table, topiary, tree } from "./kit";
import type { ModelCtx, ModelFn } from "./types";

/** Swimming pool with sunbeds, on a roof or in a garden. */
function pool(b: MeshBuilder, x: number, y: number, z: number, w: number, d: number, color: string): void {
  bit(b.paint("#fbf6ea"), x, y, z, w + 0.12, 0.035, d + 0.12);
  b.paint(WATER).glow(0.4).quad([x - w / 2, y + 0.038, z + d / 2], [x + w / 2, y + 0.038, z + d / 2], [x + w / 2, y + 0.038, z - d / 2], [x - w / 2, y + 0.038, z - d / 2]);
  b.paint("#c4eef3").glow(0.4); for (const [i, k] of [[-0.2, 0.2], [0.18, -0.12], [0.02, 0.3]] as const) b.quad([x + i * w - 0.07, y + 0.04, z + k * d + 0.008], [x + i * w + 0.07, y + 0.04, z + k * d + 0.008], [x + i * w + 0.07, y + 0.04, z + k * d - 0.008], [x + i * w - 0.07, y + 0.04, z + k * d - 0.008]);
  const n = clamp(Math.floor(w / 0.24), 1, 5);
  for (let i = 0; i < n; i++) { const q = x + ((i + 0.5) / n - 0.5) * w; bit(b.paint(i % 2 ? "#fffaf0" : lighten(color, 0.55)), q, y + 0.03, z - d / 2 - 0.17, 0.075, 0.025, 0.17); bit(b, q, y + 0.05, z - d / 2 - 0.24, 0.075, 0.05, 0.03); }
  if (n > 1) parasol(b, x - w * 0.24, y, z - d / 2 - 0.2, 0.15, color);
}

/** Grand hotel: domes on the corners, red awnings, a carpet up to the door. `n` = stars on the sign. */
export function palace(b: MeshBuilder, c: ModelCtx, floors: number, n: number, garden5 = false): void {
  const { w, d, style: st } = c, r = rand(c), cream = mix(r.pick(["#fbe9c6", "#f9dfc4", "#f7ecd6"]), st.trim, 0.25), pale = lighten(cream, 0.5), red = "#c2443b", slate = mix("#7f97a8", st.roofs[0]!, 0.1);
  const fore = clamp(d * 0.28, 0.46, 1.4), bw = w * 0.93, bd = d - fore - 0.08, zf = d / 2 - fore, zc = zf - bd / 2, G = 0.46, up = Math.max(1, floors - 1);
  // Tall hotels rise in two steps, so that the front stays friendly.
  const low = up > 8 ? 4 : up, H = G + low * FLOOR, rest = up - low;
  court(b, c, lighten(st.ground.plaza, 0.16), [[0, d / 2 - 0.4], [-w / 2 + 0.7, d / 2 - 0.5], [w / 2 - 0.7, d / 2 - 0.5]]);
  b.push().move(0, 0, zc);
  lit(b, () => b.paint(pale, "lobby").box(0, 0.03, 0, bw, G - 0.03, bd, { floors: 0.99, bay: 0.56, open: true, foot: 0 }));
  b.paint(pale); around(b, bw, bd, (len, z) => { const m = Math.max(2, Math.round(len / 0.56)); for (let i = 0; i <= m; i++) bit(b, (i / m - 0.5) * (len - 0.06), 0.03, z + 0.008, 0.08, G - 0.03, 0.04); });
  b.paint(cream, "suite").glow(0.05).box(0, G, 0, bw, low * FLOOR, bd, { floors: low, bay: 0.42, open: true, foot: 0 });
  slab(b.paint(pale).glow(0.05), 0, G - 0.02, 0, bw + 0.12, 0.05, bd + 0.12); slab(b, 0, H - 0.02, 0, bw + 0.12, 0.07, bd + 0.12);
  around(b, bw, bd, (len, z, side) => { const m = Math.max(2, Math.round(len / 0.56)); b.paint(red, "stripes"); for (let i = 0; i < m; i++) { const x = ((i + 0.5) / m - 0.5) * len; if (side || Math.abs(x) > 0.5) b.awning(x, G - 0.05, z + 0.03, (len / m) * 0.82, 0.17, 0.1); } });
  let y = H + 0.05, tw = bw, td = bd, tz = 0;
  if (rest) {
    deck(b, 0, y + 0.002, 0, bw, bd, st.ground.paving); hedge(b, c, 0, y, bd / 2 - 0.08, bw * 0.96, 0.1, 0.1);
    tw = bw * 0.74; td = bd * 0.7; tz = -bd * 0.1;
    b.paint(cream, "suite").glow(0.05).box(0, y, tz, tw, rest * FLOOR, td, { floors: rest, bay: 0.42, open: true, foot: 0 }); y += rest * FLOOR; slab(b.paint(pale).glow(0.05), 0, y - 0.02, tz, tw + 0.12, 0.07, td + 0.12); y += 0.05;
  }
  // Mansard with dormers, then a flat top with flags.
  const mh = 0.4, k = 1 - 0.3 / Math.min(tw, td); b.paint(slate, "slate").box(0, y, tz, tw, mh, td, { taper: k, foot: 0, top: { color: st.flats[0]!, layer: "gravel" } });
  b.push().move(0, y, tz);
  around(b, tw, td, (len, z) => { const m = Math.max(1, Math.round((len - 0.9) / 0.5)); for (let i = 0; i < m; i++) { const x = ((i + 0.5) / m - 0.5) * (len - 0.8); bit(b.paint(pale), x, 0.05, z - 0.09, 0.2, 0.22, 0.14); b.paint("#ffd89a").glow(0.55).quad([x - 0.06, 0.08, z - 0.017], [x + 0.06, 0.08, z - 0.017], [x + 0.06, 0.23, z - 0.017], [x - 0.06, 0.23, z - 0.017]); } });
  const q = clamp(Math.min(tw, td) * 0.14, 0.2, 0.36);
  for (const sx of [-1, 1]) for (const sz of tw > 2.2 ? [1, -1] : [1]) { const x = sx * (tw / 2 - q * 0.8), z = sz * (td / 2 - q * 0.8); b.paint(cream, "win_arch").glow(0.08).cyl(x, -0.02, z, q, 0.34, { seg: 12, floors: 1, bays: 7, cap: false }); b.paint(pale).cyl(x, 0.32, z, q * 1.12, 0.05, { seg: 12 }); dome(b, x, 0.37, z, q, slate, 12); }
  flag(b, 0, mh, td / 2 - 0.3, 0.62, red, { plain: true, s: 1.1 }); if (tw > 2.6) for (const s of [-1, 1]) flag(b, s * tw * 0.2, mh, td / 2 - 0.3, 0.46, "#e0ab4a", { plain: true });
  b.pop(); b.pop();
  // Entrance: canopy on golden posts, stars, red carpet.
  const reach = Math.min(0.44, fore * 0.6), cw = 0.86;
  slab(b.paint(red).glow(0.12), 0, G - 0.06, zf + reach / 2, cw, 0.09, reach); slab(b.paint(GOLD).glow(0.35), 0, G - 0.075, zf + reach / 2, cw + 0.03, 0.022, reach + 0.03);
  b.paint(GOLD).glow(0.35); for (const s of [-1, 1]) bit(b, s * (cw / 2 - 0.04), 0.03, zf + reach - 0.04, 0.03, G - 0.1, 0.03);
  bit(b.paint(darken(red, 0.2)).glow(0.12), 0, G + 0.03, zf + reach - 0.03, 0.18 * n + 0.1, 0.17, 0.03); stars(b, n, 0, G + 0.115, zf + reach - 0.01, 0.07);
  steps(b.paint(pale), 0, zf, 0.66, 2, 0.03, 0.07);
  deck(b, 0, 0.041, (zf + 0.14 + d / 2 - 0.05) / 2, 0.36, d / 2 - 0.05 - zf - 0.14, red, "plain"); b.paint(GOLD).glow(0.2); for (const s of [-1, 1]) deck(b, s * 0.17, 0.044, (zf + 0.14 + d / 2 - 0.05) / 2, 0.02, d / 2 - 0.05 - zf - 0.14, GOLD, "plain");
  for (const s of [-1, 1]) { topiary(b, c, s * 0.34, 0.03, zf + reach + 0.08, 0.38); if (fore > 0.8) lamp(b, s * 0.34, 0.03, d / 2 - 0.12, 0.34); }
  const gx = w * 0.3;
  if (fore > 0.72 && w > 2.5) {
    const s5 = clamp(Math.min(fore * 0.62, w * 0.17), 0.42, 0.72);
    if (garden5) { deck(b, gx, 0.034, d / 2 - fore / 2, w * 0.34, fore - 0.12, "#e6d3b0", "wood"); pool(b, gx, 0.035, d / 2 - fore * 0.34, w * 0.26, fore * 0.36, red); }
    else prop(b, { kind: "fountain", x: gx, z: d / 2 - fore * 0.46, rot: 0, s: s5, seed: 0.3 }, st, 0.03);
    b.push().move(-gx, 0.03, d / 2 - 0.27).turn(Math.PI / 2); car(b, "#39404c"); b.pop();
    hedge(b, c, -gx, 0.03, zf + 0.12, w * 0.3, 0.12); tree(b, c, -w / 2 + 0.3, d / 2 - fore * 0.52, 0.6);
  }
}

/** Friendly pension: a house of this town with a garden, a bench and bikes at the door. */
function pension(b: MeshBuilder, c: ModelCtx, r: Rand, floors: number, n: number): void {
  const { w, d, style: st } = c, look = st.looks.residential, wall = r.pick(look.walls), roof = r.pick(st.roofs), accent = r.pick(st.accents), bw = clamp(w * 0.68, 0.9, 2.3), bd = clamp(d * 0.52, 0.8, 1.9), x = -w / 2 + bw / 2 + 0.12, z = -d / 2 + bd / 2 + 0.1, zf = z + bd / 2, G = 0.36, H = G + (floors - 1) * FLOOR;
  court(b, c, st.ground.lawn, [], "grass"); deck(b, x, 0.036, (zf + d / 2) / 2, 0.42, d / 2 - zf, st.ground.paving); deck(b, x + bw / 2 - 0.1, 0.038, zf + 0.42, w - bw * 0.7, 0.7, lighten(st.ground.paving, 0.15));
  b.push().move(x, 0.03, z);
  b.paint(darken(wall, 0.05), "doors").box(0, 0, 0, bw, G, bd, { floors: 1, bay: 0.52, open: true, foot: 0.1 }); if (floors > 1) b.paint(wall, r.pick(look.windows)).box(0, G, 0, bw, H - G, bd, { floors: floors - 1, bay: 0.42, open: true, foot: 0 });
  slab(b.paint(st.trim), 0, H - 0.02, 0, bw + 0.1, 0.05, bd + 0.1); b.paint(roof, st.roofLayer).hip(0, H + 0.03, 0, bw, bd, Math.min(bw, bd) * 0.36, { over: 0.1 });
  b.paint(lighten(wall, 0.3)).box(bw * 0.24, H + 0.1, -bd * 0.12, 0.13, Math.min(bw, bd) * 0.36, 0.13, { foot: 0 }); b.paint(accent, "stripes").awning(0, G - 0.04, bd / 2, bw * 0.92, 0.26, 0.11);
  if (floors > 1) around(b, bw, bd, (len, q) => { for (let i = 0; i < 3; i++) { b.paint("#b98555").box((i - 1) * len * 0.3, G + 0.02, q + 0.03, 0.2, 0.05, 0.06, { foot: 0, skip: "b", top: { color: ["#e9788a", "#f3c14b", "#fff3e0"][i]!, layer: "leaf" } }); } });
  b.pop();
  // Sign on two posts, tables in the garden, hedge along the street.
  const sx = w / 2 - 0.42, sz = d / 2 - 0.2; b.paint("#8a6446"); for (const s of [-1, 1]) bit(b, sx + s * 0.24, 0.03, sz, 0.03, 0.42, 0.03); bit(b.paint(accent).glow(0.2), sx, 0.24, sz + 0.01, 0.56, 0.2, 0.03); stars(b, n, sx, 0.34, sz + 0.03, 0.065);
  table(b, x + bw / 2 - 0.05, zf + 0.42, accent); if (w > 2) table(b, w / 2 - 0.36, zf + 0.3, accent); hedge(b, c, -w / 2 + (w * 0.24) / 2 + 0.02, 0.03, d / 2 - 0.08, w * 0.24, 0.1); tree(b, c, w / 2 - 0.36, -d / 2 + 0.5, 0.95); tree(b, c, w / 2 - 0.3, z + bd * 0.4, 0.6); bike(b, x + 0.44, d / 2 - 0.1, accent); lamp(b, x - 0.3, 0.03, zf + 0.34, 0.36);
}

/** Vertical sign on the corner of a house, with the stars on it. */
function blade(b: MeshBuilder, x: number, y: number, z: number, n: number, color: string): void {
  bit(b.paint(IRON), x, y + 0.1, z - 0.06, 0.03, 0.03, 0.14);
  b.paint(color).glow(0.5).box(x, y, z, 0.2, 0.17 * n + 0.1, 0.05, { foot: 0 }); bit(b.paint(LAMP).glow(0.9), x, y - 0.02, z, 0.23, 0.02, 0.07); bit(b, x, y + 0.17 * n + 0.1, z, 0.23, 0.02, 0.07);
  for (let i = 0; i < n; i++) stars(b, 1, x, y + 0.13 + i * 0.17, z + 0.03, 0.066);
}

/** Simple or comfortable town hotel; from three stars with balconies and a terrace on the roof. */
function townHotel(b: MeshBuilder, c: ModelCtx, r: Rand, floors: number, n: number): void {
  const { w, d, style: st } = c, good = n > 2, wall = good ? mix(r.pick(["#fbeed6", "#f8e0c8", "#eef0ea"]), st.trim, 0.3) : r.pick(st.looks.shopping.walls), pale = lighten(wall, 0.45), accent = r.pick(["#2f8f83", "#c8603f", "#3d6fa3", "#8b5f9e"]);
  const fore = clamp(d * 0.24, 0.4, 1), bw = w * 0.93, bd = d - fore - 0.06, zf = d / 2 - fore, zc = zf - bd / 2, G = 0.44, H = G + (floors - 1) * FLOOR;
  court(b, c, lighten(st.ground.paving, 0.15), [[0, d / 2 - 0.4]]);
  b.push().move(0, 0, zc);
  lit(b, () => b.paint(pale, "lobby").box(0, 0.03, 0, bw, G - 0.03, bd, { floors: 0.99, bay: 0.6, open: true, foot: 0 }));
  if (floors > 1) b.paint(wall, good ? "balcony_modern" : r.pick(["win_classic", "win_wide", "win_balcony"] as const)).box(0, G, 0, bw, H - G, bd, { floors: floors - 1, bay: good ? 0.52 : 0.42, open: true, foot: 0 });
  slab(b.paint(pale), 0, G - 0.03, 0, bw + 0.08, 0.05, bd + 0.08); slab(b, 0, H - 0.02, 0, bw + 0.08, 0.05, bd + 0.08);
  if (good) for (let f = 1; f < Math.min(floors, 13); f++) around(b, bw, bd, (len, z) => { const y = G + (f - 1) * FLOOR + 0.01; slab(b.paint(pale), 0, y, z + 0.06, len * 0.94, 0.028, 0.13); bit(b.paint("#bfdbe3").glow(0.08), 0, y + 0.028, z + 0.118, len * 0.94, 0.075, 0.012); });
  // A stripe in the colour of the house runs up beside the entrance.
  bit(b.paint(accent).glow(0.12), -bw * 0.28, G, bd / 2 + (good ? 0.07 : 0.02), clamp(bw * 0.16, 0.2, 0.5), H - G + 0.16, good ? 0.16 : 0.05);
  b.push().move(0, H + 0.03, 0);
  if (good) {
    deck(b, 0, 0.004, 0, bw, bd, "#cfa477", "wood"); b.paint(pale).parapet(0, 0, 0, bw, bd, 0.09, 0.05);
    lit(b, () => b.paint("#ffffff", "lobby").box(-bw * 0.2, 0, -bd * 0.24, bw * 0.4, 0.3, bd * 0.34, { floors: 0.99, bay: 0.5, open: true, foot: 0 })); slab(b.paint(accent), -bw * 0.2, 0.3, -bd * 0.24, bw * 0.46, 0.04, bd * 0.42);
    for (let i = 0; i < 3; i++) { b.push().move(0, -0.03, 0); table(b, (i / 2 - 0.5) * bw * 0.66, bd * 0.2 + (i % 2) * 0.08, accent); b.pop(); } garden(b, c, bw * 0.3, 0, -bd * 0.28, bw * 0.28, bd * 0.3, 2);
  } else flatRoof(b, r, st, bw, bd, 0, wall, true);
  b.pop(); b.pop();
  b.paint(accent, "stripes").awning(bw * 0.12, G - 0.07, zf + 0.02, bw * 0.56, 0.3, 0.12);
  blade(b, bw / 2 - 0.13, G + 0.08, zf + 0.12, n, accent);
  if (fore > 0.55) { for (let i = 0; i < (good ? 3 : 2); i++) table(b, -bw * 0.4 + i * 0.5, d / 2 - 0.24, accent); hedge(b, c, -bw * 0.2, 0.03, d / 2 - 0.05, bw * 0.5, 0.07, 0.1); }
  for (const s of [-1, 1]) topiary(b, c, bw * 0.12 + s * 0.26, 0.03, zf + 0.36, 0.32); if (w > 2.4) { b.push().move(w * 0.3, 0.03, d / 2 - 0.16).turn(Math.PI / 2); car(b, n > 2 ? "#e6b13d" : "#f3efe4"); b.pop(); }
}

/** Four stars: glass podium with a pool deck, a slim tower with stone ribs, a bar under lamps on the roof. */
function skyHotel(b: MeshBuilder, c: ModelCtx, r: Rand, floors: number, n: number): void {
  const { w, d, style: st } = c, stone = mix(r.pick(["#f6e4c4", "#efe3d3", "#f3d9bd"]), st.trim, 0.25), pale = lighten(stone, 0.45), accent = r.pick(["#2b6f77", "#a8553a", "#33527d"]), G = 0.5;
  const fore = clamp(d * 0.22, 0.4, 1), bw = w * 0.94, bd = d - fore - 0.06, zf = d / 2 - fore, zc = zf - bd / 2, tall = floors > 2, tw = bw * (w > 2.6 ? 0.62 : 0.86), td = bd * 0.66, tx = w > 2.6 ? -bw / 2 + tw / 2 + 0.06 : 0, tz = zf - bd + td / 2 + 0.05, m = Math.max(1, floors - 2), y0 = G + 0.04, H = y0 + m * FLOOR;
  court(b, c, lighten(st.ground.plaza, 0.12), [[tx, d / 2 - 0.4], [w / 2 - 0.7, d / 2 - 0.45]]);
  lit(b, () => b.paint(pale, "lobby").box(0, 0.03, zc, bw, G - 0.03, bd, { floors: 0.99, bay: 0.6, open: true, foot: 0 })); slab(b.paint(pale).glow(0.05), 0, G - 0.04, zc, bw + 0.1, 0.08, bd + 0.1); deck(b, 0, y0 + 0.002, zc, bw + 0.06, bd + 0.06, "#d9b68a", "wood");
  if (tall) {
    b.push().move(tx, 0, tz);
    b.paint(stone, "win_wide").glow(0.03).box(0, y0, 0, tw, m * FLOOR, td, { floors: m, bay: 0.46, open: true, foot: 0 });
    around(b, tw, td, (len, z) => { const k = Math.max(1, Math.round(len / 0.46)); b.paint(pale).glow(0.05); for (let i = 0; i <= k; i++) bit(b, (i / k - 0.5) * (len - 0.05), y0, z + 0.025, 0.05, m * FLOOR + 0.05, 0.07); });
    slab(b.paint(pale).glow(0.05), 0, H, 0, tw + 0.14, 0.06, td + 0.14); deck(b, 0, H + 0.062, 0, tw + 0.1, td + 0.1, "#cfa477", "wood");
    // Rooftop bar.
    lit(b, () => b.paint("#ffffff", "lobby").box(-tw * 0.18, H + 0.06, -td * 0.22, tw * 0.5, 0.3, td * 0.4, { floors: 0.99, bay: 0.5, open: true, foot: 0 })); slab(b.paint(accent), -tw * 0.18, H + 0.36, -td * 0.22, tw * 0.58, 0.04, td * 0.5);
    b.paint("#b98555"); for (const s of [-1, 1]) for (const k of [0, 1]) bit(b, tw * 0.28 + s * tw * 0.14, H + 0.06, td * (0.36 - k * 0.5), 0.028, 0.34, 0.028); for (let i = 0; i < 5; i++) bit(b, tw * 0.28, H + 0.4, td * (0.38 - i * 0.135), tw * 0.36, 0.022, 0.03);
    lights(b, [-tw * 0.42, H + 0.46, td * 0.42], [tw * 0.42, H + 0.44, td * 0.42], 7, 0.07); b.push().move(0, H + 0.03, 0); table(b, -tw * 0.2, td * 0.26, null); table(b, tw * 0.28, td * 0.12, null); b.pop(); hedge(b, c, 0, H + 0.06, td / 2 - 0.03, tw * 0.94, 0.07, 0.09);
    blade(b, tw / 2 - 0.12, H - 0.17 * n - 0.3, td / 2 + 0.13, n, accent); b.pop();
  }
  // Pool deck beside the tower, or in front of it on a narrow lot.
  if (w > 2.6) { const px = (tx + tw / 2 + bw / 2) / 2, pw = bw / 2 - tx - tw / 2 - 0.3; pool(b, px, y0, zf - bd * 0.36, pw, bd * 0.36, accent); shrub(b, c, bw / 2 - 0.12, y0, zf - bd * 0.86, 0.13); tree(b, c, px, zf - bd * 0.84, 0.5, y0); hedge(b, c, px, y0, zf - 0.04, pw + 0.24, 0.08, 0.1); }
  else if (bd - td > 0.7) pool(b, 0, y0, zf - 0.22, bw * 0.6, 0.22, accent);
  hedge(b, c, tx, y0, zf - 0.04, tw * 0.9, 0.08, 0.1);
  slab(b.paint(accent).glow(0.15), tx, G - 0.1, zf + 0.2, 1, 0.05, 0.4); b.paint(LAMP).glow(1); for (const s of [-1, 0, 1]) bit(b, tx + s * 0.34, G - 0.115, zf + 0.37, 0.07, 0.015, 0.02); b.paint(pale); for (const s of [-1, 1]) bit(b, tx + s * 0.44, 0.03, zf + 0.35, 0.05, G - 0.12, 0.05);
  for (const s of [-1, 1]) topiary(b, c, tx + s * 0.62, 0.03, zf + 0.16, 0.34); if (fore > 0.55) { b.push().move(tx, 0.03, d / 2 - 0.2).turn(Math.PI / 2); car(b, "#e6b13d"); b.pop(); tree(b, c, w / 2 - 0.34, d / 2 - 0.34, 0.74); flag(b, w / 2 - 0.86, 0.03, d / 2 - 0.16, 0.9, c.accent ?? OWN); }
}

/** Hotels grow with their stars: pension, town hotel, comfort, tower with a pool, palace. */
export const hotel: ModelFn = (b, c) => {
  const n = clamp(Math.round(Number(c.look) || 3), 1, 5), floors = clamp(Math.round(c.floors ?? [2, 4, 6, 9, 7][n - 1]!), 1, 40), r = rand(c);
  if (n === 5) palace(b, c, Math.max(2, floors), 5, true);
  else if (n === 4) skyHotel(b, c, r, floors, n);
  else if (n === 1 || (n === 2 && floors < 4)) pension(b, c, r, floors, n);
  else townHotel(b, c, r, floors, n);
};
