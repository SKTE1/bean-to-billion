import { BufferAttribute, BufferGeometry, ShapeUtils, Vector2 } from "three";
import { LAYERS, type LayerName } from "./layers";

export type V3 = readonly [number, number, number];
export type P2 = readonly [number, number];
export type Rgb = readonly [number, number, number];

const hexCache = new Map<string, Rgb>();
export function rgb(c: string | Rgb): Rgb {
  if (typeof c !== "string") return c;
  let v = hexCache.get(c);
  if (!v) {
    const n = parseInt(c.length === 4 ? c.slice(1).replace(/./g, "$&$&") : c.slice(1), 16);
    hexCache.set(c, (v = [(n >> 16) & 255, (n >> 8) & 255, n & 255]));
  }
  return v;
}
/** Blend two colours; t = 0 gives a, 1 gives b. */
export function mix(a: string | Rgb, b: string | Rgb, t: number): Rgb {
  const p = rgb(a), q = rgb(b);
  return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
}
export const lighten = (c: string | Rgb, t: number): Rgb => mix(c, [255, 255, 255], t);
export const darken = (c: string | Rgb, t: number): Rgb => mix(c, [24, 22, 38], t);

type M = [number, number, number, number, number, number, number, number, number, number, number, number];
const ID: M = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

export interface WallOpts {
  /** Floors and bays: how often the façade tile repeats. Without them the tile repeats every world unit. */
  floors?: number;
  /** Width of one window bay. */
  bay?: number;
  /** Darken the foot of the wall (0..1). */
  foot?: number;
  /** Skip sides: letters of "f" (+z), "r" (+x), "b" (−z), "l" (−x). */
  skip?: string;
  /** Leave the top open (a roof follows). */
  open?: boolean;
  /** Colour / layer of the top. */
  top?: { color?: string | Rgb; layer?: LayerName };
  /** Taper: size of the top compared to the bottom. */
  taper?: number;
}

/**
 * Collects triangles for one static mesh. Set the paint with `paint(colour, layer)`,
 * then add shapes. Everything goes through the current transform (`push`, `move`, `turn`, `scale`, `pop`).
 * Fronts face +z; y is up; the ground is y = 0.
 */
export class MeshBuilder {
  private pos = new Float32Array(3 * 4096);
  private nor = new Int8Array(4 * 4096);
  private col = new Uint8Array(4 * 4096);
  private tuv = new Float32Array(2 * 4096);
  private tex = new Uint8Array(4 * 4096);
  private idx = new Uint32Array(6 * 4096);
  vertices = 0;
  indices = 0;
  private m: M = ID;
  private stack: M[] = [];
  private c: Rgb = [255, 255, 255];
  private l = 0;
  private g = 0;
  private sw = 0;
  /** 0..255, picks which windows are lit and other per-building variation. */
  seed = 0;
  /** Highest point so far; set it to 0 before a model to measure that model. */
  top = 0;

  // ── Paint ──
  paint(color: string | Rgb, layer: LayerName = "plain"): this { this.c = rgb(color); this.l = LAYERS[layer]; this.g = 0; this.sw = 0; return this; }
  /** Glows at night (0..1): lamps, signs, lit interiors. */
  glow(v: number): this { this.g = Math.round(v * 255); return this; }
  /** Moves in the wind (0..1). */
  sway(v: number): this { this.sw = Math.round(v * 255); return this; }

  // ── Transform ──
  push(): this { this.stack.push(this.m); return this; }
  pop(): this { this.m = this.stack.pop() ?? ID; return this; }
  private mul(b: M): this {
    const a = this.m;
    this.m = [
      a[0] * b[0] + a[1] * b[4] + a[2] * b[8], a[0] * b[1] + a[1] * b[5] + a[2] * b[9], a[0] * b[2] + a[1] * b[6] + a[2] * b[10], a[0] * b[3] + a[1] * b[7] + a[2] * b[11] + a[3],
      a[4] * b[0] + a[5] * b[4] + a[6] * b[8], a[4] * b[1] + a[5] * b[5] + a[6] * b[9], a[4] * b[2] + a[5] * b[6] + a[6] * b[10], a[4] * b[3] + a[5] * b[7] + a[6] * b[11] + a[7],
      a[8] * b[0] + a[9] * b[4] + a[10] * b[8], a[8] * b[1] + a[9] * b[5] + a[10] * b[9], a[8] * b[2] + a[9] * b[6] + a[10] * b[10], a[8] * b[3] + a[9] * b[7] + a[10] * b[11] + a[11],
    ];
    return this;
  }
  move(x: number, y: number, z: number): this { return this.mul([1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z]); }
  /** Turn around the vertical axis (radians, +z → +x). */
  turn(a: number): this { const c = Math.cos(a), s = Math.sin(a); return this.mul([c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]); }
  /** Tilt around x (towards the front) or z (sideways). */
  tilt(ax: number, az = 0): this {
    if (ax) { const c = Math.cos(ax), s = Math.sin(ax); this.mul([1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]); }
    if (az) { const c = Math.cos(az), s = Math.sin(az); this.mul([c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]); }
    return this;
  }
  scale(x: number, y = x, z = x): this { return this.mul([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0]); }

  // ── Raw vertices ──
  private grow(v: number, i: number): void {
    if (this.vertices + v > this.pos.length / 3) {
      const n = Math.max(this.pos.length / 3 * 2, this.vertices + v);
      const up = <T extends Float32Array | Int8Array | Uint8Array>(a: T, k: number): T => { const b = new (a.constructor as new (n: number) => T)(n * k); b.set(a as never); return b; };
      this.pos = up(this.pos, 3); this.nor = up(this.nor, 4); this.col = up(this.col, 4); this.tuv = up(this.tuv, 2); this.tex = up(this.tex, 4);
    }
    if (this.indices + i > this.idx.length) { const b = new Uint32Array(Math.max(this.idx.length * 2, this.indices + i)); b.set(this.idx); this.idx = b; }
  }
  private vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, shade = 1): number {
    const a = this.m, k = this.vertices++;
    this.pos[k * 3] = a[0] * x + a[1] * y + a[2] * z + a[3];
    const h = (this.pos[k * 3 + 1] = a[4] * x + a[5] * y + a[6] * z + a[7]);
    if (h > this.top) this.top = h;
    this.pos[k * 3 + 2] = a[8] * x + a[9] * y + a[10] * z + a[11];
    let mx = a[0] * nx + a[1] * ny + a[2] * nz, my = a[4] * nx + a[5] * ny + a[6] * nz, mz = a[8] * nx + a[9] * ny + a[10] * nz;
    const l = 127 / (Math.hypot(mx, my, mz) || 1);
    this.nor[k * 4] = mx * l; this.nor[k * 4 + 1] = my * l; this.nor[k * 4 + 2] = mz * l;
    this.col[k * 4] = this.c[0] * shade; this.col[k * 4 + 1] = this.c[1] * shade; this.col[k * 4 + 2] = this.c[2] * shade; this.col[k * 4 + 3] = this.g;
    this.tuv[k * 2] = u; this.tuv[k * 2 + 1] = v;
    this.tex[k * 4] = this.l; this.tex[k * 4 + 1] = this.seed; this.tex[k * 4 + 2] = this.sw; this.tex[k * 4 + 3] = 0;
    return k;
  }

  /** Four corners, anti-clockwise seen from outside. uv = [u0, v0, u1, v1] (a = u0 v0, c = u1 v1). `foot` darkens a and b. */
  quad(a: V3, b: V3, c: V3, d: V3, t: readonly [number, number, number, number] = [0, 0, 1, 1], foot = 0): this {
    this.grow(4, 6);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const s = 1 - foot;
    const i = this.vert(a[0], a[1], a[2], nx, ny, nz, t[0], t[1], s);
    this.vert(b[0], b[1], b[2], nx, ny, nz, t[2], t[1], s);
    this.vert(c[0], c[1], c[2], nx, ny, nz, t[2], t[3]);
    this.vert(d[0], d[1], d[2], nx, ny, nz, t[0], t[3]);
    this.idx.set([i, i + 1, i + 2, i, i + 2, i + 3], this.indices);
    this.indices += 6;
    return this;
  }
  tri(a: V3, b: V3, c: V3, t: readonly [number, number, number, number, number, number] = [0, 0, 1, 0, 0.5, 1]): this {
    this.grow(3, 3);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const i = this.vert(a[0], a[1], a[2], nx, ny, nz, t[0], t[1]);
    this.vert(b[0], b[1], b[2], nx, ny, nz, t[2], t[3]); this.vert(c[0], c[1], c[2], nx, ny, nz, t[4], t[5]);
    this.idx.set([i, i + 1, i + 2], this.indices);
    this.indices += 3;
    return this;
  }
  /** Curved surface from a grid of points: smooth normals. `pts[row][col]`, rows go up, columns go anti-clockwise. */
  surface(rows: readonly (readonly V3[])[], tileU = 1, tileV = 1): this {
    const R = rows.length, C = rows[0]!.length;
    this.grow(R * C, (R - 1) * (C - 1) * 6);
    const base = this.vertices;
    const at = (r: number, c: number): V3 => rows[Math.max(0, Math.min(R - 1, r))]![Math.max(0, Math.min(C - 1, c))]!;
    const closed = Math.hypot(at(0, 0)[0] - at(0, C - 1)[0], at(0, 0)[2] - at(0, C - 1)[2]) < 1e-5 && Math.hypot(at(R >> 1, 0)[0] - at(R >> 1, C - 1)[0], at(R >> 1, 0)[2] - at(R >> 1, C - 1)[2]) < 1e-5;
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const p = at(r, c), e = closed && c === C - 1 ? at(r, 1) : at(r, c + 1), w = closed && c === 0 ? at(r, C - 2) : at(r, c - 1), n = at(r + 1, c), s = at(r - 1, c);
      const ux = e[0] - w[0], uy = e[1] - w[1], uz = e[2] - w[2], vx = n[0] - s[0], vy = n[1] - s[1], vz = n[2] - s[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      if (Math.hypot(nx, ny, nz) < 1e-9) { nx = 0; ny = r > 0 ? 1 : -1; nz = 0; }
      this.vert(p[0], p[1], p[2], nx, ny, nz, (c / (C - 1)) * tileU, (r / (R - 1)) * tileV);
    }
    for (let r = 0; r + 1 < R; r++) for (let c = 0; c + 1 < C; c++) {
      const i = base + r * C + c;
      this.idx.set([i, i + 1, i + C + 1, i, i + C + 1, i + C], this.indices);
      this.indices += 6;
    }
    return this;
  }

  // ── Solids (x, z = centre, y = bottom) ──
  box(x: number, y: number, z: number, w: number, h: number, d: number, o: WallOpts = {}): this {
    const t = o.taper ?? 1, X = w / 2, Z = d / 2, x2 = X * t, z2 = Z * t, y1 = y + h;
    const fl = o.floors, uW = fl ? Math.max(1, Math.round(w / (o.bay ?? 0.42))) : w, uD = fl ? Math.max(1, Math.round(d / (o.bay ?? 0.42))) : d, vH = fl ?? h;
    const foot = o.foot ?? 0.1, s = o.skip ?? "";
    if (!s.includes("f")) this.quad([x - X, y, z + Z], [x + X, y, z + Z], [x + x2, y1, z + z2], [x - x2, y1, z + z2], [0, 0, uW, vH], foot);
    if (!s.includes("r")) this.quad([x + X, y, z + Z], [x + X, y, z - Z], [x + x2, y1, z - z2], [x + x2, y1, z + z2], [0, 0, uD, vH], foot);
    if (!s.includes("b")) this.quad([x + X, y, z - Z], [x - X, y, z - Z], [x - x2, y1, z - z2], [x + x2, y1, z - z2], [0, 0, uW, vH], foot);
    if (!s.includes("l")) this.quad([x - X, y, z - Z], [x - X, y, z + Z], [x - x2, y1, z + z2], [x - x2, y1, z - z2], [0, 0, uD, vH], foot);
    if (!o.open) {
      const c = this.c, l = this.l, g = this.g;
      if (o.top?.color) this.c = rgb(o.top.color);
      this.l = LAYERS[o.top?.layer ?? (fl ? "plain" : (Object.keys(LAYERS) as LayerName[])[l]!)];
      this.g = o.top ? 0 : g;
      this.quad([x - x2, y1, z + z2], [x + x2, y1, z + z2], [x + x2, y1, z - z2], [x - x2, y1, z - z2], [0, 0, w * t, d * t]);
      this.c = c; this.l = l; this.g = g;
    }
    return this;
  }
  /** Extruded outline (any simple polygon, points as [x, z]). */
  prism(poly: readonly P2[], y0: number, y1: number, o: { floors?: number; bay?: number; foot?: number; open?: boolean; top?: { color?: string | Rgb; layer?: LayerName }; walls?: boolean } = {}): this {
    let area = 0;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) area += poly[j]![0] * poly[i]![1] - poly[i]![0] * poly[j]![1];
    const p = area > 0 ? [...poly].reverse() : poly; // now anti-clockwise seen from above (y up)
    if (o.walls ?? true) for (let i = 0; i < p.length; i++) {
      const a = p[i]!, b = p[(i + 1) % p.length]!, len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 1e-5) continue;
      this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [0, 0, o.floors ? Math.max(1, Math.round(len / (o.bay ?? 0.42))) : len, o.floors ?? y1 - y0], o.foot ?? 0.08);
    }
    if (!o.open) {
      const c = this.c, l = this.l;
      if (o.top?.color) this.c = rgb(o.top.color);
      if (o.top?.layer) this.l = LAYERS[o.top.layer]; else if (o.floors) this.l = 0;
      this.flat(p, y1);
      this.c = c; this.l = l;
    }
    return this;
  }
  /** Horizontal polygon, seen from above. */
  flat(poly: readonly P2[], y: number, tile = 1): this {
    const v = poly.map(([x, z]) => new Vector2(x, z));
    const tris = ShapeUtils.triangulateShape(v, []);
    this.grow(poly.length, tris.length * 3);
    const base = this.vertices;
    for (const [x, z] of poly) this.vert(x, y, z, 0, 1, 0, x * tile, z * tile);
    // The triangulation always turns the same way, whatever the order of the outline.
    for (const t of tris) { this.idx.set([base + t[0]!, base + t[2]!, base + t[1]!], this.indices); this.indices += 3; }
    return this;
  }
  /** Round column, cone or drum: r at the bottom, r2 at the top. */
  cyl(x: number, y: number, z: number, r: number, h: number, o: { r2?: number; seg?: number; cap?: boolean; floors?: number; bays?: number; capColor?: string | Rgb } = {}): this {
    const n = o.seg ?? 10, r2 = o.r2 ?? r;
    const ring = (rr: number, yy: number): V3[] => Array.from({ length: n + 1 }, (_, i) => { const a = (-i / n) * Math.PI * 2; return [x + Math.cos(a) * rr, yy, z + Math.sin(a) * rr]; });
    this.surface([ring(r, y), ring(Math.max(r2, 1e-4), y + h)], o.bays ?? Math.max(1, Math.round(r * 6)), o.floors ?? h);
    if ((o.cap ?? true) && r2 > 0.001) {
      const c = this.c, l = this.l;
      if (o.capColor) { this.c = rgb(o.capColor); this.l = 0; }
      this.flat(Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [x + Math.cos(a) * r2, z + Math.sin(a) * r2] as P2; }), y + h);
      this.c = c; this.l = l;
    }
    return this;
  }
  /** Turned shape: profile of [radius, height] from bottom to top. */
  lathe(x: number, y: number, z: number, profile: readonly P2[], seg = 14, tileU = 1, tileV = 1): this {
    return this.surface(profile.map(([r, h]) => Array.from({ length: seg + 1 }, (_, i) => { const a = (-i / seg) * Math.PI * 2; return [x + Math.cos(a) * Math.max(r, 1e-4), y + h, z + Math.sin(a) * Math.max(r, 1e-4)] as V3; })), tileU, tileV);
  }
  dome(x: number, y: number, z: number, r: number, h = r, seg = 14, rings = 5): this {
    return this.lathe(x, y, z, Array.from({ length: rings + 1 }, (_, i) => { const a = (i / rings) * Math.PI / 2; return [Math.cos(a) * r, Math.sin(a) * h] as P2; }), seg);
  }
  ball(x: number, y: number, z: number, r: number, seg = 10, rings = 6): this {
    return this.lathe(x, y, z, Array.from({ length: rings + 1 }, (_, i) => { const a = (i / rings - 0.5) * Math.PI; return [Math.cos(a) * r, Math.sin(a) * r] as P2; }), seg);
  }
  /** Square bar between two points. */
  beam(a: V3, b: V3, t: number, t2 = t): this {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1;
    const f: V3 = [dx / l, dy / l, dz / l];
    const up: V3 = Math.abs(f[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
    let sx = f[1] * up[2] - f[2] * up[1], sy = f[2] * up[0] - f[0] * up[2], sz = f[0] * up[1] - f[1] * up[0];
    const sl = Math.hypot(sx, sy, sz); sx /= sl; sy /= sl; sz /= sl;
    const qx = sy * f[2] - sz * f[1], qy = sz * f[0] - sx * f[2], qz = sx * f[1] - sy * f[0];
    const c = (p: V3, i: number, j: number, k: number): V3 => [p[0] + (sx * i + qx * j) * k / 2, p[1] + (sy * i + qy * j) * k / 2, p[2] + (sz * i + qz * j) * k / 2];
    const s = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
    for (let i = 0; i < 4; i++) { const [p, q] = s[i]!, [u, v] = s[(i + 1) % 4]!; this.quad(c(a, u, v, t), c(a, p, q, t), c(b, p, q, t2), c(b, u, v, t2), [0, 0, t, l]); }
    this.quad(c(b, -1, -1, t2), c(b, -1, 1, t2), c(b, 1, 1, t2), c(b, 1, -1, t2), [0, 0, t2, t2]);
    this.quad(c(a, -1, -1, t), c(a, 1, -1, t), c(a, 1, 1, t), c(a, -1, 1, t), [0, 0, t, t]);
    return this;
  }
  /** Round tube through points. */
  tube(pts: readonly V3[], r: number, seg = 6): this {
    const n = pts.length;
    const rings: V3[][] = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(n - 1, i + 1)]!;
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1;
      const f: V3 = [dx / l, dy / l, dz / l], up: V3 = Math.abs(f[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
      let sx = f[1] * up[2] - f[2] * up[1], sy = f[2] * up[0] - f[0] * up[2], sz = f[0] * up[1] - f[1] * up[0];
      const sl = Math.hypot(sx, sy, sz); sx /= sl; sy /= sl; sz /= sl;
      const qx = sy * f[2] - sz * f[1], qy = sz * f[0] - sx * f[2], qz = sx * f[1] - sy * f[0];
      return Array.from({ length: seg + 1 }, (_, k) => { const g = (k / seg) * Math.PI * 2, c = Math.cos(g) * r, s = Math.sin(g) * r; return [p[0] + sx * c + qx * s, p[1] + sy * c + qy * s, p[2] + sz * c + qz * s] as V3; });
    });
    return this.surface(rings);
  }

  // ── Roofs (x, z = centre, y = eaves) ──
  /** Gable roof; the ridge runs along x or z. The gable ends get `wall`. */
  gable(x: number, y: number, z: number, w: number, d: number, h: number, o: { axis?: "x" | "z"; over?: number; wall?: string | Rgb } = {}): this {
    const e = o.over ?? 0.07, along = o.axis ?? (w >= d ? "x" : "z");
    this.push().move(x, y, z);
    if (along === "z") this.turn(Math.PI / 2);
    const L = (along === "x" ? w : d) / 2, S = (along === "x" ? d : w) / 2, drop = (h / S) * e, sl = Math.hypot(S + e, h + drop);
    this.quad([-L - e, -drop, S + e], [L + e, -drop, S + e], [L + e, h, 0], [-L - e, h, 0], [0, 0, 2 * (L + e), sl]);
    this.quad([L + e, -drop, -S - e], [-L - e, -drop, -S - e], [-L - e, h, 0], [L + e, h, 0], [0, 0, 2 * (L + e), sl]);
    if (o.wall) { const c = this.c, l = this.l; this.c = rgb(o.wall); this.l = 0; this.tri([L, 0, S], [L, 0, -S], [L, h - 0.02, 0]); this.tri([-L, 0, -S], [-L, 0, S], [-L, h - 0.02, 0]); this.c = c; this.l = l; }
    return this.pop();
  }
  /** Hip roof (all four sides slope); a square base gives a pyramid. */
  hip(x: number, y: number, z: number, w: number, d: number, h: number, o: { over?: number; ridge?: number } = {}): this {
    const e = o.over ?? 0.07, W = w / 2 + e, D = d / 2 + e, along = w >= d, m = Math.min(W, D);
    const rl = Math.max(0, (o.ridge ?? 1) * ((along ? W : D) - m)), drop = (h / m) * e * 0.5, y0 = y - drop, y1 = y + h, s = Math.hypot(m, h);
    const r1: V3 = along ? [x - rl, y1, z] : [x, y1, z - rl], r2: V3 = along ? [x + rl, y1, z] : [x, y1, z + rl];
    const A: V3 = [x - W, y0, z + D], B: V3 = [x + W, y0, z + D], C: V3 = [x + W, y0, z - D], E: V3 = [x - W, y0, z - D];
    if (along) {
      this.quad(A, B, r2, r1, [0, 0, 2 * W, s]); this.quad(C, E, r1, r2, [0, 0, 2 * W, s]);
      this.tri(B, C, r2, [0, 0, 2 * D, 0, D, s]); this.tri(E, A, r1, [0, 0, 2 * D, 0, D, s]);
    } else {
      this.quad(B, C, r1, r2, [0, 0, 2 * D, s]); this.quad(E, A, r2, r1, [0, 0, 2 * D, s]);
      this.tri(A, B, r2, [0, 0, 2 * W, 0, W, s]); this.tri(C, E, r1, [0, 0, 2 * W, 0, W, s]);
    }
    return this;
  }
  /** Low wall around a flat roof. */
  parapet(x: number, y: number, z: number, w: number, d: number, h = 0.09, t = 0.06): this {
    this.box(x, y, z + d / 2 - t / 2, w, h, t, { foot: 0 }); this.box(x, y, z - d / 2 + t / 2, w, h, t, { foot: 0 });
    this.box(x + w / 2 - t / 2, y, z, t, h, d - 2 * t, { foot: 0, skip: "fb" }); this.box(x - w / 2 + t / 2, y, z, t, h, d - 2 * t, { foot: 0, skip: "fb" });
    return this;
  }
  /** Awning on the front of a wall that stands at z. */
  awning(x: number, y: number, z: number, w: number, out = 0.26, drop = 0.12): this {
    this.quad([x - w / 2, y - drop, z + out], [x + w / 2, y - drop, z + out], [x + w / 2, y, z], [x - w / 2, y, z], [0, 0, w * 3, 1]);
    this.quad([x - w / 2, y - drop - 0.05, z + out], [x + w / 2, y - drop - 0.05, z + out], [x + w / 2, y - drop, z + out], [x - w / 2, y - drop, z + out], [0, 0, w * 3, 0.2]);
    this.quad([x + w / 2, y - drop, z + out], [x - w / 2, y - drop, z + out], [x - w / 2, y, z], [x + w / 2, y, z], [0, 0, w * 3, 1]);
    return this;
  }
  /** Wall slab with an arched opening through it, facing +z. */
  archway(x: number, y: number, z: number, w: number, h: number, d: number, open: number, spring: number, seg = 8): this {
    const X = w / 2, o = open / 2, Z = d / 2;
    this.box(x - (X + o) / 2, y, z, X - o, h, d); this.box(x + (X + o) / 2, y, z, X - o, h, d);
    const pts = Array.from({ length: seg + 1 }, (_, i) => { const a = Math.PI - (i / seg) * Math.PI; return [x + Math.cos(a) * o, y + spring + Math.sin(a) * o] as P2; });
    for (let i = 0; i < seg; i++) {
      const [ax, ay] = pts[i]!, [bx, by] = pts[i + 1]!;
      this.quad([ax, ay, z + Z], [bx, by, z + Z], [bx, y + h, z + Z], [ax, y + h, z + Z], [ax - x, ay, bx - x, y + h]);
      this.quad([bx, by, z - Z], [ax, ay, z - Z], [ax, y + h, z - Z], [bx, y + h, z - Z], [bx - x, by, ax - x, y + h]);
      this.quad([bx, by, z + Z], [ax, ay, z + Z], [ax, ay, z - Z], [bx, by, z - Z]);
    }
    this.quad([x - o, y + h, z + Z], [x + o, y + h, z + Z], [x + o, y + h, z - Z], [x - o, y + h, z - Z], [0, 0, open, d]);
    return this;
  }

  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(this.pos.slice(0, this.vertices * 3), 3));
    g.setAttribute("normal", new BufferAttribute(this.nor.slice(0, this.vertices * 4), 4, true));
    g.setAttribute("aColor", new BufferAttribute(this.col.slice(0, this.vertices * 4), 4, true));
    g.setAttribute("uv", new BufferAttribute(this.tuv.slice(0, this.vertices * 2), 2));
    g.setAttribute("aTex", new BufferAttribute(this.tex.slice(0, this.vertices * 4), 4));
    g.setIndex(new BufferAttribute(this.idx.slice(0, this.indices), 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}
