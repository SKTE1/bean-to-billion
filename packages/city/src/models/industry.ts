import { flatRoof } from "../buildings";
import { darken, lighten } from "../mesh";
import { OWN, around, bench, bit, clamp, court, deck, flag, garden, hedge, lamp, lit, rand, sign, slab, topiary, tree } from "./kit";
import type { ModelFn } from "./types";

/** Your roastery: a brick hall under a saw-tooth roof, a tall chimney, silos for the green beans and sacks at the door. */
export const roastery: ModelFn = (b, c) => {
  const { w, d, style: st } = c, brick = "#c8755a", pale = lighten(st.trim, 0.25), steel = "#d5dcdf", accent = c.accent ?? OWN, fore = clamp(d * 0.26, 0.42, 1), sw = w > 1.7 ? clamp(w * 0.24, 0.44, 0.9) : 0;
  const bw = w * 0.94 - sw, bd = d - fore - 0.08, x = -w * 0.47 + bw / 2, z = -d / 2 + 0.05 + bd / 2, zf = z + bd / 2, H = 0.74;
  court(b, c, lighten(st.ground.paving, 0.06), [[x, d / 2 - 0.4], [w / 2 - 0.6, d / 2 - 0.4]]);
  b.push().move(x, 0.03, z);
  lit(b, () => b.paint(brick, "tall_arch").box(0, 0, 0, bw, H, bd, { floors: 1, bay: 0.46, open: true, foot: 0.06 }));
  b.paint(darken(brick, 0.12), "brick"); around(b, bw, bd, (len, q) => { const m = Math.max(1, Math.round(len / 0.92)); for (let i = 0; i <= m; i++) bit(b, (i / m - 0.5) * (len - 0.07), 0, q + 0.02, 0.08, H, 0.05); });
  slab(b.paint(pale), 0, H - 0.02, 0, bw + 0.1, 0.06, bd + 0.1);
  // Saw teeth: tiled backs, tall panes that look to the front.
  const n = clamp(Math.round(bd / 0.62), 2, 6), s = bd / n, y = H + 0.04, h = 0.3, X = bw / 2, roof = st.roofs[0]!;
  for (let i = 0; i < n; i++) {
    const a = bd / 2 - i * s, e = a - s;
    lit(b, () => b.paint("#ffffff", "skylight").quad([-X, y, a], [X, y, a], [X, y + h, a - 0.05], [-X, y + h, a - 0.05], [0, 0, Math.round(bw * 1.6), 0.75]));
    b.paint(roof, st.roofLayer).quad([-X - 0.03, y + h + 0.012, a - 0.03], [X + 0.03, y + h + 0.012, a - 0.03], [X + 0.03, y, e], [-X - 0.03, y, e], [0, 0, bw * 1.5, 1]);
    b.paint(brick, "brick").tri([X, y, a], [X, y, e], [X, y + h, a - 0.05]).tri([-X, y, e], [-X, y, a], [-X, y + h, a - 0.05]); bit(b.paint(pale), 0, y + h - 0.01, a - 0.03, bw + 0.08, 0.035, 0.05);
  }
  // Chimney with two light rings and a wisp of steam.
  const cx = -bw * 0.3, cz = -bd * 0.3, ch = 1.75; b.paint(brick, "brick").cyl(cx, 0.6, cz, 0.15, ch, { r2: 0.1, seg: 12 }); b.paint(pale).cyl(cx, 0.6 + ch * 0.78, cz, 0.122, 0.06, { seg: 12 }).cyl(cx, 0.6 + ch, cz, 0.125, 0.07, { seg: 12, capColor: "#5b4a42" });
  b.paint("#fffaf2").glow(0.12).sway(0.3); for (const [dx, dy, r] of [[0.03, 0.17, 0.08], [0.13, 0.32, 0.11], [0.29, 0.47, 0.08]] as const) b.ball(cx + dx, 0.6 + ch + dy, cz, r, 7, 5);
  // Gate, bean sign, loading ramp with sacks.
  bit(b.paint("#6f4a35", "wood"), bw * 0.2, 0, bd / 2 + 0.03, 0.44, 0.42, 0.04); bit(b.paint(pale), bw * 0.2, 0.42, bd / 2 + 0.03, 0.52, 0.05, 0.06); slab(b.paint(accent).glow(0.1), bw * 0.2, 0.49, bd / 2 + 0.12, 0.62, 0.035, 0.26);
  sign(b, "bean", -bw * 0.2, 0.62, bd / 2 + 0.09, 0.42, accent); b.pop();
  const sack = (sx: number, sy: number, sz: number, t = 0) => { b.paint(t ? "#cda979" : "#dcbf92").push().move(sx, sy, sz).scale(0.085, 0.05, 0.06).ball(0, 0.9, 0, 1, 7, 4).pop(); };
  bit(b.paint("#b98a5b"), x - bw * 0.22, 0.03, zf + 0.2, 0.4, 0.025, 0.2); for (const [i, k] of [[-0.1, 0], [0.09, 0]] as const) { sack(x - bw * 0.22 + i, 0.055 + k, zf + 0.16); sack(x - bw * 0.22 + i, 0.055 + k, zf + 0.26, 1); } sack(x - bw * 0.22, 0.14, zf + 0.2);
  // Silos on legs, joined by a pipe to the hall.
  if (sw) { const r = sw * 0.4, qx = w * 0.47 - sw / 2 + 0.03, m = bd > 1.5 ? 2 : 1; for (let i = 0; i < m; i++) { const qz = z + bd * (m > 1 ? 0.22 - i * 0.48 : 0); b.paint("#8f989f"); for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) bit(b, qx + sx * r * 0.62, 0.03, qz + sz * r * 0.62, 0.04, 0.3, 0.04);
    b.paint(steel, "metal").lathe(qx, 0.16, qz, [[r * 0.2, 0], [r, 0.2], [r, 1.12], [r * 0.85, 1.24], [r * 0.2, 1.36], [0.001, 1.37]], 14, 6, 1); b.paint(accent).cyl(qx, 0.78, qz, r * 1.02, 0.1, { seg: 14, cap: false }); b.paint(pale).cyl(qx, 0.36, qz, r * 1.03, 0.03, { seg: 14 }).cyl(qx, 1.24, qz, r * 1.03, 0.03, { seg: 14 });
    b.paint("#b5bfc4").tube([[qx, 1.5, qz], [qx, 1.62, qz], [qx - r * 1.6, 1.42, qz], [x + bw / 2 - 0.1, 1.0, qz]], 0.032, 6); } }
  if (w > 2.2) { b.push().move(x + bw * 0.24, 0.03, d / 2 - 0.22).turn(Math.PI / 2); bit(b.paint("#f7f1e4"), 0, 0.05, -0.05, 0.17, 0.2, 0.3); bit(b.paint(accent), 0, 0.05, 0.17, 0.16, 0.14, 0.12); b.paint("#3a3f48"); for (const q of [-0.12, 0.15]) bit(b, 0, 0, q, 0.18, 0.06, 0.07); b.pop(); }
  if (fore > 0.5) { hedge(b, c, -w * 0.32, 0.03, d / 2 - 0.07, w * 0.26, 0.09, 0.1); tree(b, c, w / 2 - 0.24, d / 2 - 0.24, 0.55); } lamp(b, x + bw / 2 - 0.05, 0.03, zf + 0.14, 0.4); flag(b, -w / 2 + 0.12, 0.03, d / 2 - 0.16, 0.8, accent);
};

/** Your data centre: low and quiet, thin lines of blue light, fans on the roof, a garden that hides the fence. */
export const datacenter: ModelFn = (b, c) => {
  const { w, d, style: st } = c, r = rand(c), skin = lighten(st.trim, 0.2), dark = "#4b5a70", blue = "#58c8f5", fore = clamp(d * 0.24, 0.36, 0.9), bw = w * 0.92, bd = d - fore - 0.1, z = -d / 2 + 0.06 + bd / 2, zf = z + bd / 2, H = 0.86, ew = clamp(bw * 0.3, 0.42, 0.9), ex = -bw / 2 + ew / 2 + 0.08;
  court(b, c, st.ground.lawn, [], "grass"); deck(b, ex, 0.036, (zf + d / 2) / 2, ew * 0.7, d / 2 - zf, st.ground.paving);
  b.push().move(0, 0.03, z);
  bit(b.paint(dark), 0, 0, 0, bw + 0.03, 0.1, bd + 0.03); b.paint(skin).box(0, 0.1, 0, bw, H - 0.1, bd, { foot: 0 });
  // Panels with fine gaps, and lines of light at two heights.
  around(b, bw, bd, (len, q) => { const m = Math.max(2, Math.round(len / 0.42)), s = len / m; for (let i = 0; i < m; i++) { b.paint(i % 3 === 1 ? lighten(dark, 0.16) : lighten(skin, 0.18)); bit(b, (i + 0.5) * s - len / 2, 0.15, q + 0.008, s - 0.035, 0.3, 0.02); bit(b.paint(i % 4 === 2 ? lighten(dark, 0.1) : skin), (i + 0.5) * s - len / 2, 0.53, q + 0.008, s - 0.035, 0.24, 0.02); }
    b.paint(blue).glow(1); bit(b, 0, 0.475, q + 0.016, len + 0.03, 0.028, 0.02); bit(b, 0, 0.795, q + 0.012, len + 0.02, 0.016, 0.02); });
  slab(b.paint(dark), 0, H - 0.02, 0, bw + 0.07, 0.05, bd + 0.07); flatRoof(b, r, st, bw, bd, H + 0.03, skin, false);
  // Rows of fans, a strip of green, solar panels.
  const y = H + 0.035, fw = bw * 0.58, m = clamp(Math.floor(fw / 0.44), 1, 5), k = clamp(Math.floor((bd - 0.2) / 0.5), 1, 4);
  for (let j = 0; j < k; j++) for (let i = 0; i < m; i++) { const fx = -bw * 0.17 + ((i + 0.5) / m - 0.5) * fw, fz = ((j + 0.5) / k - 0.5) * (bd - 0.2), q = Math.min(0.17, (bd - 0.2) / k * 0.36); bit(b.paint("#c5ced3"), fx, y, fz, q * 2.3, 0.15, q * 2.3); b.paint(dark).cyl(fx, y + 0.15, fz, q, 0.02, { seg: 12, capColor: "#303b4c" }); b.paint("#eef3f5"); for (const a of [0.4, 0.4 + Math.PI / 2]) b.push().move(fx, y + 0.175, fz).turn(a + i).box(0, 0, 0, q * 1.7, 0.012, 0.055, { foot: 0 }).pop(); b.paint(blue).glow(0.9).cyl(fx, y + 0.17, fz, 0.035, 0.02, { seg: 6 }); }
  garden(b, c, bw * 0.33, y, -bd * 0.22, bw * 0.26, bd * 0.42, 3); b.paint("#ffffff", "solar").push().move(bw * 0.33, y + 0.09, bd * 0.22).tilt(0.28).quad([-bw * 0.13, 0, bd * 0.16], [bw * 0.13, 0, bd * 0.16], [bw * 0.13, 0, -bd * 0.16], [-bw * 0.13, 0, -bd * 0.16], [0, 0, 2, 1]).pop();
  // Entrance of glass under a thin roof.
  lit(b, () => b.paint(skin, "lobby").box(ex, 0, bd / 2 + 0.05, ew, 0.44, 0.24, { floors: 0.99, bay: 0.45, open: true, foot: 0 })); slab(b.paint(c.accent ?? OWN).glow(0.1), ex, 0.44, bd / 2 + 0.11, ew + 0.14, 0.05, 0.4); b.pop();
  for (const s of [-1, 1]) topiary(b, c, ex + s * ew * 0.6, 0.03, zf + 0.26, 0.28);
  hedge(b, c, w * 0.2, 0.03, d / 2 - 0.06, w * 0.52, 0.09, 0.12); tree(b, c, w * 0.12, d / 2 - 0.26, 0.6); tree(b, c, w / 2 - 0.24, d / 2 - 0.26, 0.7); lamp(b, ex + ew * 0.5, 0.03, d / 2 - 0.09, 0.34);
  if (w > 2.4) { bench(b, w * 0.27, d / 2 - 0.2); } flag(b, -w / 2 + 0.1, 0.03, d / 2 - 0.08, 0.76, c.accent ?? OWN);
};
