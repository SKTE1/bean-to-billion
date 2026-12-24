import { TILE as T, type Paint } from "./tile";

/** Walls only Dubai has. */
export const dubai = {
  /** White wall with a pointed arch and a carved wooden lattice, light shines through it. */
  dubai_lattice: (t) => {
    t.grain(0.04, 9); t.tint(18, 14, 92, 106, 0.9);
    const arch = (x: number, y: number, w: number, h: number) => (c: CanvasRenderingContext2D) => { c.moveTo(x, y + h); c.lineTo(x, y + h * 0.42); c.quadraticCurveTo(x + w * 0.08, y + h * 0.12, x + w / 2, y); c.quadraticCurveTo(x + w * 0.92, y + h * 0.12, x + w, y + h * 0.42); c.lineTo(x + w, y + h); c.closePath(); };
    t.shape(arch(28, 18, 72, 96), "#fbf0d6"); t.shape(arch(35, 27, 58, 87), t.down(27, 114, "#e2b877", "#9a6b43"), { glow: 0.9 });
    for (let i = -6; i < 14; i++) for (const s of [1, -1]) { const a = 35 + i * 10; for (let y = 58; y < 114; y += 4) { const x = a + s * (y - 58) * 0.8 + (s < 0 ? 30 : 0); if (x > 36 && x < 90) t.solid(x, y, 2.6, 4.2, "#7a5034"); } }
    t.solid(35, 56, 58, 4, "#7a5034"); t.solid(62, 30, 4, 84, "#7a5034"); t.solid(26, 113, 76, 5, "#fbf0d6"); t.tint(0, 124, T, 4, 0.82);
  },
  /** Deep white balconies in front of blue glass. */
  dubai_balcony: (t) => {
    t.tint(0, 0, T, 14, 0.98); t.tint(0, 14, T, 9, 0.62); t.solid(0, 23, T, 62, t.down(23, 85, "#5d98b4", "#8cc6d6"), { glow: 1, gloss: 0.8 });
    for (const x of [0, 42, 85]) t.solid(x, 23, 3, 62, "#e9f0ee"); t.tint(0, 85, T, 34, 1); t.tint(0, 85, T, 3, 1); t.tint(0, 116, T, 12, 0.8); t.tint(118, 0, 10, T, 0.93);
  },
  /** Turquoise glass between white fins that run all the way up. */
  dubai_fins: (t) => {
    t.solid(0, 0, T, T, t.down(0, T, "#8fd0dd", "#4e97b4"), { glow: 0.85, gloss: 1 }); t.solid(0, 98, T, 30, "#3d7f9d", { gloss: 0.8 }); t.solid(0, 96, T, 2.4, "#d4ecee");
    for (const x of [0, 32, 64, 96]) { t.tint(x, 0, 8, T, 1); t.tint(x + 8, 0, 3, T, 0.6); }
  },
  /** Old house of coral stone: small wooden shutters, a niche and the ends of the palm beams. */
  dubai_coral: (t) => {
    t.grain(0.12, 13, 8); t.grain(0.06, 4, 4);
    for (let x = 6; x < T; x += 21) { t.solid(x, 9, 7, 7, "#7d5638"); t.tint(x, 16, 8, 3, 0.74); }
    t.tint(20, 34, 40, 62, 0.86); t.solid(24, 38, 32, 54, "#8a5d3b"); t.solid(27, 41, 12, 48, "#a8764c", { glow: 0.5 }); t.solid(41, 41, 12, 48, "#a8764c", { glow: 0.5 }); for (let y = 46; y < 88; y += 8) t.solid(27, y, 26, 2, "#6e4a2f");
    t.shape((c) => { c.moveTo(80, 92); c.lineTo(80, 56); c.quadraticCurveTo(82, 40, 93, 36); c.quadraticCurveTo(104, 40, 106, 56); c.lineTo(106, 92); c.closePath(); }, 0.78); for (let y = 56; y < 90; y += 9) t.tint(83 + ((y / 9) % 2) * 4, y, 16, 4, 0.98);
  },
  /** Gold cladding: rings that touch each other, some of them open to the light behind. */
  dubai_gold: (t) => {
    t.solid(0, 0, T, T, t.down(0, T, "#e9bd5c", "#d29c3c"), { gloss: 0.55, glow: 0.22 });
    for (const [x, y, r] of [[32, 32, 30], [96, 96, 30], [96, 32, 18], [32, 96, 18], [64, 64, 12], [0, 64, 10], [128, 64, 10], [64, 0, 10], [64, 128, 10]] as const) {
      t.shape((c) => { c.arc(x, y, r, 0, Math.PI * 2); c.arc(x, y, r - 5, 0, Math.PI * 2, true); }, "#fae29a", { glow: 0.55, gloss: 0.6 }); t.shape((c) => { c.arc(x, y, r * 0.45, 0, Math.PI * 2); }, "#a8742c", { glow: 0.7, gloss: 0.3 });
    }
  },
  /** The needle: silver glass with polished steel ribs. */
  dubai_needle: (t) => {
    t.solid(0, 0, T, T, t.down(0, T, "#bfdbe6", "#7ba6bb"), { glow: 0.8, gloss: 1 }); t.solid(0, 92, T, 36, "#6a93a9", { gloss: 0.9 }); t.tint(0, 90, T, 5, 1);
    for (const x of [0, 43, 86]) { t.tint(x, 0, 9, T, 1); t.solid(x + 9, 0, 3, T, "#577d92"); }
  },
} satisfies Record<string, Paint>;
