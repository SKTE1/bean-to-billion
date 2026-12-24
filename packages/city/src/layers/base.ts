import { TILE as T, type Paint, type Tile } from "./tile";

const bricks = (t: Tile, joint = 0.86) => {
  for (let r = 0; r < 12; r++) {
    const y = (r * T) / 12;
    for (let k = 0; k < 5; k++) { const x = ((k * T) / 4 + (r % 2 ? T / 8 : 0)) % (T * 1.25) - T / 8; t.tint(x + 1, y + 1, T / 4 - 2, T / 12 - 2, 0.93 + (((r * 7 + k * 13) % 5) / 5) * 0.07); }
    t.tint(0, y - 0.7, T, 1.4, joint);
  }
};
const shutter = (t: Tile, color: string, dark: string) => {
  t.window(42, 28, 44, 72, { cols: 2, rows: 3 });
  for (const x of [19, 87]) { t.solid(x, 27, 22, 75, color); for (let y = 33; y < 98; y += 6) t.solid(x + 3, y, 16, 2.2, dark); }
};
const glassWall = (t: Tile, a: string, b: string, bar: string, cols: number, rows: number, spandrel: string | null) => {
  t.solid(0, 0, T, T, t.down(0, T, a, b), { glow: 0.9, gloss: 1 });
  t.c.globalAlpha = 0.35; t.c.fillStyle = "#ffffff"; t.c.beginPath(); t.c.moveTo(0, T * 0.62); t.c.lineTo(T * 0.62, 0); t.c.lineTo(T * 0.86, 0); t.c.lineTo(0, T * 0.86); t.c.fill(); t.c.globalAlpha = 1;
  if (spandrel) t.solid(0, T - 24, T, 24, spandrel, { gloss: 0.5 });
  for (let i = 0; i < cols; i++) t.solid((i * T) / cols - 1.5, 0, 3, T, bar);
  for (let i = 0; i < rows; i++) t.solid(0, (i * T) / rows - 1.5, T, 3, bar);
};

/** Walls, roofs and ground used everywhere. */
export const BASE_LAYERS = {
  plain: () => {},
  stucco: (t) => { t.grain(0.05, 3); },
  brick: (t) => { bricks(t); },
  stone: (t) => { for (let r = 0; r < 6; r++) { const y = (r * T) / 6; t.tint(0, y, T, 1.6, 0.86); for (let k = 0; k < 3; k++) { const x = (k * T) / 3 + (r % 2 ? T / 6 : 0); t.tint(x, y, 1.6, T / 6, 0.88); t.tint(x + 2, y + 2, T / 3 - 3, T / 6 - 3, 0.96 + ((r * 5 + k * 3) % 4) * 0.012); } } },
  // ── One bay × one floor ──
  win_classic: (t) => { t.tint(0, 120, T, 8, 0.94); t.solid(34, 20, 60, 6, "#efe8da"); t.window(38, 28, 52, 74); },
  win_shutter: (t) => shutter(t, "#4f7f67", "#3f6a55"),
  win_shutter_b: (t) => shutter(t, "#6d8fb0", "#587996"),
  win_shutter_w: (t) => shutter(t, "#f2ede2", "#d8d1c2"),
  win_balcony: (t) => {
    t.window(38, 18, 52, 98, { cols: 2, rows: 3, sill: false });
    t.solid(20, 110, 88, 6, "#d9d2c5"); t.solid(20, 74, 88, 3.5, "#2f3440");
    for (let x = 22; x < 108; x += 7) t.solid(x, 74, 2.2, 38, "#2f3440");
    t.tint(20, 117, 88, 6, 0.74);
  },
  win_arch: (t) => {
    t.shape((c) => { c.moveTo(34, 108); c.lineTo(34, 54); c.arc(64, 54, 30, Math.PI, 0); c.lineTo(94, 108); c.closePath(); }, "#f4eee2");
    t.shape((c) => { c.moveTo(40, 104); c.lineTo(40, 54); c.arc(64, 54, 24, Math.PI, 0); c.lineTo(88, 104); c.closePath(); }, t.down(30, 104, "#8fb4c9", "#48677f"), { glow: 1, gloss: 0.9 });
    t.solid(62, 30, 4, 76, "#f4eee2"); t.solid(38, 58, 52, 4, "#f4eee2"); t.solid(30, 106, 68, 5, "#efe8da"); t.tint(32, 111, 64, 4, 0.76);
  },
  win_brick: (t) => { bricks(t); t.solid(36, 18, 56, 8, "#ece5d8"); t.window(40, 26, 48, 78, { cols: 2, rows: 2 }); },
  win_wide: (t) => { t.window(16, 30, 96, 66, { cols: 3, rows: 1, frame: "#3b4250", f: 4, sky: ["#9cc3d6", "#5d86a0"] }); },
  bands: (t) => { t.solid(0, 34, T, 62, t.down(34, 96, "#9ac0d4", "#55799a"), { glow: 0.9, gloss: 1 }); for (const x of [0, 42, 85]) t.solid(x, 34, 3, 62, "#e9eef2"); t.tint(0, 96, T, 4, 0.8); t.tint(0, 30, T, 4, 0.86); },
  glass: (t) => glassWall(t, "#a9d3e6", "#6ba3c4", "#dcecf3", 2, 1, "#5e93b5"),
  glass_dark: (t) => glassWall(t, "#5f93a8", "#34596f", "#7fb0c2", 3, 1, "#2f4f63"),
  glass_warm: (t) => glassWall(t, "#e8cfa2", "#b98d5c", "#f4e6c8", 2, 1, "#a37748"),
  grid: (t) => { t.tint(0, 0, T, T, 0.97); t.solid(18, 18, 92, 88, t.down(18, 106, "#8db3c8", "#48697f"), { glow: 1, gloss: 0.9 }); t.solid(62, 18, 4, 88, "#dfe4e8"); t.tint(18, 14, 92, 6, 0.74); t.tint(0, 124, T, 4, 0.86); },
  balcony_modern: (t) => { t.solid(12, 22, 104, 76, t.down(22, 98, "#87aabd", "#42627a"), { glow: 1, gloss: 0.8 }); t.solid(46, 22, 4, 76, "#f0f0ee"); t.tint(0, 98, T, 10, 1); t.tint(0, 108, T, 6, 0.68); t.solid(4, 70, 120, 28, "rgba(196,222,230,1)", { glow: 0.35, gloss: 1 }); t.solid(4, 68, 120, 3, "#f5f5f3"); },
  shopfront: (t) => {
    t.tint(0, 0, T, T, 0.92); t.tint(0, 6, T, 22, 1); t.tint(0, 28, T, 4, 0.7);
    t.solid(8, 34, 72, 78, t.down(34, 112, "#ffe6b8", "#caa273"), { glow: 1, gloss: 0.5 });
    t.solid(8, 34, 72, 78, "rgba(120,160,180,0.45)", { glow: 1, gloss: 0.6 });
    t.solid(18, 84, 20, 24, "#b5764a", { glow: 0.5 }); t.solid(46, 78, 24, 30, "#e2b06f", { glow: 0.6 }); t.solid(24, 70, 10, 14, "#f6efe0", { glow: 0.7 });
    t.solid(88, 34, 32, 92, "#5b4334"); t.solid(93, 40, 22, 60, t.down(40, 100, "#f5d9a4", "#a98b68"), { glow: 0.9, gloss: 0.5 }); t.solid(112, 84, 3, 8, "#e9c46a");
    t.tint(8, 112, 72, 14, 0.82);
  },
  arcade: (t) => {
    t.shape((c) => { c.moveTo(18, 128); c.lineTo(18, 60); c.arc(64, 60, 46, Math.PI, 0); c.lineTo(110, 128); c.closePath(); }, 0.8);
    t.shape((c) => { c.moveTo(24, 128); c.lineTo(24, 62); c.arc(64, 62, 40, Math.PI, 0); c.lineTo(104, 128); c.closePath(); }, t.down(30, 128, "#4b4450", "#6b5a58"), { glow: 0.55 });
  },
  doors: (t) => { t.window(12, 34, 40, 58, { cols: 2, rows: 2 }); t.solid(68, 34, 42, 94, "#f0e9dc"); t.solid(73, 40, 32, 88, "#6b4a3a"); t.solid(77, 46, 24, 28, "#8aa9b8", { glow: 1, gloss: 0.6 }); t.solid(98, 88, 3.5, 8, "#e9c46a"); t.tint(0, 120, 68, 8, 0.86); t.tint(110, 120, 18, 8, 0.86); },
  // ── Roofs (1 world unit) ──
  tiles: (t) => {
    for (let r = 0; r < 8; r++) { const y = r * 16; t.c.fillStyle = "#fff"; for (let k = 0; k < 8; k++) { const x = k * 16; const g = t.c.createLinearGradient(x, 0, x + 16, 0); g.addColorStop(0, "#d2d2d2"); g.addColorStop(0.45, "#ffffff"); g.addColorStop(1, "#cacaca"); t.c.fillStyle = g; t.c.globalAlpha = 0.9 + (((r * 3 + k * 5) % 4) / 4) * 0.1; t.c.fillRect(x, y, 16, 16); } t.c.globalAlpha = 1; t.tint(0, y + 13.5, T, 2.5, 0.72); }
  },
  slate: (t) => { for (let r = 0; r < 8; r++) { const y = r * 16; for (let k = 0; k < 7; k++) t.tint(((k * T) / 6 + (r % 2 ? T / 12 : 0)) - T / 12, y, T / 6 - 1.5, 14.5, 0.9 + ((r * 5 + k * 3) % 5) * 0.025); t.tint(0, y + 14.5, T, 1.5, 0.76); } },
  metal: (t) => { for (let k = 0; k < 5; k++) { const x = (k * T) / 5; t.tint(x, 0, T / 5, T, 0.97); t.tint(x, 0, 2.5, T, 0.8); t.tint(x + 2.5, 0, 2.5, T, 1); } },
  gravel: (t) => { t.grain(0.12, 5, 4); },
  solar: (t) => { t.tint(0, 0, T, T, 0.9); for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) { t.solid(6 + i * 62, 6 + k * 62, 54, 54, "#27406b", { gloss: 1 }); for (let q = 1; q < 3; q++) { t.solid(6 + i * 62 + q * 18, 6 + k * 62, 1.6, 54, "#6f8fc2"); t.solid(6 + i * 62, 6 + k * 62 + q * 18, 54, 1.6, "#6f8fc2"); } } },
  // ── Ground (1 world unit) ──
  asphalt: (t) => { t.grain(0.05, 11, 4); },
  paving: (t) => { for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) t.tint(i * 32 + 1, k * 32 + 1, 30, 30, 0.96 + ((i * 3 + k * 5) % 4) * 0.012); for (let i = 0; i < 4; i++) { t.tint(i * 32 - 0.8, 0, 1.6, T, 0.88); t.tint(0, i * 32 - 0.8, T, 1.6, 0.88); } },
  cobble: (t) => { t.tint(0, 0, T, T, 0.86); for (let r = 0; r < 9; r++) for (let k = 0; k < 10; k++) t.tint((k * T) / 9 + (r % 2 ? 7 : 0) - 7 + 1, (r * T) / 9 + 1, T / 9 - 2.4, T / 9 - 2.4, 0.93 + ((r * 7 + k * 3) % 5) * 0.016); },
  grass: (t) => { t.grain(0.09, 21, 8); t.grain(0.05, 8, 4); },
  sand: (t) => { t.grain(0.05, 31, 4); for (let y = 10; y < T; y += 26) t.line([[0, y], [32, y + 4], [64, y], [96, y - 4], [128, y]], 1.6, 0.95); },
  wood: (t) => { for (let k = 0; k < 8; k++) { t.tint(0, k * 16, T, 15, 0.92 + ((k * 5) % 4) * 0.025); t.tint(0, k * 16 + 14.6, T, 1.6, 0.7); t.tint((k * 53) % T, k * 16, 1.6, 15, 0.74); } },
  leaf: (t) => { t.grain(0.16, 17, 8); },
  /** Awning and flag stripes: white and the building's accent colour. */
  stripes: (t) => { t.solid(0, 0, T / 2, T, "#fffaf0"); },
  /** A lit panel: signs and billboards. */
  sign: (t) => { t.tint(0, 0, T, T, 1); },
} satisfies Record<string, Paint>;
