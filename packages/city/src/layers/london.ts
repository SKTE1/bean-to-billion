import { TILE as T, type Paint, type Tile } from "./tile";

const IRON = "#23272f", WHITE = "#f8f4ea", STONE = "#efe6d3";
const courses = (t: Tile, rows = 14) => {
  for (let r = 0; r < rows; r++) {
    const y = (r * T) / rows, h = T / rows;
    for (let k = 0; k < 6; k++) t.tint(((k * T) / 5 + (r % 2 ? T / 10 : 0)) - T / 10 + 0.8, y + 0.8, T / 5 - 1.6, h - 1.4, 0.9 + (((r * 7 + k * 5) % 6) / 6) * 0.1);
    t.tint(0, y - 0.5, T, 1.1, 0.84);
  }
};
const pointed = (t: Tile, x: number, y: number, w: number, h: number, color: string | CanvasGradient, glow = 0) =>
  t.shape((c) => { c.moveTo(x, y + h); c.lineTo(x, y + w * 0.7); c.quadraticCurveTo(x + w * 0.08, y + w * 0.2, x + w / 2, y); c.quadraticCurveTo(x + w * 0.92, y + w * 0.2, x + w, y + w * 0.7); c.lineTo(x + w, y + h); c.closePath(); }, color, { glow, gloss: glow * 0.7 });

/** Walls only London has. */
export const london = {
  /** Terrace of stock brick: a tall white sash window under a fan of rubbed bricks. */
  london_sash: (t) => {
    courses(t);
    t.shape((c) => { c.moveTo(34, 26); c.lineTo(28, 10); c.lineTo(100, 10); c.lineTo(94, 26); c.closePath(); }, 1); for (let k = 0; k < 7; k++) t.line([[38 + k * 8.6, 26], [34 + k * 10, 10]], 1.2, 0.76);
    t.window(36, 26, 56, 82, { cols: 3, rows: 4, frame: WHITE, f: 6 }); t.solid(36, 64, 56, 5, WHITE);
  },
  /** Red mansion flats: white stone bands and a white framed window. */
  london_bands: (t) => {
    courses(t);
    for (const y of [4, 60, 112]) { t.solid(0, y, T, 9, STONE); t.tint(0, y + 9, T, 2, 0.7); }
    t.solid(26, 16, 76, 96, STONE); t.window(33, 24, 62, 82, { cols: 2, rows: 2, frame: WHITE, f: 6, sill: false }); t.solid(56, 8, 16, 16, WHITE);
  },
  /** Cream stucco: a window with its own little cornice behind a black iron balcony. */
  london_stucco: (t) => {
    t.tint(0, 122, T, 6, 0.86); t.tint(0, 118, T, 4, 1);
    t.solid(24, 8, 80, 7, WHITE); t.tint(26, 15, 76, 4, 0.7); t.window(36, 22, 56, 94, { cols: 2, rows: 3, frame: WHITE, f: 6, sill: false });
    t.solid(16, 82, 96, 3.4, IRON); t.solid(16, 112, 96, 3.4, IRON); for (let x = 18; x < 112; x += 7.5) t.solid(x, 82, 2.2, 32, IRON);
    for (let x = 24; x < 104; x += 22) t.shape((c) => { c.arc(x + 2, 97, 6, 0, Math.PI * 2); c.arc(x + 2, 97, 3.6, 0, Math.PI * 2, true); }, IRON);
  },
  /** Ground floor of a terrace: white rusticated wall, painted door under a fanlight, sash window, black railings. */
  london_door: (t) => {
    t.solid(0, 0, T, T, "#f3ecdc"); for (let y = 12; y < T; y += 18) t.solid(0, y, T, 2, "#d5cbb8");
    t.window(8, 26, 42, 66, { cols: 2, rows: 2, frame: WHITE, f: 5 });
    t.shape((c) => { c.moveTo(66, 128); c.lineTo(66, 42); c.arc(91, 42, 25, Math.PI, 0); c.lineTo(116, 128); c.closePath(); }, "#fffaf0");
    t.shape((c) => { c.arc(91, 42, 18, Math.PI, 0); c.closePath(); }, "#ffe0a0", { glow: 1, gloss: 0.4 }); for (const a of [-0.8, 0, 0.8]) t.line([[91, 42], [91 + Math.sin(a) * 18, 42 - Math.cos(a) * 18]], 2, WHITE);
    t.tint(73, 46, 36, 82, 0.62); t.tint(78, 52, 11, 26, 0.5); t.tint(93, 52, 11, 26, 0.5); t.tint(78, 84, 11, 34, 0.5); t.tint(93, 84, 11, 34, 0.5); t.solid(89, 78, 4, 6, "#e9c46a");
    t.solid(0, 98, 60, 3, IRON); for (let x = 2; x < 60; x += 7) t.solid(x, 94, 2.4, 34, IRON);
  },
  /** Pub and shop front: painted timber, small panes, gold band, hanging baskets of flowers. */
  london_pub: (t) => {
    t.tint(0, 0, T, T, 0.8); t.tint(0, 8, T, 22, 1); t.solid(6, 12, 116, 2, "#e2b75c"); t.solid(6, 25, 116, 2, "#e2b75c"); t.tint(0, 30, T, 5, 0.52);
    for (const [x, w] of [[8, 66], [92, 28]] as const) { t.solid(x, 40, w, 56, t.down(40, 96, "#ffe3a6", "#d79f5c"), { glow: 1, gloss: 0.5 }); for (let i = 1; i < w / 16; i++) t.tint(x + i * 16.5, 40, 2.4, 56, 0.9); t.tint(x, 58, w, 2.4, 0.9); }
    t.tint(8, 102, 66, 20, 0.95); t.tint(12, 106, 58, 12, 0.7); t.tint(80, 36, 6, 92, 1); t.tint(92, 98, 28, 30, 0.6);
    for (const [x, c] of [[20, "#e9637b"], [30, "#f3c14b"], [39, "#ef8fa6"], [49, "#ffffff"], [59, "#d9486a"]] as const) { t.shape((k) => { k.arc(x, 38, 6.5, 0, Math.PI * 2); }, "#5b9450"); t.shape((k) => { k.arc(x + 1, 36, 4, 0, Math.PI * 2); }, c); }
  },
  /** Honey stone in thin upright ribs with pointed windows: parliament, clock tower, bridge towers. */
  london_gothic: (t) => {
    t.tint(0, 0, T, T, 0.9);
    for (const x of [8, 70]) { pointed(t, x, 16, 50, 88, STONE); for (const q of [5, 27]) pointed(t, x + q, 26, 18, 74, t.down(26, 100, "#7f9db0", "#40586e"), 1); t.solid(x + 5, 62, 40, 3, STONE); }
    for (const x of [0, 62, 124]) { t.tint(x - 2, 0, 8, T, 1); t.tint(x + 6, 0, 2, T, 0.66); }
    t.tint(0, 108, T, 7, 1); t.tint(0, 115, T, 3, 0.62); for (let x = 6; x < T; x += 12) t.tint(x, 119, 6, 8, 0.72);
  },
} satisfies Record<string, Paint>;
