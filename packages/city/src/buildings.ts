import { Rand, type BuildForm, type Lot } from "@b2b/plan";
import { darken, lighten, mix, type MeshBuilder, type Rgb } from "./mesh";
import { edgeWorks } from "./edgeworks";
import type { LayerName } from "./layers";
import { quarterHouse } from "./quarter";
import type { CityStyle, RoofKind } from "./styles";

/** Height of the sidewalk: buildings stand on it. */
export const CURB = 0.06;
/** Height of a normal floor and of a ground floor. */
export const FLOOR = 0.3, GROUND_FLOOR = 0.36;

/** Four walls with different tiles for the street side and the party walls. */
export function shell(b: MeshBuilder, w: number, d: number, y: number, h: number, color: string | Rgb, front: LayerName, side: LayerName, floors: number, o: { bay?: number; foot?: number } = {}): void {
  const opt = { floors, bay: o.bay ?? 0.42, foot: o.foot ?? 0.05, open: true };
  b.paint(color, front).box(0, y, 0, w, h, d, { ...opt, skip: "rl" });
  const plain = side === "stucco" || side === "brick" || side === "stone" || side === "plain";
  b.paint(color, side).box(0, y, 0, w, h, d, plain ? { open: true, skip: "fb", foot: opt.foot } : { ...opt, skip: "fb" });
}

function roofTop(b: MeshBuilder, r: Rand, st: CityStyle, kind: RoofKind, w: number, d: number, y: number, wall: string): void {
  const color = r.pick(st.roofs);
  switch (kind) {
    case "hip": b.paint(color, st.roofLayer).hip(0, y, 0, w, d, Math.min(w, d) * r.range(0.26, 0.36)); chimney(b, r, w, d, y, wall); break;
    case "gable": b.paint(color, st.roofLayer).gable(0, y, 0, w, d, Math.min(w, d) * r.range(0.3, 0.42), { axis: r.chance(0.7) ? "x" : "z", wall }); chimney(b, r, w, d, y, wall); break;
    case "mansard": {
      const h = 0.36;
      b.paint(color, st.roofLayer).box(0, y, 0, w + 0.05, h, d + 0.05, { taper: 0.8, foot: 0, top: { color: darken(color, 0.12), layer: "metal" } });
      const n = Math.max(1, Math.round(w / 0.55));
      for (let i = 0; i < n; i++) { const x = -w / 2 + ((i + 0.5) * w) / n; b.paint(st.trim, "plain").box(x, y + 0.05, d / 2 - 0.06, 0.2, 0.22, 0.12, { foot: 0 }); b.paint("#5d7c92", "plain").glow(0.5).quad([x - 0.07, y + 0.08, d / 2 + 0.003], [x + 0.07, y + 0.08, d / 2 + 0.003], [x + 0.07, y + 0.23, d / 2 + 0.003], [x - 0.07, y + 0.23, d / 2 + 0.003]); }
      chimney(b, r, w * 0.8, d * 0.8, y + 0.2, wall);
      break;
    }
    case "terrace": {
      flatRoof(b, r, st, w, d, y, wall, false);
      b.paint("#c99b6b", "wood").box(w * 0.05, y + 0.005, d * 0.12, w * 0.7, 0.02, d * 0.5, { foot: 0 });
      const c = r.pick(st.accents);
      for (let i = 0; i < 2; i++) parasol(b, (i - 0.5) * w * 0.4, y + 0.02, d * (0.05 + 0.18 * i), 0.17, c);
      for (let i = 0; i < 3; i++) b.paint(st.leaves.bush[1], "leaf").ball(-w * 0.38 + i * w * 0.38, y + 0.09, -d * 0.33, 0.1, 6, 4);
      break;
    }
    case "dome": b.paint(st.trim, "plain").cyl(0, y, 0, Math.min(w, d) * 0.32, 0.12, { seg: 14 }); b.paint(color, "plain").dome(0, y + 0.12, 0, Math.min(w, d) * 0.3); break;
    case "pagoda": b.paint(color, st.roofLayer).hip(0, y, 0, w, d, 0.24, { over: 0.2 }); b.paint(st.trim, "plain").box(0, y + 0.16, 0, w * 0.5, 0.2, d * 0.5); b.paint(color, st.roofLayer).hip(0, y + 0.36, 0, w * 0.52, d * 0.52, 0.26, { over: 0.16 }); break;
    default: flatRoof(b, r, st, w, d, y, wall, true);
  }
}

/** A roof window: a small house on the slope, looking to the front. */
function dormer(b: MeshBuilder, st: CityStyle, x: number, y: number, z: number, color: string, wall: string): void {
  b.paint(lighten(wall, 0.15), "plain").box(x, y, z - 0.09, 0.2, 0.17, 0.2, { foot: 0 }).paint("#5d7c92", "plain").glow(0.55).box(x, y + 0.04, z + 0.012, 0.12, 0.1, 0.01, { foot: 0 });
  b.paint(color, st.roofLayer).gable(x, y + 0.17, z - 0.09, 0.2, 0.22, 0.09, { axis: "z", over: 0.03, wall });
}

/** Four sloping wings around a yard with a tree: for buildings that are too deep for one roof. */
function courtyard(b: MeshBuilder, r: Rand, st: CityStyle, w: number, d: number, y: number, wall: string, sloped: boolean): void {
  const t = Math.min(0.95, Math.min(w, d) * 0.3), X = w / 2, Z = d / 2, x = X - t, z = Z - t, o = 0.07, color = r.pick(st.roofs), h = 0.32, low = Math.max(-0.75, 0.38 - y);
  // The yard lies lower: only its back walls can be seen.
  b.paint(st.ground.lawn, "grass").flat([[-x, -z], [x, -z], [x, z], [-x, z]], y + low);
  b.paint(darken(wall, 0.05), "win_classic").quad([-x, y + low, -z], [x, y + low, -z], [x, y, -z], [-x, y, -z], [0, 0, Math.round((2 * x) / 0.4), 2]).quad([-x, y + low, z], [-x, y + low, -z], [-x, y, -z], [-x, y, z], [0, 0, Math.round((2 * z) / 0.4), 2]);
  b.paint(st.ground.paving, "paving").box(0, y + low, 0, 2 * x, 0.012, 0.22, { foot: 0 });
  for (const s of [-1, 1]) b.paint(mix(st.leaves.tree[0], st.leaves.tree[1], 0.5), "leaf").sway(0.4).ball(s * x * 0.5, y + low + 0.28, -z * 0.3, Math.min(0.3, x * 0.5), 7, 5);
  if (sloped) {
    b.paint(color, st.roofLayer);
    const mX = X - t / 2, mZ = Z - t / 2, T = [0, 0, w * 1.4, 1] as const, U = [0, 0, d * 1.4, 1] as const, A = X + o, B = Z + o;
    b.quad([-A, y, B], [A, y, B], [mX, y + h, mZ], [-mX, y + h, mZ], T).quad([A, y, B], [A, y, -B], [mX, y + h, -mZ], [mX, y + h, mZ], U).quad([A, y, -B], [-A, y, -B], [-mX, y + h, -mZ], [mX, y + h, -mZ], T).quad([-A, y, -B], [-A, y, B], [-mX, y + h, mZ], [-mX, y + h, -mZ], U);
    b.quad([-x, y, -z], [x, y, -z], [mX, y + h, -mZ], [-mX, y + h, -mZ], T).quad([-x, y, z], [-x, y, -z], [-mX, y + h, -mZ], [-mX, y + h, mZ], U).quad([x, y, z], [-x, y, z], [-mX, y + h, mZ], [mX, y + h, mZ], T).quad([x, y, -z], [x, y, z], [mX, y + h, mZ], [mX, y + h, -mZ], U);
    const n = Math.max(1, Math.floor(w / 0.75));
    if (r.chance(0.7)) for (let i = 0; i < n; i++) dormer(b, st, -X + ((i + 0.5) * w) / n, y + 0.07, Z - t * 0.13, color, wall);
    for (const [cx, cz] of [[-mX * 0.4, -mZ], [mX, -mZ * 0.3]] as const) b.paint(lighten(wall, 0.2), "plain").box(cx, y + 0.1, cz, 0.13, 0.42, 0.13, { foot: 0 });
  } else {
    b.paint(r.pick(st.flats), "gravel");
    for (const [px, pz, pw, pd] of [[0, Z - t / 2, w, t], [0, -Z + t / 2, w, t], [X - t / 2, 0, t, 2 * z], [-X + t / 2, 0, t, 2 * z]] as const) b.flat([[px - pw / 2, pz - pd / 2], [px + pw / 2, pz - pd / 2], [px + pw / 2, pz + pd / 2], [px - pw / 2, pz + pd / 2]], y);
    b.paint(lighten(wall, 0.25), "plain").parapet(0, y, 0, w, d, 0.09, 0.06);
    b.paint("#d9d5cc", "plain").box(-X * 0.4, y, -Z + t / 2, 0.42, 0.22, 0.34); b.paint("#c3c7c8", "metal").box(X * 0.35, y, -Z + t / 2, 0.22, 0.13, 0.2).box(X - t / 2, y, 0, 0.22, 0.13, 0.22);
    b.paint("#c99b6b", "wood").box(-X * 0.1, y, Z - t / 2, w * 0.4, 0.02, t * 0.6, { foot: 0 }); const c = r.pick(st.accents); for (const s of [-1, 1]) parasol(b, -X * 0.1 + s * w * 0.12, y + 0.02, Z - t / 2, 0.16, c);
  }
}

function chimney(b: MeshBuilder, r: Rand, w: number, d: number, y: number, wall: string): void {
  if (!r.chance(0.7)) return;
  const x = r.range(-0.3, 0.3) * w, z = -d * 0.18;
  b.paint(lighten(wall, 0.2), "plain").box(x, y, z, 0.13, Math.min(w, d) * 0.36 + 0.1, 0.13, { foot: 0 });
  b.paint("#a65a3c", "plain").box(x, y + Math.min(w, d) * 0.36 + 0.1, z, 0.08, 0.07, 0.08, { foot: 0 });
}

export function flatRoof(b: MeshBuilder, r: Rand, st: CityStyle, w: number, d: number, y: number, wall: string | Rgb, clutter: boolean): void {
  b.paint(r.pick(st.flats), "gravel").flat([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], y + 0.006);
  b.paint(lighten(wall, 0.25), "plain").parapet(0, y, 0, w, d, 0.09, 0.06);
  if (!clutter) return;
  const g = r.next();
  if (g < 0.3) {
    b.paint("#d9d5cc", "plain").box(-w * 0.2, y, -d * 0.18, Math.min(0.5, w * 0.28), 0.22, Math.min(0.5, d * 0.3));
    for (let i = 0; i < 2; i++) b.paint("#c3c7c8", "metal").box(w * (0.08 + i * 0.2), y, d * 0.12, 0.2, 0.13, 0.2);
  } else if (g < 0.55) {
    b.paint(mix(st.leaves.bush[0], st.ground.lawn, 0.6), "grass").box(0, y, 0, w * 0.76, 0.04, d * 0.7, { foot: 0 });
    for (let i = 0; i < 4; i++) b.paint(st.leaves.bush[1], "leaf").ball(r.range(-0.3, 0.3) * w, y + 0.1, r.range(-0.26, 0.26) * d, r.range(0.08, 0.14), 6, 4);
  } else if (g < 0.75) {
    b.paint("#ffffff", "solar").push().move(0, y + 0.1, 0).tilt(0.32).quad([-w * 0.32, 0, d * 0.22], [w * 0.32, 0, d * 0.22], [w * 0.32, 0, -d * 0.22], [-w * 0.32, 0, -d * 0.22], [0, 0, Math.max(1, Math.round(w)), 1]).pop();
  } else {
    b.paint("#b98a63", "wood").cyl(w * 0.16, y + 0.1, -d * 0.1, 0.17, 0.26, { seg: 9 }); b.paint("#8a6a4f", "plain").cyl(w * 0.16, y + 0.36, -d * 0.1, 0.19, 0.12, { r2: 0.02, seg: 9 });
    b.paint("#d9d5cc", "plain").box(-w * 0.24, y, d * 0.1, 0.32, 0.2, 0.32);
  }
}

export function parasol(b: MeshBuilder, x: number, y: number, z: number, r: number, color: string): void {
  b.paint("#efe6d6", "plain").box(x, y, z, 0.025, 0.24, 0.025, { foot: 0 });
  b.paint(color, "stripes").cyl(x, y + 0.2, z, r, 0.1, { r2: 0.01, seg: 8, bays: 4 });
}

/** What gets the small things of the city on its roof and at its door. */
const ORDINARY: ReadonlySet<BuildForm> = new Set(["row", "block", "tower", "villa", "hall", "campus"]);

/** The ordinary building on a lot. Local axes: the front is +z, the lot is `w` wide and `d` deep. */
export function filler(b: MeshBuilder, lot: Lot, st: CityStyle): void {
  const w = lot.face % 2 ? lot.d : lot.w, d = lot.face % 2 ? lot.w : lot.d;
  const r = new Rand(Math.floor(lot.seed * 2 ** 30));
  b.seed = Math.floor(lot.seed * 255);
  b.push().move(lot.x, CURB, lot.z).turn((lot.face * Math.PI) / 2);
  const look = st.looks[lot.district], wall = r.pick(look.walls), win = r.pick(look.windows), base = r.pick(look.ground), roof = new Rand(r.int(0, 1e9)).weighted(look.roof);
  let top = 0;
  switch (lot.form) {
    case "row": case "block": {
      const H = top = GROUND_FLOOR + (lot.floors - 1) * FLOOR;
      const side: LayerName = lot.corner || lot.form === "block" ? win : "stucco";
      shell(b, w, d, 0, GROUND_FLOOR, base === "shopfront" ? lighten(r.pick(st.accents), 0.15) : darken(wall, 0.06), base, lot.corner ? base : "stucco", 1, { bay: base === "shopfront" ? 0.6 : 0.45 });
      if (lot.floors > 1) shell(b, w, d, GROUND_FLOOR, H - GROUND_FLOOR, wall, win, side, lot.floors - 1);
      b.paint(st.trim, "plain").box(0, GROUND_FLOOR - 0.02, 0, w + 0.05, 0.04, d + 0.05, { foot: 0 });
      const sloped = roof === "hip" || roof === "gable", yard = Math.min(w, d) > 2.3 && lot.floors > 1 && (sloped || roof === "flat" || roof === "terrace");
      if (yard) b.parapet(0, H - 0.03, 0, w + 0.08, d + 0.08, 0.06, 0.1); else b.box(0, H - 0.03, 0, w + 0.08, 0.06, d + 0.08, { foot: 0 });
      if (base === "shopfront" && r.chance(0.75)) b.paint(r.pick(st.accents), "stripes").awning(0, GROUND_FLOOR - 0.03, d / 2, w * 0.86);
      if (lot.form === "block" && lot.floors > 2 && r.chance(0.6)) {
        const n = Math.max(1, Math.round(w / 0.9));
        for (let f = 1; f < lot.floors; f++) for (let i = 0; i < n; i++) { const x = -w / 2 + ((i + 0.5) * w) / n, y = GROUND_FLOOR + (f - 1) * FLOOR + 0.03; b.paint(st.trim, "plain").box(x, y, d / 2 + 0.08, 0.5, 0.03, 0.17, { foot: 0 }); b.paint(lighten(wall, 0.35), "plain").box(x, y + 0.03, d / 2 + 0.155, 0.5, 0.09, 0.02, { foot: 0 }); }
      }
      if (yard) { courtyard(b, r, st, w, d, H + 0.03, wall, sloped); break; }
      if (lot.form === "row" && sloped && d > 1 && r.chance(0.35)) { const c = r.pick(st.roofs), n = Math.max(1, Math.round(w / 0.8)); for (let i = 0; i < n; i++) dormer(b, st, -w / 2 + ((i + 0.5) * w) / n, H + 0.06, d / 2 - 0.1, c, wall); }
      roofTop(b, r, st, lot.form === "block" && (roof === "gable" || roof === "hip") && lot.floors > 4 ? "flat" : roof, w, d, H + 0.03, wall);
      break;
    }
    case "tower": top = tower(b, r, st, w, d, lot.floors); break;
    case "villa": {
      const H = top = 0.02 + lot.floors * FLOOR;
      shell(b, w, d, 0, H, wall, win, win, lot.floors, { bay: 0.46 });
      if (r.chance(0.5)) { const ww = w * 0.55; b.push().move(w * 0.18, 0, d / 2 + 0.16); b.paint(lighten(wall, 0.2), "doors").box(0, 0, 0, ww, 0.3, 0.34, { floors: 1, bay: 0.5, open: true }); b.paint(r.pick(st.roofs), st.roofLayer).gable(0, 0.3, 0, ww, 0.36, 0.2, { axis: "z", wall }); b.pop(); }
      else { b.paint("#7a5a44", "plain").box(-w * 0.1, 0, d / 2 + 0.01, 0.16, 0.24, 0.02, { foot: 0 }); b.paint(st.trim, "plain").box(-w * 0.1, 0.25, d / 2 + 0.07, 0.3, 0.03, 0.16, { foot: 0 }); }
      roofTop(b, r, st, roof, w, d, H, wall);
      break;
    }
    case "hall": top = hall(b, r, st, w, d, lot.floors, wall, win); break;
    case "campus": {
      const H = top = 0.4 + (lot.floors - 1) * 0.34;
      shell(b, w, d, 0, H, wall, win, win, lot.floors, { bay: 0.5 });
      b.paint(st.trim, "stone").box(0, 0, 0, w + 0.06, 0.1, d + 0.06, { foot: 0 }); b.box(0, H - 0.04, 0, w + 0.1, 0.07, d + 0.1, { foot: 0 });
      b.paint(r.pick(st.roofs), st.roofLayer).hip(0, H + 0.03, 0, w, d, Math.min(w, d) * 0.3);
      const pw = Math.min(1.5, w * 0.34);
      b.push().move(0, 0, d / 2 + 0.18); b.paint(st.trim, "stone").box(0, 0, 0, pw, 0.08, 0.5, { foot: 0 });
      for (let i = 0; i < 5; i++) b.paint(st.trim, "plain").cyl(-pw / 2 + 0.1 + (i * (pw - 0.2)) / 4, 0.08, 0.1, 0.05, H * 0.72, { seg: 7, cap: false });
      b.paint(st.trim, "plain").box(0, 0.08 + H * 0.72, 0, pw, 0.09, 0.42, { foot: 0 }); b.paint(lighten(wall, 0.1), "plain").gable(0, 0.17 + H * 0.72, 0, pw, 0.42, 0.26, { axis: "z", wall: st.trim }); b.pop();
      break;
    }
    case "works": case "depot": case "tanks": case "silos": edgeWorks(b, r, st, lot.form, w, d); break;
    case "church": case "school": case "market": case "clinic": case "firehouse": case "cinema": top = quarterHouse(b, r, st, lot.form, w, d); break;
    case "empty": break;
  }
  if (ORDINARY.has(lot.form)) st.touch?.(b, lot, { w, d, h: top }, r);
  b.pop();
  b.seed = 0;
}

/** Returns the height of its roof. */
function tower(b: MeshBuilder, r: Rand, st: CityStyle, w: number, d: number, floors: number): number {
  const layer = r.pick(st.towers.layers), wall = r.pick(st.towers.walls), crown = r.pick(st.towers.crowns), fh = 0.28;
  const pod = r.chance(0.7) ? 0.5 : 0.36, kind = r.next();
  b.paint(wall, "shopfront").box(0, 0, 0, w, pod, d, { floors: 1, bay: 0.62, top: { color: r.pick(st.flats), layer: "paving" } });
  b.paint(st.trim, "plain").box(0, pod, 0, w + 0.04, 0.05, d + 0.04, { foot: 0, top: { color: r.pick(st.flats), layer: "paving" } });
  let y = pod + 0.05, tw = w * r.range(0.68, 0.84), td = d * r.range(0.68, 0.84), left = floors;
  const body = (n: number, bw: number, bd: number) => { b.paint(wall, layer).box(0, y, 0, bw, n * fh, bd, { floors: n, bay: 0.5, foot: 0, open: true }); y += n * fh; };
  if (kind < 0.24) {
    const rr = Math.min(tw, td) / 2;
    b.paint(wall, layer).cyl(0, y, 0, rr, left * fh, { seg: 18, floors: left, bays: Math.round(rr * 12), cap: false }); y += left * fh;
    b.paint(crown, "plain").cyl(0, y, 0, rr * 1.03, 0.1, { seg: 18 }); b.paint(crown, "plain").cyl(0, y + 0.1, 0, rr * 0.5, 0.24, { seg: 12 });
  } else {
    if (kind < 0.62) while (left > 6) { const n = Math.ceil(left * r.range(0.45, 0.65)); body(n, tw, td); b.paint(crown, "plain").box(0, y, 0, tw + 0.05, 0.06, td + 0.05, { foot: 0, top: { color: st.ground.lawn, layer: "grass" } }); y += 0.06; left -= n; tw *= 0.78; td *= 0.78; }
    body(left, tw, td);
    if (kind > 0.85) {
      b.paint(wall, layer).box(0, y, 0, tw, 0.5, td, { floors: 1, bay: 0.5, foot: 0, taper: 0.5, top: { color: crown, layer: "metal" } }); y += 0.5;
      b.paint("#dfe5e8", "plain").box(0, y, 0, 0.05, 0.7, 0.05, { foot: 0 }); b.paint("#ff6b57", "plain").glow(1).box(0, y + 0.7, 0, 0.07, 0.07, 0.07, { foot: 0 });
    } else {
      b.paint(crown, "gravel").flat([[-tw / 2, -td / 2], [tw / 2, -td / 2], [tw / 2, td / 2], [-tw / 2, td / 2]], y); b.paint(crown, "plain").parapet(0, y, 0, tw, td, 0.14, 0.07);
      b.paint("#cfd4d4", "metal").box(-tw * 0.12, y, -td * 0.1, tw * 0.4, 0.24, td * 0.36);
      if (kind > 0.74) { b.paint("#c7b49a", "plain").cyl(tw * 0.22, y, td * 0.18, 0.2, 0.05, { seg: 12 }); }
    }
  }
  for (const s of [-1, 1]) b.paint(st.leaves.bush[1], "leaf").ball(s * (w / 2 - 0.2), pod + 0.15, d / 2 - 0.2, 0.13, 6, 4);
  return y;
}

function hall(b: MeshBuilder, r: Rand, st: CityStyle, w: number, d: number, floors: number, wall: string, win: LayerName): number {
  const H = 0.46 + (floors - 1) * FLOOR, c = r.pick(st.accents), k = r.next();
  shell(b, w, d, 0, 0.46, wall, "shopfront", "shopfront", 1, { bay: 0.7 });
  if (floors > 1) shell(b, w, d, 0.46, H - 0.46, wall, win === "win_shutter" ? "win_wide" : win, win, floors - 1, { bay: 0.5 });
  b.paint(st.trim, "plain").box(0, H - 0.03, 0, w + 0.08, 0.08, d + 0.08, { foot: 0 });
  b.paint(c, "stripes").awning(0, 0.42, d / 2, w * 0.92, 0.3, 0.13);
  const y = H + 0.05;
  if (k < 0.4) { // vaulted market roof
    const n = 8, rows = [-w / 2, w / 2].map((x) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI; return [x, y + Math.sin(a) * Math.min(0.7, d * 0.24), Math.cos(a) * (d / 2)] as const; }));
    b.paint(r.pick(st.roofs), "metal").surface([rows[1]!, rows[0]!], Math.round(d * 2), w);
    b.paint("#a9d3e6", "glass").glow(0.3).box(0, y + Math.min(0.7, d * 0.24) - 0.05, 0, w * 0.8, 0.1, d * 0.2, { floors: 1, bay: 0.4 });
    for (const s of [-1, 1]) { const p = Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI; return [Math.cos(a) * (d / 2), Math.sin(a) * Math.min(0.7, d * 0.24)] as const; }); for (let i = 0; i < n; i++) { const [z0, y0] = p[i]!, [z1, y1] = p[i + 1]!; b.paint(lighten(wall, 0.2), "plain"); if (s > 0) b.tri([w / 2 - 0.02, y, 0], [w / 2 - 0.02, y + y0, z0], [w / 2 - 0.02, y + y1, z1]); else b.tri([-w / 2 + 0.02, y, 0], [-w / 2 + 0.02, y + y1, z1], [-w / 2 + 0.02, y + y0, z0]); } }
  } else if (k < 0.62) { // saw-tooth roof
    const n = Math.max(2, Math.round(d / 0.8)), s = d / n;
    for (let i = 0; i < n; i++) { const z1 = d / 2 - i * s, z0 = z1 - s; b.paint(r.pick(st.flats), "metal").quad([-w / 2, y, z1], [w / 2, y, z1], [w / 2, y + 0.3, z0], [-w / 2, y + 0.3, z0], [0, 0, w * 2, 1]); b.paint("#8fc0d6", "plain").glow(0.4).quad([w / 2, y, z0], [-w / 2, y, z0], [-w / 2, y + 0.3, z0], [w / 2, y + 0.3, z0]); b.paint(wall, "plain").tri([w / 2, y, z1], [w / 2, y, z0], [w / 2, y + 0.3, z0]).tri([-w / 2, y, z0], [-w / 2, y, z1], [-w / 2, y + 0.3, z0]); }
  } else if (k < 0.82) { // department store: a sloping rim around a glass dome
    const m = Math.min(w, d), rim = Math.min(0.5, m * 0.18), top = y + 0.3, iw = w - 2 * rim, id = d - 2 * rim, color = r.pick(st.roofs);
    b.paint(color, st.roofLayer); const X = w / 2 + 0.04, Z = d / 2 + 0.04, x = iw / 2, z = id / 2;
    b.quad([-X, y, Z], [X, y, Z], [x, top, z], [-x, top, z], [0, 0, w * 1.4, 1]).quad([X, y, Z], [X, y, -Z], [x, top, -z], [x, top, z], [0, 0, d * 1.4, 1]).quad([-X, y, -Z], [-X, y, Z], [-x, top, z], [-x, top, -z], [0, 0, d * 1.4, 1]).quad([X, y, -Z], [-X, y, -Z], [-x, top, -z], [x, top, -z], [0, 0, w * 1.4, 1]);
    b.paint(r.pick(st.flats), "paving").flat([[-x, -z], [x, -z], [x, z], [-x, z]], top); b.paint(st.trim, "plain").parapet(0, top, 0, iw, id, 0.07, 0.06);
    const R = Math.min(iw, id) * 0.3; b.paint(st.trim, "plain").cyl(0, top, 0, R * 1.12, 0.12, { seg: 14 }).paint("#a9d3e6", "glass").glow(0.35).dome(0, top + 0.12, 0, R, R * 0.7, 14, 4).paint(st.trim, "plain").cyl(0, top + 0.1 + R * 0.7, 0, 0.07, 0.14, { r2: 0.02, seg: 7 });
    const n = Math.max(2, Math.round(w / 0.7)); for (let i = 0; i < n; i++) dormer(b, st, -w / 2 + ((i + 0.5) * w) / n, y + 0.05, d / 2 - rim * 0.18, color, wall);
    for (const s of [-1, 1]) for (const q of [-1, 1]) if (r.chance(0.7)) b.paint(st.leaves.bush[1], "leaf").ball(s * x * 0.75, top + 0.1, q * z * 0.75, 0.13, 6, 4);
  } else { // offices with a planted roof, a glass hall and a sign
    b.paint(r.pick(st.flats), "paving").flat([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], y + 0.006); b.paint(lighten(wall, 0.25), "plain").parapet(0, y, 0, w, d, 0.09, 0.06);
    b.paint(wall, "win_wide").box(-w * 0.17, y, -d * 0.16, w * 0.5, FLOOR, d * 0.48, { floors: 1, bay: 0.45, foot: 0, top: { color: r.pick(st.flats), layer: "gravel" } }).paint(st.trim, "plain").box(-w * 0.17, y + FLOOR, -d * 0.16, w * 0.5 + 0.07, 0.04, d * 0.48 + 0.07, { foot: 0 });
    b.paint("#ffffff", "solar").push().move(-w * 0.17, y + FLOOR + 0.1, -d * 0.16).tilt(0.25).quad([-w * 0.2, 0, d * 0.14], [w * 0.2, 0, d * 0.14], [w * 0.2, 0, -d * 0.14], [-w * 0.2, 0, -d * 0.14], [0, 0, 2, 1]).pop();
    b.paint(st.ground.lawn, "grass").box(w * 0.3, y, -d * 0.05, w * 0.24, 0.05, d * 0.7, { foot: 0 }); b.paint("#c99b6b", "wood").box(-w * 0.17, y, d * 0.29, w * 0.5, 0.02, d * 0.24, { foot: 0 });
    for (let i = 0; i < 4; i++) b.paint(st.leaves.bush[i % 2]!, "leaf").sway(0.3).ball(w * (0.26 + 0.08 * (i % 2)), y + 0.14, d * (-0.3 + i * 0.18), 0.12 + 0.03 * (i % 3), 6, 4);
    for (const s of [-1, 1]) parasol(b, w * (-0.17 + s * 0.13), y + 0.02, d * 0.29, 0.17, c);
    b.paint(c, "sign").glow(0.7).box(0, y + 0.02, d / 2 - 0.05, w * 0.4, 0.22, 0.06, { foot: 0 });
  }
  return H;
}
