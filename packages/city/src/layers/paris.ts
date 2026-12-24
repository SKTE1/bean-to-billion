import type { Paint, Tile } from "./tile";

const courses = (t: Tile) => { t.grain(0.035, 11); for (let y = 0; y < 128; y += 21.3) t.tint(0, y, 128, 1.2, 0.9); };
/** A tall window with folded shutters or stone frame and a small iron balcony in front. */
const french = (t: Tile, x: number, w: number, shutters: boolean) => {
  if (shutters) for (const s of [x - 15, x + w + 2]) { t.solid(s, 16, 13, 92, "#dfe0d8"); for (let y = 20; y < 104; y += 6) t.solid(s + 2, y, 9, 1.6, "#b6bbb6"); }
  else { t.tint(x - 9, 8, w + 18, 7, 1); t.tint(x - 9, 15, w + 18, 3, 0.74); t.tint(x - 6, 18, 5, 92, 1); t.tint(x + w + 1, 18, 5, 92, 1); }
  t.window(x, 17, w, 95, { cols: 2, rows: 3, f: 4, frame: "#f4eee0", sill: false, sky: ["#90aebf", "#47637a"] });
  t.solid(x - 8, 84, w + 16, 3, "#2f343b"); t.solid(x - 8, 110, w + 16, 3, "#2f343b");
  for (let i = 0; i <= 6; i++) t.solid(x - 8 + (i * (w + 14)) / 6, 86, 2, 26, "#2f343b");
  t.tint(x - 10, 113, w + 20, 5, 1); t.tint(x - 9, 118, w + 18, 4, 0.72);
};

/** Walls and roofs only Paris has. Names start with "paris_". */
export const paris = {
  /** Cream stone with a tall window and its iron balcony. */
  paris_stone: (t) => { courses(t); french(t, 41, 46, false); },
  /** The plainer houses: white shutters. */
  paris_shutter: (t) => { t.grain(0.05, 4); french(t, 42, 44, true); t.tint(0, 124, 128, 4, 0.84); },
  /** Steep zinc roof with a round-headed window in every bay. */
  paris_mansard: (t) => {
    t.tint(0, 0, 128, 128, 0.95);
    for (let y = 0; y < 128; y += 16) { t.tint(0, y, 128, 1.6, 0.8); for (let x = (y / 16) % 2 ? 0 : 10; x < 128; x += 20) t.tint(x, y, 1.4, 16, 0.84); }
    t.solid(0, 0, 128, 7, "#a9b4bd"); t.solid(0, 119, 128, 9, "#e6dcc6");
    t.shape((c) => { c.moveTo(38, 119); c.lineTo(38, 46); c.quadraticCurveTo(64, 16, 90, 46); c.lineTo(90, 119); c.closePath(); }, "#efe6d2");
    t.shape((c) => { c.moveTo(46, 113); c.lineTo(46, 52); c.quadraticCurveTo(64, 32, 82, 52); c.lineTo(82, 113); c.closePath(); }, t.down(40, 113, "#8fabbc", "#425d74"), { glow: 1, gloss: 0.8 });
    t.solid(62, 42, 4, 71, "#f4eee0"); t.solid(46, 76, 36, 3.5, "#f4eee0");
  },
  /** Zinc sheets with standing seams. */
  paris_zinc: (t) => { t.grain(0.06, 3, 8); for (let x = 0; x < 128; x += 32) { t.tint(x, 0, 3, 128, 1); t.tint(x + 3, 0, 3, 128, 0.8); } t.tint(0, 62, 128, 2, 0.86); },
  /** Carved stone: garlands and a frieze. */
  paris_relief: (t) => {
    t.grain(0.05, 8); t.tint(0, 0, 128, 8, 1); t.tint(0, 8, 128, 4, 0.72); t.tint(0, 116, 128, 4, 0.74);
    for (let i = 0; i < 4; i++) { const x = 16 + i * 32; t.shape((c) => { c.arc(x, 44, 9, 0, Math.PI * 2); }, 0.8); t.shape((c) => { c.arc(x - 1.5, 42, 7.5, 0, Math.PI * 2); }, 1); t.shape((c) => { c.moveTo(x - 11, 104); c.lineTo(x - 8, 56); c.lineTo(x + 8, 56); c.lineTo(x + 12, 104); c.closePath(); }, 0.8); t.shape((c) => { c.moveTo(x - 11, 102); c.lineTo(x - 9, 56); c.lineTo(x + 5, 56); c.lineTo(x + 7, 102); c.closePath(); }, 0.98); }
  },
  /** Rose window: petals of coloured glass in stone. */
  paris_rose: (t) => {
    const disc = (x: number, y: number, r: number, c: string, glow = 0) => t.shape((k) => { k.arc(x, y, r, 0, Math.PI * 2); }, c, { glow, gloss: glow * 0.6 });
    t.tint(0, 0, 128, 128, 0.94); disc(64, 64, 62, "#f1e6cd"); disc(64, 64, 55, "#6d6a78");
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; disc(64 + Math.cos(a) * 45, 64 + Math.sin(a) * 45, 7.4, ["#4c6fc0", "#c04a5c", "#4c6fc0", "#e0a83f"][i % 4]!, 1); }
    for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * Math.PI * 2; disc(64 + Math.cos(a) * 25, 64 + Math.sin(a) * 25, 9, i % 2 ? "#7a5cc0" : "#cf5a52", 1); }
    disc(64, 64, 12, "#f1e6cd"); disc(64, 64, 8, "#f0c050", 1);
  },
} satisfies Record<string, Paint>;
