/** Size of one façade / surface tile in pixels. */
export const TILE = 128;

type Ctx = CanvasRenderingContext2D;
export interface SolidOpts { /** Lights up at night (0..1). */ glow?: number; /** Reflects the sky (0..1). */ gloss?: number }

/**
 * Paints one tile. A tile is one window bay wide and one floor high (façades) or one world unit square
 * (roofs, ground). (0, 0) is the top left, sizes are in pixels of 128.
 *  - `tint` areas take the colour of the building (shade 1 = exactly that colour, 0.8 = darker).
 *  - `solid` areas keep their own colour: glass, frames, shutters.
 */
export class Tile {
  constructor(readonly c: Ctx, readonly m: Ctx) { this.tint(0, 0, TILE, TILE, 1); }
  private grey(s: number): string { const v = Math.round(Math.max(0, Math.min(1, s)) * 255); return `rgb(${v},${v},${v})`; }
  private mask(o: SolidOpts, tint = 0): string { return `rgb(${Math.round(tint * 255)},${Math.round((o.glow ?? 0) * 255)},${Math.round((o.gloss ?? 0) * 255)})`; }
  tint(x: number, y: number, w: number, h: number, shade = 1): this { this.c.fillStyle = this.grey(shade); this.c.fillRect(x, y, w, h); this.m.fillStyle = this.mask({}, 1); this.m.fillRect(x, y, w, h); return this; }
  solid(x: number, y: number, w: number, h: number, color: string | CanvasGradient, o: SolidOpts = {}): this { this.c.fillStyle = color; this.c.fillRect(x, y, w, h); this.m.fillStyle = this.mask(o); this.m.fillRect(x, y, w, h); return this; }
  /** Any outline: draw it in `f` with canvas path calls. */
  shape(f: (c: Ctx) => void, color: string | CanvasGradient | number, o: SolidOpts = {}): this {
    for (const [k, s] of [[this.c, typeof color === "number" ? this.grey(color) : color], [this.m, this.mask(o, typeof color === "number" ? 1 : 0)]] as const) { k.beginPath(); f(k); k.fillStyle = s; k.fill(); }
    return this;
  }
  /** Line; a number as colour means a tinted shade. */
  line(pts: readonly (readonly [number, number])[], width: number, color: string | number): this {
    for (const [k, s] of [[this.c, typeof color === "number" ? this.grey(color) : color], [this.m, this.mask({}, typeof color === "number" ? 1 : 0)]] as const) {
      k.beginPath(); pts.forEach(([x, y], i) => (i ? k.lineTo(x, y) : k.moveTo(x, y))); k.lineWidth = width; k.strokeStyle = s; k.stroke();
    }
    return this;
  }
  down(y0: number, y1: number, a: string, b: string): CanvasGradient { const g = this.c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
  /** Fine speckle over tinted areas so large surfaces are not flat. */
  grain(amount: number, seed = 1, size = 4): this {
    let s = seed * 7919;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let y = 0; y < TILE; y += size) for (let x = 0; x < TILE; x += size) { const v = 1 - rnd() * amount; this.c.fillStyle = this.grey(v); this.c.globalAlpha = 0.5; this.c.fillRect(x, y, size, size); }
    this.c.globalAlpha = 1;
    return this;
  }
  /** A glazed opening with frame, cross bars and a soft reflection. */
  window(x: number, y: number, w: number, h: number, o: { frame?: string; f?: number; cols?: number; rows?: number; sky?: [string, string]; glow?: number; sill?: boolean } = {}): this {
    const f = o.f ?? 5, fr = o.frame ?? "#f7f3ea", [a, b] = o.sky ?? ["#8fb4c9", "#4d6f8a"];
    this.tint(x - 3, y - 3, w + 6, 4, 0.72);
    this.solid(x, y, w, h, fr);
    this.solid(x + f, y + f, w - 2 * f, h - 2 * f, this.down(y, y + h, a, b), { glow: o.glow ?? 1, gloss: 0.9 });
    // Reflection: a light diagonal band.
    this.shape((c) => { c.moveTo(x + f, y + f + (h - 2 * f) * 0.55); c.lineTo(x + f + (w - 2 * f) * 0.62, y + f); c.lineTo(x + f + (w - 2 * f) * 0.92, y + f); c.lineTo(x + f, y + f + (h - 2 * f) * 0.86); c.closePath(); }, "rgba(220,238,246,1)", { glow: o.glow ?? 1, gloss: 1 });
    this.c.globalAlpha = 0.66; this.c.fillStyle = this.down(y, y + h, a, b); this.c.fillRect(x + f, y + f, w - 2 * f, h - 2 * f); this.c.globalAlpha = 1;
    const cols = o.cols ?? 2, rows = o.rows ?? 2, bar = Math.max(2.5, f * 0.6);
    for (let i = 1; i < cols; i++) this.solid(x + (w * i) / cols - bar / 2, y, bar, h, fr);
    for (let i = 1; i < rows; i++) this.solid(x, y + (h * i) / rows - bar / 2, w, bar, fr);
    if (o.sill ?? true) { this.solid(x - 5, y + h, w + 10, 5, "#efe8da"); this.tint(x - 4, y + h + 5, w + 8, 4, 0.76); }
    return this;
  }
}
export type Paint = (t: Tile) => void;
