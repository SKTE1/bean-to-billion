import { TILE as T, type Paint, type Tile } from "./tile";

const WARM: [string, string] = ["#ffe3a6", "#e9a95e"];
const disc = (t: Tile, x: number, y: number, r: number, c: string) => t.shape((k) => k.arc(x, y, r, 0, Math.PI * 2), c);

/** Walls and roofs only Osaka has. Names start with "osaka_". */
export const osaka = {
  /** Signs: two columns of three pictures (noodle bowl, fish, wave · cup, blossom, fan) on the colour of the sign. */
  osaka_neon: (t) => {
    const w = "#fff8e2";
    t.tint(0, 0, T, T, 0.96);
    for (const x of [0, 64]) for (const [a, b, c, d] of [[2, 2, 60, 3], [2, 123, 60, 3], [2, 2, 3, 124], [59, 2, 3, 124]] as const) t.solid(x + a, b, c, d, "#ffeec0");
    // Bowl with chopsticks and steam.
    t.shape((c) => { c.moveTo(12, 22); c.lineTo(52, 22); c.quadraticCurveTo(50, 37, 38, 38); c.lineTo(26, 38); c.quadraticCurveTo(14, 37, 12, 22); }, w);
    t.line([[24, 18], [27, 13], [24, 8]], 3, w); t.line([[34, 18], [37, 13], [34, 8]], 3, w); t.line([[42, 20], [54, 9]], 3, "#ffd05c");
    // Fish.
    t.shape((c) => { c.ellipse(28, 63, 17, 10, 0, 0, Math.PI * 2); }, w); t.shape((c) => { c.moveTo(42, 63); c.lineTo(55, 53); c.lineTo(55, 73); c.closePath(); }, w); disc(t, 19, 61, 2.6, "#2b2f38");
    // Waves.
    for (const y of [94, 105, 116]) t.line(Array.from({ length: 12 }, (_, i) => [11 + i * 3.8, y + Math.sin(i * 1.15) * 4] as const), 4, y === 105 ? "#ffd05c" : w);
    // Cup, blossom, fan.
    t.solid(81, 14, 26, 23, w); t.line([[107, 18], [114, 20], [114, 28], [107, 31]], 4, w); t.solid(77, 38, 34, 3, w);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; disc(t, 96 + Math.cos(a) * 9.5, 64 + Math.sin(a) * 9.5, 7, w); } disc(t, 96, 64, 5, "#ffd05c");
    t.shape((c) => { c.moveTo(96, 121); c.arc(96, 121, 29, Math.PI * 1.17, Math.PI * 1.83); c.closePath(); }, w); for (const a of [1.3, 1.5, 1.7]) t.line([[96, 121], [96 + Math.cos(Math.PI * a) * 28, 121 + Math.sin(Math.PI * a) * 28]], 2, "#e06a5a");
  },
  /** Wooden town house: dark lattice with lit paper behind it. */
  osaka_lattice: (t) => {
    t.tint(0, 0, T, T, 0.96); t.grain(0.05, 4);
    t.solid(8, 24, 112, 80, "#5a4031"); t.solid(13, 29, 102, 70, t.down(29, 99, ...WARM), { glow: 1 });
    for (let x = 13; x < 116; x += 9.2) t.solid(x, 29, 3.6, 70, "#5a4031");
    t.solid(8, 60, 112, 4, "#5a4031"); t.solid(0, 0, T, 7, "#6d4e3a"); t.solid(0, 118, T, 10, "#6d4e3a"); t.solid(0, 0, 6, T, "#6d4e3a");
  },
  /** Small restaurant: lit doorway behind a dark blue or red curtain, sliding doors of paper. */
  osaka_noren: (t) => {
    t.solid(0, 0, T, T, "#5b4030"); t.solid(6, 26, 74, 102, t.down(26, 128, "#ffe9b4", "#dd9a52"), { glow: 1 });
    for (const x of [30, 54]) t.solid(x, 60, 3, 68, "#6d4a34");
    for (let i = 0; i < 4; i++) { t.tint(7 + i * 18.2, 24, 17, 36, 0.98); disc(t, 15.6 + i * 18.2, 40, 5, "#fff6e0"); }
    t.solid(86, 34, 36, 94, "#f4e6c6", { glow: 0.75 }); for (const x of [86, 97, 108, 119]) t.solid(x, 34, 3, 94, "#5b4030"); for (const y of [34, 58, 82, 104]) t.solid(86, y, 36, 3, "#5b4030");
    t.tint(0, 0, T, 16, 0.9); t.solid(0, 16, T, 4, "#3f2c22");
  },
  /** Slim apartment block: small tiles, a balcony with rail, sliding window. */
  osaka_flat: (t) => {
    for (let y = 0; y < T; y += 16) t.tint(0, y, T, 1.4, 0.92);
    t.solid(12, 18, 78, 78, "#e9e7e0"); t.solid(16, 22, 70, 74, t.down(22, 96, "#9dbccb", "#5b7d92"), { glow: 1, gloss: 0.8 }); t.solid(49, 22, 4, 74, "#e9e7e0");
    t.solid(98, 40, 20, 30, "#7fa0b3", { glow: 0.9, gloss: 0.8 });
    t.tint(6, 72, 116, 34, 1); t.tint(6, 72, 116, 3, 0.7); for (let x = 12; x < 118; x += 10) t.tint(x, 78, 2, 24, 0.8); t.tint(6, 106, 116, 6, 0.68);
  },
  /** Roof of round grey tiles. */
  osaka_kawara: (t) => {
    for (let k = 0; k < 8; k++) { const x = k * 16; t.tint(x, 0, 16, T, 0.86); t.tint(x + 3, 0, 8, T, 0.98); t.tint(x + 5, 0, 3, T, 1); t.tint(x + 12, 0, 3, T, 0.68); }
    for (let y = 0; y < T; y += 21.3) t.tint(0, y, T, 2.4, 0.72);
  },
  /** Big screen: a red sun, a mountain and waves, with a frame of small lamps. */
  osaka_screen: (t) => {
    t.solid(0, 0, T, T, t.down(0, 100, "#3a4fa8", "#ffb27d")); disc(t, 82, 46, 24, "#ff5d55");
    t.shape((c) => { c.moveTo(0, 96); c.lineTo(38, 40); c.lineTo(52, 40); c.lineTo(100, 96); c.closePath(); }, "#5665b8"); t.shape((c) => { c.moveTo(29, 53); c.lineTo(38, 40); c.lineTo(52, 40); c.lineTo(64, 54); c.lineTo(53, 50); c.lineTo(46, 58); c.lineTo(38, 50); c.closePath(); }, "#fff6ea");
    for (let k = 0; k < 3; k++) for (let i = 0; i < 5; i++) { disc(t, i * 32 + (k % 2) * 16, 100 + k * 12, 17, ["#fff2dc", "#6fd0dc", "#fff2dc"][k]!); disc(t, i * 32 + (k % 2) * 16, 101 + k * 12, 13, ["#46a7c4", "#2f7fae", "#2b6596"][k]!); }
    for (let i = 0; i < 8; i++) for (const [x, y] of [[i * 16 + 6, 1], [i * 16 + 6, 122], [1, i * 16 + 6], [122, i * 16 + 6]] as const) t.solid(x, y, 5, 5, "#fff3b0");
  },
} satisfies Record<string, Paint>;
