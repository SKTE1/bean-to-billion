import { BASE_LAYERS } from "./base";
import { TILE as T, type Paint, type Tile } from "./tile";

type Path = (c: CanvasRenderingContext2D) => void;
const circle = (x: number, y: number, r: number): Path => (c) => c.arc(x, y, r, 0, Math.PI * 2);
const ring = (x: number, y: number, r: number) => Array.from({ length: 17 }, (_, i) => [x + Math.cos((i / 16) * Math.PI * 2) * r, y + Math.sin((i / 16) * Math.PI * 2) * r] as const);
/** Leaves and a few flowers along a line, always the same ones. */
const greens = (t: Tile, y: number, seed: number) => {
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 26; i++) t.shape(circle((i * 5) % 128 + rnd() * 5, y + rnd() * 12 + (i % 5 === 0 ? 9 : 0), 5 + rnd() * 5), ["#4f8a4c", "#6fa655", "#8fbf63", "#5d9450"][i % 4]!);
  for (let i = 0; i < 7; i++) t.shape(circle(8 + i * 18 + rnd() * 6, y + rnd() * 9, 2.6), ["#f2b84b", "#e9637b", "#fff6e6"][i % 3]!);
};

/** Extra surfaces for cafés, institutions and other places of the game. */
export const GAME_LAYERS = {
  /** Monumental storey: one tall arched window per bay (a bay is about half as wide as it is high). */
  tall_arch: (t) => {
    for (let i = 0; i < 10; i++) t.tint(0, (i * T) / 10, T, 1.6, 0.91);
    const arch = (r: number, top: number, low: number): Path => (c) => { c.moveTo(64 - r, low); c.lineTo(64 - r, top + r / 2); c.ellipse(64, top + r / 2, r, r / 2, 0, Math.PI, 0); c.lineTo(64 + r, low); c.closePath(); };
    t.shape(arch(41, 12, 113), "#f8f0df"); t.shape(arch(33, 17, 109), t.down(17, 109, "#9cbfd0", "#4d6f88"), { glow: 1, gloss: 0.9 });
    t.solid(62, 18, 4, 92, "#f8f0df"); for (const y of [38, 61, 85]) t.solid(31, y, 66, 2.2, "#f8f0df");
    t.solid(57, 7, 14, 9, "#fdf7ea"); t.solid(18, 111, 92, 5, "#f1e7d2"); t.tint(20, 116, 88, 3, 0.76);
  },
  /** Glass roof: small panes in white bars. */
  skylight: (t) => {
    t.solid(0, 0, T, T, "#f4f1e8");
    for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { const x = i * 32 + 1.8, y = k * 32 + 1.8, s = (i * 5 + k * 3) % 4; t.solid(x, y, 28.4, 28.4, t.down(y, y + 28, ["#c6e4ec", "#aed6e4", "#bbdde8", "#a5cfe0"][s]!, ["#9ccadd", "#86bbd3", "#90c3d8", "#7fb4ce"][s]!), { glow: 0.8, gloss: 0.6 }); }
  },
  /** Tall ground floor of glass with a warm hall behind it. */
  lobby: (t) => {
    t.solid(0, 0, T, T, t.down(0, T, "#f6dcae", "#cf9f63"), { glow: 1, gloss: 0.35 });
    t.solid(0, 92, T, 36, "#a9774c", { glow: 0.6, gloss: 0.3 }); t.solid(72, 74, 44, 28, "#7d5136", { glow: 0.45 }); t.solid(72, 72, 44, 4, "#e9c98e", { glow: 1 });
    for (const x of [22, 50, 84, 110]) { t.solid(x - 0.8, 24, 1.6, 14, "#7a5a40"); t.shape(circle(x, 42, 5.5), "#fff6dc", { glow: 1 }); }
    for (const [x, y, r] of [[20, 80, 11], [30, 88, 9], [13, 91, 8]] as const) t.shape(circle(x, y, r), "#6d9a58", { glow: 0.45 });
    t.c.globalAlpha = 0.3; t.c.fillStyle = "#b9dcea"; t.c.beginPath(); t.c.moveTo(0, 74); t.c.lineTo(60, 0); t.c.lineTo(100, 0); t.c.lineTo(0, 118); t.c.fill(); t.c.globalAlpha = 1;
    for (const x of [0, 62.5]) t.solid(x, 0, 3.4, T, "#4a4440"); t.solid(0, 0, T, 5, "#4a4440"); t.solid(0, 24, T, 2.6, "#4a4440"); t.solid(0, 122, T, 6, "#5b5048");
  },
  /** Hotel room: French window with curtains and a small stone balcony. */
  suite: (t) => {
    t.solid(28, 8, 72, 108, "#fdf6e8"); t.solid(34, 14, 60, 100, t.down(14, 114, "#a5c5d3", "#587b93"), { glow: 1, gloss: 0.7 });
    for (const k of [1, -1]) t.shape((c) => { c.moveTo(64 - 30 * k, 14); c.lineTo(64 - 6 * k, 14); c.quadraticCurveTo(64 - 12 * k, 52, 64 - 24 * k, 72); c.lineTo(64 - 26 * k, 114); c.lineTo(64 - 30 * k, 114); c.closePath(); }, "#f4e0ba", { glow: 0.9 });
    t.solid(62, 14, 4, 100, "#fdf6e8"); t.solid(24, 4, 80, 5, "#fffaf0"); t.tint(26, 9, 76, 3, 0.8);
    t.solid(14, 82, 100, 5, "#fffaf0"); for (let x = 17; x < 110; x += 9) t.solid(x, 87, 4.5, 24, "#f6ecd8"); t.solid(12, 110, 104, 7, "#fffaf0"); t.tint(14, 117, 100, 6, 0.72);
  },
  /** Terrace floor: wide windows above a planter full of green. */
  planted: (t) => {
    t.solid(6, 18, 116, 80, t.down(18, 98, "#9cc3d3", "#517b93"), { glow: 1, gloss: 0.85 });
    for (const x of [6, 62.5, 119]) t.solid(x, 18, 3.4, 80, "#f9f4ea"); t.tint(0, 10, T, 8, 0.8);
    t.tint(0, 98, T, 30, 1); t.tint(0, 98, T, 2.5, 0.84); greens(t, 92, 77);
  },
  /** Empty shop: brown paper behind the glass and a poster. */
  papered: (t) => {
    t.tint(0, 0, T, T, 0.95); t.tint(0, 28, T, 4, 0.72);
    t.solid(6, 32, 76, 82, "#7d766a"); t.solid(9, 35, 70, 76, "#d3ad7d"); t.solid(9, 35, 24, 76, "#dcb88b"); t.solid(56, 35, 23, 76, "#c9a170");
    t.line([[33, 35], [34, 111]], 1.6, "#b18a5b"); t.line([[56, 35], [55, 111]], 1.6, "#b18a5b"); t.line([[9, 72], [79, 70]], 1.4, "#c19a69");
    t.solid(27, 46, 34, 42, "#fbf6ea"); t.solid(31, 50, 26, 19, "#3f9d6b"); t.solid(31, 74, 26, 3, "#b9b2a2"); t.solid(31, 80, 17, 3, "#b9b2a2");
    t.solid(88, 34, 32, 92, "#7d766a"); t.solid(93, 40, 22, 60, "#d3ad7d"); t.solid(112, 84, 3, 8, "#e9c46a"); t.tint(6, 114, 76, 12, 0.84);
  },
  /** Scaffolding with a net in the colour of the paint, one bay and one floor. */
  nets: (t) => {
    t.tint(0, 0, T, T, 0.95); t.tint(30, 22, 66, 70, 0.84);
    for (let i = 0; i < T; i += 8) { t.tint(i, 0, 1.4, T, 0.87); t.tint(0, i, T, 1.4, 0.87); }
    for (const x of [22, 78]) t.tint(x, 0, 7, T, 1);
    t.line([[4, 106], [128, 4]], 3, "#d5dadd"); t.solid(0, 60, T, 3, "#d5dadd"); t.solid(0, 0, 5.5, T, "#e4e8ea");
    t.solid(0, 107, T, 9, "#cda46f"); t.solid(0, 116, T, 3.5, "#8f6b45");
  },
  /** Open concrete frame: slab edge above, column on the left, dark inside. */
  bare: (t) => {
    t.solid(0, 0, T, T, t.down(20, T, "#57555b", "#8f887f")); t.solid(0, 104, T, 24, "#a8a094");
    t.solid(74, 22, 3.4, 84, "#d98f45"); t.solid(92, 88, 24, 18, "#c57f5a"); t.solid(92, 96, 24, 1.5, "#9a5f41");
    t.tint(18, 20, 6, 108, 0.6); t.tint(0, 0, 18, T, 0.95); t.tint(0, 0, T, 19, 1); t.tint(0, 19, T, 4, 0.66);
  },
  /** Four signs in one tile: key, coffee bean, fork and spoon, house. White on the colour of the paint. */
  emblems: (t) => {
    const w = "#fffaf0", o = { glow: 0.9 };
    t.line(ring(32, 19, 9), 6, w); t.shape((c) => { c.rect(29, 28, 6, 29); c.rect(35, 42, 9, 5.5); c.rect(35, 51.5, 11, 5.5); }, w, o);
    t.shape((c) => c.ellipse(96, 32, 16, 23, 0.5, 0, Math.PI * 2), w, o); t.line([[107, 13], [99, 21], [98, 30], [94, 37], [93, 45], [85, 52]], 4.5, 0.85);
    t.shape((c) => { c.rect(17, 74, 2.6, 16); c.rect(21.7, 74, 2.6, 16); c.rect(26.4, 74, 2.6, 16); c.rect(17, 88, 12, 5); c.rect(21, 92, 4, 28); c.rect(43, 94, 4, 26); }, w, o); t.shape((c) => c.ellipse(45, 84, 7, 11, 0, 0, Math.PI * 2), w, o);
    t.shape((c) => { c.moveTo(96, 72); c.lineTo(121, 95); c.lineTo(114, 95); c.lineTo(114, 119); c.lineTo(78, 119); c.lineTo(78, 95); c.lineTo(71, 95); c.closePath(); }, w, o); t.tint(91, 101, 10, 18, 0.85);
  },
  /** Paving under a lamp: the same stones as `paving`, with a pool of light at night. */
  pool: (t) => {
    BASE_LAYERS.paving(t);
    const g = t.m.createRadialGradient(64, 64, 2, 64, 64, 63);
    for (const [at, v] of [[0, 150], [0.35, 96], [0.7, 30], [1, 0]] as const) g.addColorStop(at, `rgb(255,${v},0)`);
    t.m.fillStyle = g; t.m.fillRect(0, 0, T, T);
  },
} satisfies Record<string, Paint>;
