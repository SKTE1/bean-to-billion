import { TILE as T, type Paint, type Tile } from "./tile";

/** A warm room seen through glass: lamps, shelves, a counter, two guests. */
const room = (t: Tile, x: number, y: number, w: number, h: number, wall: readonly [string, string] = ["#ffe2ae", "#d9a469"]) => {
  t.solid(x, y, w, h, t.down(y, y + h, wall[0], wall[1]), { glow: 1, gloss: 0.25 });
  for (const k of [0.18, 0.5]) t.solid(x + w * k, y + h * 0.36, w * 0.24, 2, "#8a5a38", { glow: 0.6 });
  for (const [k, c] of [[0.2, "#c9573f"], [0.29, "#f6efe0"], [0.36, "#4f8a75"], [0.53, "#f0b85a"], [0.62, "#7a4a30"], [0.68, "#f6efe0"]] as const) t.solid(x + w * k, y + h * 0.27, w * 0.055, h * 0.09, c, { glow: 0.8 });
  t.solid(x, y + h * 0.7, w * 0.6, h * 0.3, "#8f5b39", { glow: 0.5 }); t.solid(x, y + h * 0.68, w * 0.62, 2.5, "#f4dcb2", { glow: 1 });
  for (const [k, c] of [[0.74, "#40607a"], [0.92, "#b8503f"]] as const) { t.shape((q) => q.arc(x + w * k, y + h * 0.62, w * 0.05, 0, 7), "#e9b48c", { glow: 0.7 }); t.solid(x + w * (k - 0.07), y + h * 0.7, w * 0.14, h * 0.3, c, { glow: 0.5 }); }
  for (const k of [0.3, 0.76]) { t.solid(x + w * k, y, 1.2, h * 0.14, "#6b4c35"); t.shape((q) => q.arc(x + w * k, y + h * 0.17, 4.2, 0, 7), "#fff6dc", { glow: 1 }); }
};
const shine = (t: Tile, a = 0.2) => { t.c.globalAlpha = a; t.c.fillStyle = "#cfe8f2"; t.c.beginPath(); t.c.moveTo(0, 92); t.c.lineTo(74, 0); t.c.lineTo(104, 0); t.c.lineTo(0, 124); t.c.fill(); t.c.globalAlpha = 1; };

/** Surfaces of cafés, restaurants and their rooms. */
export const CAFE_LAYERS = {
  /** Painted wooden shop window, one bay: panel in the colour of the paint under the glass. */
  cafe_wood: (t) => {
    t.tint(0, 0, T, T, 0.96); t.tint(0, 4, T, 14, 1); t.tint(0, 18, T, 3, 0.68);
    room(t, 9, 27, 110, 70); shine(t); t.tint(0, 21, 9, 78, 0.96); t.tint(119, 21, 9, 78, 0.96); t.tint(0, 21, T, 5, 0.96);
    t.solid(9, 40, 110, 2.5, "#f3e3c4"); t.solid(62.5, 27, 3, 70, "#f3e3c4"); t.tint(0, 97, T, 31, 0.95);
    for (const x of [12, 68]) { t.tint(x, 102, 48, 18, 0.8); t.tint(x + 2.5, 104.5, 43, 13, 1); } t.tint(0, 123, T, 5, 0.7);
  },
  /** Glass door in a painted frame. */
  cafe_door: (t) => { t.tint(0, 0, T, T, 0.95); t.tint(0, 0, T, 14, 1); t.tint(22, 16, 84, 112, 0.72); room(t, 32, 26, 64, 74); shine(t, 0.16); t.tint(0, 0, 32, T, 0.95); t.tint(96, 0, 32, T, 0.95); t.tint(0, 0, T, 26, 0.95); t.tint(32, 100, 64, 28, 0.82); t.solid(88, 66, 5, 20, "#f0c667", { glow: 0.3 }); },
  /** Tall steel window with many panes in a brick wall. */
  loft_window: (t) => {
    for (let r = 0; r < 16; r++) { const y = r * 8; for (let k = 0; k < 7; k++) t.tint(k * 21.4 - (r % 2 ? 10 : 0) + 0.8, y + 0.8, 19.6, 6.4, 0.9 + ((r * 7 + k * 5) % 5) * 0.025); t.tint(0, y - 0.6, T, 1.2, 0.8); }
    t.solid(9, 12, 110, 104, "#2f333b"); room(t, 13, 17, 102, 94, ["#ffdfa6", "#cf9458"]); shine(t);
    for (let i = 1; i < 5; i++) t.solid(13 + i * 20.4 - 1, 17, 2.2, 94, "#2f333b"); for (let i = 1; i < 5; i++) t.solid(13, 17 + i * 19 - 1, 102, 2.2, "#2f333b");
    t.solid(4, 5, 120, 7, "#c9bfae"); t.solid(5, 116, 118, 5, "#c9bfae"); t.tint(5, 121, 118, 4, 0.6);
  },
  /** Upright wooden boards. */
  slats: (t) => { for (let k = 0; k < 16; k++) { t.tint(k * 8, 0, 7, T, 0.93 + ((k * 5) % 4) * 0.022); t.tint(k * 8 + 7, 0, 1.2, T, 0.68); } },
  /** Glass from floor to ceiling with thin bars. */
  clear_front: (t) => { room(t, 0, 0, T, T, ["#ffe9c4", "#dcae78"]); shine(t, 0.26); t.solid(0, 0, 2.6, T, "#3a3d44"); t.solid(0, 0, T, 3, "#3a3d44"); t.solid(0, 125, T, 3, "#3a3d44"); },
  /** Winter garden: white bars and leaves behind the glass. */
  winter: (t) => {
    t.solid(0, 0, T, T, t.down(0, T, "#cfeae0", "#a9d2b6"), { glow: 0.95, gloss: 0.5 });
    let s = 91; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 34; i++) { const x = rnd() * T, y = 58 + rnd() * 66; t.shape((c) => c.ellipse(x, y, 5 + rnd() * 6, 12 + rnd() * 9, rnd() * 3, 0, 7), ["#4c8a4b", "#69a858", "#86bd68", "#3f7a48"][i % 4]!, { glow: 0.45 }); }
    for (const x of [26, 92]) { t.solid(x, 0, 1.2, 26, "#7c6a50"); t.shape((c) => c.arc(x, 30, 6, 0, 7), "#fff3cf", { glow: 1 }); }
    for (let i = 0; i < 3; i++) t.solid((i * T) / 3 - 1.8, 0, 3.6, T, "#fbf8ee"); t.solid(124.4, 0, 3.6, T, "#fbf8ee"); for (const y of [0, 38, 122]) t.solid(0, y, T, 4, "#fbf8ee");
  },
  /** Diner: one long window between bright metal bands. */
  diner: (t) => {
    t.solid(0, 0, T, T, "#e6ebec", { gloss: 0.5 }); t.tint(0, 6, T, 12, 1); room(t, 0, 28, T, 58, ["#fff0cd", "#eeb77d"]); shine(t, 0.18);
    t.solid(0, 0, T, 4, "#ffffff"); t.solid(0, 18, T, 10, "#dfe5e6", { gloss: 0.6 }); t.solid(0, 26, T, 3, "#99a5aa"); t.solid(0, 28, 4, 58, "#c4cdd0");
    t.solid(0, 86, T, 4, "#ffffff"); t.tint(0, 92, T, 16, 1); for (const y of [90, 108, 114, 120]) t.solid(0, y, T, 2, "#9aa6ab"); t.solid(0, 125, T, 3, "#59626a");
  },
  /** Art-deco bay: tall narrow glass between flutes, golden lines. */
  deco: (t) => {
    t.tint(0, 0, T, T, 1); for (const x of [0, 9, 104, 113]) { t.tint(x + 1, 0, 6, T, 0.93); t.tint(x + 7, 0, 2, T, 0.76); }
    room(t, 30, 22, 68, 100, ["#ffe6b4", "#cf9a5c"]); shine(t, 0.14); t.tint(0, 0, 30, 10, 1);
    t.shape((c) => { c.moveTo(24, 128); c.lineTo(24, 30); c.lineTo(38, 12); c.lineTo(90, 12); c.lineTo(104, 30); c.lineTo(104, 128); c.lineTo(98, 128); c.lineTo(98, 33); c.lineTo(87, 18); c.lineTo(41, 18); c.lineTo(30, 33); c.lineTo(30, 128); c.closePath(); }, "#e3b04b", { glow: 0.3 });
    for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) t.line([[64, 60], [64 + Math.sin(a) * 42, 60 - Math.cos(a) * 42]], 2, "#e3b04b"); t.solid(30, 58, 68, 3, "#e3b04b"); t.solid(62.6, 60, 2.8, 62, "#e3b04b"); t.tint(30, 116, 68, 12, 0.72);
  },
  /** Wall full of plants. */
  greenwall: (t) => {
    t.solid(0, 0, T, T, "#3f7347"); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 190; i++) { const x = rnd() * T, y = rnd() * T, r = 3 + rnd() * 7, a = rnd() * 3, c = ["#4f8a4c", "#6fa655", "#93c566", "#3c7a50", "#5f9f6c", "#b2cf72"][Math.floor(rnd() * 6)]!; for (const dx of [-T, 0, T]) t.shape((q) => q.ellipse(x + dx, y, r, r * 0.62, a, 0, 7), c); }
    for (let i = 0; i < 16; i++) t.shape((q) => q.arc(rnd() * T, rnd() * T, 2.4, 0, 7), ["#f5b7c4", "#fff3d9", "#f0b24d"][i % 3]!);
  },
  // ── Rooms (1 world unit) ──
  checker: (t) => { for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) if ((i + k) % 2) t.tint(i * 32, k * 32, 32, 32, 1); else t.solid(i * 32, k * 32, 32, 32, "#fbf4e6"); for (let i = 0; i < 4; i++) { t.solid(i * 32 - 0.5, 0, 1, T, "#d9cdb8"); t.solid(0, i * 32 - 0.5, T, 1, "#d9cdb8"); } },
  herring: (t) => { t.tint(0, 0, T, T, 0.8); for (let i = -1; i < 5; i++) for (let k = -2; k < 10; k++) for (const m of [0, 1]) t.shape((c) => { const x = i * 32 + m * 16, y = k * 16 + 0.7, d = m ? -14 : 14; c.moveTo(x + 0.6, y + (m ? 14 : 0)); c.lineTo(x + 15.4, y + (m ? 14 : 0) + d); c.lineTo(x + 15.4, y + (m ? 14 : 0) + d + 14.4); c.lineTo(x + 0.6, y + (m ? 14 : 0) + 14.4); c.closePath(); }, 0.9 + (((i + 3) * 5 + (k + 3) * 3 + m) % 5) * 0.025); },
  terrazzo: (t) => { let s = 33; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 150; i++) { const x = rnd() * T, y = rnd() * T, r = 1.4 + rnd() * 2.8, c = ["#c98a6b", "#e7c08a", "#8fae9d", "#6f7d86", "#fffaf0"][i % 5]!; t.shape((q) => q.ellipse(x, y, r, r * 0.6, rnd() * 3, 0, 7), c); } },
  /** Small glazed tiles, each a little different. */
  glaze: (t) => { t.tint(0, 0, T, T, 0.78); for (let r = 0; r < 8; r++) for (let k = 0; k < 8; k++) t.tint(k * 16 + 0.8, r * 16 + 0.8, 14.4, 14.4, 0.9 + ((r * 5 + k * 7 + r * k) % 6) * 0.02); },
  /** Slate board with chalk lines. No letters: only strokes and a cup. */
  menu_board: (t) => {
    t.solid(0, 0, T, T, "#a9774c"); t.solid(6, 6, 116, 116, "#2e3a38"); t.line([[14, 26], [58, 26]], 4, "#f4e3bd");
    for (let i = 0; i < 6; i++) { t.line([[14, 42 + i * 13], [44 + ((i * 17) % 14), 42 + i * 13]], 2.6, "#dfe5da"); t.line([[62, 42 + i * 13], [72, 42 + i * 13]], 2.6, "#f0b85a"); }
    t.shape((c) => { c.moveTo(82, 48); c.lineTo(112, 48); c.quadraticCurveTo(111, 74, 97, 75); c.quadraticCurveTo(83, 74, 82, 48); }, "#f6efe0"); t.shape((c) => c.ellipse(97, 82, 17, 3, 0, 0, 7), "#f6efe0"); for (const x of [90, 98, 106]) t.line([[x, 42], [x + 3, 36], [x, 30], [x + 3, 24]], 2.2, "#f6efe0");
  },
  /** Shelf with books. */
  books: (t) => { t.solid(0, 0, T, T, "#5b3d2b"); for (let r = 0; r < 4; r++) { let x = 3, i = r * 5; while (x < 120) { const w = 5 + ((i * 7) % 5), h = 19 + ((i * 11) % 7); t.solid(x, r * 32 + 28 - h, w - 0.8, h, ["#b5543c", "#d9a441", "#3f6f73", "#efe3ca", "#7a8f55", "#7b4a63", "#35506e"][i % 7]!); x += w; i++; } t.solid(0, r * 32 + 28, T, 4, "#8a6142"); } },
  /** Four calm pictures in one tile. */
  posters: (t) => {
    const p = (x: number, y: number, bg: string) => { t.solid(x, y, 64, 64, "#fbf6ea"); t.solid(x + 6, y + 6, 52, 52, bg); };
    p(0, 0, "#f3d9ae"); t.shape((c) => c.arc(38, 26, 11, 0, 7), "#e0744c"); t.shape((c) => { c.moveTo(6, 58); c.lineTo(6, 42); c.quadraticCurveTo(24, 28, 40, 44); c.quadraticCurveTo(50, 52, 58, 40); c.lineTo(58, 58); c.closePath(); }, "#3f7d78");
    p(64, 0, "#dfe9e0"); t.shape((c) => c.ellipse(96, 32, 13, 19, 0.5, 0, 7), "#7a4a30"); t.line([[104, 17], [95, 30], [97, 36], [88, 48]], 3, "#dfe9e0");
    p(0, 64, "#2f4f63"); for (const [x, y, r, c] of [[24, 90, 13, "#f0b24d"], [40, 104, 10, "#e8836a"], [44, 84, 6, "#f6efe0"]] as const) t.shape((q) => q.arc(x, y, r, 0, 7), c);
    p(64, 64, "#f0c4b4"); t.line([[96, 118], [96, 82]], 3, "#3f7a48"); for (const [x, y, a] of [[86, 92, 0.7], [106, 88, -0.7], [87, 106, 0.7], [105, 103, -0.7], [96, 80, 0]] as const) t.shape((c) => c.ellipse(x, y, 5, 11, a + 1.57 * (a ? 1 : 0), 0, 7), "#4f8a5c");
  },
} satisfies Record<string, Paint>;
