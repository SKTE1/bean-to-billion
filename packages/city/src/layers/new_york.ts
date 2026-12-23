import { TILE as T, type Paint, type Tile } from "./tile";

const courses = (t: Tile, rows = 14) => {
  for (let r = 0; r < rows; r++) {
    const y = (r * T) / rows, h = T / rows;
    for (let k = 0; k < 6; k++) t.tint(((k * T) / 5 + (r % 2 ? T / 10 : 0)) - T / 10 + 0.8, y + 0.8, T / 5 - 1.6, h - 1.4, 0.91 + (((r * 5 + k * 7) % 6) / 6) * 0.09);
    t.tint(0, y - 0.5, T, 1.1, 0.82);
  }
};
const LINE = "#262a33";

/** Walls only New York has. */
export const new_york = {
  /** Red brick with a black fire escape: a landing on every floor and a steep stair between them. */
  new_york_escape: (t) => {
    courses(t);
    t.solid(36, 20, 56, 8, "#e9dcc6"); t.window(40, 28, 48, 72, { cols: 1, rows: 2, frame: "#efe6d6" });
    t.tint(0, 116, T, 9, 0.62); t.solid(0, 106, T, 4, LINE); t.solid(0, 82, T, 2.4, LINE);
    for (let x = 3; x < T; x += 10) t.solid(x, 82, 1.8, 26, LINE);
    t.line([[18, 106], [104, 0]], 3.4, LINE); t.line([[30, 106], [116, 0]], 3.4, LINE);
    for (let k = 0; k < 9; k++) t.line([[24 + k * 9.4, 98 - k * 11.7], [36 + k * 9.4, 98 - k * 11.7]], 1.8, LINE);
  },
  /** Brick with tall double-hung windows, stone lintels and a stone band. */
  new_york_brick: (t) => {
    courses(t);
    t.solid(26, 18, 76, 9, "#efe4cf"); t.window(30, 27, 68, 76, { cols: 2, rows: 2, frame: "#f1eadc" });
    t.solid(0, 120, T, 6, "#e9dcc6"); t.tint(0, 126, T, 2, 0.7);
  },
  /** Smooth brownstone: heavy lintel on brackets over a tall dark-framed window. */
  new_york_brownstone: (t) => {
    t.grain(0.05, 13, 4); t.tint(0, 124, T, 4, 0.84);
    t.tint(28, 12, 72, 10, 1); t.tint(30, 22, 68, 4, 0.62); t.tint(32, 22, 8, 12, 1); t.tint(88, 22, 8, 12, 1);
    t.window(38, 26, 52, 84, { cols: 2, rows: 2, frame: "#4a332b", f: 4, sill: false }); t.tint(32, 110, 64, 7, 1); t.tint(34, 117, 60, 3, 0.66);
  },
  /** Low basement of a town house: rough blocks and small barred windows. */
  new_york_stoop: (t) => {
    for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) t.tint((k * T) / 2.5 + (r % 2 ? 22 : 0) - 22 + 1.5, (r * T) / 5 + 1.5, T / 2.5 - 3, T / 5 - 3, 0.9 + ((r * 3 + k * 5) % 4) * 0.025);
    t.tint(0, 0, T, 8, 1); t.tint(0, 8, T, 3, 0.66);
    t.window(36, 34, 56, 56, { cols: 2, rows: 1, frame: "#e6d8c0" }); for (let x = 42; x < 90; x += 9) t.solid(x, 36, 2.2, 52, LINE);
  },
  /** Art deco: stone piers that run up the whole tower, windows and dark bronze panels in between. */
  new_york_deco: (t) => {
    t.tint(0, 0, T, T, 1);
    for (const x of [22, 74]) {
      t.solid(x, 0, 32, T, "#6d5f56"); t.solid(x + 2, 22, 28, 74, t.down(22, 96, "#9dbccb", "#51708a"), { glow: 1, gloss: 0.8 }); t.solid(x + 15, 22, 2.4, 74, "#e4ddd0"); t.solid(x + 2, 58, 28, 2.4, "#e4ddd0");
      t.solid(x + 4, 102, 24, 3, "#a58a63"); t.solid(x + 9, 109, 14, 10, "#8b7355"); t.solid(x, 0, 2, T, "#4d443f");
    }
    for (const x of [0, 54, 106]) { t.tint(x + (x ? 0 : 0), 0, 22, T, 1); t.tint(x + 19, 0, 3, T, 0.76); t.tint(x + 8, 0, 2, T, 0.88); }
  },
  /** Screens full of colour, no words: the square of lights. */
  new_york_lights: (t) => {
    t.solid(0, 0, T, T, "#20232d");
    const put = (x: number, y: number, w: number, h: number, a: string, b: string) => t.solid(x, y, w, h, t.down(y, y + h, a, b), { glow: 1 });
    put(3, 3, 74, 56, "#ff5d8f", "#ff9a56"); put(81, 3, 44, 34, "#35c4f0", "#3a6ff0"); put(81, 41, 44, 40, "#ffd23f", "#ff8a3c"); put(3, 63, 40, 62, "#7a5cf0", "#e052c8"); put(47, 63, 30, 38, "#38d39f", "#1f9fd0"); put(47, 105, 78, 20, "#ff4f4f", "#ff7f6a"); put(81, 85, 44, 16, "#fff4d2", "#ffe08a");
    const dot = (x: number, y: number, r: number, c: string) => t.shape((k) => { k.arc(x, y, r, 0, Math.PI * 2); }, c, { glow: 1 });
    dot(40, 31, 17, "#ffe9a8"); dot(40, 31, 9, "#ff5d8f"); dot(103, 61, 12, "#ff5f5f"); dot(62, 82, 8, "#eafff5");
    t.shape((k) => { k.moveTo(23, 72); k.lineTo(38, 94); k.lineTo(23, 116); k.lineTo(8, 94); k.closePath(); }, "#ffd9f4", { glow: 1 }); for (let k = 0; k < 4; k++) t.solid(86 + k * 10, 30 - k * 6, 6, 6 + k * 6 - 6 + 4, "#e9fbff", { glow: 1 });
  },
} satisfies Record<string, Paint>;
