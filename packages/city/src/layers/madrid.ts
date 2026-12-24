import { TILE as T, type Paint, type Tile } from "./tile";

const courses = (t: Tile) => {
  for (let r = 0; r < 14; r++) {
    const y = (r * T) / 14;
    for (let k = 0; k < 5; k++) t.tint((k * T) / 4 + (r % 2 ? -T / 8 : 0) + 1, y + 1, T / 4 - 2, T / 14 - 2, 0.92 + (((r * 7 + k * 13) % 5) / 5) * 0.08);
    t.tint(0, y - 0.6, T, 1.2, 0.86);
  }
};
const IRON = "#333a41", CREAM = "#f4e8d0";
/** Tall balcony door with an iron railing. */
const balcony = (t: Tile, x: number, w: number, top = 20) => {
  t.window(x, top, w, 114 - top, { cols: 2, rows: 3, sill: false });
  t.solid(x - 12, 112, w + 24, 6, "#dccfb6"); t.tint(x - 10, 118, w + 20, 5, 0.76);
  t.solid(x - 11, 78, w + 22, 3, IRON);
  for (let i = x - 11; i < x + w + 11; i += 7) t.solid(i, 78, 2, 35, IRON);
};

/** Walls and roofs only Madrid has. Names start with "madrid_". */
export const madrid = {
  /** Brick, balcony, and a green canvas awning rolled out over it. */
  madrid_awning: (t) => {
    courses(t); balcony(t, 38, 52, 22);
    t.tint(28, 62, 72, 5, 0.7);
    t.shape((c) => { c.moveTo(34, 18); c.lineTo(94, 18); c.lineTo(103, 58); c.lineTo(25, 58); c.closePath(); }, t.down(18, 60, "#2f7a55", "#4d9c6c"));
    for (let i = 0; i < 4; i++) t.shape((c) => { const a = 38 + i * 15, b = 31 + i * 19.4; c.moveTo(a, 18); c.lineTo(a + 5, 18); c.lineTo(b + 7, 58); c.lineTo(b, 58); c.closePath(); }, "#7dba8c");
    t.solid(24, 57, 80, 6, "#25694a");
  },
  /** Brick with pale lintels and iron balconies. */
  madrid_brick: (t) => { courses(t); t.solid(0, 121, T, 7, "#ecdcbd"); t.solid(32, 10, 64, 8, "#f0e2c6"); balcony(t, 40, 48); },
  /** White glazed bay between strips of plaster. */
  madrid_mirador: (t) => {
    t.grain(0.04, 5); t.tint(0, 120, T, 8, 0.9);
    t.solid(22, 0, 84, T, "#f8f1e1"); t.tint(106, 0, 5, T, 0.74);
    for (const x of [28, 55, 82]) { t.solid(x, 16, 20, 66, t.down(16, 82, "#9cc0d0", "#55788e"), { glow: 1, gloss: 0.9 }); t.solid(x, 46, 20, 3, "#f8f1e1"); }
    t.solid(26, 92, 76, 24, "#e5d8bd"); t.solid(22, 118, 84, 5, "#cdbf9f"); t.solid(22, 4, 84, 4, "#dccfae");
  },
  /** White-grey stone: pilasters, windows with pediments. */
  madrid_stone: (t) => {
    t.grain(0.03, 7); for (const y of [32, 64, 96]) t.tint(0, y, T, 1.4, 0.93);
    for (const x of [0, 114]) { t.tint(x, 0, 14, T, 1); t.tint(x ? 111 : 14, 0, 3, T, 0.76); }
    t.shape((c) => { c.moveTo(30, 24); c.lineTo(64, 7); c.lineTo(98, 24); c.closePath(); }, "#fbf4e4"); t.tint(32, 24, 64, 4, 0.72);
    t.window(39, 30, 50, 82, { cols: 2, rows: 3 });
  },
  /** Main square: oxblood wall, pale frames, a black balcony along every floor. */
  madrid_square: (t) => {
    t.grain(0.05, 11); t.solid(32, 12, 64, 104, CREAM); t.window(41, 20, 46, 94, { cols: 2, rows: 3, sill: false });
    t.solid(0, 112, T, 7, "#e6d6b6"); t.tint(0, 119, T, 5, 0.72); t.solid(0, 80, T, 2.6, IRON); for (let x = 1; x < T; x += 8) t.solid(x, 80, 1.8, 32, IRON);
  },
  /** Glass between thin white ribs; shines like a lantern at night. */
  madrid_crystal: (t) => {
    t.solid(0, 0, T, T, t.down(0, T, "#cfe8ea", "#8fc0c8"), { glow: 0.85, gloss: 1 });
    t.shape((c) => { c.moveTo(0, 80); c.lineTo(80, 0); c.lineTo(112, 0); c.lineTo(0, 112); c.closePath(); }, "#e6f5f4", { glow: 0.85, gloss: 1 });
    for (const x of [0, 42, 85]) t.solid(x, 0, x ? 4 : 7, T, "#fbf8ee", { glow: 0.25 });
    for (const y of [0, 44]) t.solid(0, y, T, 5, "#fbf8ee", { glow: 0.25 });
  },
} satisfies Record<string, Paint>;
