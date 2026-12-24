import { TILE as T, type Paint, type Tile } from "./tile";

const IRON = "#f4efe2", DEEP = "#3b4a52";

/** Cast-iron lace: a row of rings and leaves between two rails. */
const lace = (t: Tile, y: number, h: number, back: string) => {
  t.solid(0, y, T, h, back, { gloss: 0.1 }); t.solid(0, y, T, 4, IRON); t.solid(0, y + h - 4, T, 4, IRON);
  const n = 6, s = T / n;
  for (let i = 0; i < n; i++) {
    const x = i * s; t.solid(x - 1.2, y, 2.4, h, IRON);
    t.shape((c) => { c.arc(x + s / 2, y + h * 0.42, s * 0.36, 0, Math.PI * 2); c.arc(x + s / 2, y + h * 0.42, s * 0.2, 0, Math.PI * 2, true); }, IRON);
    t.line([[x, y + h], [x + s / 2, y + h * 0.66], [x + s, y + h]], 2.4, IRON);
  }
};
const blocks = (t: Tile, rows: number) => {
  for (let r = 0; r < rows; r++) { const y = (r * T) / rows, h = T / rows; for (let k = 0; k < 4; k++) t.tint(((k * T) / 3 + (r % 2 ? T / 6 : 0)) - T / 6 + 1, y + 1, T / 3 - 2, h - 2, 0.9 + ((r * 7 + k * 5) % 6) * 0.02); t.tint(0, y - 0.7, T, 1.5, 0.78); }
};

/** Walls and roofs only Sydney has. */
export const sydney = {
  /** Terrace house, upper floor: French doors in the shade of a balcony with iron lace above and below. */
  sydney_lace: (t) => {
    t.tint(0, 0, T, T, 0.86); t.tint(0, 18, T, 12, 0.66);
    for (const x of [16, 72]) { t.window(x, 26, 40, 76, { cols: 2, rows: 3, frame: "#fbf6ea", f: 5, sill: false }); t.solid(x - 7, 26, 6, 76, "#5f7f78"); t.solid(x + 41, 26, 6, 76, "#5f7f78"); }
    lace(t, 0, 20, DEEP); lace(t, 84, 40, DEEP); t.tint(0, 124, T, 4, 0.7);
  },
  /** Terrace house, street floor: panelled door with a fan light, tall window, low iron fence. */
  sydney_door: (t) => {
    t.tint(0, 0, T, T, 0.93); t.tint(0, 0, T, 12, 0.66);
    t.window(10, 26, 46, 72, { cols: 2, rows: 2, frame: "#fbf6ea", f: 5 });
    t.solid(72, 20, 44, 108, "#fbf6ea"); t.solid(77, 25, 34, 18, "#ffe2a4", { glow: 1, gloss: 0.4 }); t.solid(77, 48, 34, 80, "#7c3b36"); for (const [x, y] of [[81, 54], [96, 54], [81, 90], [96, 90]] as const) t.solid(x, y, 11, 28, "#94504a"); t.solid(105, 84, 3, 7, "#e9c46a");
    t.solid(0, 98, 66, 3, "#39424a"); for (let x = 2; x < 66; x += 7) t.solid(x, 94, 2.6, 34, "#39424a");
  },
  /** Golden sandstone in big blocks with an arched window. */
  sydney_sandstone: (t) => {
    blocks(t, 7);
    t.shape((c) => { c.moveTo(34, 106); c.lineTo(34, 50); c.arc(64, 50, 30, Math.PI, 0); c.lineTo(94, 106); c.closePath(); }, "#fbf0d4");
    t.shape((c) => { c.moveTo(42, 104); c.lineTo(42, 50); c.arc(64, 50, 22, Math.PI, 0); c.lineTo(86, 104); c.closePath(); }, t.down(28, 104, "#86a9bc", "#46647a"), { glow: 1, gloss: 0.9 });
    t.solid(62, 28, 4, 78, "#fbf0d4"); t.solid(42, 62, 44, 4, "#fbf0d4"); t.solid(28, 104, 72, 6, "#fbf0d4"); t.tint(30, 110, 68, 4, 0.7);
  },
  /** Bungalow: a broad white window with small panes on top, liver brick below. */
  sydney_bungalow: (t) => {
    for (let r = 0; r < 12; r++) { const y = (r * T) / 12; for (let k = 0; k < 6; k++) t.tint(((k * T) / 5 + (r % 2 ? T / 10 : 0)) - T / 10 + 0.8, y + 0.8, T / 5 - 1.6, T / 12 - 1.6, 0.92 + ((r * 5 + k * 7) % 5) * 0.018); }
    t.window(14, 26, 100, 66, { cols: 4, rows: 1, frame: "#fdf8ec", f: 6 }); t.solid(14, 46, 100, 4, "#fdf8ec"); t.tint(0, 118, T, 10, 0.7);
  },
  /** Cream roof tiles in chevrons, a little glossy: the white sails. */
  sydney_sail: (t) => {
    t.tint(0, 0, T, T, 1);
    for (let k = -2; k < 9; k++) t.line([[0, k * 21.33 + 21], [64, k * 21.33], [128, k * 21.33 + 21]], 1.5, 0.93);
    for (const x of [0, 128]) t.solid(x - 2.6, 0, 5.2, T, "#dcd3bf"); t.tint(61.5, 0, 5, T, 0.9);
  },
  /** Tall bronze ribs in front of warm glass: the foyers. */
  sydney_foyer: (t) => {
    t.solid(0, 0, T, T, t.down(0, T, "#d9a866", "#8d6a4c"), { glow: 1, gloss: 0.7 });
    for (let k = 0; k < 6; k++) { t.solid((k * T) / 6, 0, 5, T, "#5a4637"); t.solid((k * T) / 6 + 5, 0, 2, T, "#c79a63", { glow: 0.6 }); } for (const y of [30, 82]) t.solid(0, y, T, 3, "#6a5240");
  },
} satisfies Record<string, Paint>;
