import { TILE as T, type Paint, type Tile } from "./tile";

const courses = (t: Tile, joint = 0.84) => {
  for (let r = 0; r < 14; r++) {
    const y = (r * T) / 14;
    for (let k = 0; k < 5; k++) t.tint((k * T) / 4 + (r % 2 ? -T / 8 : 0) + 1, y + 1, T / 4 - 2, T / 14 - 2, 0.9 + (((r * 7 + k * 13) % 5) / 5) * 0.1);
    t.tint(0, y - 0.6, T, 1.3, joint);
  }
};
const lancet = (t: Tile, x: number, w: number, top: number, bottom: number, frame: string) => {
  const arch = (i: number) => (c: CanvasRenderingContext2D) => { const m = x + w / 2; c.moveTo(x + i, bottom - i); c.lineTo(x + i, top + w * 0.7); c.quadraticCurveTo(x + i, top + w * 0.25, m, top + i * 1.3); c.quadraticCurveTo(x + w - i, top + w * 0.25, x + w - i, top + w * 0.7); c.lineTo(x + w - i, bottom - i); c.closePath(); };
  t.shape(arch(0), frame);
  t.shape(arch(5), t.down(top, bottom, "#8fa9b8", "#4a6076"), { glow: 1, gloss: 0.8 });
  t.solid(x + w / 2 - 1.8, top + 8, 3.6, bottom - top - 10, frame);
  t.solid(x + 3, top + w * 0.72, w - 6, 3, frame);
};

/** Walls and roofs only Brussels has. Names start with "brussels_". */
export const brussels = {
  /** Brick with bands of pale stone and two tall narrow windows. */
  brussels_brick: (t) => {
    courses(t);
    for (const y of [30, 84]) t.solid(0, y, T, 4, "#eadfc8");
    t.solid(0, 121, T, 7, "#eadfc8");
    for (const x of [16, 74]) { t.solid(x - 4, 14, 46, 8, "#efe5d0"); t.window(x, 21, 38, 88, { cols: 2, rows: 3, f: 4.5 }); }
  },
  /** Pale stone: windows between flat pilasters with a small pediment. */
  brussels_stone: (t) => {
    t.grain(0.04, 5);
    t.tint(0, 118, T, 10, 0.93); t.tint(0, 126, T, 2, 0.76);
    for (const x of [0, 116]) { t.tint(x, 0, 12, 118, 1); t.tint(x === 0 ? 12 : 113, 6, 3, 112, 0.8); }
    t.shape((c) => { c.moveTo(24, 24); c.lineTo(64, 6); c.lineTo(104, 24); c.closePath(); }, "#f6ecd7"); t.tint(26, 24, 76, 4, 0.74);
    t.window(33, 28, 62, 80, { cols: 2, rows: 3 });
  },
  /** Guild houses: almost all glass, thin stone columns with golden capitals. */
  brussels_guild: (t) => {
    t.tint(0, 0, T, T, 0.96);
    for (const x of [14, 70]) t.window(x, 26, 44, 78, { cols: 2, rows: 4, f: 4, frame: "#f3e6c8" });
    for (const x of [0, 60, 121]) { t.solid(x, 14, 8, 104, "#f0dfb8"); t.solid(x - 1, 12, 10, 9, "#d9a73f", { glow: 0.35, gloss: 0.8 }); t.solid(x - 1, 112, 10, 6, "#d9a73f", { glow: 0.3, gloss: 0.8 }); }
    t.solid(0, 3, T, 5, "#d9a73f", { glow: 0.4, gloss: 0.8 }); t.tint(0, 119, T, 3, 0.72);
  },
  /** Gothic: pointed windows with tracery. */
  brussels_gothic: (t) => {
    t.grain(0.05, 9);
    for (let y = 0; y < T; y += 21) t.tint(0, y, T, 1.4, 0.88);
    lancet(t, 20, 40, 16, 108, "#f2e6cc"); lancet(t, 68, 40, 16, 108, "#f2e6cc");
    t.tint(0, 114, T, 5, 1); t.tint(0, 119, T, 4, 0.7); t.tint(3, 0, 7, T, 1); t.tint(10, 0, 3, T, 0.74); t.tint(118, 0, 7, T, 1);
  },
  /** Polished steel in curved triangles; the seams carry little lights. */
  brussels_steel: (t) => {
    t.solid(0, 0, T, T, t.down(0, T, "#f0f4f6", "#c3ced6"), { gloss: 1 });
    t.shape((c) => { c.moveTo(0, T); c.lineTo(T, T); c.lineTo(T, 0); c.closePath(); }, "rgba(170,188,200,0.55)", { gloss: 1 });
    t.solid(0, 0, T, 2.5, "#93a4b0", { gloss: 0.8 }); t.solid(0, 0, 2.5, T, "#93a4b0", { gloss: 0.8 });
    for (let i = 0; i < 4; i++) t.solid(8 + i * 32, 60, 9, 9, "#fffbe8", { glow: 1, gloss: 1 });
  },
  /** The flower carpet: rosettes in warm colours. */
  brussels_carpet: (t) => {
    t.solid(0, 0, T, T, "#7fa653");
    const disc = (x: number, y: number, r: number, c: string) => t.shape((k) => { k.arc(x, y, r, 0, Math.PI * 2); }, c);
    disc(64, 64, 60, "#d9576a"); disc(64, 64, 49, "#f6dfa0"); disc(64, 64, 40, "#b43f58");
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; disc(64 + Math.cos(a) * 28, 64 + Math.sin(a) * 28, 10, i % 2 ? "#f3b13f" : "#f9ecd8"); }
    disc(64, 64, 13, "#f3b13f");
    for (const x of [0, T]) for (const y of [0, T]) { disc(x, y, 24, "#8b5fa8"); disc(x, y, 14, "#f6dfa0"); }
  },
} satisfies Record<string, Paint>;
