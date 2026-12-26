import { darken, lighten, type P2, type V3 } from "../mesh";
import { IRON, LAMP, bit, clamp, court, flag, lamp, lit, topiary, tree, type Color } from "./kit";
import type { MeshBuilder } from "../mesh";
import type { ModelCtx, ModelFn } from "./types";

/**
 * The stadiums of a city, one for every sport, each with the shape and the field of its game. A stadium of yours wears the
 * colour of the club and grows with its seats; the others are stone and grey blue.
 */
const TAU = Math.PI * 2, GRASS = ["#6fb14e", "#7fc05a"] as const, WHITE = "#ffffff", CLAY = "#c98b5b", NOBODY = "#8fa3b5";

interface Bowl { rx: number; rz: number; /** 2 is an oval, 4 a rounded rectangle. */ n: number; H: number; /** Where the field starts, as a part of the radius. */ inner: number; own: string; stone: Color; from?: number; to?: number; rows?: number; seg?: number; wall?: "tall_arch" | "win_wide" | "glass" }
/** A line around the middle at `k` of the radius. */
const ring = (o: Bowl, k: number, y: number): V3[] => {
  const a0 = o.from ?? 0, a1 = o.to ?? TAU, seg = o.seg ?? 40;
  return Array.from({ length: seg + 1 }, (_, i) => { const a = -(a0 + ((a1 - a0) * i) / seg), c = Math.cos(a), s = Math.sin(a), q = (Math.abs(c) ** o.n + Math.abs(s) ** o.n) ** (-1 / o.n); return [c * q * o.rx * k, y, s * q * o.rz * k] as V3; });
};
const both = (b: MeshBuilder, rows: V3[][], u = 1, v = 1) => b.surface(rows, u, v).surface(rows.map((r) => [...r].reverse()), u, v);

/** Stands: an outer wall with a band in the colours of the club, and rows of seats down to the field. */
function stands(b: MeshBuilder, o: Bowl): void {
  const { H, own, stone, inner } = o, y0 = 0.03, rows = o.rows ?? 7, part = ((o.to ?? TAU) - (o.from ?? 0)) / TAU, tiles = Math.round((o.rx + o.rz) * 5 * part);
  lit(b, () => b.paint(stone, o.wall ?? "tall_arch").surface([ring(o, 0.97, y0), ring(o, 1, y0 + H * 0.6)], tiles, 1));
  b.paint(own).glow(0.12).surface([ring(o, 1.012, y0 + H * 0.6), ring(o, 1.02, y0 + H * 0.86)]);
  b.paint(lighten(stone, 0.3)).surface([ring(o, 1.02, y0 + H * 0.86), ring(o, 1.005, y0 + H), ring(o, 0.98, y0 + H)]);
  for (let i = 0; i < rows; i++) {
    const at = (t: number): V3[] => ring(o, 0.98 - (0.98 - inner) * t, y0 + H * (1 - t * 0.88));
    b.paint(i === Math.floor(rows / 2) ? lighten(own, 0.72) : i % 2 ? own : lighten(own, 0.2)).glow(0.14).surface([at(i / rows), at((i + 1) / rows)]);
  }
  b.paint(stone).surface([ring(o, inner, y0 + H * 0.12), ring(o, inner, 0.02)]);
  // The two ends of stands that do not go all the way round.
  if (o.to !== undefined) for (const i of [0, -1]) { const p = (k: number, y: number) => ring(o, k, y).at(i)!; const a = p(1, y0), e = p(1.01, y0 + H), f = p(inner, y0 + H * 0.12), g = p(inner, y0); b.paint(lighten(stone, 0.12)).quad(a, g, f, e).quad(e, f, g, a); }
}
/** A roof over the upper rows: white cloth on thin masts, open in the middle. */
function roof(b: MeshBuilder, o: Bowl, to: number, masts = 12, color: Color = "#fbf7ee"): void {
  const y = 0.03 + o.H;
  b.paint(color).glow(0.08); both(b, [ring(o, 1.05, y + 0.13), ring(o, to, y + 0.25)], 1, 1);
  b.paint("#f2ede2"); const base = ring({ ...o, seg: masts }, 1.03, y), tip = ring({ ...o, seg: masts }, 1.05, y + 0.42), edge = ring({ ...o, seg: masts }, to + 0.02, y + 0.26);
  for (let i = 0; i < masts + (o.to === undefined ? 0 : 1); i++) b.beam(base[i]!, tip[i]!, 0.03).beam(tip[i]!, edge[i]!, 0.016);
}
/** A tall mast with a rack of lamps, turned towards the field. */
function light(b: MeshBuilder, x: number, z: number, h: number): void {
  b.paint(IRON).beam([x, 0.03, z], [x, h, z], 0.045, 0.03); b.push().move(x, h, z).turn(Math.atan2(-x, -z)).tilt(0.3); bit(b.paint("#59606e"), 0, 0, 0, 0.32, 0.2, 0.04);
  lit(b, () => { b.paint(LAMP).glow(1); for (let i = 0; i < 6; i++) bit(b, ((i % 3) - 1) * 0.1, 0.02 + Math.floor(i / 3) * 0.09, 0.028, 0.075, 0.07, 0.02); }); b.pop();
}
/** Grass in stripes, and lines on it. */
const lawn = (b: MeshBuilder, o: Bowl, k: number) => { b.paint(GRASS[0], "plain").glow(0.4).flat(ring(o, k, 0).slice(0, -1).map(([x, , z]) => [x, z] as P2).reverse(), 0.045); };
const stripes = (b: MeshBuilder, w: number, d: number, n: number) => { for (let i = 0; i < n; i++) if (i % 2) b.paint(GRASS[1], "plain").glow(0.45).box(((i + 0.5) / n - 0.5) * w, 0.045, 0, w / n, 0.004, d, { foot: 0, skip: "b" }); };
const mark = (b: MeshBuilder, x: number, z: number, w: number, d: number, color: Color = WHITE) => { b.paint(color, "plain").glow(0.4); bit(b, x, 0.05, z, w, 0.005, d); };
const frame = (b: MeshBuilder, x: number, z: number, w: number, d: number, t = 0.022) => { for (const s of [-1, 1]) { mark(b, x, z + (s * d) / 2, w, t); mark(b, x + (s * w) / 2, z, t, d); } };
const circle = (b: MeshBuilder, x: number, z: number, r: number, t = 0.022) => { b.paint(WHITE, "plain").glow(0.4).lathe(x, 0.05, z, [[r, 0], [r - t, 0.006]], 24); };
/** Big screen on legs, with something bright on it. */
function screen(b: MeshBuilder, x: number, y: number, z: number, turn: number, w: number, own: string): void {
  b.push().move(x, 0, z).turn(turn); b.paint(IRON); for (const s of [-0.36, 0.36]) b.beam([s * w, 0.03, 0], [s * w, y, 0], 0.05); b.paint("#3a4152"); bit(b, 0, y, 0, w, w * 0.42, 0.07);
  lit(b, () => { b.paint(own).glow(0.7); bit(b, -w * 0.22, y + w * 0.06, 0.042, w * 0.46, w * 0.3, 0.012); b.paint(LAMP).glow(0.9); bit(b, w * 0.27, y + w * 0.06, 0.042, w * 0.3, w * 0.3, 0.012); }); b.pop();
}

interface Site { rx: number; rz: number; H: number; big: number; own: string; stone: Color }
/** The square around it: trees in the corners, flags at the gate. */
function ground(b: MeshBuilder, c: ModelCtx): Site {
  const { w, d, style: st } = c, own = c.accent ?? NOBODY, big = clamp((c.floors ?? 3) / 6, 0.25, 1);
  court(b, c, lighten(st.ground.plaza, 0.08), [[-w * 0.36, d / 2 - 0.2], [w * 0.36, d / 2 - 0.2]]);
  for (const s of [-1, 1]) {
    for (const q of [-1, 1]) { tree(b, c, s * (w / 2 - 0.3), q * (d / 2 - 0.32), 0.72); tree(b, c, s * (w / 2 - 0.82), q * (d / 2 - 0.22), 0.55); }
    flag(b, s * w * 0.13, 0.03, d / 2 - 0.1, 0.72, own); lamp(b, s * w * 0.24, 0.03, d / 2 - 0.12, 0.4); topiary(b, c, s * w * 0.06, 0.03, d / 2 - 0.12, 0.26);
  }
  return { rx: w / 2 - 0.12, rz: d / 2 - 0.22, H: 0.42 + 0.62 * big, big, own, stone: lighten(st.trim, 0.25) };
}
const lights4 = (b: MeshBuilder, g: Site) => { for (const s of [-1, 1]) for (const q of [-1, 1]) light(b, s * (g.rx - 0.12), q * (g.rz - 0.1), g.H + 0.95); };

/** Football: seats on four sides close to the pitch, a white roof and four floodlights. */
const football: ModelFn = (b, c) => {
  const g = ground(b, c), o: Bowl = { ...g, n: 3.6, inner: 0.6 }, w = g.rx * 1.02, d = g.rz * 0.86;
  lawn(b, o, 0.6); stripes(b, w, d, 9); stands(b, o);
  frame(b, 0, 0, w, d); mark(b, 0, 0, 0.022, d); circle(b, 0, 0, d * 0.17); mark(b, 0, 0, 0.05, 0.05);
  for (const s of [-1, 1]) { frame(b, s * (w / 2 - w * 0.075), 0, w * 0.15, d * 0.56); frame(b, s * (w / 2 - w * 0.028), 0, w * 0.056, d * 0.28); const x = s * (w / 2 + 0.03); b.paint(WHITE).glow(0.3); for (const k of [-1, 1]) b.beam([x, 0.05, k * d * 0.085], [x, 0.2, k * d * 0.085], 0.022); b.beam([x, 0.2, -d * 0.085], [x, 0.2, d * 0.085], 0.022); }
  if (g.big > 0.4) roof(b, o, 0.8); lights4(b, g);
};

/** Basketball: a round hall. The roof is open in the middle, so that you see the wooden floor and the cube with screens above it. */
const basketball: ModelFn = (b, c) => {
  const g = ground(b, c), r = Math.min(g.rx, g.rz) * 0.96, z = -(g.rz - r), H = 0.75 + 0.5 * g.big, o: Bowl = { ...g, rx: Math.min(g.rx, r * 1.25), rz: r, n: 2.3, H, inner: 0.5, wall: "glass", rows: 6 }, w = o.rx * 0.84, d = r * 0.62;
  b.push().move(0, 0, z); b.paint("#8a6a4c", "wood").glow(0.3).flat(ring(o, 0.52, 0).slice(0, -1).map(([x, , q]) => [x, q] as P2).reverse(), 0.04);
  b.paint("#e2b176", "wood").glow(0.5); bit(b, 0, 0.045, 0, w, 0.006, d); stands(b, o); frame(b, 0, 0, w * 0.97, d * 0.94); mark(b, 0, 0, 0.022, d * 0.94); circle(b, 0, 0, d * 0.16);
  for (const s of [-1, 1]) { mark(b, s * w * 0.39, 0, w * 0.18, d * 0.34, g.own); frame(b, s * w * 0.39, 0, w * 0.18, d * 0.34); b.paint(IRON).beam([s * w * 0.5, 0.05, 0], [s * w * 0.47, 0.3, 0], 0.035); b.paint(WHITE).glow(0.4); bit(b, s * w * 0.465, 0.26, 0, 0.02, 0.13, 0.2); b.paint("#e8703a").glow(0.4).cyl(s * w * 0.44, 0.27, 0, 0.045, 0.012, { seg: 10 }); }
  // A pale roof with ribs in the colours of the club.
  const y = 0.03 + H; b.paint("#f3efe6").glow(0.05); both(b, [ring(o, 1.05, y), ring(o, 1.03, y + 0.1), ring(o, 0.82, y + 0.3), ring(o, 0.63, y + 0.36)]);
  b.paint(g.own).glow(0.15); const n = 16, p = (k: number, h: number) => ring({ ...o, seg: n }, k, y + h); const a = p(1.035, 0.12), e = p(0.82, 0.325), f = p(0.63, 0.385); for (let i = 0; i < n; i++) b.beam(a[i]!, e[i]!, 0.07, 0.05).beam(e[i]!, f[i]!, 0.05);
  b.paint(g.own).glow(0.4).surface([ring(o, 0.63, y + 0.3), ring(o, 0.63, y + 0.4)]); b.paint(g.own).glow(0.4); both(b, [ring(o, 0.632, y + 0.31), ring(o, 0.625, y + 0.4)]);
  b.paint(IRON); for (const s of [-1, 1]) b.beam([s * o.rx * 0.63, y + 0.36, 0], [0, y + 0.34, 0], 0.02); b.paint("#3a4152"); bit(b, 0, y + 0.1, 0, 0.42, 0.24, 0.42); lit(b, () => { b.paint(LAMP).glow(0.95); bit(b, 0, y + 0.14, 0.216, 0.34, 0.16, 0.01); bit(b, 0.216, y + 0.14, 0, 0.01, 0.16, 0.34); });
  b.pop();
  // The ball in front of the door.
  const R = clamp(g.rx * 0.11, 0.24, 0.36), bx = g.rx * 0.56, bz = g.rz - R * 0.5; b.paint(lighten(g.stone, 0.2), "stone").cyl(bx, 0.03, bz, R * 0.7, 0.1, { seg: 14 }); b.paint("#e07b39").glow(0.2).ball(bx, 0.1 + R, bz, R, 16, 10);
  b.paint("#3a2a22"); for (const turn of [0, Math.PI / 2]) b.push().move(bx, 0.1 + R, bz).turn(turn + 0.6).tilt(Math.PI / 2).lathe(0, -0.012, 0, [[R * 1.012, 0], [R * 1.012, 0.024]], 22).pop(); b.lathe(bx, 0.088 + R, bz, [[R * 1.012, 0], [R * 1.012, 0.024]], 22);
};

/** American football: a horseshoe, open at one end, with white lines every few yards and yellow goal posts. */
const gridiron: ModelFn = (b, c) => {
  const g = ground(b, c), o: Bowl = { ...g, n: 3.4, inner: 0.62, H: g.H * 1.12, from: 0.42, to: TAU - 0.42, rows: 8 }, w = g.rx * 1.24, d = g.rz * 0.72;
  lawn(b, { ...o, from: 0, to: TAU }, 0.63); stripes(b, w * 0.84, d, 10); stands(b, o);
  for (const s of [-1, 1]) { mark(b, s * w * 0.46, 0, w * 0.08, d, g.own); const x = s * w * 0.5; b.paint("#f4c62e").glow(0.4).beam([x, 0.05, 0], [x, 0.2, 0], 0.035).beam([x, 0.2, -d * 0.13], [x, 0.2, d * 0.13], 0.028); for (const k of [-1, 1]) b.beam([x, 0.2, k * d * 0.13], [x, 0.58, k * d * 0.13], 0.024); }
  frame(b, 0, 0, w, d, 0.03); for (let i = 0; i <= 10; i++) { const x = (i / 10 - 0.5) * w * 0.84; mark(b, x, 0, i === 5 ? 0.03 : 0.018, d); for (const q of [-0.16, 0.16]) mark(b, x + w * 0.042, q * d, 0.02, 0.05); }
  b.paint(g.own).glow(0.3).cyl(0, 0.05, 0, d * 0.13, 0.008, { seg: 18 });
  screen(b, -g.rx * 0.93, g.H + 0.35, 0, Math.PI / 2, clamp(g.rz * 0.62, 0.9, 1.7), g.own); lights4(b, g);
};

/** Baseball: seats around the diamond, a red sand infield and an open far side with a low wall. */
const baseball: ModelFn = (b, c) => {
  const g = ground(b, c), R = Math.min(g.rx, g.rz), o: Bowl = { ...g, n: 2.4, inner: 0.66, H: g.H * 1.1, from: TAU * 0.27, to: TAU * 0.98, rows: 8 }, whole = { ...o, from: 0, to: TAU };
  lawn(b, whole, 0.97); stands(b, o);
  // Low wall with a yellow line on the side of the viewer.
  const wall: Bowl = { ...o, from: -TAU * 0.02, to: TAU * 0.27, seg: 14 }; b.paint(darken(g.own, 0.1)); both(b, [ring(wall, 0.97, 0.03), ring(wall, 0.97, 0.2)]); b.paint("#f4c62e").glow(0.4); both(b, [ring(wall, 0.97, 0.2), ring(wall, 0.965, 0.225)]);
  // The diamond: home plate in the far corner, straight across from the open side.
  const s = R * 0.52; b.push().move(-g.rx * 0.36, 0, -g.rz * 0.34);
  for (let i = 0; i < 5; i++) { const r2 = R * (0.98 - i * 0.07), r1 = r2 - R * 0.035; b.paint(GRASS[1], "plain").glow(0.42).surface([Array.from({ length: 13 }, (_, k) => { const a = (k / 12) * (Math.PI / 2); return [Math.cos(a) * r1, 0.05, Math.sin(a) * r1] as V3; }).reverse(), Array.from({ length: 13 }, (_, k) => { const a = (k / 12) * (Math.PI / 2); return [Math.cos(a) * r2, 0.05, Math.sin(a) * r2] as V3; }).reverse()]); }
  b.paint(CLAY, "plain").glow(0.35).flat([[-0.12, -0.12], [s * 1.28, -0.12], ...Array.from({ length: 9 }, (_, k) => { const a = (k / 8) * (Math.PI / 2); return [Math.cos(a) * s * 1.28, Math.sin(a) * s * 1.28] as P2; }), [-0.12, s * 1.28]].reverse() as P2[], 0.056);
  b.paint(GRASS[1], "plain").glow(0.4); bit(b, s * 0.5, 0.057, s * 0.5, s * 0.8, 0.006, s * 0.8); b.paint(CLAY, "plain").glow(0.35).cyl(s * 0.5, 0.062, s * 0.5, s * 0.1, 0.02, { seg: 12 });
  b.paint(WHITE).glow(0.5); for (const [x, z] of [[0, 0], [s, 0], [0, s], [s, s]] as const) bit(b, x, 0.062, z, 0.1, 0.012, 0.1); bit(b, s * 0.5, 0.082, s * 0.5, 0.08, 0.01, 0.03);
  b.paint(WHITE, "plain").glow(0.4); bit(b, R * 0.52, 0.06, -0.005, R * 1.0, 0.006, 0.02); bit(b, -0.005, 0.06, R * 0.52, 0.02, 0.006, R * 1.0); b.pop();
  if (g.big > 0.4) roof(b, { ...o, from: TAU * 0.42, to: TAU * 0.83 }, 0.84, 8, lighten(g.own, 0.82));
  screen(b, g.rx * 0.66, 0.3, g.rz * 0.72, Math.PI / 4 + Math.PI, 0.9, g.own);
  for (const a of [0.3, 0.45, 0.62, 0.8, 0.95]) { const p = ring({ ...o, from: TAU * a, to: TAU * a + 0.01, seg: 1 }, 0.98, 0)[0]!; light(b, p[0], p[2], g.H + 1); }
};

/** Rugby: a long pitch between two high stands with bowed roofs, and posts like a tall H. */
const rugby: ModelFn = (b, c) => {
  const g = ground(b, c), w = g.rx * 1.5, d = g.rz * 0.92, H = g.H * 1.12, y0 = 0.03;
  b.paint(GRASS[0], "plain").glow(0.4); bit(b, 0, 0.035, 0, g.rx * 1.72, 0.01, g.rz * 1.06); stripes(b, w, d, 10);
  frame(b, 0, 0, w, d); mark(b, 0, 0, 0.026, d); for (const s of [-1, 1]) {
    mark(b, s * w * 0.4, 0, 0.026, d); mark(b, s * w * 0.2, 0, 0.018, d); for (let i = 0; i < 6; i++) mark(b, s * w * 0.09, ((i + 0.5) / 6 - 0.5) * d, 0.016, d * 0.09); mark(b, s * w * 0.45, 0, w * 0.09, d * 0.97, lighten(g.own, 0.25));
    const x = s * w * 0.4; b.paint(WHITE).glow(0.4); for (const k of [-1, 1]) { b.beam([x, 0.05, k * 0.15], [x, 0.95, k * 0.15], 0.028); b.paint(g.own); bit(b, x, 0.05, k * 0.15, 0.07, 0.16, 0.07); b.paint(WHITE).glow(0.4); } b.beam([x, 0.34, -0.15], [x, 0.34, 0.15], 0.026);
  }
  /** A straight stand: seats from the field up, a wall behind. `z` is where the field ends. */
  const stand = (turn: number, z: number, len: number, deep: number, h: number, bowed: boolean) => {
    b.push().turn(turn); const rows = 6; for (let i = 0; i < rows; i++) { const z1 = z + (deep * i) / rows, z2 = z + (deep * (i + 1)) / rows, h1 = y0 + 0.06 + ((h - 0.06) * i) / rows, h2 = y0 + 0.06 + ((h - 0.06) * (i + 1)) / rows; b.paint(i === 3 ? lighten(g.own, 0.72) : i % 2 ? g.own : lighten(g.own, 0.2)).glow(0.14).quad([len / 2, h1, z1], [-len / 2, h1, z1], [-len / 2, h2, z2], [len / 2, h2, z2]); }
    const zb = z + deep; lit(b, () => b.paint(g.stone, "tall_arch").quad([-len / 2, y0, zb], [len / 2, y0, zb], [len / 2, y0 + h, zb], [-len / 2, y0 + h, zb], [0, 0, Math.round(len * 2.4), 1])); b.paint(g.own).glow(0.12); bit(b, 0, y0 + h * 0.72, zb + 0.01, len, h * 0.22, 0.03);
    b.paint(lighten(g.stone, 0.15)); for (const s of [-1, 1]) { const x = (s * len) / 2; b.tri([x, y0, z], [x, y0, zb], [x, y0 + h, zb]).tri([x, y0 + h, zb], [x, y0, zb], [x, y0, z]).tri([x, y0, z], [x, y0 + h, zb], [x, y0 + 0.06, z]).tri([x, y0 + 0.06, z], [x, y0 + h, zb], [x, y0, z]); }
    if (bowed) { const N = 14, up = (i: number) => Math.sin((i / N) * Math.PI) * len * 0.075, edge = (q: number, lift: number): V3[] => Array.from({ length: N + 1 }, (_, i) => [(i / N - 0.5) * (len + 0.12), y0 + h + lift + up(i), q]); b.paint("#fbf7ee").glow(0.08); both(b, [edge(zb + 0.08, 0.1), edge(z + deep * 0.3, 0.2)]); b.paint(g.own).glow(0.25); for (let i = 0; i < N; i++) b.beam(edge(z + deep * 0.3, 0.21)[i]!, edge(z + deep * 0.3, 0.21)[i + 1]!, 0.04); b.paint("#e9e4d8"); for (const s of [-0.46, -0.15, 0.15, 0.46]) b.beam([s * len, y0 + h, zb], [s * len, y0 + h + 0.16 + Math.sin((s + 0.5) * Math.PI) * len * 0.075, zb], 0.03); }
    b.pop();
  };
  const side = d / 2 + 0.08; for (const t of [0, Math.PI]) stand(t, side, w * 1.04, g.rz - side, H, g.big > 0.4);
  const end = w / 2 + 0.06; for (const t of [Math.PI / 2, -Math.PI / 2]) stand(t, end, d * 0.96, g.rx - end, H * 0.5, false); lights4(b, g);
};

/** Cricket: a wide round field with a pale strip in the middle, low stands under white sails and lights on tall stalks. */
const cricket: ModelFn = (b, c) => {
  const g = ground(b, c), o: Bowl = { ...g, n: 2, inner: 0.76, H: g.H * 0.72, rows: 4 }, n = 6;
  lawn(b, o, 0.97); for (const k of [0.62, 0.3]) b.paint(GRASS[1], "plain").glow(0.42).surface([ring(o, k, 0.05), ring(o, k - 0.16, 0.05)]);
  b.paint(WHITE, "plain").glow(0.5).surface([ring(o, 0.735, 0.06), ring(o, 0.72, 0.06)]);
  b.paint("#dcc48c", "plain").glow(0.45); bit(b, 0, 0.055, 0, 0.2, 0.006, g.rz * 0.42); mark(b, 0, g.rz * 0.17, 0.24, 0.018); mark(b, 0, -g.rz * 0.17, 0.24, 0.018); b.paint("#f7efd8"); for (const s of [-1, 1]) for (const k of [-1, 0, 1]) b.beam([k * 0.03, 0.06, s * g.rz * 0.19], [k * 0.03, 0.2, s * g.rz * 0.19], 0.014);
  // Six stands with a way in between them, each under its own sail.
  for (let i = 0; i < n; i++) {
    const a0 = (TAU * (i + 0.07)) / n + 0.26, a1 = (TAU * (i + 0.93)) / n + 0.26, part: Bowl = { ...o, from: a0, to: a1, seg: 8 }; stands(b, part);
    const y = 0.03 + o.H, out = ring(part, 1.04, y + 0.1), low = ring(part, 0.8, y + 0.12), mid = ring({ ...part, seg: 2 }, 0.95, y + 0.5 + g.big * 0.15)[1]!, foot = ring({ ...part, seg: 2 }, 0.97, 0.03)[1]!;
    if (g.big > 0.4) { b.paint("#fdfaf2").glow(0.1); for (const row of [out, [...low].reverse()]) for (let k = 0; k < row.length - 1; k++) b.tri(row[k]!, row[k + 1]!, mid).tri(mid, row[k + 1]!, row[k]!); for (const [p, q] of [[out[0]!, low[0]!], [out.at(-1)!, low.at(-1)!]] as const) b.tri(p, q, mid).tri(mid, q, p); b.paint(IRON).beam(foot, [mid[0], mid[1] + 0.12, mid[2]], 0.03); b.paint(g.own).glow(0.3); bit(b, mid[0] + 0.08, mid[1] + 0.06, mid[2], 0.16, 0.07, 0.01); }
    const p = ring({ ...o, from: a1 + 0.075, to: a1 + 0.08, seg: 1 }, 0.98, 0)[0]!, h = g.H + 1.15; b.paint("#e9edf0").beam([p[0], 0.03, p[2]], [p[0], h, p[2]], 0.05, 0.03); lit(b, () => b.paint(LAMP).glow(1).cyl(p[0], h, p[2], 0.17, 0.05, { seg: 14 })); b.paint("#59606e").cyl(p[0], h + 0.05, p[2], 0.18, 0.03, { seg: 14 });
  }
  b.paint(WHITE).glow(0.35); for (const s of [-1, 1]) bit(b, 0, 0.05, s * g.rz * 0.735, 0.5, 0.2, 0.03);
};

/** Australian football: the biggest field, an oval with a square in the middle and four posts at both ends. */
const aussie: ModelFn = (b, c) => {
  const g = ground(b, c), o: Bowl = { ...g, n: 2, inner: 0.72, H: g.H * 1.05, rows: 6 }, w = g.rx * 1.36;
  lawn(b, o, 0.74); for (const k of [0.7, 0.5, 0.3]) b.paint(GRASS[1], "plain").glow(0.42).surface([ring(o, k, 0.05), ring(o, k - 0.1, 0.05)]);
  stands(b, o); b.paint(WHITE, "plain").glow(0.5).surface([ring(o, 0.685, 0.056), ring(o, 0.672, 0.056)]);
  frame(b, 0, 0, g.rx * 0.42, g.rz * 0.52); circle(b, 0, 0, g.rz * 0.1); mark(b, 0, 0, 0.02, g.rz * 0.2);
  for (const s of [-1, 1]) {
    const arc = Array.from({ length: 15 }, (_, i) => { const a = (i / 14 - 0.5) * 2.1; return [s * (w / 2 - Math.cos(a) * w * 0.26), 0.055, Math.sin(a) * w * 0.26] as V3; }); b.paint(WHITE).glow(0.4); for (let i = 0; i < 14; i++) b.beam(arc[i]!, arc[i + 1]!, 0.018);
    frame(b, s * w * 0.468, 0, w * 0.05, 0.3); for (const [k, h] of [[-0.42, 0.5], [-0.14, 0.95], [0.14, 0.95], [0.42, 0.5]] as const) { b.paint(WHITE).glow(0.4).beam([s * w * 0.494, 0.05, k], [s * w * 0.494, h, k], 0.03); b.paint(g.own); bit(b, s * w * 0.494, 0.05, k, 0.07, 0.14, 0.07); }
  }
  if (g.big > 0.4) roof(b, { ...o, from: TAU * 0.3, to: TAU * 0.95 }, 0.8, 11); lights4(b, g); screen(b, -g.rx * 0.62, g.H + 0.4, -g.rz * 0.74, Math.PI / 5, 0.9, g.own);
};

const SPORT: Record<string, ModelFn> = { football, basketball, gridiron, baseball, rugby, cricket, aussie };
/** `look`: the sport that is played here. */
export const stadium: ModelFn = (b, c) => (SPORT[c.look ?? "football"] ?? football)(b, c);
