import { TILE as T, type Paint } from "./tile";

const WHITE = "#fdf6e6";

/** Walls and roofs only Los Angeles has. Names start with "los_angeles_". */
export const los_angeles = {
  /** Smooth stucco, an arched window with a wrought-iron rail and a little hood of red tiles. */
  los_angeles_stucco: (t) => {
    t.grain(0.05, 9); t.tint(26, 24, 76, 4, 0.72);
    for (let k = 0; k < 6; k++) t.shape((c) => { c.arc(33 + k * 12.4, 20, 7, Math.PI, 0); c.lineTo(40 + k * 12.4, 27); c.lineTo(26 + k * 12.4, 27); c.closePath(); }, k % 2 ? "#cf6a45" : "#dd7d55");
    const arch = (x: number, r: number, y: number) => t.shape((c) => { c.moveTo(x - r, 104); c.lineTo(x - r, y); c.arc(x, y, r, Math.PI, 0); c.lineTo(x + r, 104); c.closePath(); }, r > 24 ? WHITE : t.down(34, 104, "#93bccb", "#4b7288"), r > 24 ? {} : { glow: 1, gloss: 0.9 });
    arch(64, 28, 62); arch(64, 22, 62); t.solid(62, 40, 4, 64, WHITE); t.solid(40, 72, 48, 4, WHITE);
    t.solid(28, 86, 72, 3, "#3b3a40"); for (let x = 30; x < 100; x += 8) t.solid(x, 86, 2.4, 22, "#3b3a40"); t.solid(28, 106, 72, 4, "#3b3a40"); t.tint(30, 111, 68, 4, 0.76);
  },
  /** Streamline style: a ribbon window with round ends and three speed lines around the house. */
  los_angeles_deco: (t) => {
    t.tint(0, 0, T, T, 1); for (const y of [100, 109, 118]) { t.solid(0, y, T, 4, WHITE); t.tint(0, y + 4, T, 1.6, 0.76); }
    t.tint(8, 24, 112, 6, 0.72); t.shape((c) => c.roundRect(8, 28, 112, 58, 20), WHITE); t.shape((c) => c.roundRect(14, 34, 100, 46, 15), t.down(34, 80, "#9cd0da", "#4d8297"), { glow: 1, gloss: 0.9 });
    for (const x of [38, 63, 88]) t.solid(x, 34, 3, 46, WHITE); t.solid(14, 56, 100, 3, WHITE);
  },
  /** Shop front: a wide lit window on a coloured base, a neon tube above it. */
  los_angeles_shop: (t) => {
    t.tint(0, 0, T, T, 1); t.solid(0, 8, T, 24, WHITE); t.solid(0, 27, T, 4, "#ff9d8a", { glow: 1 }); t.solid(0, 12, T, 3, "#8ee3dc", { glow: 0.9 });
    t.solid(5, 38, 78, 70, "#4a4348"); t.solid(9, 42, 70, 62, t.down(42, 104, "#f9dfa9", "#d8a96f"), { glow: 1, gloss: 0.5 });
    for (const [x, h, c] of [[16, 26, "#4fa9b0"], [32, 34, "#ec7c63"], [50, 22, "#f3c257"], [64, 30, "#8a6bb0"]] as const) t.solid(x, 104 - h, 9, h, c);
    t.solid(90, 40, 32, 88, "#4a4348"); t.solid(94, 44, 24, 84, t.down(44, 128, "#a8d2d6", "#e8c58b"), { glow: 0.9, gloss: 0.8 }); t.solid(97, 82, 3, 14, WHITE); t.tint(0, 116, 90, 12, 0.86);
  },
  /** Modern house of the fifties: glass from floor to ceiling, thin posts, a panel of warm wood. */
  los_angeles_modern: (t) => {
    t.tint(0, 0, T, T, 1); t.solid(8, 16, 78, 100, t.down(16, 116, "#a9d7da", "#5a8b98"), { glow: 1, gloss: 1 }); t.shape((c) => { c.moveTo(8, 80); c.lineTo(66, 16); c.lineTo(84, 16); c.lineTo(8, 100); c.closePath(); }, "rgba(222,242,242,1)", { glow: 1, gloss: 1 });
    for (const x of [6, 33, 60, 85]) t.solid(x, 14, 3.4, 104, "#4b4642"); t.solid(6, 14, 82, 4, "#4b4642"); for (let x = 94; x < 124; x += 6) t.solid(x, 14, 5, 104, x % 4 ? "#c58c5c" : "#b87c4f"); t.tint(0, 118, T, 10, 0.86);
  },
  /** Painted wall: sun, waves and hills, no words. */
  los_angeles_mural: (t) => {
    t.solid(0, 0, T, T, t.down(0, T, "#f7a06f", "#f9d58c")); t.shape((c) => c.arc(84, 52, 26, 0, 7), "#fdf0c0"); t.shape((c) => c.arc(84, 52, 19, 0, 7), "#ee6d5a");
    t.shape((c) => { c.moveTo(0, 74); c.quadraticCurveTo(26, 38, 58, 72); c.quadraticCurveTo(90, 58, 128, 82); c.lineTo(128, 128); c.lineTo(0, 128); c.closePath(); }, "#7a5a9c");
    for (const [y, c] of [[84, "#2f8f9c"], [98, "#59c0bd"], [112, "#23607f"]] as const) t.shape((k) => { k.moveTo(0, y); for (let i = 0; i < 4; i++) k.quadraticCurveTo(i * 32 + 16, y + (i % 2 ? 13 : -13), i * 32 + 32, y); k.lineTo(128, 128); k.lineTo(0, 128); k.closePath(); }, c);
    t.solid(24, 34, 4, 62, "#4b3a50"); for (const [x, y] of [[6, 30], [46, 30], [12, 46], [40, 46], [26, 20]] as const) t.line([[26, 35], [(26 + x) / 2, Math.min(y, 33) - 4], [x, y]], 4.5, "#2f7a5c");
  },
  /** Brushed steel in large shingles that catch the sky. */
  los_angeles_steel: (t) => {
    for (let r = 0; r < 4; r++) for (let k = -1; k < 3; k++) { const x = k * 64 + (r % 2 ? 32 : 0), y = r * 32; t.shape((c) => c.rect(x + 0.8, y + 0.8, 62.4, 30.4), 0.93 + (((r * 5 + k * 3 + 9) % 5) / 5) * 0.07, { gloss: 0.42 }); t.tint(x, y, 64, 1.2, 0.8); }
  },
} satisfies Record<string, Paint>;
