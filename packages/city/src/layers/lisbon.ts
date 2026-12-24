import { TILE as T, type Paint, type Tile } from "./tile";

/** Tiled house front: an ornament on the wall around one tall window with a stone frame and an iron rail. */
const front = (t: Tile, ornament: (t: Tile, x: number, y: number) => void, frame: string) => {
  for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) ornament(t, (i * T) / 6, (k * T) / 6);
  t.solid(30, 8, 68, 112, "#f2e9d8"); t.solid(26, 4, 76, 7, "#fbf4e6");
  t.window(38, 18, 52, 94, { cols: 2, rows: 3, sill: false, frame });
  t.solid(26, 78, 76, 3.5, "#38404a"); for (let x = 28; x < 102; x += 7) t.solid(x, 78, 2.2, 34, "#38404a");
  t.solid(24, 111, 80, 6, "#e2d8c6"); t.tint(24, 118, 80, 5, 0.72);
};
const Q = T / 6;

/** Walls and roofs only Lisbon has. Names start with "lisbon_". */
export const lisbon = {
  /** White lozenges on the colour of the house. */
  lisbon_lozenge: (t) => front(t, (q, x, y) => { q.tint(x, y, Q, Q, 0.98); q.shape((c) => { c.moveTo(x + Q / 2, y + 2); c.lineTo(x + Q - 2, y + Q / 2); c.lineTo(x + Q / 2, y + Q - 2); c.lineTo(x + 2, y + Q / 2); c.closePath(); }, "#fbf6ea"); q.tint(x + Q / 2 - 2.5, y + Q / 2 - 2.5, 5, 5, 0.92); }, "#fbf6ea"),
  /** Blue flowers on a light wall. */
  lisbon_azulejo: (t) => front(t, (q, x, y) => { q.tint(x, y, Q, Q, 1); q.shape((c) => { for (const [a, b] of [[0, 0], [Q, 0], [Q, Q], [0, Q]] as const) { c.moveTo(x + a, y + b); c.arc(x + a, y + b, Q * 0.36, 0, Math.PI * 2); } }, "#3f79b8"); q.shape((c) => { c.moveTo(x + Q / 2, y + 5); c.lineTo(x + Q - 5, y + Q / 2); c.lineTo(x + Q / 2, y + Q - 5); c.lineTo(x + 5, y + Q / 2); c.closePath(); }, "#7fb0dc"); }, "#fbf6ea"),
  /** Wall panel of painted blue tiles in a yellow and white frame. */
  lisbon_tiles: (t) => {
    t.solid(0, 0, T, T, "#f3ead6"); t.solid(6, 10, T - 12, T - 22, "#fbf8ee"); t.solid(6, 10, T - 12, 5, "#e8b84a"); t.solid(6, T - 17, T - 12, 5, "#e8b84a");
    for (let i = 0; i < 6; i++) for (let k = 0; k < 4; k++) { const x = 18 + i * 18.4, y = 28 + k * 19; t.shape((c) => { c.moveTo(x, y - 8); c.lineTo(x + 8, y); c.lineTo(x, y + 8); c.lineTo(x - 8, y); c.closePath(); }, "#2f6db2"); t.shape((c) => { c.arc(x, y, 3, 0, Math.PI * 2); }, "#fbf8ee"); }
  },
  /** Yellow river-square front: tall window between white pilasters. */
  lisbon_pombal: (t) => { t.tint(0, 0, T, T, 1); t.solid(0, 0, 9, T, "#fbf2df"); t.solid(119, 0, 9, T, "#fbf2df"); t.solid(36, 14, 56, 8, "#fbf2df"); t.window(40, 22, 48, 88, { cols: 2, rows: 3, frame: "#f7f0e0" }); t.solid(0, 122, T, 6, "#fbf2df"); },
  /** Black and white waves of small paving stones. */
  lisbon_waves: (t) => {
    t.solid(0, 0, T, T, "#f4ebda");
    for (const y0 of [16, 80]) t.shape((c) => {
      const y = (x: number) => y0 + Math.sin((x / T) * Math.PI * 2) * 15;
      c.moveTo(-4, y(-4)); for (let x = -4; x <= T + 4; x += 4) c.lineTo(x, y(x)); for (let x = T + 4; x >= -4; x -= 4) c.lineTo(x, y(x) + 27); c.closePath();
    }, "#6d6a73");
  },
  /** Iron lattice with pointed arches (the lift). */
  lisbon_iron: (t) => {
    t.solid(0, 0, T, T, "#4b5a5e", { glow: 0.35 });
    for (const x of [0, 58, 116]) t.tint(x, 0, 12, T, 1);
    for (const y of [0, 116]) t.tint(0, y, T, 12, 0.95);
    for (const x of [12, 70]) { t.line([[x, 116], [x + 46, 40]], 5, 0.9); t.line([[x + 46, 116], [x, 40]], 5, 0.9); t.shape((c) => { c.moveTo(x, 12); c.lineTo(x + 46, 12); c.lineTo(x + 46, 44); c.quadraticCurveTo(x + 40, 22, x + 23, 16); c.quadraticCurveTo(x + 6, 22, x, 44); c.closePath(); }, 1); }
  },
  /** Carved white stone: twin arched windows under a rope moulding. */
  lisbon_lace: (t) => {
    t.grain(0.06, 9); t.tint(0, 4, T, 7, 0.86); for (let x = 4; x < T; x += 16) t.tint(x, 4, 8, 7, 1);
    for (const x of [22, 70]) {
      t.shape((c) => { c.moveTo(x - 5, 116); c.lineTo(x - 5, 50); c.arc(x + 18, 50, 23, Math.PI, 0); c.lineTo(x + 41, 116); c.closePath(); }, 0.84);
      t.shape((c) => { c.moveTo(x, 112); c.lineTo(x, 52); c.arc(x + 18, 52, 18, Math.PI, 0); c.lineTo(x + 36, 112); c.closePath(); }, t.down(34, 112, "#7f9fb2", "#4a5f70"), { glow: 0.9, gloss: 0.6 });
      t.tint(x + 16, 40, 4, 74, 1); t.shape((c) => { c.arc(x + 18, 50, 7, 0, Math.PI * 2); }, 1);
    }
    t.tint(0, 118, T, 6, 0.86);
  },
} satisfies Record<string, Paint>;
