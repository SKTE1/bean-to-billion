import { FLOOR } from "../buildings";
import { car } from "../props";
import { darken, lighten, mix, type P2, type V3 } from "../mesh";
import { bean, dish, rocket } from "./emblems";
import { COPPER, GOLD, IRON, LAMP, OWN, WATER, around, bench, bike, bit, clamp, court, deck, flag, garden, hedge, lamp, lights, lit, rand, shrub, slab, table, topiary, tree } from "./kit";
import { octagon } from "./civic";
import type { ModelFn } from "./types";

/** Your own head office: warm stone, a round glass corner, trees on the roof and the bean on top. */
export const office: ModelFn = (b, c) => {
  const { w, d, style: st } = c, U = Math.min(w, d), stone = mix("#f3dcb2", st.trim, 0.3), pale = lighten(stone, 0.4), own = c.accent ?? OWN;
  const fore = clamp(d * 0.26, 0.46, 1.2), bd = d - fore - 0.06, bw = w * 0.95, zf = d / 2 - fore, xr = bw / 2, zb = zf - bd, zc = zf - bd / 2;
  const G = 0.46, n = c.floors ? clamp(c.floors, 3, 12) - 1 : 6, H = G + n * FLOOR, R = clamp(U * 0.2, 0.34, 0.78), cx = xr - R * 0.72, cz = zf - R * 0.72;
  const plan = (e = 0): P2[] => [[-xr - e, zf + e], [xr - R + e * 0.4, zf + e], [xr + e, zf - R + e * 0.4], [xr + e, zb - e], [-xr - e, zb - e]];
  court(b, c, lighten(st.ground.plaza, 0.1), [[xr - R, d / 2 - 0.45], [-w * 0.22, d / 2 - 0.45]]);
  lit(b, () => b.paint(stone, "lobby").prism(plan(), 0.03, G, { floors: 1, bay: 0.62, open: true, foot: 0 }));
  b.paint(stone, "grid").prism(plan(), G, H, { floors: n, bay: 0.42, open: true, foot: 0 });
  b.paint(pale).prism(plan(0.045), G - 0.03, G + 0.04, { foot: 0 }).prism(plan(0.07), H - 0.03, H + 0.05, { foot: 0, top: { color: st.flats[0]!, layer: "paving" } });
  // Stone piers between the windows.
  b.paint(pale).glow(0.05);
  const pier = (len: number, f: (at: number) => void) => { const m = Math.max(1, Math.round(len / 0.42)); for (let i = 0; i <= m; i++) f((i / m) * len); };
  pier(2 * xr - R, (t) => bit(b, clamp(-xr + t, -xr + 0.035, xr), 0.03, zf + 0.018, 0.07, H - 0.04, 0.05));
  pier(bd - R, (t) => b.box(xr + 0.018, 0.03, zf - R - t, 0.05, H - 0.04, 0.07, { foot: 0, skip: "bl", open: true })); pier(bd, (t) => b.box(-xr - 0.018, 0.03, zf - t, 0.05, H - 0.04, 0.07, { foot: 0, skip: "br", open: true }));
  // The glass corner with copper rings, a canopy and the emblem.
  const top = H + 0.24;
  lit(b, () => b.paint("#ffffff", "lobby").cyl(cx, 0.03, cz, R, G - 0.03, { seg: 18, floors: 0.99, bays: 9, cap: false }));
  b.paint("#ffffff", "glass").cyl(cx, G, cz, R, top - G, { seg: 18, floors: n + 1, bays: Math.round(R * 14), cap: false });
  b.paint(COPPER).glow(0.12); for (let f = 0; f <= n; f += 2) b.cyl(cx, G + f * FLOOR - 0.02, cz, R * 1.035, 0.045, { seg: 18 });
  b.cyl(cx, G - 0.07, cz, R * 1.42, 0.05, { seg: 18 }); b.cyl(cx, top, cz, R * 1.1, 0.07, { seg: 18 });
  lit(b, () => b.paint("#ffffff", "lobby").cyl(cx, top + 0.07, cz, R * 0.74, 0.15, { seg: 14, floors: 0.99, bays: 7, cap: false }));
  b.paint(COPPER).glow(0.12).cyl(cx, top + 0.22, cz, R * 0.86, 0.05, { seg: 16 }).cyl(cx, top + 0.27, cz, R * 0.3, 0.05, { seg: 10 });
  bean(b, cx, top + 0.29, cz, clamp(R * 0.72, 0.3, 0.54), COPPER);
  // Roof terrace.
  const y = H + 0.05, pw = bw * 0.46, pd = clamp(bd * 0.32, 0.45, 1.3), px = -bw * 0.14, pz = zb + pd / 2 + 0.16;
  lit(b, () => b.paint("#ffffff", "lobby").box(px, y, pz, pw, 0.3, pd, { floors: 1, bay: 0.5, open: true, foot: 0 })); slab(b.paint(COPPER), px, y + 0.3, pz, pw + 0.16, 0.045, pd + 0.16);
  const tz = pz + pd / 2 + 0.1, deep = zf - 0.12 - tz; // free terrace in front of the penthouse
  if (deep > 0.3) {
    deck(b, px, y + 0.008, tz + deep * 0.42, pw * 1.25, deep * 0.72, "#c99b6b", "wood");
    for (const [i, k] of [[-0.3, 0.3], [0.12, 0.6]] as const) { b.push().move(0, y - 0.02, 0); table(b, px + i * pw, tz + deep * k, own); b.pop(); }
    lights(b, [px - pw * 0.6, y + 0.42, tz], [px + pw * 0.7, y + 0.42, tz], 6, 0.08);
  }
  hedge(b, c, -xr + (2 * xr - R * 1.9) / 2, y, zf - 0.09, 2 * xr - R * 1.9 - 0.1, 0.11, 0.1); hedge(b, c, -xr + 0.1, y, zc - 0.05, 0.11, bd - 0.34, 0.1); hedge(b, c, xr - 0.1, y, zb + (bd - R * 1.8) / 2, 0.11, bd - R * 1.8 - 0.1, 0.1);
  for (const [tx, tt] of [[xr - 0.36, zb + 0.4], [xr - 0.38, zb + bd * 0.5], [-xr + 0.3, zf - 0.34]] as const) tree(b, c, tx, tt, 0.56, y);
  // The first café of the group is on the ground floor.
  const aw = 2 * xr - R * 2.1; b.paint(own, "stripes").awning(-xr + aw / 2 + 0.04, G - 0.07, zf + 0.03, aw, 0.3, 0.13);
  const seats = clamp(Math.floor(aw / 0.52), 1, 5); if (fore > 0.6) for (let i = 0; i < seats; i++) table(b, -xr + 0.3 + (i * (aw - 0.3)) / Math.max(1, seats - 1 || 1), zf + fore * 0.52 + (i % 2) * 0.05, own);
  if (fore > 0.6) hedge(b, c, -xr + aw / 2, 0.03, d / 2 - 0.09, aw, 0.1, 0.11);
  for (const s of [0, 1]) flag(b, xr - R * 0.15 - s * R * 1.5, 0.03, d / 2 - 0.13, 1.05, own);
  topiary(b, c, xr - R * 1.72, 0.03, zf + 0.22, 0.34); if (fore > 0.9) { bike(b, xr - R * 0.6, d / 2 - 0.34, "#3d6fa3"); bike(b, xr - R * 0.6 + 0.24, d / 2 - 0.34, "#e0a43a"); }
};

/** Slim dark tower with cut corners, golden edges and a crown of light. */
export const fund: ModelFn = (b, c) => {
  const { w, d, style: st } = c, U = Math.min(w, d), T = clamp(U * 0.52, 0.9, 2), cut = T * 0.27, floors = c.floors ?? 14, FH = 0.28, B = 0.5, top = B + floors * FH, gold = "#d9aa52", stone = mix(st.trim, "#cfc4b2", 0.55);
  const zt = -d / 2 + T / 2 + clamp((d - T) * 0.3, 0.12, 0.8), pw = Math.min(w * 0.92, T + 1.5), pd = T + 0.24;
  court(b, c, mix(st.ground.plaza, "#d8d2c8", 0.4), [[0, zt + T / 2 + 0.6], [-w / 2 + 0.6, d / 2 - 0.5], [w / 2 - 0.6, d / 2 - 0.5]]);
  // Podium: glass hall with gardens on both sides of the tower.
  lit(b, () => b.paint("#ffffff", "lobby").box(0, 0.03, zt, pw, B - 0.09, pd, { floors: 1, bay: 0.6, open: true, foot: 0 }));
  slab(b.paint(stone), 0, B - 0.07, zt, pw + 0.12, 0.08, pd + 0.12);
  if (pw > T + 0.7) for (const s of [-1, 1]) garden(b, c, (s * (pw + T + 0.1)) / 4, B, zt, (pw - T) / 2 - 0.14, pd - 0.14, 3, s + 3);
  b.push().move(0, 0, zt);
  b.paint("#ffffff", "glass_dark").prism(octagon(T, cut), B, top, { floors, bay: T / 5, open: true, foot: 0 });
  b.paint(gold).glow(0.3);
  const edge = octagon(T, cut, 0.012), crown = 0.52;
  for (const [x, z] of edge) b.box(x, B, z, 0.055, top - B + crown, 0.055, { foot: 0, skip: "b", open: true });
  for (let f = 5; f < floors; f += 5) b.paint(gold).glow(0.25).prism(octagon(T, cut, 0.02), B + f * FH - 0.025, B + f * FH + 0.02, { foot: 0 });
  b.paint(darken(gold, 0.1)).prism(octagon(T, cut, 0.02), top - 0.02, top + 0.03, { foot: 0 });
  // The crown: a lantern of warm glass behind golden ribs.
  lit(b, () => b.paint("#ffffff", "glass_warm").prism(octagon(T * 0.74, cut * 0.74), top + 0.03, top + 0.44, { floors: 0.99, bay: T / 4, foot: 0, top: { color: stone } }));
  b.paint("#ffcf7d").glow(0.7).prism(octagon(T * 0.78, cut * 0.78), top + 0.4, top + 0.44, { foot: 0, top: { color: stone, layer: "paving" } });
  // It narrows in two more steps, each with a line of light, up to a small golden roof.
  for (const [k, y0, y1] of [[0.54, 0.44, 0.62], [0.32, 0.62, 0.76]] as const) {
    lit(b, () => b.paint("#ffffff", "glass_warm").prism(octagon(T * k, cut * k), top + y0, top + y1, { floors: 0.99, bay: T / 5, foot: 0, open: true }));
    b.paint("#ffcf7d").glow(0.7).prism(octagon(T * (k + 0.05), cut * (k + 0.05)), top + y1 - 0.02, top + y1 + 0.015, { foot: 0, top: { color: stone } });
  }
  b.paint(gold).glow(0.3).cyl(0, top + 0.775, 0, T * 0.14, 0.16, { r2: 0.02, seg: 8 });
  b.paint(gold).glow(0.45); for (let i = 0; i < 8; i++) { const [x0, z0] = edge[i]!, [x1, z1] = edge[(i + 1) % 8]!; b.beam([x0, top + crown, z0], [x1, top + crown, z1], 0.05); }
  b.paint("#e9e4d8").cyl(0, top + 0.9, 0, 0.022, 0.42, { r2: 0.008, seg: 5 }); b.paint("#ff6b57").glow(1).ball(0, top + 1.33, 0, 0.035, 5, 3);
  b.pop();
  // Entrance canopy, a long pool and rows of trees.
  const zf = zt + pd / 2, room = d / 2 - zf;
  slab(b.paint(gold).glow(0.3), 0, B - 0.12, zf + 0.17, 0.72, 0.035, 0.36); for (const s of [-1, 1]) lamp(b, s * 0.42, 0.03, zf + 0.34, 0.3);
  if (room > 0.6) {
    const L = Math.min(room - 0.34, 1.7), zp = d / 2 - 0.14 - L / 2;
    for (const s of w > 2.4 ? [-1, 1] : [1]) {
      const x = s * Math.min(w * 0.24, 0.95), pwid = clamp(w * 0.13, 0.26, 0.5);
      b.paint(stone).box(x, 0.03, zp, pwid + 0.1, 0.055, L + 0.1, { foot: 0, skip: "b" }); b.paint(WATER).glow(0.12).quad([x - pwid / 2, 0.088, zp + L / 2], [x + pwid / 2, 0.088, zp + L / 2], [x + pwid / 2, 0.088, zp - L / 2], [x - pwid / 2, 0.088, zp - L / 2]);
      for (let i = 0; i < 3; i++) b.paint("#dff3f7").glow(0.35).cyl(x, 0.088, zp + (i - 1) * L * 0.3, 0.03, 0.14, { r2: 0.006, seg: 5 });
      if (w > 3) for (let i = 0; i < (L > 1.1 ? 2 : 1); i++) tree(b, c, s * (w / 2 - 0.34), zp + (i - 0.5) * L * 0.62 * (L > 1.1 ? 1 : 0), 0.7);
    }
    if (room > 1.1) { b.push().move(0, 0.03, d / 2 - 0.36).turn(Math.PI / 2); car(b, "#3a4252"); b.pop(); }
  }
};

/** Startup campus: coloured boxes stacked around a yard, stairs outside, gardens on top, and a rocket. */
export const hub: ModelFn = (b, c) => {
  const { w, d, style: st } = c, r = rand(c), paint = ["#ee8462", "#f4c553", "#56b0a5", "#9686d6", "#faf2e2", "#6ba6d2"], h = 0.44, white = "#fbf5e8";
  court(b, c, mix(st.ground.plaza, "#e4d3e6", 0.35), [[w * 0.12, d / 2 - 0.55], [-w * 0.25, d / 2 - 0.5]]);
  const nx = clamp(Math.round(w / 1.12), 2, 4), bd = clamp(d * 0.4, 0.75, 1.5), ww = w * 0.94, cell = ww / nx, back = -d / 2 + 0.06 + bd / 2;
  let k = r.int(0, 5);
  /** One box: a big window at the front and on the sides, ribbed walls, a pale frame. */
  const box = (x: number, y: number, z: number, bw: number, dd: number, color = paint[k++ % 6]!) => {
    b.push().move(x, y, z);
    b.paint(color, "metal").box(0, 0, 0, bw, h, dd, { foot: 0.06, top: { color: lighten(color, 0.18) } });
    around(b, bw, dd, (len, q, side) => {
      const g = len * (side ? 0.55 : 0.84);
      bit(b.paint(white), 0, 0.05, q + 0.006, g + 0.07, h - 0.1, 0.03); b.paint("#ffffff", side ? "win_wide" : "lobby").quad([-g / 2, 0.08, q + 0.024], [g / 2, 0.08, q + 0.024], [g / 2, h - 0.08, q + 0.024], [-g / 2, h - 0.08, q + 0.024], [0, 0.03, Math.max(1, Math.round(g / 0.5)), 0.97]);
    });
    b.pop();
  };
  for (let i = 0; i < nx; i++) box((i + 0.5) * cell - ww / 2, 0.03, back, cell - 0.05, bd);
  for (let i = 0; i + 1 < nx; i++) box((i + 0.92) * cell - ww / 2, 0.03 + h, back - 0.04, cell - 0.05, bd - 0.16);
  // One box reaches out over the yard, one sits on top of all.
  const xl = -ww / 2 + cell * 0.5, reach = clamp(d * 0.2, 0.2, 0.8);
  box(xl + cell * 0.1, 0.03 + 2 * h, back + reach * 0.62, cell * 0.86, bd + reach * 0.4); b.paint(IRON); for (const s of [-1, 1]) bit(b, xl + cell * 0.1 + s * cell * 0.34, 0.03, back + bd / 2 + reach * 0.62, 0.045, 2 * h, 0.045);
  if (nx > 2) box((nx - 1.35) * cell - ww / 2, 0.03 + 2 * h, back - 0.08, cell * 0.72, bd * 0.62);
  // Wing on the left edge of the yard for deep lots.
  const yard = d / 2 - (back + bd / 2);
  if (yard > 1.7 && w > 2.4) { box(-ww / 2 + 0.4, 0.03, back + bd / 2 + 0.52, 0.76, 0.96); garden(b, c, -ww / 2 + 0.4, 0.03 + h, back + bd / 2 + 0.52, 0.66, 0.86, 3, 5); }
  // Gardens on the free roofs.
  const xr = ww / 2 - cell * 0.3; garden(b, c, xr, 0.03 + h, back + 0.02, cell * 0.5, bd * 0.8, 2, 2);
  if (nx > 2) garden(b, c, ww / 2 - cell * 1.02, 0.03 + 2 * h, back + bd * 0.28, cell * 0.6, bd * 0.26, 3, 3);
  // Yellow stairs along the front, two flights.
  const flight = (x0: number, y0: number, dir: 1 | -1, z: number) => {
    const m = 7, run = Math.min(0.9, cell * 0.95) / m;
    b.paint("#f4c553").glow(0.08); for (let i = 0; i < m; i++) bit(b, x0 + dir * (i + 0.5) * run, y0 + ((i + 1) * h) / m - 0.02, z, run * 1.05, 0.022, 0.2);
    b.paint("#d99f33"); for (const q of [-0.105, 0.105]) b.beam([x0, y0, z + q], [x0 + dir * m * run, y0 + h, z + q], 0.03);
    b.beam([x0, y0 + 0.17, z + 0.105], [x0 + dir * m * run, y0 + h + 0.17, z + 0.105], 0.018);
    return x0 + dir * m * run;
  };
  const sz = back + bd / 2 + 0.17, x1 = flight(ww / 2 - 0.12, 0.03, -1, sz);
  slab(b.paint("#d99f33"), x1 - 0.12, 0.03 + h - 0.02, sz, 0.28, 0.03, 0.24); if (nx > 2) flight(x1 - 0.06, 0.03 + h, 1, sz - 0.24);
  // The yard.
  const rx = w * 0.16, rz = d / 2 - clamp(yard * 0.42, 0.34, 0.9), rs = clamp(yard * 0.75, 0.5, 1.15);
  rocket(b, rx, rz, rs, white, "#e9684c");
  lights(b, [xl + cell * 0.5, 0.03 + 2.5 * h, back + bd / 2 + reach * 0.8], [w / 2 - 0.1, 0.95, d / 2 - 0.12], 8, 0.22); bit(b.paint(IRON), w / 2 - 0.1, 0.03, d / 2 - 0.12, 0.03, 0.94, 0.03);
  for (const [i, col] of [[0, "#ee8462"], [1, "#56b0a5"], [2, "#f4c553"]] as const) b.paint(col).lathe(-w * 0.12 - i * 0.2, 0.03, d / 2 - 0.2 - (i % 2) * 0.14, [[0.075, 0], [0.085, 0.045], [0.001, 0.1]], 7);
  tree(b, c, w / 2 - 0.3, d / 2 - 0.5, 0.66); if (w > 2.8) { tree(b, c, -w / 2 + 0.32, d / 2 - 0.3, 0.74); for (let i = 0; i < 3; i++) bike(b, w / 2 - 0.62 - i * 0.2, d / 2 - 0.1, paint[i]!); }
  if (yard > 1.3 && w > 3) { const tx = -w * 0.2, tz = d / 2 - yard * 0.52; bit(b.paint("#3f8f86"), tx, 0.14, tz, 0.44, 0.02, 0.25); bit(b.paint(white), tx, 0.161, tz, 0.012, 0.05, 0.27); b.paint(IRON); for (const s of [-1, 1]) bit(b, tx + s * 0.16, 0.03, tz, 0.03, 0.11, 0.18); }
};

/** White round laboratory with a ring of teal light, a dish, a server wing and a quiet garden. */
export const ai: ModelFn = (b, c) => {
  const { w, d, style: st } = c, white = "#f6f3ec", teal = "#3fd6c8", dark = "#4c5a66", wide = w > d * 1.25;
  court(b, c, lighten(st.ground.lawn, 0.1), [], "grass");
  const R = clamp(Math.min(w * 0.33, d * 0.34), 0.62, 1.45), sw = clamp(w - 2 * R - 0.3, 0.55, 1.7), sd = clamp(d * 0.52, 0.8, 2.2), x0 = wide ? -w / 2 + R + 0.14 : -w / 2 + R + 0.1, z0 = -d / 2 + R + clamp((d - 2 * R) * 0.42, 0.12, 1.1), F = 0.32;
  // Server wing: closed panels, thin lines of light, fans on the roof.
  const sx = w / 2 - sw / 2 - 0.08, sz = -d / 2 + sd / 2 + 0.08, sh = 0.56;
  b.push().move(sx, 0.03, sz);
  b.paint("#dfe5e8", "metal").box(0, 0, 0, sw, sh, sd, { foot: 0.1, top: { color: "#c9d1d6", layer: "metal" } });
  around(b, sw, sd, (len, z) => { bit(b.paint(dark), 0, 0.1, z + 0.004, len * 0.9, 0.34, 0.02); b.paint(teal).glow(1); for (const y of [0.17, 0.27, 0.37]) bit(b, 0, y, z + 0.012, len * 0.84, 0.014, 0.014); });
  b.paint("#eef1f0").parapet(0, sh, 0, sw, sd, 0.06, 0.05);
  const fx = clamp(Math.round(sw / 0.42), 1, 3), fz = clamp(Math.round(sd / 0.5), 2, 4);
  for (let i = 0; i < fx; i++) for (let k = 0; k < fz; k++) { const x = ((i + 0.5) / fx - 0.5) * sw * 0.92, z = ((k + 0.5) / fz - 0.5) * sd * 0.92, q = Math.min(sw / fx, sd / fz) * 0.36; b.paint("#eef1f0").cyl(x, sh, z, q, 0.1, { seg: 10, capColor: "#3d4852" }); b.paint("#b9c4ca"); b.push().move(x, sh + 0.104, z).turn(i + k * 0.7); bit(b, 0, 0, 0, q * 1.7, 0.008, 0.035); bit(b, 0, 0.001, 0, 0.035, 0.008, q * 1.7); b.pop(); }
  b.pop();
  // Glass passage between the two.
  lit(b, () => b.paint("#ffffff", "lobby").box((x0 + sx) / 2, 0.03, z0 - R * 0.15, Math.max(0.2, sx - x0), 0.34, 0.36, { floors: 1, bay: 0.5, foot: 0, top: { color: white } }));
  // The laboratory.
  const y1 = 0.03 + 0.3;
  lit(b, () => b.paint("#ffffff", "lobby").cyl(x0, 0.03, z0, R * 0.86, 0.3, { seg: 24, floors: 0.99, bays: 9, cap: false }));
  b.paint(white).cyl(x0, y1, z0, R * 1.0, 0.07, { r2: R * 1.03, seg: 26 });
  b.paint(white, "bands").cyl(x0, y1 + 0.07, z0, R, F * 2, { seg: 26, floors: 2, bays: Math.round(R * 13), cap: false });
  const y2 = y1 + 0.07 + F * 2;
  b.paint(white).glow(0.06).lathe(x0, y2, z0, [[R * 1.04, 0], [R * 1.04, 0.07], [R * 0.8, 0.13], [R * 0.44, 0.24], [R * 0.3, 0.27]], 26);
  lit(b, () => { b.push().move(x0, y2 + 0.25, z0); b.paint("#ffffff", "skylight").lathe(0, 0, 0, [[R * 0.32, 0], [R * 0.24, R * 0.13], [0.001, R * 0.19]], 12, 0.99, 0.99); b.pop(); });
  // The ring floats just above the edge of the roof.
  const ry = y2 + 0.17, Q = R * 1.09, m = 30;
  b.paint(teal).glow(1).tube(Array.from({ length: m + 1 }, (_, i) => { const a = -(i / m) * Math.PI * 2; return [x0 + Math.cos(a) * Q, ry, z0 + Math.sin(a) * Q] as V3; }), 0.042, 5);
  b.paint("#c9d1d6"); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2; b.beam([x0 + Math.cos(a) * R * 0.98, y2 + 0.05, z0 + Math.sin(a) * R * 0.98], [x0 + Math.cos(a) * Q, ry, z0 + Math.sin(a) * Q], 0.022); }
  // Garden: pond, stepping stones, trees; the dish listens in the corner.
  const gz = z0 + R, room = d / 2 - gz, px = x0 + R * 0.2;
  for (let i = 0; i < 6; i++) { const t = i / 5; b.paint("#f3ecdc").cyl(x0 - R * 0.35 + Math.sin(t * 3) * 0.12, 0.03, gz + 0.1 + t * Math.max(0.05, room - 0.24), 0.075, 0.014, { seg: 7 }); }
  if (room > 0.55) { const q = clamp(room * 0.32, 0.2, 0.46); b.paint("#efe6d2").cyl(px + R * 0.55, 0.03, d / 2 - q - 0.14, q + 0.05, 0.035, { seg: 16 }); b.paint(WATER).glow(0.25).cyl(px + R * 0.55, 0.03, d / 2 - q - 0.14, q, 0.042, { seg: 16 }); shrub(b, c, px + R * 0.55 - q - 0.12, 0.03, d / 2 - 0.2, 0.09); }
  const front = d / 2 - (sz + sd / 2);
  if (front > 0.7) { dish(b, w / 2 - 0.52, 0.03, sz + sd / 2 + Math.min(0.56, front * 0.4), clamp(Math.min(front * 0.42, sw * 0.5), 0.26, 0.5), white); if (front > 1.3) { tree(b, c, w / 2 - 0.34, d / 2 - 0.36, 0.72); bench(b, w / 2 - 0.86, d / 2 - 0.24); } }
  else dish(b, sx, 0.03 + sh, sz + sd * 0.2, 0.28, white);
  if (w > 2.6) tree(b, c, -w / 2 + 0.32, d / 2 - 0.32, 0.76); shrub(b, c, -w / 2 + 0.16, 0.03, d / 2 - 0.62, 0.11); shrub(b, c, w / 2 - 0.16, 0.03, d / 2 - 0.16, 0.1);
  for (const s of [-1, 1]) lamp(b, x0 - R * 0.35 + s * 0.22, 0.03, gz + 0.12, 0.2);
  void LAMP; void GOLD; void deck;
};
