import { Rand } from "@b2b/plan";
import type { LayerName } from "../layers";
import { darken, lighten, mix, type MeshBuilder, type P2 } from "../mesh";
import type { CityStyle } from "../styles";
import { GOLD, IRON, LAMP, bit, clamp, disc, slab, type Color } from "./kit";
import { cup } from "./cafe";

/**
 * The room of a café: two walls and a floor, seen from the front right (+x +z). One unit is about 3 metres,
 * a guest is 0.52 high. Everything that stands still goes into the builders; people are returned, so that they can move.
 */
export interface RoomSpec {
  look: string;
  seats: number;
  /** 1–6, see `machine`. */
  machine: number;
  baristas: number;
  /** How many of the seats are taken. */
  guests: number;
  /** 0 = bare, 3 = designer: how much there is on the walls. */
  decor?: number;
  seed?: number;
  style: CityStyle;
}
export interface Person { x: number; z: number; turn: number; sits: boolean; barista: boolean; seed: number; /** Moves between these points (local). */ path?: P2[] }
export interface Room { w: number; d: number; h: number; lamps: P2[]; people: Person[] }

type Seat = "bistro" | "stool" | "shell" | "rattan" | "booth" | "arm" | "cube";
type LampKind = "globe" | "bulb" | "paper" | "rattan" | "cone" | "shade" | "ring";
interface Look {
  wall: string; wallLayer: LayerName; low: string; lowLayer: LayerName; lowH: number; floor: string; floorLayer: LayerName;
  counter: string; counterLayer: LayerName; top: string; seat: Seat; seatColor: string[]; table: string; lamp: LampKind; lampColor: string; metal: string; window: "arch" | "steel" | "round" | "plain" | "long";
}

const LOOKS: Record<string, Look> = {
  classic: { wall: "#f3dfb8", wallLayer: "plain", low: "#2f6b5a", lowLayer: "slats", lowH: 0.5, floor: "#2f6b5a", floorLayer: "checker", counter: "#7d4a30", counterLayer: "slats", top: "#f3ead9", seat: "bistro", seatColor: ["#8a4a30", "#9c5636"], table: "#f6efe2", lamp: "globe", lampColor: "#fff3d6", metal: "#d9a648", window: "arch" },
  loft: { wall: "#c4694a", wallLayer: "brick", low: "#c4694a", lowLayer: "brick", lowH: 0, floor: "#b9b4ac", floorLayer: "gravel", counter: "#8d623f", counterLayer: "wood", top: "#3a3e46", seat: "stool", seatColor: ["#e0913a", "#3f6f7a", "#4a4f58"], table: "#a9764a", lamp: "bulb", lampColor: "#ffd48a", metal: "#363a42", window: "steel" },
  nordic: { wall: "#f7f3ea", wallLayer: "plain", low: "#e6c490", lowLayer: "slats", lowH: 0.62, floor: "#e9cfa2", floorLayer: "herring", counter: "#f3ece0", counterLayer: "slats", top: "#deb783", seat: "shell", seatColor: ["#7fa7b0", "#e8b04a", "#f4efe4"], table: "#e2bd88", lamp: "paper", lampColor: "#fff6e4", metal: "#4d565f", window: "plain" },
  jungle: { wall: "#e9ecd0", wallLayer: "plain", low: "#2f7f6a", lowLayer: "glaze", lowH: 0.62, floor: "#e3c79c", floorLayer: "herring", counter: "#3b8f74", counterLayer: "glaze", top: "#f3e6cc", seat: "rattan", seatColor: ["#d8a262", "#cf955a"], table: "#f1e2c4", lamp: "rattan", lampColor: "#e2b06f", metal: "#d9a648", window: "plain" },
  retro: { wall: "#fbe8d4", wallLayer: "plain", low: "#2fa39b", lowLayer: "glaze", lowH: 0.56, floor: "#d9483b", floorLayer: "checker", counter: "#dfe5e6", counterLayer: "metal", top: "#e2503f", seat: "booth", seatColor: ["#e2503f", "#e2503f"], table: "#f7f1e6", lamp: "cone", lampColor: "#2fa39b", metal: "#c9d1d3", window: "long" },
  library: { wall: "#3f5a57", wallLayer: "plain", low: "#6b442e", lowLayer: "slats", lowH: 0.46, floor: "#a8703f", floorLayer: "herring", counter: "#5f3b28", counterLayer: "slats", top: "#c98f5c", seat: "arm", seatColor: ["#b5543c", "#c9913a", "#4f7a70"], table: "#8a5637", lamp: "shade", lampColor: "#f3cf94", metal: "#d9a648", window: "arch" },
  gallery: { wall: "#f2e4d4", wallLayer: "plain", low: "#f2e4d4", lowLayer: "stucco", lowH: 0, floor: "#efe6d8", floorLayer: "terrazzo", counter: "#e7a78c", counterLayer: "stucco", top: "#fbf4e8", seat: "cube", seatColor: ["#d9704e", "#3f7d78", "#e5b04c"], table: "#fbf4e8", lamp: "ring", lampColor: "#fff1d2", metal: "#c78a5a", window: "round" },
};
export const INSIDE_IDS = Object.keys(LOOKS);

const ring = (n: number, f: (a: number, i: number) => void) => { for (let i = 0; i < n; i++) f((i / n) * Math.PI * 2, i); };
/** Rounded cushion: a box with a slightly smaller top. */
const pad = (b: MeshBuilder, x: number, y: number, z: number, w: number, h: number, d: number) => { b.box(x, y, z, w, h * 0.6, d, { foot: 0.05, open: true }).box(x, y + h * 0.6, z, w, h * 0.4, d, { taper: 0.86, foot: 0 }); };

// ── Machines ──

/** The six coffee machines. Stand on y, look to +z; about 0.3–0.5 wide. */
export function machine(b: MeshBuilder, tier: number, x: number, y: number, z: number, accent: Color = "#c8503c"): void {
  const steel = "#dfe4e4", dark = "#3a3e46", brass = "#d9a648";
  const group = (gx: number, gy: number, gz: number, metal: Color = "#b9c0c2") => { b.paint(metal).cyl(gx, gy, gz, 0.022, 0.035, { seg: 8 }); b.paint(dark).beam([gx, gy + 0.008, gz], [gx + 0.02, gy, gz + 0.085], 0.016); b.paint("#fffaf0").glow(0.1).cyl(gx, y + 0.035, gz, 0.014, 0.03, { r2: 0.02, seg: 7 }); };
  const wand = (wx: number) => b.paint("#cfd6d8").tube([[wx, y + 0.17, z + 0.06], [wx * 1.0, y + 0.14, z + 0.1], [wx, y + 0.05, z + 0.105]], 0.006, 4);
  const cups = (w: number, top: number, n: number) => { b.paint("#fffaf0"); for (let i = 0; i < n; i++) for (const k of [0, 1]) if ((i * 3 + k) % 5) b.cyl(x + ((i + 0.5) / n - 0.5) * w * 0.86, top, z - 0.045 + k * 0.05, 0.014, 0.026, { r2: 0.019, seg: 7 }); };
  const body = (w: number, h: number, c: Color, n: number) => {
    slab(b.paint(dark), x, y, z, w, 0.035, 0.2); bit(b.paint("#aeb7b9", "metal"), x, y + 0.03, z + 0.05, w * 0.9, 0.006, 0.1);
    b.paint(c).box(x, y + 0.03, z - 0.055, w, h - 0.03, 0.1, { foot: 0 }); b.box(x, y + h * 0.62, z + 0.015, w, h * 0.38, 0.17, { foot: 0, top: { color: steel } });
    for (const s of [-1, 1]) b.paint(steel).box(x + s * (w / 2 + 0.006), y, z - 0.01, 0.014, h + 0.012, 0.215, { foot: 0 });
    b.paint(steel).box(x, y + h, z + 0.095, w, 0.022, 0.008, { foot: 0 }); for (let i = 0; i < n; i++) group(x + ((i + 0.5) / n - 0.5) * w * 0.82, y + h * 0.62 - 0.035, z + 0.055);
    b.paint("#7be0a8").glow(0.9); for (let i = 0; i < n; i++) bit(b, x + ((i + 0.5) / n - 0.5) * w * 0.82, y + h * 0.78, z + 0.102, 0.03, 0.012, 0.004); cups(w, y + h + 0.002, n + 2);
  };
  switch (tier) {
    case 1: slab(b.paint(dark), x, y, z, 0.2, 0.03, 0.19); b.paint(accent).box(x, y + 0.03, z - 0.05, 0.19, 0.19, 0.09, { foot: 0 }).box(x, y + 0.15, z + 0.02, 0.19, 0.08, 0.15, { foot: 0, taper: 0.94 }); bit(b.paint(steel), x, y + 0.225, z + 0.01, 0.17, 0.01, 0.14); group(x - 0.02, y + 0.115, z + 0.055); wand(x + 0.085); disc(b.paint("#fffaf0").glow(0.4), x + 0.05, y + 0.19, z + 0.095, 0.018, 0.006, 10); cups(0.17, y + 0.235, 2); break;
    case 3: body(0.56, 0.25, "#454b55", 3); wand(x - 0.27); wand(x + 0.27); bit(b.paint(accent), x, y + 0.235, z + 0.103, 0.5, 0.014, 0.004); break;
    case 4: { // Lever machine: open brass and long wooden levers.
      slab(b.paint(dark), x, y, z, 0.38, 0.035, 0.2); b.paint(accent).box(x, y + 0.035, z - 0.05, 0.34, 0.1, 0.09, { foot: 0 }); b.paint(brass).push().move(x - 0.18, y + 0.2, z - 0.03).tilt(0, -Math.PI / 2).cyl(0, 0, 0, 0.065, 0.36, { seg: 14 }).pop(); b.paint(steel); for (const s of [-1, 1]) b.push().move(x + s * 0.182, y + 0.2, z - 0.03).tilt(0, -Math.PI / 2).cyl(0, -0.006, 0, 0.07, 0.012, { seg: 14 }).pop();
      for (const s of [-1, 1]) { const gx = x + s * 0.09; b.paint(brass).cyl(gx, y + 0.1, z + 0.055, 0.026, 0.14, { seg: 9 }); b.paint(steel).beam([gx, y + 0.23, z + 0.055], [gx, y + 0.4, z + 0.12], 0.012); b.paint("#7d4a30").beam([gx, y + 0.37, z + 0.108], [gx, y + 0.46, z + 0.142], 0.026); group(gx, y + 0.085, z + 0.055, brass); } break; }
    case 5: { // Automatic: two clean cabinets with a screen and bean hoppers.
      for (const s of [-1, 1]) { const gx = x + s * 0.125; slab(b.paint("#f4f1ea"), gx, y, z - 0.01, 0.23, 0.33, 0.2); bit(b.paint(dark), gx, y + 0.03, z + 0.092, 0.19, 0.11, 0.004); b.paint("#5fc4e0").glow(0.9).box(gx, y + 0.2, z + 0.092, 0.13, 0.085, 0.004, { foot: 0 }); b.paint("#ffd27a").glow(0.9); for (let i = 0; i < 3; i++) bit(b, gx - 0.035 + i * 0.035, y + 0.235, z + 0.096, 0.02, 0.022, 0.003); bit(b.paint(steel), gx, y + 0.125, z + 0.1, 0.05, 0.03, 0.03); b.paint("#fffaf0").cyl(gx, y + 0.035, z + 0.1, 0.016, 0.032, { r2: 0.021, seg: 8 }); b.paint("#cfe3ea").cyl(gx, y + 0.33, z - 0.02, 0.05, 0.08, { r2: 0.07, seg: 10, cap: false }); b.paint("#6f4127").cyl(gx, y + 0.33, z - 0.02, 0.05, 0.055, { r2: 0.062, seg: 10 }); bit(b.paint(accent), gx, y + 0.31, z + 0.093, 0.23, 0.02, 0.005); } break; }
    case 6: { // Showpiece: a copper dome with a golden top.
      const copper = "#d07a48"; slab(b.paint(dark), x, y, z, 0.36, 0.035, 0.24); b.paint(copper).lathe(x, y + 0.035, z - 0.01, [[0.12, 0], [0.115, 0.06], [0.1, 0.1], [0.115, 0.14], [0.12, 0.3]], 18); b.paint(brass).glow(0.2); for (const q of [0.1, 0.17, 0.31]) b.cyl(x, y + q, z - 0.01, 0.127, 0.014, { seg: 18 }); b.paint(copper).lathe(x, y + 0.325, z - 0.01, [[0.12, 0], [0.105, 0.045], [0.06, 0.085], [0.02, 0.1]], 18); b.paint(brass).glow(0.4).ball(x, y + 0.45, z - 0.01, 0.026, 8, 6).cyl(x, y + 0.47, z - 0.01, 0.01, 0.05, { r2: 0.002, seg: 6 });
      for (const s of [-1, 0, 1]) { const a = s * 0.75, gx = x + Math.sin(a) * 0.125, gz = z + Math.cos(a) * 0.125; group(gx, y + 0.13, gz, brass); disc(b.paint("#fffaf0").glow(0.5), gx, y + 0.24, gz - 0.004, 0.02, 0.006, 10); } break; }
    default: body(0.42, 0.24, accent, 2); wand(x + 0.2);
  }
}
function grinder(b: MeshBuilder, x: number, y: number, z: number, c: Color): void {
  bit(b.paint(c), x, y, z, 0.075, 0.13, 0.09); b.paint("#d6e6ea").cyl(x, y + 0.13, z, 0.03, 0.09, { r2: 0.05, seg: 9, cap: false }); b.paint("#6f4127").cyl(x, y + 0.13, z, 0.03, 0.06, { r2: 0.043, seg: 9 }); bit(b.paint("#b9c0c2"), x, y + 0.055, z + 0.055, 0.035, 0.02, 0.04);
}

// ── Furniture ──

function chair(b: MeshBuilder, k: Seat, x: number, z: number, turn: number, c: string, metal: string): void {
  b.push().move(x, 0, z).turn(turn);
  const legs = (r: number, h: number, t = 0.014) => { for (const p of [-1, 1]) for (const q of [-1, 1]) b.beam([p * r * 1.12, 0, q * r * 1.12], [p * r, h, q * r], t); };
  switch (k) {
    case "bistro": b.paint(c); legs(0.06, 0.16); b.paint("#e8c48c").cyl(0, 0.155, 0, 0.085, 0.02, { seg: 11 }); b.paint(c).tube([[-0.075, 0.16, -0.05], [-0.078, 0.31, -0.075], [-0.04, 0.37, -0.085], [0.04, 0.37, -0.085], [0.078, 0.31, -0.075], [0.075, 0.16, -0.05]], 0.009, 5).tube([[-0.04, 0.17, -0.07], [-0.035, 0.29, -0.08], [0, 0.32, -0.084], [0.035, 0.29, -0.08], [0.04, 0.17, -0.07]], 0.006, 4); break;
    case "stool": b.paint(metal); legs(0.05, 0.18); b.paint(c).cyl(0, 0.175, 0, 0.08, 0.022, { seg: 11 }); b.paint(metal).tube([[-0.06, 0.19, -0.05], [-0.065, 0.3, -0.07], [0.065, 0.3, -0.07], [0.06, 0.19, -0.05]], 0.008, 4); b.paint(c).box(0, 0.265, -0.073, 0.13, 0.05, 0.014, { foot: 0 }); break;
    case "shell": b.paint("#d9b07a"); legs(0.06, 0.15); b.paint(c).lathe(0, 0.145, 0, [[0.05, 0], [0.088, 0.018], [0.094, 0.04]], 12).cyl(0, 0.155, 0, 0.08, 0.012, { seg: 12 }); b.surface([0, 1, 2].map((r) => Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (1.12 + (i / 8) * 0.76) , q = 0.094 + r * 0.012; return [Math.cos(a) * q, 0.17 + r * 0.075 * (0.55 + Math.sin((i / 8) * Math.PI) * 0.45), Math.sin(a) * q] as const; }).reverse())); b.surface([0, 1, 2].map((r) => Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (1.12 + (i / 8) * 0.76), q = 0.1 + r * 0.012; return [Math.cos(a) * q, 0.17 + r * 0.075 * (0.55 + Math.sin((i / 8) * Math.PI) * 0.45), Math.sin(a) * q] as const; }))); break;
    case "rattan": b.paint(c); legs(0.06, 0.13); b.paint(c, "wood").lathe(0, 0.12, 0, [[0.06, 0], [0.1, 0.03], [0.105, 0.05]], 12); b.paint("#fbf1dc"); pad(b, 0, 0.15, 0, 0.14, 0.03, 0.14); b.paint(c); for (let i = 0; i <= 6; i++) { const a = Math.PI * (1.05 + (i / 6) * 0.9), h = 0.12 + Math.sin((i / 6) * Math.PI) * 0.1; b.beam([Math.cos(a) * 0.1, 0.16, Math.sin(a) * 0.1], [Math.cos(a) * 0.125, 0.16 + h, Math.sin(a) * 0.125], 0.012); } b.tube(Array.from({ length: 7 }, (_, i) => { const a = Math.PI * (1.05 + (i / 6) * 0.9); return [Math.cos(a) * 0.125, 0.28 + Math.sin((i / 6) * Math.PI) * 0.1, Math.sin(a) * 0.125] as const; }), 0.012, 5); break;
    case "booth": b.paint("#dfe5e6").box(0, 0, 0, 0.24, 0.05, 0.17, { foot: 0 }); b.paint(c); pad(b, 0, 0.05, 0.01, 0.27, 0.12, 0.19); b.paint(c, "slats").box(0, 0.05, -0.1, 0.27, 0.33, 0.055, { foot: 0 }); b.paint("#fffaf0").box(0, 0.38, -0.1, 0.28, 0.025, 0.065, { foot: 0 }); break;
    case "arm": b.paint("#5b3d2b"); legs(0.075, 0.05, 0.02); b.paint(c); pad(b, 0, 0.05, 0.015, 0.2, 0.11, 0.2); b.paint(darken(c, 0.12)); pad(b, 0, 0.05, -0.095, 0.25, 0.3, 0.075); for (const s of [-1, 1]) pad(b, s * 0.115, 0.05, 0.01, 0.055, 0.17, 0.2); b.paint(lighten(c, 0.55)); b.push().move(0.02, 0.17, -0.045).tilt(-0.25); pad(b, 0, 0, 0, 0.1, 0.09, 0.03); b.pop(); break;
    case "cube": b.paint(c).lathe(0, 0, 0, [[0.075, 0], [0.095, 0.03], [0.095, 0.15], [0.08, 0.175], [0.001, 0.18]], 14); break;
  }
  b.pop();
}
function tableAt(b: MeshBuilder, l: Look, x: number, z: number, big: boolean, r: Rand, busy: boolean): void {
  const h = l.seat === "arm" ? 0.2 : 0.27, R = big ? 0.2 : 0.15;
  if (l.seat === "booth") { b.paint("#c9d1d3").cyl(x, 0, z, 0.025, h, { seg: 8 }).cyl(x, 0, z, 0.08, 0.015, { seg: 10 }); slab(b.paint(l.table), x, h, z, R * 1.7, 0.022, R * 1.5); b.paint(l.metal).box(x, h + 0.002, z, R * 1.72, 0.016, R * 1.52, { foot: 0, open: true }); }
  else if (l.seat === "cube") { b.paint("#e7a78c").cyl(x, 0, z, 0.06, h, { r2: 0.085, seg: 14 }); b.paint(l.table).cyl(x, h, z, R, 0.028, { seg: 18 }); }
  else { b.paint(l.seat === "shell" || l.seat === "rattan" ? "#cf9f63" : l.metal).cyl(x, 0, z, 0.018, h, { seg: 7 }).cyl(x, 0, z, 0.08, 0.014, { r2: 0.05, seg: 12 }); b.paint(l.metal).cyl(x, h - 0.004, z, R * 1.03, 0.014, { seg: 16, cap: false }); b.paint(l.table, l.table === "#a9764a" ? "wood" : "plain").cyl(x, h, z, R, 0.02, { seg: 16 }); }
  const y = h + 0.024;
  if (busy) { for (const s of big ? [-1, 1] : [1]) { const px = x + s * R * 0.5, pz = z + 0.03 * s; b.paint("#fffaf0").cyl(px, y, pz, 0.026, 0.004, { r2: 0.032, seg: 9 }).cyl(px, y + 0.004, pz, 0.012, 0.024, { r2: 0.021, seg: 8, capColor: "#8a5637" }); } if (r.chance(0.5)) { b.paint("#fbf4e6").cyl(x, y, z - R * 0.45, 0.034, 0.005, { seg: 9 }); b.paint("#d99a4e").ball(x, y + 0.012, z - R * 0.45, 0.02, 6, 4); } }
  else if (r.chance(0.6)) { b.paint("#e8f0ea").cyl(x, y, z, 0.013, 0.035, { seg: 7 }); b.paint("#5d9450", "leaf").ball(x, y + 0.045, z, 0.018, 5, 3); b.paint(r.pick(["#ef7f8e", "#f2b84b", "#fff3d9"])).ball(x, y + 0.063, z, 0.013, 5, 3); }
}
export function pot(b: MeshBuilder, st: CityStyle, x: number, y: number, z: number, h: number, c: Color, kind = 0): void {
  const p = h * 0.27; b.paint(c).cyl(x, y, z, p * 0.42, p, { r2: p * 0.6, seg: 11, capColor: "#5b4334" });
  const leaves = [st.leaves.bush[1], "#4f8f58", "#6fae62", "#3c7a50"];
  if (kind === 1) { ring(9, (a, i) => { const t = 0.75 + (i % 3) * 0.16, q = h * (0.16 + (i % 2) * 0.1), top = y + p + (h - p) * t; b.paint("#4f7f4a").beam([x, y + p, z], [x + Math.cos(a) * q * 0.6, top - 0.03, z + Math.sin(a) * q * 0.6], 0.008); b.paint(leaves[i % 4]!, "leaf"); const X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q, s = h * 0.15, tx = -Math.sin(a) * s * 0.62, tz = Math.cos(a) * s * 0.62, c0 = [x + Math.cos(a) * q * 0.5, top, z + Math.sin(a) * q * 0.5] as const, c1 = [X + Math.cos(a) * s, top - s * 0.7, Z + Math.sin(a) * s] as const, L = [X + tx, top - s * 0.05, Z + tz] as const, R = [X - tx, top - s * 0.05, Z - tz] as const; b.quad(c0, L, c1, R).quad(c0, R, c1, L); }); }
  else { b.paint("#7a5a3c").beam([x, y + p, z], [x, y + h * 0.6, z], h * 0.035); [[0, 0.62, 0, 0.2], [0.11, 0.5, 0.06, 0.15], [-0.1, 0.52, 0.05, 0.15], [0.02, 0.84, -0.02, 0.14]].forEach(([dx, dy, dz, r], i) => { b.paint(leaves[i % 4]!, "leaf").ball(x + dx! * h, y + dy! * h, z + dz! * h, r! * h, 8, 6); }); }
}
function hanging(b: MeshBuilder, x: number, y: number, z: number, top: number, s = 1): void {
  b.paint("#a8875c").beam([x, y + 0.05, z], [x, top, z], 0.005); b.paint("#f3e6cc").cyl(x, y, z, 0.035 * s, 0.05 * s, { r2: 0.05 * s, seg: 9 }); b.paint("#5fa05a", "leaf").ball(x, y + 0.06 * s, z, 0.065 * s, 7, 5);
  ring(6, (a, i) => { const q = 0.055 * s, l = (0.1 + (i % 3) * 0.055) * s; b.paint(["#6fae62", "#4f8f58", "#8bbf6a"][i % 3]!, "leaf"); for (let k = 0; k < 4; k++) b.ball(x + Math.cos(a) * (q + 0.012), y + 0.05 * s - (k / 3) * l, z + Math.sin(a) * (q + 0.012), (0.022 - k * 0.003) * s, 5, 3); });
}
function hangLamp(b: MeshBuilder, k: LampKind, x: number, y: number, z: number, top: number, c: string, metal: string): void {
  b.paint(metal).beam([x, y + 0.05, z], [x, top, z], 0.007);
  switch (k) {
    case "globe": b.paint(metal).cyl(x, y + 0.055, z, 0.03, 0.025, { seg: 9 }); b.paint(LAMP).glow(1).ball(x, y, z, 0.065, 12, 8); break;
    case "bulb": b.paint(metal).cyl(x, y + 0.03, z, 0.014, 0.04, { seg: 7 }); b.paint("#ffc76a").glow(1).lathe(x, y - 0.04, z, [[0.001, 0], [0.028, 0.018], [0.03, 0.04], [0.012, 0.075]], 9); break;
    case "paper": b.paint(c).glow(0.8).lathe(x, y - 0.06, z, [[0.03, 0], [0.1, 0.03], [0.125, 0.07], [0.1, 0.11], [0.03, 0.14]], 14); break;
    case "rattan": b.paint(c, "wood").glow(0.4).lathe(x, y - 0.06, z, [[0.12, 0], [0.115, 0.05], [0.07, 0.11], [0.02, 0.14]], 14); b.paint(LAMP).glow(1).ball(x, y - 0.05, z, 0.04, 8, 5); break;
    case "cone": b.paint(c).lathe(x, y - 0.04, z, [[0.1, 0], [0.085, 0.045], [0.03, 0.08], [0.018, 0.12]], 14); b.paint(LAMP).glow(1).ball(x, y - 0.035, z, 0.042, 8, 5); break;
    case "shade": b.paint(c).glow(0.75).lathe(x, y - 0.06, z, [[0.105, 0], [0.065, 0.12]], 14); b.paint(metal).cyl(x, y + 0.055, z, 0.066, 0.006, { seg: 14 }); break;
    case "ring": b.paint(metal); ring(3, (a) => b.beam([x + Math.cos(a) * 0.15, y, z + Math.sin(a) * 0.15], [x, y + 0.2, z], 0.004)); b.paint(c).glow(1).tube(Array.from({ length: 19 }, (_, i) => [x + Math.cos((i / 18) * Math.PI * 2) * 0.16, y, z + Math.sin((i / 18) * Math.PI * 2) * 0.16] as const), 0.014, 6); break;
  }
}

// ── People ──

const SHIRTS = ["#e2674c", "#3f8f86", "#5b86b8", "#e5b04c", "#8b6fb6", "#f1e6d2", "#c65d7b", "#5f7f55", "#35506e"], SKIN = ["#f3c9a5", "#e2a878", "#c98a5c", "#9b6540", "#6f452c"], HAIR = ["#3a2a22", "#6b4328", "#b9803f", "#2b2f38", "#8d8b88", "#a8482f"];
/** A guest or barista around the origin, looking to +z. */
export function person(b: MeshBuilder, p: Pick<Person, "sits" | "barista" | "seed">, apron: Color = "#2f6b5a"): void {
  const r = new Rand(Math.floor(p.seed * 1e6) + 3), shirt = p.barista ? "#f7efe0" : r.pick(SHIRTS), skin = r.pick(SKIN), hair = r.pick(HAIR), pants = r.pick(["#3a4660", "#5b4a42", "#4a5a52", "#2f3440"]), long = r.chance(0.45), y = p.sits ? 0.185 : 0.2;
  if (p.sits) for (const s of [-1, 1]) { b.paint(pants).beam([s * 0.032, y + 0.012, 0], [s * 0.036, y + 0.008, 0.115], 0.042, 0.036).beam([s * 0.036, y + 0.008, 0.112], [s * 0.036, 0.02, 0.125], 0.034, 0.028); b.paint("#f3ece0").box(s * 0.036, 0, 0.14, 0.032, 0.02, 0.06, { foot: 0 }); }
  else for (const s of [-1, 1]) { b.paint(pants).beam([s * 0.028, 0.015, 0], [s * 0.03, 0.21, 0], 0.036, 0.042); b.paint("#f3ece0").box(s * 0.028, 0, 0.012, 0.034, 0.022, 0.062, { foot: 0 }); }
  b.paint(shirt).push().move(0, y, 0).scale(1, 1, 0.74).lathe(0, 0, 0, [[0.05, 0], [0.062, 0.03], [0.07, 0.11], [0.062, 0.145], [0.022, 0.165]], 11).pop();
  if (p.barista) { b.paint(apron).box(0, y - 0.06, 0.047, 0.095, 0.165, 0.012, { foot: 0 }); }
  for (const s of [-1, 1]) { const e = [s * 0.082, y + 0.075, 0.03] as const, h = [s * 0.05, y + (p.barista ? 0.075 : 0.1), 0.1] as const; b.paint(shirt).beam([s * 0.066, y + 0.135, 0], e, 0.032, 0.028); b.paint(skin).beam(e, h, 0.024, 0.022); }
  const hy = y + 0.215; b.paint(skin).cyl(0, y + 0.15, 0, 0.018, 0.03, { seg: 7, cap: false }).ball(0, hy, 0, 0.048, 11, 8);
  b.paint(hair).push().move(0, hy + 0.004, -0.006).tilt(-0.35).dome(0, 0, 0, 0.053, 0.052, 11, 4).pop(); if (long) b.box(0, hy - 0.06, -0.034, 0.08, 0.075, 0.03, { foot: 0 }); else if (r.chance(0.3)) b.ball(0, hy + 0.055, -0.02, 0.022, 7, 5);
  if (p.barista && r.chance(0.5)) { b.paint(apron).cyl(0, hy + 0.022, -0.002, 0.052, 0.03, { r2: 0.047, seg: 11 }); b.box(0, hy + 0.022, 0.055, 0.06, 0.008, 0.04, { foot: 0 }); }
}

// ── The room ──

/** `walls` gets what must not throw a shadow into the room, `b` everything else. */
export function room(walls: MeshBuilder, b: MeshBuilder, s: RoomSpec): Room {
  const l = LOOKS[s.look] ?? LOOKS.classic!, id = LOOKS[s.look] ? s.look : "classic", st = s.style, r = new Rand(Math.floor((s.seed ?? 0.4) * 1e6) + s.seats), decor = s.decor ?? 2;
  const seats = clamp(Math.round(s.seats), 1, 90), per = seats <= 10 ? 2 : seats <= 24 ? 3 : 4, cells = Math.ceil(seats / per), arm = l.seat === "arm" || l.seat === "booth" ? 1.12 : 1, cw = 0.84 * arm, cd = 0.8 * arm;
  const cols = clamp(Math.round(Math.sqrt(cells * 1.55)), 3, 8), rows = Math.max(1, Math.ceil(cells / cols)), W = Math.max(3.1, cols * cw + 0.45), D = 1.42 + Math.max(1.05, rows * cd + 0.3), H = 1.42, x0 = -W / 2, z0 = -D / 2, lamps: P2[] = [], people: Person[] = [];
  // Floor and the two walls, with a neat cut edge.
  walls.paint(darken(l.floor, 0.35)).box(0.03, -0.1, 0.03, W + 0.06, 0.098, D + 0.06, { foot: 0 });
  walls.paint(l.floor, l.floorLayer).quad([x0, 0, D / 2], [W / 2, 0, D / 2], [W / 2, 0, z0], [x0, 0, z0], [0, 0, W * (l.floorLayer === "checker" ? 1.25 : 1), D * (l.floorLayer === "checker" ? 1.25 : 1)]);
  const wall = (len: number) => { const k = l.lowH; // a wall of `len` at z = 0 that looks to +z, starting at x = 0
    if (k) { walls.paint(l.low, l.lowLayer).quad([0, 0, 0], [len, 0, 0], [len, k, 0], [0, k, 0], [0, 0, len, k]); walls.paint(id === "retro" ? "#fffaf0" : l.metal === GOLD ? GOLD : lighten(l.low, 0.3)).box(len / 2, k - 0.01, 0.012, len, 0.026, 0.024, { foot: 0 }); }
    walls.paint(l.wall, l.wallLayer).quad([0, k, 0], [len, k, 0], [len, H, 0], [0, H, 0], [0, 0, len, H - k]); walls.paint(darken(l.low, 0.1)).box(len / 2, 0, 0.01, len, 0.05, 0.02, { foot: 0 });
    walls.paint(lighten(l.wall, 0.45)).box(len / 2 - 0.05, H, -0.045, len + 0.1, 0.035, 0.11, { foot: 0 }); };
  walls.push().move(x0, 0, z0); wall(W); walls.pop(); walls.push().move(x0, 0, D / 2).turn(Math.PI / 2); wall(D); walls.pop();
  walls.paint(lighten(l.wall, 0.25)).box(x0 - 0.045, 0, D / 2 + 0.012, 0.11, H + 0.035, 0.025, { foot: 0 }).box(W / 2 + 0.012, 0, z0 - 0.045, 0.025, H + 0.035, 0.11, { foot: 0 });
  // Left wall: x runs from the front to the back.
  const left = (f: () => void) => { b.push().move(x0, 0, D / 2).turn(Math.PI / 2); f(); b.pop(); }, back = (f: () => void) => { b.push().move(x0, 0, z0); f(); b.pop(); };
  const pane = (x: number, y: number, w: number, h: number) => { b.paint("#bfe3ee").glow(0.02).quad([x - w / 2, y, 0.02], [x + w / 2, y, 0.02], [x + w / 2, y + h, 0.02], [x - w / 2, y + h, 0.02]); b.paint("#a9cf9f").quad([x - w / 2, y, 0.022], [x + w / 2, y, 0.022], [x + w / 2, y + h * 0.26, 0.022], [x - w / 2, y + h * 0.2, 0.022]); };
  const windows = id === "library" ? 1 : Math.max(1, Math.floor((D - 0.7) / 0.95)), wx = (i: number) => 0.62 + i * ((D - 1.3) / Math.max(1, windows - 0.35));
  left(() => { for (let i = 0; i < windows; i++) { const x = Math.min(D - 0.9, wx(i)), F = l.window === "steel" ? "#2f333b" : id === "library" ? "#6b442e" : "#fbf6ea";
    if (l.window === "round") { const R = 0.3; b.push().move(x, 0.8, 0).tilt(Math.PI / 2); b.paint(l.metal).cyl(0, 0, 0, R + 0.035, 0.02, { seg: 26 }); b.paint("#bfe3ee").glow(0.02).cyl(0, 0.021, 0, R, 0.004, { seg: 26 }); b.pop(); b.paint("#a9cf9f").quad([x - R * 0.8, 0.8 - R * 0.55, 0.03], [x + R * 0.8, 0.8 - R * 0.55, 0.03], [x + R * 0.95, 0.8 - R * 0.2, 0.03], [x - R * 0.95, 0.8 - R * 0.28, 0.03]); continue; }
    const w = l.window === "long" ? 0.82 : l.window === "steel" ? 0.76 : 0.56, y = l.window === "long" ? 0.66 : 0.52, h = l.window === "long" ? 0.46 : l.window === "arch" ? 0.44 : 0.68;
    bit(b.paint(F), x, y - 0.035, 0.005, w + 0.07, h + 0.07, 0.02); if (l.window === "arch") { b.paint(F).push().move(x, y + h, 0).tilt(Math.PI / 2).cyl(0, 0, 0, w / 2 + 0.035, 0.015, { seg: 22 }).pop(); b.paint("#bfe3ee").glow(0.02).push().move(x, y + h, 0.012).tilt(Math.PI / 2).cyl(0, 0, 0, w / 2, 0.006, { seg: 22 }).pop(); }
    pane(x, y, w, h); b.paint(F); const nx = l.window === "steel" ? 4 : 2, ny = l.window === "steel" ? 4 : l.window === "long" ? 1 : 2; for (let k = 1; k < nx; k++) bit(b, x + (k / nx - 0.5) * w, y, 0.026, 0.018, h, 0.014); for (let k = 1; k < ny; k++) bit(b, x, y + (k / ny) * h, 0.026, w, 0.018, 0.014); bit(b, x, y - 0.055, 0.03, w + 0.12, 0.025, 0.075);
    if (id === "library" || id === "classic") { b.paint(id === "library" ? "#b5543c" : "#c8503c"); for (const q of [-1, 1]) for (let k = 0; k < 3; k++) b.cyl(x + q * (w / 2 + 0.08 - k * 0.035), y - 0.1, 0.035, 0.022, h + w / 2 + 0.12, { seg: 6 }); b.paint(l.metal).beam([x - w / 2 - 0.15, y + h + w / 2 + 0.03, 0.035], [x + w / 2 + 0.15, y + h + w / 2 + 0.03, 0.035], 0.014); }
    if (id === "nordic" || id === "jungle") pot(b, st, x + 0.14, y - 0.03, 0.045, 0.17, "#f4efe4", 0);
  } });
  // ── Counter along the back wall ──
  const cx1 = x0 + W * 0.94, clen = clamp(W * 0.62, 1.75, 3.1), cx = cx1 - clen / 2 - 0.12, cz = z0 + 0.72, cy = 0.4;
  if (id === "gallery") { const P = (k: number): P2[] => { const q = 0.17 + k, L = clen / 2 + k, out: P2[] = []; for (let i = 0; i <= 8; i++) { const a = Math.PI / 2 + (i / 8) * Math.PI; out.push([cx - L + q + Math.cos(a) * q, cz + Math.sin(a) * q]); } for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + (i / 8) * Math.PI; out.push([cx + L - q + Math.cos(a) * q, cz + Math.sin(a) * q]); } return out; }; b.paint(l.counter, l.counterLayer).prism(P(0), 0, cy - 0.03, { foot: 0.05 }); b.paint(l.top).prism(P(0.02), cy - 0.03, cy, { foot: 0 }); }
  else { b.paint(darken(l.counter, 0.3)).box(cx, 0, cz, clen - 0.04, 0.05, 0.28, { foot: 0 }); b.paint(l.counter, l.counterLayer).box(cx, 0.05, cz, clen, cy - 0.08, 0.32, { foot: 0.05 }); slab(b.paint(l.top), cx, cy - 0.03, cz, clen + 0.05, 0.03, 0.37); if (id === "classic" || id === "library") b.paint(GOLD).glow(0.1).tube([[cx - clen / 2, 0.1, cz + 0.21], [cx + clen / 2, 0.1, cz + 0.21]], 0.012, 6); if (id === "retro") for (const y of [0.12, 0.2, 0.28]) b.paint("#e2503f").box(cx, y, cz + 0.163, clen, 0.018, 0.006, { foot: 0 }); }
  // Glass case with cakes, the till, machine and grinders.
  const gx = cx + clen / 2 - 0.34; bit(b.paint(l.metal), gx, cy, cz + 0.02, 0.5, 0.02, 0.26); for (const y of [0.02, 0.12]) for (let i = 0; i < 5; i++) { const c = ["#d99a4e", "#f3c9b0", "#8a4a30", "#f4e2a8", "#e2806e"][(i + (y > 0.1 ? 2 : 0)) % 5]!; b.paint(c); if (i % 2) b.cyl(gx - 0.18 + i * 0.09, cy + y + 0.005, cz + 0.05, 0.032, 0.035, { seg: 9 }); else b.box(gx - 0.18 + i * 0.09, cy + y + 0.005, cz + 0.05, 0.055, 0.03, 0.07, { foot: 0 }); }
  b.paint("#e3f1f4"); bit(b, gx, cy + 0.115, cz + 0.02, 0.48, 0.006, 0.22); b.paint(l.metal); for (const p of [-1, 1]) for (const q of [-1, 1]) bit(b, gx + p * 0.245, cy + 0.02, cz + 0.02 + q * 0.125, 0.01, 0.2, 0.01); for (const q of [-1, 1]) { bit(b, gx, cy + 0.215, cz + 0.02 + q * 0.13, 0.51, 0.012, 0.014); bit(b, gx + q * 0.248, cy + 0.215, cz + 0.02, 0.014, 0.012, 0.26); } b.paint(LAMP).glow(1).box(gx, cy + 0.208, cz + 0.12, 0.46, 0.006, 0.01, { foot: 0 });
  const tillX = gx - 0.4; b.paint("#3a3e46").box(tillX, cy, cz + 0.02, 0.07, 0.05, 0.06, { foot: 0 }); b.push().move(tillX, cy + 0.06, cz + 0.02).tilt(0.3); b.paint("#f4f1ea").box(0, 0, 0, 0.12, 0.09, 0.012, { foot: 0 }); b.pop(); b.paint("#f0c667").cyl(tillX + 0.1, cy, cz + 0.1, 0.02, 0.045, { seg: 8 });
  const mx = cx - clen / 2 + 0.42; machine(b, s.machine, mx, cy, cz, id === "retro" ? "#e2503f" : id === "nordic" ? "#7fa7b0" : id === "jungle" ? "#e08a4a" : id === "loft" ? "#363a42" : id === "gallery" ? "#d9704e" : "#b5543c"); grinder(b, mx + 0.36, cy, cz - 0.02, "#454b55"); if (s.machine > 1 && clen > 2) grinder(b, mx + 0.46, cy, cz - 0.02, l.metal);
  // Shelves, menu and things on the wall behind it.
  back(() => {
    const sx = cx - x0, by = 0.98, bw = Math.min(1.0, clen * 0.44); bit(b.paint("#ffffff", "menu_board"), sx + clen * 0.2, by - 0.12, 0.008, bw, 0.42, 0.02); b.paint("#ffffff", "menu_board").quad([sx + clen * 0.2 - bw / 2, by - 0.12, 0.03], [sx + clen * 0.2 + bw / 2, by - 0.12, 0.03], [sx + clen * 0.2 + bw / 2, by + 0.3, 0.03], [sx + clen * 0.2 - bw / 2, by + 0.3, 0.03], [0, 0, 1, 1]);
    const sw = clen * 0.44, qx = sx - clen * 0.27, plank = id === "gallery" || id === "nordic" ? "#deb783" : id === "retro" ? "#c9d1d3" : id === "loft" ? "#a9764a" : "#8a5637";
    for (const y of [0.76, 1.02]) { slab(b.paint(plank), qx, y, 0.075, sw, 0.022, 0.13); let x = qx - sw / 2 + 0.05, i = y > 1 ? 3 : 0; while (x < qx + sw / 2 - 0.04) { const k = i++ % 6; if (k === 0 || k === 4) { b.paint("#fffaf0"); for (const q of [0, 1, 2]) b.cyl(x, y + 0.022 + q * 0.026, 0.075, 0.02, 0.028, { r2: 0.027, seg: 8 }); } else if (k === 1) b.paint(["#c8503c", "#2f6b5a", "#e5b04c"][i % 3]!).box(x, y + 0.022, 0.075, 0.055, 0.1, 0.045, { foot: 0, taper: 0.85 }); else if (k === 2) b.paint("#6f4127").cyl(x, y + 0.022, 0.075, 0.026, 0.075, { seg: 9 }).paint(l.metal).cyl(x, y + 0.097, 0.075, 0.027, 0.012, { seg: 9 }); else if (k === 3) b.paint(["#5d9a86", "#d98a5e"][i % 2]!).cyl(x, y + 0.022, 0.075, 0.018, 0.08, { r2: 0.016, seg: 8 }).cyl(x, y + 0.1, 0.075, 0.008, 0.035, { seg: 6 }); else pot(b, st, x, y + 0.022, 0.075, 0.12, "#f4efe4", 0); x += 0.085; } }
    slab(b.paint(plank), sx, 0.36, 0.11, clen * 0.96, 0.03, 0.2); b.paint(lighten(l.counter, 0.12), l.counterLayer).box(sx, 0, 0.1, clen * 0.94, 0.36, 0.17, { foot: 0.1 }); b.paint("#d6dcdc").cyl(sx - 0.1, 0.39, 0.1, 0.04, 0.1, { seg: 9 }); b.paint("#f4f1ea").cyl(sx + 0.1, 0.39, 0.1, 0.035, 0.06, { r2: 0.045, seg: 9 });
  });
  // ── What makes this style ──
  const posters = (wallX: number, y: number, n: number, k: number, size = 0.3) => { for (let i = 0; i < n; i++) { const x = wallX + i * (size + 0.07), v = (i + k) % 4, u0 = (v % 2) * 0.5, v0 = v < 2 ? 0.5 : 0; bit(b.paint(id === "loft" ? "#2f333b" : "#b98a5e"), x, y - size / 2 - 0.012, 0.006, size + 0.024, size + 0.024, 0.016); b.paint("#ffffff", "posters").quad([x - size / 2, y - size / 2, 0.024], [x + size / 2, y - size / 2, 0.024], [x + size / 2, y + size / 2, 0.024], [x - size / 2, y + size / 2, 0.024], [u0, v0, u0 + 0.5, v0 + 0.5]); } };
  const free = cx - clen / 2 - x0; // clear wall to the left of the counter
  switch (id) {
    case "classic": back(() => { if (decor) for (const [x, y, q] of [[free * 0.5, 0.95, 0.17]] as const) { b.push().move(x, y, 0).tilt(Math.PI / 2); b.paint(GOLD).cyl(0, 0, 0, q + 0.025, 0.02, { seg: 22 }); b.paint("#d5e6e8").cyl(0, 0.021, 0, q, 0.004, { seg: 22 }); b.pop(); } }); b.paint("#8e2f3c"); pad(b, x0 + 0.19, 0.06, -0.05 + D * 0.18, 0.26, 0.13, D * 0.5); b.paint("#8e2f3c", "slats").box(x0 + 0.065, 0.06, -0.05 + D * 0.18, 0.08, 0.36, D * 0.5, { foot: 0 }); break;
    case "loft": b.paint("#8f979b"); { const y = H - 0.13; b.tube([[x0 + 0.1, y, D / 2 - 0.05], [x0 + 0.1, y, z0 + 0.02]], 0.045, 8); for (let i = 0; i < 3; i++) b.cyl(x0 + 0.1, y - 0.09, D / 2 - 0.4 - i * (D - 0.8) / 2, 0.05, 0.05, { r2: 0.035, seg: 9 }); b.paint("#c98f5c").tube([[x0 + 0.05, 0.05, z0 + 0.07], [x0 + 0.05, y - 0.1, z0 + 0.07], [x0 + free * 0.95, y - 0.1, z0 + 0.05]], 0.014, 5); } back(() => { if (decor) posters(free * 0.5, 0.86, 1, 2, Math.min(0.4, free * 0.7)); }); break;
    case "nordic": back(() => { if (decor) { posters(free * 0.5, 1.02, 1, 0, Math.min(0.34, free * 0.6)); } }); b.paint("#4d565f").cyl(x0 + 0.3, 0.16, z0 + 0.32, 0.13, 0.24, { seg: 14 }).cyl(x0 + 0.3, 0.4, z0 + 0.32, 0.035, H - 0.4, { seg: 9 }); b.paint("#4d565f").cyl(x0 + 0.3, 0, z0 + 0.32, 0.04, 0.16, { seg: 8 }).cyl(x0 + 0.3, 0, z0 + 0.32, 0.14, 0.018, { seg: 14 }); disc(b.paint("#ff9d4a").glow(1), x0 + 0.33, 0.29, z0 + 0.44, 0.065, 0.02, 12); break;
    case "jungle": back(() => { b.paint("#ffffff", "greenwall").box(free * 0.5, 0.62, 0.02, free * 0.86, H - 0.68, 0.05, { foot: 0 }); }); for (let i = 0; i < 4 + rows; i++) hanging(b, x0 + 0.3 + ((i * 0.618) % 1) * (W - 0.6), H - 0.36 - (i % 3) * 0.07, z0 + 0.3 + ((i * 0.37 + 0.15) % 1) * (D - 0.7), H - 0.02, 1.25); pot(b, st, x0 + 0.26, 0, z0 + 0.3, 0.86, "#f3e6cc", 1); pot(b, st, W / 2 - 0.2, 0, z0 + 0.32, 0.95, "#d98a5e", 1); pot(b, st, x0 + 0.22, 0, D / 2 - 0.22, 0.62, "#3b8f74", 0); break;
    case "retro": back(() => { b.paint("#ff6f59").glow(1).tube([[0.05, H - 0.12, 0.03], [W - 0.05, H - 0.12, 0.03]], 0.014, 5); b.paint("#5fe0d2").glow(1).tube([[0.05, H - 0.17, 0.03], [W - 0.05, H - 0.17, 0.03]], 0.01, 5); }); left(() => { b.paint("#ff6f59").glow(1).tube([[0.05, H - 0.12, 0.03], [D - 0.05, H - 0.12, 0.03]], 0.014, 5); }); { // juke box
      b.push().move(x0 + 0.3, 0, z0 + 0.2); b.paint("#b5543c").box(0, 0, 0, 0.34, 0.42, 0.2, { foot: 0 }); b.paint("#f0b24d").glow(0.9).push().move(0, 0.42, -0.1).tilt(Math.PI / 2).cyl(0, 0, 0, 0.17, 0.2, { seg: 18 }).pop(); b.paint("#5fe0d2").glow(0.9).push().move(0, 0.42, 0).tilt(Math.PI / 2).cyl(0, 0, 0, 0.12, 0.108, { seg: 18 }).pop(); b.paint("#fffaf0").box(0, 0.24, 0.102, 0.26, 0.12, 0.01, { foot: 0 }); b.paint("#c9d1d3").box(0, 0.05, 0.102, 0.26, 0.14, 0.01, { foot: 0 }); b.pop(); } break;
    case "library": back(() => { b.paint("#5b3d2b").box(free * 0.5, 0, 0.07, free * 0.9, H - 0.08, 0.14, { foot: 0 }); b.paint("#ffffff", "books").quad([free * 0.08, 0.06, 0.143], [free * 0.92, 0.06, 0.143], [free * 0.92, H - 0.12, 0.143], [free * 0.08, H - 0.12, 0.143], [0, 0, Math.max(1, Math.round(free * 1.2)), 1.25]); }); left(() => { const x = D - 0.75, w = 0.62; void w; if (D > 2.7) { const f = Math.min(x, D * 0.68); b.paint("#d9cbb2", "stone").box(f, 0, 0.09, 0.62, 0.52, 0.18, { foot: 0 }); b.paint("#efe3ca").box(f, 0.52, 0.1, 0.72, 0.04, 0.23, { foot: 0 }); b.paint("#2b2420").box(f, 0.05, 0.181, 0.36, 0.3, 0.004, { foot: 0 }); b.paint("#ff9440").glow(1).lathe(f, 0.06, 0.2, [[0.1, 0], [0.08, 0.07], [0.02, 0.18], [0.001, 0.2]], 7); b.paint("#ffd27a").glow(1).lathe(f + 0.04, 0.06, 0.21, [[0.06, 0], [0.045, 0.05], [0.001, 0.13]], 7); posters(f, 0.86, 1, 3, 0.36); lamps.push([x0 + 0.35, D / 2 - f]); } }); b.paint("#8e3f36").box(0, 0.002, 0.71, W * 0.66, 0.006, D * 0.42, { foot: 0 }); b.paint("#e5b77c").box(0, 0.004, 0.71, W * 0.66 - 0.1, 0.006, D * 0.42 - 0.1, { foot: 0 }); b.paint("#a14c3e").box(0, 0.006, 0.71, W * 0.66 - 0.16, 0.006, D * 0.42 - 0.16, { foot: 0 }); break;
    case "gallery": back(() => { posters(free * 0.5, 0.86, 1, 2, Math.min(0.52, free * 0.78)); }); b.paint("#fbf4e8").cyl(x0 + 0.32, 0, z0 + 0.34, 0.12, 0.3, { seg: 18 }); b.paint("#d9704e").ball(x0 + 0.32, 0.4, z0 + 0.34, 0.1, 14, 10); b.paint("#3f7d78").ball(x0 + 0.34, 0.55, z0 + 0.35, 0.065, 12, 8); b.paint("#e5b04c").ball(x0 + 0.31, 0.65, z0 + 0.34, 0.04, 10, 7); break;
  }
  if (decor > 1 && id !== "jungle") { pot(b, st, W / 2 - 0.17, 0, z0 + 0.24, 0.62, id === "loft" ? "#5a646c" : "#d98a5e", 1); if (id !== "classic" && id !== "library") pot(b, st, x0 + 0.2, 0, D / 2 - 0.22, 0.56, "#f4efe4", 0); }
  if (id === "classic") cup(b, W / 2 - 0.1, cy, cz, 0.12);
  // ── Tables with exactly the seats of the café ──
  const zt = cz + 0.62, zone = D / 2 - zt - 0.1, taken = new Set<number>(), order = Array.from({ length: seats }, (_, i) => i); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r.next() * (i + 1)); [order[i], order[j]] = [order[j]!, order[i]!]; } order.slice(0, clamp(Math.round(s.guests), 0, seats)).forEach((i) => taken.add(i));
  let left0 = seats, n = 0; const lx0 = id === "classic" || id === "jungle" || id === "library" ? 0.12 : 0;
  for (let i = 0; i < cells; i++) {
    const row = Math.floor(i / cols), inRow = Math.min(cols, cells - row * cols), k = i - row * cols, off = inRow < cols ? (cols - inRow) / 2 : 0, x = ((k + off + 0.5) / cols - 0.5) * (W - 0.3 - lx0) + lx0 / 2, z = zt + ((row + 0.5) / rows) * zone + (k % 2 ? 0.04 : -0.04), m = Math.min(per, Math.ceil(left0 / (cells - i))); left0 -= m;
    const R = (m > 2 ? 0.2 : 0.15) + (l.seat === "arm" ? 0.16 : l.seat === "booth" ? 0.13 : 0.1), turn0 = l.seat === "booth" ? Math.PI / 2 : m === 2 ? r.range(0.9, 1.9) : 0.6; let busy = false;
    for (let q = 0; q < m; q++) { const a = turn0 + (q / m) * Math.PI * 2, px = x + Math.sin(a) * R, pz = z + Math.cos(a) * R, turn = a + Math.PI; chair(b, l.seat, px, pz, turn, l.seatColor[(i + (l.seat === "shell" || l.seat === "cube" || l.seat === "stool" ? q : 0)) % l.seatColor.length]!, l.metal); if (taken.has(n)) { busy = true; people.push({ x: px, z: pz, turn, sits: true, barista: false, seed: r.next() }); } n++; }
    tableAt(b, l, x, z, m > 2, r, busy);
    if ((row + k) % 2 === 0 || cells < 4) { hangLamp(b, l.lamp, x, H - 0.34, z, H + 0.02, l.lampColor, l.metal); lamps.push([x, z]); }
  }
  // Lamps above the counter.
  for (let i = 0; i < 3; i++) { const x = cx + (i - 1) * clen * 0.32; hangLamp(b, l.lamp === "ring" ? "globe" : l.lamp, x, H - 0.3, cz + 0.02, H + 0.02, l.lampColor, l.metal); lamps.push([x, cz + 0.05]); }
  // Baristas walk between machine, till and shelves; one guest orders.
  const bn = clamp(Math.round(s.baristas), 0, 4); for (let i = 0; i < bn; i++) { const a = mx + ((i + 0.05) / Math.max(1, bn)) * (gx - mx), e = mx + ((i + 0.85) / Math.max(1, bn)) * (gx - mx); people.push({ x: a, z: cz - 0.27, turn: 0, sits: false, barista: true, seed: r.next(), path: [[a, cz - 0.27], [e, cz - 0.27]] }); }
  if (s.guests > 0) { people.push({ x: tillX, z: cz + 0.32, turn: Math.PI, sits: false, barista: false, seed: r.next(), path: [[tillX, cz + 0.32], [W / 2 - 0.12, cz + 0.4]] }); if (s.guests > seats * 0.6) people.push({ x: tillX - 0.24, z: cz + 0.36, turn: Math.PI * 0.8, sits: false, barista: false, seed: r.next() }); }
  void mix; void IRON;
  return { w: W, d: D, h: H, lamps, people };
}
/** Colour of the aprons in this style. */
export const apronOf = (look: string): Color => ({ classic: "#2f6b5a", loft: "#6b4a34", nordic: "#4e7f8c", jungle: "#c9713f", retro: "#e2503f", library: "#8e2f3c", gallery: "#3f7d78" })[look] ?? "#2f6b5a";
