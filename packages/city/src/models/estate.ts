import { stadium } from "./arenas";
import type { Rand } from "@b2b/plan";
import { FLOOR, GROUND_FLOOR } from "../buildings";
import { car } from "../props";
import { darken, lighten, mix, type MeshBuilder } from "../mesh";
import { hotel } from "./hotel";
import { datacenter, roastery } from "./industry";
import { OWN, around, bench, bike, bit, clamp, court, deck, flag, garden, hedge, lamp, lit, rand, shrub, sign, slab, table, topiary, tree, vault, type Color } from "./kit";
import { fence, heap, works } from "./works";
import type { LayerName } from "../layers";
import type { ModelCtx, ModelFn, ModelId } from "./types";

const GREEN = "#2f8f5f", SALE = "#d9573f";

/** What all kinds share: the house stands at the back of its lot, the origin in the middle of the house. */
interface House { b: MeshBuilder; c: ModelCtx; r: Rand; w: number; d: number; n: number; wall: Color; pale: Color; accent: string; }
const G = 0.42;

/** One volume with windows and a cornice; returns the height of its roof. */
function mass(h: House, x: number, y: number, z: number, w: number, n: number, d: number, layer: LayerName, bay = 0.44, color: Color = h.wall): number {
  if (n < 1) return y;
  h.b.paint(color, layer).box(x, y, z, w, n * FLOOR, d, { floors: n, bay, open: true, foot: 0 });
  slab(h.b.paint(h.pale), x, y + n * FLOOR - 0.02, z, w + 0.07, 0.055, d + 0.07);
  return y + n * FLOOR + 0.035;
}
/** Ground floor of glass with a warm hall, under a stone edge. */
function hall(h: House, x = 0, z = 0, w = h.w, d = h.d, tall = G): number {
  lit(h.b, () => h.b.paint(h.pale, "lobby").box(x, 0.03, z, w, tall - 0.03, d, { floors: 0.99, bay: 0.56, open: true, foot: 0 }));
  slab(h.b.paint(h.pale), x, tall - 0.03, z, w + 0.08, 0.055, d + 0.08);
  return tall + 0.025;
}
/** A roof people use: wood and tables, lawn, or a pavilion with solar panels. */
function roof(h: House, x: number, y: number, z: number, w: number, d: number, kind = h.r.int(0, 2)): void {
  const { b, c } = h;
  deck(b, x, y + 0.003, z, w, d, c.style.flats[0]!, "gravel"); b.paint(h.pale).parapet(x, y, z, w, d, 0.08, 0.05);
  if (w < 0.7 || d < 0.6) { shrub(b, c, x, y, z, 0.1); return; }
  if (kind === 0) {
    deck(b, x - w * 0.12, y + 0.012, z + d * 0.08, w * 0.56, d * 0.6, "#cfa477", "wood"); garden(b, c, x + w * 0.31, y, z, w * 0.24, d * 0.76, 3);
    b.push().move(x - w * 0.12, y - 0.03, z + d * 0.08); for (const s of [-1, 1]) table(b, s * w * 0.14, s * d * 0.1, h.accent); b.pop();
  } else if (kind === 1) {
    garden(b, c, x, y, z + d * 0.1, w * 0.82, d * 0.6, 5); if (w > 1.2) tree(b, c, x - w * 0.24, z, 0.42, y + 0.03);
    bit(b.paint(h.pale), x + w * 0.2, y, z - d * 0.32, w * 0.34, 0.2, d * 0.2);
  } else {
    lit(b, () => b.paint("#ffffff", "lobby").box(x - w * 0.18, y, z - d * 0.12, w * 0.46, 0.26, d * 0.46, { floors: 0.99, bay: 0.5, open: true, foot: 0 })); slab(b.paint(h.pale), x - w * 0.18, y + 0.26, z - d * 0.12, w * 0.54, 0.035, d * 0.56); deck(b, x - w * 0.18, y + 0.298, z - d * 0.12, w * 0.49, d * 0.5, mix(c.style.ground.lawn, c.style.leaves.bush[0], 0.12), "grass");
    b.paint("#ffffff", "solar").push().move(x + w * 0.29, y + 0.1, z).tilt(0.3).quad([-w * 0.13, 0, d * 0.26], [w * 0.13, 0, d * 0.26], [w * 0.13, 0, -d * 0.26], [-w * 0.13, 0, -d * 0.26], [0, 0, 1, 2]).pop();
  }
}
/** Balcony: a thin floor with a glass rail, sometimes with flowers. */
function balcony(h: House, x: number, y: number, z: number, w: number, green: boolean): void {
  slab(h.b.paint(h.pale), x, y, z + 0.075, w, 0.026, 0.15); bit(h.b.paint("#c4dfe5").glow(0.06), x, y + 0.026, z + 0.144, w, 0.07, 0.012);
  if (green) bit(h.b.paint(h.c.style.leaves.bush[1], "leaf"), x - w * 0.22, y + 0.03, z + 0.1, w * 0.42, 0.085, 0.06);
}
/** Setbacks for tall houses: each step narrower, with green on the ledge. */
function rise(h: House, y: number, n: number, w: number, d: number, layer: LayerName, bay: number, each?: (y: number, w: number, d: number, z: number, n: number) => void): void {
  let left = n, z = 0;
  while (left > 0) {
    const k = left > 11 ? Math.ceil(left * 0.55) : left; each?.(y, w, d, z, k); y = mass(h, 0, y, z, w, k, d, layer, bay); left -= k;
    if (left) { deck(h.b, 0, y + 0.002, z, w, d, h.c.style.ground.paving); hedge(h.b, h.c, 0, y, z + d / 2 - 0.05, w * 0.95, 0.08, 0.1); w *= 0.8; d *= 0.8; z -= d * 0.06; }
  }
  roof(h, 0, y, z, w, d);
}

// ── Homes ──

function homes(h: House, v: number): void {
  const { b, c, r, w, d, n, wall } = h, st = c.style;
  if (n > 9) { // A tower with balconies that run around it in a gentle wave.
    const y = hall(h), tw = w * 0.78, td = d * 0.82; deck(b, 0, y + 0.002, 0, w, d, "#cfa477", "wood"); hedge(b, c, 0, y, d / 2 - 0.05, w * 0.96, 0.08, 0.1);
    const phase = r.range(0, 6);
    rise(h, y, n - 1, tw, td, "balcony_modern", 0.5, (y0, ww, dd, z, k) => { for (let f = 0; f < k; f++) { const o = v % 2 ? Math.sin(f * 0.55 + phase) * 0.06 : f % 2 ? 0.05 : -0.05; slab(b.paint(h.pale), o, y0 + f * FLOOR, z + 0.04, ww + 0.16, 0.03, dd + 0.12); bit(b.paint("#c4dfe5").glow(0.05), o, y0 + f * FLOOR + 0.03, z + dd / 2 + 0.09, ww + 0.14, 0.06, 0.01); } });
    return;
  }
  if (v === 1 && d > 1) { // Terraces that step back, each with its own garden.
    let y = hall(h), k = n - 1; const s = Math.min(0.24, (d * 0.55) / Math.max(1, k)); let dd = d, ww = w;
    for (let f = 0; f < k; f++) { dd -= s; if (f % 2) ww -= w * 0.05; const z = -(d - dd) / 2; y = mass(h, 0, y, z, ww, 1, dd, "planted", 0.6); hedge(b, c, 0, y, z + dd / 2 - 0.05, ww * 0.97, 0.07, 0.07); if (f < k - 1) deck(b, 0, y + 0.004, z, ww, dd, "#cfa477", "wood"); }
    roof(h, 0, y, -(d - dd) / 2, ww * 0.98, dd - 0.12, 1); return;
  }
  if (v === 2) { // A row of town houses, each in its own colour.
    const m = Math.max(2, Math.round(w / 0.85)), s = w / m, look = st.looks.residential, start = r.int(0, 9);
    for (let i = 0; i < m; i++) {
      const x = (i + 0.5) * s - w / 2, k = Math.max(1, n - ((i + start) % 3 === 1 && n > 2 ? 1 : 0)), col = look.walls[(i + start) % look.walls.length]!, dd = d - (i % 2) * 0.07, z = -(d - dd) / 2, H = GROUND_FLOOR + (k - 1) * FLOOR, col2 = st.accents[(i + start) % st.accents.length]!;
      b.paint(darken(col, 0.05), "doors").box(x, 0, z, s, GROUND_FLOOR, dd, { floors: 1, bay: 0.42, open: true, foot: 0.08 }); if (k > 1) b.paint(col, look.windows[(i + start) % look.windows.length]!).box(x, GROUND_FLOOR, z, s, H - GROUND_FLOOR, dd, { floors: k - 1, bay: 0.42, open: true, foot: 0 });
      slab(b.paint(st.trim), x, H - 0.02, z, s + 0.03, 0.05, dd + 0.08); b.paint(st.roofs[(i + start) % st.roofs.length]!, st.roofLayer).gable(x, H + 0.03, z, s, dd, s * 0.42, { axis: "z", wall: col, over: 0.05 });
      slab(b.paint(col2), x, GROUND_FLOOR - 0.03, z + dd / 2 + 0.07, s * 0.44, 0.03, 0.14); if (k > 2) balcony(h, x, GROUND_FLOOR + FLOOR * (k - 2) + 0.01, z + dd / 2, s * 0.6, true);
      topiary(b, c, x + s * 0.32, 0.03, z + dd / 2 + 0.1, 0.24);
    }
    return;
  }
  if (v === 3 && w > 2) { // Two wings around a garden.
    const ww = w * 0.3, back = d * 0.42;
    deck(b, 0, 0.036, d * 0.2, w - 2 * ww, d * 0.7, st.ground.lawn, "grass"); deck(b, 0, 0.04, d * 0.2, 0.2, d * 0.66, st.ground.paving);
    let y = mass(h, 0, 0.03, -d / 2 + back / 2, w - 0.1, n, back, "win_balcony"); roof(h, 0, y, -d / 2 + back / 2, w - 0.12, back, 1);
    for (const s of [-1, 1]) { const x = s * (w / 2 - ww / 2), k = Math.max(1, n - (s > 0 ? 2 : 1)); y = mass(h, x, 0.03, 0, ww, k, d, "balcony_modern", 0.5); roof(h, x, y, 0, ww, d, s > 0 ? 0 : 1); for (let f = 1; f < k; f++) balcony(h, x, 0.03 + f * FLOOR, d / 2, ww * 0.78, (f + (s > 0 ? 1 : 0)) % 2 === 0); }
    for (const s of [-1, 1]) tree(b, c, s * w * 0.12, d * 0.16, 0.55); lamp(b, 0.16, 0.03, d * 0.42, 0.32); return;
  }
  // A light house with balconies that jump from bay to bay.
  const y0 = hall(h), m = Math.max(2, Math.round(w / 0.62)), y = mass(h, 0, y0, 0, w, n - 1, d, v ? "win_wide" : "balcony_modern", 0.5);
  for (let f = 0; f < n - 1; f++) around(b, w, d, (len, z, side) => { const k = side ? Math.max(1, Math.round(len / 0.62)) : m, s = len / k; for (let i = (f + (side ? 1 : 0)) % 2; i < k; i += 2) balcony(h, (i + 0.5) * s - len / 2, y0 + f * FLOOR + 0.005, z, s * 0.94, (i + f) % 3 === 0); });
  roof(h, 0, y, 0, w, d);
}

// ── Offices ──

function offices(h: House, v: number): void {
  const { b, c, w, d, n } = h;
  const y = hall(h), glass: LayerName = v === 1 ? "glass" : v === 2 ? "bands" : v === 3 ? "win_wide" : "glass";
  const ribs = (y0: number, ww: number, dd: number, z: number, k: number, every: number) => { b.push().move(0, 0, z); b.paint(h.pale).glow(0.04); around(b, ww, dd, (len, q) => { const m = Math.max(1, Math.round(len / every)); for (let i = 0; i <= m; i++) bit(b, (i / m - 0.5) * (len - 0.05), y0, q + 0.022, 0.05, k * FLOOR, 0.06); }); b.pop(); };
  if (v === 1 && n > 2 && w > 1.6) { // Glass boxes, stacked a little askew.
    const parts = clamp(Math.round((n - 1) / 3), 2, 5); let left = n - 1, q = y;
    for (let i = 0; i < parts; i++) { const k = Math.ceil(left / (parts - i)), ww = w * (0.84 - (i % 2) * 0.1), dd = d * (0.9 - (i % 2) * 0.08), x = (i % 2 ? 1 : -1) * w * 0.07; b.push().move(x, 0, -d * 0.03); q = mass(h, 0, q, 0, ww, k, dd, i % 2 ? "win_wide" : "glass", 0.5); left -= k; if (left) { deck(b, 0, q + 0.003, 0, ww, dd, c.style.ground.lawn, "grass"); for (const s of [-1, 1]) shrub(b, c, s * ww * 0.44, q, dd * 0.44, 0.08); } else roof(h, 0, q, 0, ww, dd, 2); b.pop(); }
    return;
  }
  if (v === 2 && Math.min(w, d) > 1.4) { // A round corner of glass where the two streets meet.
    const R = Math.min(w, d) * 0.27, x = w / 2 - R, z = d / 2 - R, k = n - 1, q = mass(h, -R * 0.55, y, -R * 0.35, w - R * 1.1, k, d - R * 0.7, glass, 0.46); roof(h, -R * 0.55, q, -R * 0.35, w - R * 1.1, d - R * 0.7);
    b.paint("#ffffff", "glass").cyl(x, y, z, R, (k + 0.4) * FLOOR, { seg: 16, floors: k, bays: Math.max(8, Math.round(R * 14)), cap: false });
    for (let f = 1; f <= k; f += k > 12 ? 3 : 1) b.paint(h.pale).cyl(x, y + f * FLOOR - 0.03, z, R * 1.05, 0.035, { seg: 16 });
    const t = y + (k + 0.4) * FLOOR; b.paint(h.accent).glow(0.12).cyl(x, t, z, R * 1.09, 0.07, { seg: 16 }); garden(b, c, x, t + 0.06, z, R, R, 2); return;
  }
  // Stone ribs before warm glass, or a calm stone grid; tall ones step back.
  const slim = n > 9 ? 0.86 : 1;
  rise(h, y, n - 1, w * slim, d * slim, glass, 0.46, (y0, ww, dd, z, k) => { ribs(y0, ww, dd, z, k, v === 3 ? 0.92 : 0.46); if (v === 3) for (let f = 2; f < k; f += 2) slab(b.paint(h.pale), 0, y0 + f * FLOOR - 0.02, z, ww + 0.09, 0.035, dd + 0.09); });
}

// ── Shops ──

function awnings(h: House, w: number, z: number, y: number, bay = 0.7): void {
  const m = Math.max(1, Math.round(w / bay)), cs = h.c.style.accents;
  for (let i = 0; i < m; i++) h.b.paint(cs[i % cs.length]!, "stripes").awning(((i + 0.5) / m - 0.5) * w, y, z + 0.01, (w / m) * 0.86, 0.22, 0.11);
}
function mall(h: House, v: number): void {
  const { b, c, w, d, n } = h, H0 = 0.5, k = Math.max(1, n - 1);
  b.paint(h.wall, "shopfront").box(0, 0.03, 0, w, H0 - 0.03, d, { floors: 1, bay: 0.62, open: true, foot: 0.05 }); slab(b.paint(h.pale), 0, H0 - 0.03, 0, w + 0.08, 0.06, d + 0.08);
  const y = mass(h, 0, H0 + 0.03, 0, w, k, d, v % 2 ? "bands" : "win_wide", 0.6), ew = clamp(w * 0.3, 0.6, 1.1), eh = Math.min(y + 0.12, 1.5);
  deck(b, 0, y + 0.003, 0, w, d, c.style.flats[0]!, "gravel"); b.paint(h.pale).parapet(0, y, 0, w, d, 0.08, 0.06);
  if (v === 1) { const R = Math.min(w, d) * 0.3; b.paint(h.pale).cyl(0, y, 0, R * 1.1, 0.12, { seg: 16 }); lit(b, () => b.paint("#ffffff", "skylight").dome(0, y + 0.12, 0, R, R * 0.62, 16, 4)); }
  else { b.push().move(0, y, 0); if (v === 2) b.turn(Math.PI / 2); const len = (v === 2 ? w : d) * 0.94, across = (v === 2 ? d : w) * 0.36; b.paint(h.pale).box(0, 0, 0, across + 0.08, 0.06, len + 0.05, { foot: 0 }); b.move(0, 0.06, 0); vault(b, across, len, Math.min(0.42, across * 0.5), { back: v === 2 }); b.pop(); }
  // Cars or green on both sides of the glass.
  if (w > 2.2 && v !== 2) for (const s of [-1, 1]) { const x = s * w * 0.36; if (v === 3 || s < 0) garden(b, c, x, y, 0, w * 0.17, d * 0.8, 4); else { deck(b, x, y + 0.01, 0, w * 0.2, d * 0.86, "#a7a49f", "asphalt"); const m = clamp(Math.floor(d / 0.36), 2, 6); for (let i = 0; i < m; i++) if (i !== 1) { b.push().move(x, y + 0.012, ((i + 0.5) / m - 0.5) * d * 0.8).turn(Math.PI / 2); car(b, ["#e05d4b", "#f3efe4", "#3d6fa3", "#e6b13d", "#59606e"][i % 5]!); b.pop(); } } }
  // Entrance hall of glass that stands out of the front.
  lit(b, () => b.paint(h.pale, "lobby").box(0, 0.03, d / 2 + 0.02, ew, eh - 0.03, 0.3, { floors: 1.99, bay: 0.5, open: true, foot: 0 })); slab(b.paint(h.accent).glow(0.15), 0, eh, d / 2 + 0.05, ew + 0.12, 0.07, 0.44);
  b.paint(h.pale); for (const s of [-1, 1]) bit(b, s * (ew / 2 + 0.03), 0.03, d / 2 + 0.2, 0.06, eh, 0.06);
  for (const s of [-1, 1]) { b.push().move(s * (w / 4 + ew / 4), 0, 0); awnings(h, w / 2 - ew / 2 - 0.08, d / 2, H0 - 0.05); b.pop(); }
}
function shops(h: House, v: number): void {
  const { b, c, r, w, d, n } = h, st = c.style, H = 0.44;
  const m = Math.max(1, Math.round(w / 1.05)), s = w / m;
  for (let i = 0; i < m; i++) { const col = lighten(st.accents[(i + v) % st.accents.length]!, 0.12); b.paint(col, "shopfront").box((i + 0.5) * s - w / 2, 0, 0, s, H, d, { floors: 1, bay: 0.55, open: true, foot: 0.06 }); }
  slab(b.paint(h.pale), 0, H - 0.02, 0, w + 0.08, 0.06, d + 0.08); awnings(h, w, d / 2, H - 0.05, s);
  const y0 = H + 0.04;
  if (n < 2) { roof(h, 0, y0, 0, w, d, v % 2); if (v === 2) { b.push().move(0, y0, 0); vault(b, w * 0.3, d * 0.9, 0.3); b.pop(); } return; }
  if (v === 1) { // Upper floors set back behind a terrace over the shops.
    const dd = d * 0.7, z = -d * 0.15, y = mass(h, 0, y0, z, w, n - 1, dd, "win_wide", 0.5); deck(b, 0, y0 + 0.003, z + dd / 2 + d * 0.15, w, d * 0.3, "#cfa477", "wood"); hedge(b, c, 0, y0, d / 2 - 0.04, w * 0.96, 0.06, 0.09); if (d > 1.4) for (let i = 0; i < m; i++) { b.push().move(0, y0 - 0.03, 0); table(b, (i + 0.5) * s - w / 2, d * 0.34, st.accents[i % st.accents.length]!); b.pop(); } roof(h, 0, y, z, w, dd); return;
  }
  const y = mass(h, 0, y0, 0, w, n - 1, d, v === 2 ? "win_arch" : v === 3 ? "win_brick" : r.pick(st.looks.shopping.windows), 0.46, v === 3 ? "#cf8261" : h.wall);
  if (v === 0 || n > 6 || Math.min(w, d) > 2.6) roof(h, 0, y, 0, w, d); else b.paint(r.pick(st.roofs), st.roofLayer).hip(0, y, 0, w, d, Math.min(w, d) * 0.28);
}

/** A house of the property company. `mine` adds the flag and the sign that make it yours. */
const house = (mine: boolean): ModelFn => (b, c) => {
  const { w, d, style: st } = c, r = rand(c), kind = c.look === "office" || c.look === "mall" || c.look === "retail" ? c.look : "residential";
  const n = clamp(Math.round(c.floors ?? { residential: 5, office: 7, mall: 3, retail: 2 }[kind]), 1, 40), v = Math.floor(c.seed * 997) % (kind === "residential" ? 5 : 4);
  const fore = clamp(d * (kind === "mall" ? 0.3 : 0.19), 0.3, kind === "mall" ? 1.2 : 0.8), bw = w * 0.93, bd = d - fore - 0.08, zc = -d / 2 + 0.05 + bd / 2, zf = zc + bd / 2;
  const look = kind === "office" ? st.looks.business : kind === "residential" ? st.looks.residential : st.looks.shopping, wall = mix(r.pick(look.walls), "#fbf1e0", kind === "office" ? 0.35 : 0.25), accent = c.accent ?? (mine ? OWN : r.pick(st.accents));
  const h: House = { b, c, r, w: bw, d: bd, n, wall: mix(wall, st.trim, 0.12), pale: lighten(st.trim, 0.3), accent };
  court(b, c, lighten(st.ground.paving, 0.14), [[0, d / 2 - 0.35], [w / 2 - 0.6, d / 2 - 0.35]]);
  b.push().move(0, 0, zc); kind === "residential" ? homes(h, v) : kind === "office" ? offices(h, v) : kind === "mall" ? mall(h, v) : shops(h, v); b.pop();
  // Life in front of the door.
  if (kind === "mall" && fore > 0.6 && w > 2.2) {
    const pw = w * 0.36, px = -w / 2 + pw / 2 + 0.1, pz = d / 2 - 0.3, m = Math.max(2, Math.floor(pw / 0.27)); deck(b, px, 0.036, pz, pw, 0.5, "#9b9a99", "asphalt");
    for (let i = 0; i <= m; i++) deck(b, px + (i / m - 0.5) * pw * 0.98, 0.04, pz, 0.016, 0.44, "#f7f2e6", "plain");
    for (let i = 0; i < m; i++) if ((i + v) % 4 !== 2) { b.push().move(px + ((i + 0.5) / m - 0.5) * pw * 0.98, 0.04, pz); car(b, ["#e05d4b", "#f3efe4", "#3d6fa3", "#e6b13d"][(i + v) % 4]!); b.pop(); }
    tree(b, c, w * 0.24, d / 2 - 0.3, 0.6); bench(b, w * 0.36, d / 2 - 0.3);
  } else if (kind === "residential") { for (const s of [-1, 1]) hedge(b, c, s * w * 0.31, 0.03, d / 2 - 0.07, w * 0.28, 0.09, 0.1); if (w > 1.6) { tree(b, c, -w / 2 + 0.26, d / 2 - 0.22, 0.55); bike(b, w * 0.13, d / 2 - 0.1, accent); } }
  else if (kind === "office") { for (const s of [-1, 1]) topiary(b, c, s * 0.3, 0.03, zf + 0.14, 0.3); slab(b.paint(accent).glow(0.12), 0, G - 0.12, zf + 0.12, 0.7, 0.045, 0.28); if (w > 2) { tree(b, c, -w * 0.36, d / 2 - 0.22, 0.6); bench(b, -w * 0.18, d / 2 - 0.12); } }
  else { if (fore > 0.42) { table(b, -w * 0.3, d / 2 - 0.18, accent); table(b, w * 0.1, d / 2 - 0.18, accent); } topiary(b, c, -w * 0.08, 0.03, d / 2 - 0.14, 0.28); }
  if (mine) { flag(b, w / 2 - 0.42, 0.03, d / 2 - 0.09, 0.78, accent, { s: 1.05 }); if (kind !== "residential" || v !== 2) sign(b, "house", -w * 0.33, kind === "mall" ? 0.68 : 0.62, zf + (kind === "residential" ? 0.17 : 0.09), 0.24, accent); }
};
const own = house(true), other = house(false);

/** Board on two posts at the street, with an emblem. */
function board(b: MeshBuilder, x: number, z: number, kind: "key" | "house", color: string, s = 0.34): void {
  b.paint("#fbf5e6"); for (const k of [-1, 1]) bit(b, x + k * s * 0.62, 0.03, z - 0.02, 0.035, 0.34 + s * 1.2, 0.035);
  bit(b.paint(color), x, 0.3, z, s * 1.4, s * 1.2, 0.03); sign(b, kind, x, 0.3 + s * 0.6, z + 0.02, s * 0.86, color);
}

/** The building with a banner down its front and a board at the street. */
const forSale: ModelFn = (b, c) => {
  other(b, c); const { w, d } = c, kind = c.look ?? "residential", n = clamp(Math.round(c.floors ?? 5), 1, 40), fore = clamp(d * (kind === "mall" ? 0.3 : 0.19), 0.3, kind === "mall" ? 1.2 : 0.8), z = d / 2 - fore + (kind === "residential" ? 0.14 : 0.06);
  if (n > 2) { const h = clamp(n * FLOOR * 0.42, 0.5, 1.5), bw = clamp(w * 0.2, 0.34, 0.52), x = -w * 0.26, y = G + 0.12;
    bit(b.paint("#fffaf0"), x, y - 0.02, z, bw + 0.05, h + 0.04, 0.02); bit(b.paint(SALE).glow(0.18), x, y, z + 0.012, bw, h, 0.02); sign(b, "house", x, y + h - bw * 0.52, z + 0.045, bw * 0.72, SALE);
    b.paint("#fffaf0").glow(0.3); for (let i = 0; i < 2; i++) bit(b, x, y + 0.07 + i * 0.075, z + 0.034, bw * (0.66 - i * 0.2), 0.032, 0.006); }
  board(b, w * 0.24, d / 2 - 0.06, "house", SALE, 0.32);
};

/** An empty shop unit in a house of this town. */
const toLet: ModelFn = (b, c) => {
  const { w, d, style: st } = c, r = rand(c), look = st.looks.shopping, wall = r.pick(look.walls), bw = w * 0.96, bd = d - 0.3, H = 0.46, up = c.floors ? clamp(c.floors - 1, 0, 5) : r.int(1, 2), top = H + up * FLOOR;
  court(b, c, lighten(st.ground.paving, 0.1), [[0, d / 2 - 0.4]]);
  b.push().move(0, 0.03, -0.12);
  b.paint(lighten(wall, 0.12), "papered").box(0, 0, 0, bw, H, bd, { floors: 0.99, bay: 0.66, open: true, foot: 0 });
  if (up) b.paint(wall, r.pick(look.windows)).box(0, H, 0, bw, up * FLOOR, bd, { floors: up, bay: 0.44, open: true, foot: 0 });
  slab(b.paint(st.trim), 0, H - 0.01, 0, bw + 0.08, 0.05, bd + 0.08); slab(b, 0, top - 0.02, 0, bw + 0.08, 0.05, bd + 0.08);
  const color = r.pick(st.roofs); b.paint(color, st.roofLayer).hip(0, top + 0.03, 0, bw, bd, Math.min(bw, bd) * 0.28, { over: 0.06 }); b.paint(lighten(wall, 0.25)).box(bw * 0.26, top + 0.1, -bd * 0.15, 0.13, Math.min(bw, bd) * 0.28, 0.13, { foot: 0 });
  // Green board over the whole front, a big key that sticks out above it.
  const lw = Math.min(bw * 0.8, 1.7); bit(b.paint(GREEN).glow(0.22), 0, H - 0.09, bd / 2 + 0.03, lw, 0.2, 0.05); bit(b.paint("#fffaf0").glow(0.4), 0, H - 0.065, bd / 2 + 0.058, lw - 0.05, 0.012, 0.006); bit(b, 0, H + 0.073, bd / 2 + 0.058, lw - 0.05, 0.012, 0.006);
  sign(b, "key", 0, H + 0.1, bd / 2 + 0.1, 0.42, GREEN);
  // Rolled-up awning, a few boxes left behind.
  b.pop(); bit(b.paint("#c99a63"), -bw * 0.3, 0.03, d / 2 - 0.17, 0.13, 0.1, 0.11); bit(b.paint("#d9ae78"), -bw * 0.3 + 0.13, 0.03, d / 2 - 0.15, 0.1, 0.07, 0.09);
  topiary(b, c, bw * 0.4, 0.03, d / 2 - 0.14, 0.3); lamp(b, -bw * 0.46, 0.03, d / 2 - 0.08, 0.36);
};

/** Building land: grass, a heap of sand, stakes with a line between them. */
const land: ModelFn = (b, c) => {
  const { w, d, style: st } = c, r = rand(c);
  court(b, c, st.ground.lawn, [], "grass"); fence(b, w, d, "#e0b98a", false);
  deck(b, 0, 0.038, -d * 0.04, w * 0.6, d * 0.52, mix(st.ground.dirt, st.ground.lawn, 0.12), "gravel");
  const X = w * 0.27, Z = d * 0.23, z0 = -d * 0.04, p = [[-X, z0 + Z], [X, z0 + Z], [X, z0 - Z], [-X, z0 - Z]] as const;
  p.forEach(([x, z], i) => { const [u, q] = p[(i + 1) % 4]!; bit(b.paint("#e8ddc4"), x, 0.03, z, 0.03, 0.2, 0.03); bit(b.paint(SALE), x, 0.2, z, 0.036, 0.04, 0.036); b.paint("#fffaf0").beam([x, 0.17, z], [u, 0.17, q], 0.009); });
  heap(b, w * 0.3, -d * 0.3, clamp(Math.min(w, d) * 0.12, 0.14, 0.32)); heap(b, w * 0.3 - 0.3, -d * 0.33, clamp(Math.min(w, d) * 0.07, 0.09, 0.2));
  tree(b, c, -w * 0.36, -d * 0.34, 0.7); if (w > 2.4) tree(b, c, -w * 0.38, d * 0.24, 0.5);
  for (let i = 0; i < 5; i++) shrub(b, c, r.range(-0.44, 0.44) * w, 0.03, (i % 2 ? 0.36 : -0.42) * d, r.range(0.05, 0.1));
  board(b, w * 0.2, d / 2 - 0.12, "house", c.accent ?? GREEN, clamp(w * 0.15, 0.24, 0.38));
};

/** Property on the map: units to let, land, buildings, hotels, factories and building sites. */
const grows = (f: ModelFn): ModelFn => (b, c) => works(b, c, f);
export const estate = {
  to_let: toLet, land, for_sale: forSale, building: grows(own), construction: (b, c) => works(b, { ...c, progress: c.progress ?? 0.45 }, own),
  hotel: grows(hotel), roastery: grows(roastery), datacenter: grows(datacenter), stadium: grows(stadium),
} satisfies Partial<Record<ModelId, ModelFn>>;
