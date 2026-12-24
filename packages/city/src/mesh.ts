import { BufferAttribute, BufferGeometry, ShapeUtils, Vector2 } from "three";
import { IsoCamera } from "./camera";
import { LAYERS, type LayerName } from "./layers";
import { SUN } from "./lights";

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

/**
 * When something shows. "auto" decides by size, "main" is always there, "near" and "close" only when you zoom in,
 * "far" only when you zoom out: a simple stand-in for something that is drawn finely from nearby.
 */
export type Detail = "auto" | "far" | "main" | "near" | "close";
/** Triangle lists in the order they are stored: faces that only throw a shadow, then one list per level. */
const SHADE = 0, FAR = 1, MAIN = 2, NEAR = 3, CLOSE = 4, LISTS = 5;
const LEVEL: Record<Detail, number> = { auto: -1, far: FAR, main: MAIN, near: NEAR, close: CLOSE };
const EYE = IsoCamera.toEye;

type M = [number, number, number, number, number, number, number, number, number, number, number, number];
const ID: M = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
/** Work space of `surface`, shared because only one mesh is made at a time. */
let scratch = new Float32Array(1024), marks = new Int32Array(512), kept = new Int8Array(512);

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
  private lists = Array.from({ length: LISTS }, (_, i) => new Uint32Array(i === MAIN ? 6 * 4096 : 384));
  private counts = new Uint32Array(LISTS);
  vertices = 0;
  private m: M = ID;
  private stack: M[] = [];
  private c: Rgb = [255, 255, 255];
  private l = 0;
  private g = 0;
  private sw = 0;
  private level = MAIN;
  private asked = -1;
  private middle: V3 | null = null;
  /** Leave out what the camera of the map can never see. Off for pictures from another side. */
  cull = false;
  /** How soon small parts disappear when you zoom out: 1 = ordinary buildings, 0 = keep everything. */
  fine = 1;
  /** Rocks on the waves (0..1): boats. */
  afloat = 0;
  /** Which layers were painted with, by number. */
  readonly used = new Uint8Array(256);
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
  /** From how close the next shapes show, until you say "auto" again. */
  detail(d: Detail): this { this.asked = LEVEL[d]; return this; }
  /** Round shapes that follow are lit as parts of one soft ball around this point (tree tops); without arguments: normal again. */
  soft(x?: number, y = 0, z = 0): this { this.middle = x === undefined ? null : this.at(x, y, z); return this; }
  /** Number of triangle corners so far. */
  get indices(): number { return this.counts.reduce((a, n) => a + n, 0); }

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
  private at(x: number, y: number, z: number): V3 { const a = this.m; return [a[0] * x + a[1] * y + a[2] * z + a[3], a[4] * x + a[5] * y + a[6] * z + a[7], a[8] * x + a[9] * y + a[10] * z + a[11]]; }
  private room(v: number): void {
    if (this.vertices + v <= this.pos.length / 3) return;
    const n = Math.max((this.pos.length / 3) * 2, this.vertices + v);
    const up = <T extends Float32Array | Int8Array | Uint8Array>(a: T, k: number): T => { const b = new (a.constructor as new (n: number) => T)(n * k); b.set(a as never); return b; };
    this.pos = up(this.pos, 3); this.nor = up(this.nor, 4); this.col = up(this.col, 4); this.tuv = up(this.tuv, 2); this.tex = up(this.tex, 4);
  }
  /** Store one corner; position and normal are already in the axes of the world. */
  private vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, c: Rgb, shade: number): number {
    const k = this.vertices++, i = k * 4, p = k * 3;
    this.pos[p] = x; this.pos[p + 1] = y; this.pos[p + 2] = z;
    if (y > this.top) this.top = y;
    this.nor[i] = nx; this.nor[i + 1] = ny; this.nor[i + 2] = nz;
    this.col[i] = c[0] * shade; this.col[i + 1] = c[1] * shade; this.col[i + 2] = c[2] * shade; this.col[i + 3] = this.g;
    this.tuv[k * 2] = u; this.tuv[k * 2 + 1] = v;
    this.tex[i] = this.l; this.tex[i + 1] = this.seed; this.tex[i + 2] = this.sw; this.tex[i + 3] = this.afloat * 255;
    return k;
  }
  private join(list: number, a: number, b: number, c: number): void {
    let l = this.lists[list]!;
    const n = this.counts[list]!;
    if (n + 3 > l.length) { const more = new Uint32Array(l.length * 2); more.set(l); this.lists[list] = l = more; }
    l[n] = a; l[n + 1] = b; l[n + 2] = c; this.counts[list] = n + 3;
  }
  /** The list a face belongs to, by the way it looks; -1 = nobody ever sees it. `slack` keeps faces on the edge of a curve. */
  private listFor(nx: number, ny: number, nz: number, slack = 0): number {
    if (!this.cull || nx * EYE.x + ny * EYE.y + nz * EYE.z > slack) return this.level;
    return this.level <= MAIN && nx * SUN.x + ny * SUN.y + nz * SUN.z > 0 ? SHADE : -1;
  }
  /** Small parts only show from close by. `s` = the second longest side: a long thin rail is small, a slab is not. */
  private size(s: number): void {
    if (this.asked >= 0) { this.level = this.asked; return; }
    const m = this.m, k = this.fine > 0 ? (s * Math.sqrt(m[0] * m[0] + m[4] * m[4] + m[8] * m[8])) / this.fine : 1;
    this.level = k < 0.02 ? CLOSE : k < 0.07 ? NEAR : MAIN;
  }
  private second(a: number, b: number, c: number): number { return Math.max(Math.min(a, b), Math.min(Math.max(a, b), c)); }

  private face(a: V3, b: V3, c: V3, d: V3, u0: number, v0: number, u1: number, v1: number, foot = 0): void {
    const m = this.m;
    const ax = m[0] * a[0] + m[1] * a[1] + m[2] * a[2] + m[3], ay = m[4] * a[0] + m[5] * a[1] + m[6] * a[2] + m[7], az = m[8] * a[0] + m[9] * a[1] + m[10] * a[2] + m[11];
    const bx = m[0] * b[0] + m[1] * b[1] + m[2] * b[2] + m[3], by = m[4] * b[0] + m[5] * b[1] + m[6] * b[2] + m[7], bz = m[8] * b[0] + m[9] * b[1] + m[10] * b[2] + m[11];
    const cx = m[0] * c[0] + m[1] * c[1] + m[2] * c[2] + m[3], cy = m[4] * c[0] + m[5] * c[1] + m[6] * c[2] + m[7], cz = m[8] * c[0] + m[9] * c[1] + m[10] * c[2] + m[11];
    const dx = m[0] * d[0] + m[1] * d[1] + m[2] * d[2] + m[3], dy = m[4] * d[0] + m[5] * d[1] + m[6] * d[2] + m[7], dz = m[8] * d[0] + m[9] * d[1] + m[10] * d[2] + m[11];
    // Across both diagonals: right for flat faces and for slightly bent ones.
    const px = cx - ax, py = cy - ay, pz = cz - az, qx = dx - bx, qy = dy - by, qz = dz - bz;
    let nx = py * qz - pz * qy, ny = pz * qx - px * qz, nz = px * qy - py * qx;
    const list = this.listFor(nx, ny, nz);
    if (list < 0) return;
    const k = 127 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1), s = 1 - foot, col = this.c;
    nx *= k; ny *= k; nz *= k;
    this.room(4); this.used[this.l] = 1;
    const i = this.vert(ax, ay, az, nx, ny, nz, u0, v0, col, s);
    this.vert(bx, by, bz, nx, ny, nz, u1, v0, col, s); this.vert(cx, cy, cz, nx, ny, nz, u1, v1, col, 1); this.vert(dx, dy, dz, nx, ny, nz, u0, v1, col, 1);
    this.join(list, i, i + 1, i + 2); this.join(list, i, i + 2, i + 3);
  }

  /** Four corners, anti-clockwise seen from outside. uv = [u0, v0, u1, v1] (a = u0 v0, c = u1 v1). `foot` darkens a and b. */
  quad(a: V3, b: V3, c: V3, d: V3, t: readonly [number, number, number, number] = [0, 0, 1, 1], foot = 0): this {
    this.level = this.asked < 0 ? MAIN : this.asked;
    this.face(a, b, c, d, t[0], t[1], t[2], t[3], foot);
    return this;
  }
  tri(a: V3, b: V3, c: V3, t: readonly [number, number, number, number, number, number] = [0, 0, 1, 0, 0.5, 1]): this {
    this.level = this.asked < 0 ? MAIN : this.asked;
    const p = this.at(a[0], a[1], a[2]), q = this.at(b[0], b[1], b[2]), r = this.at(c[0], c[1], c[2]);
    const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const list = this.listFor(nx, ny, nz);
    if (list < 0) return this;
    const k = 127 / (Math.hypot(nx, ny, nz) || 1);
    nx *= k; ny *= k; nz *= k;
    this.room(3); this.used[this.l] = 1;
    const i = this.vert(p[0], p[1], p[2], nx, ny, nz, t[0], t[1], this.c, 1);
    this.vert(q[0], q[1], q[2], nx, ny, nz, t[2], t[3], this.c, 1); this.vert(r[0], r[1], r[2], nx, ny, nz, t[4], t[5], this.c, 1);
    this.join(list, i, i + 1, i + 2);
    return this;
  }
  /** Curved surface from a grid of points: smooth normals. `pts[row][col]`, rows go up, columns go anti-clockwise. `shades` = own colour per row. */
  surface(rows: readonly (readonly V3[])[], tileU = 1, tileV = 1, shades?: readonly (string | Rgb)[]): this {
    this.level = this.asked < 0 ? MAIN : this.asked;
    this.sheet(rows, tileU, tileV, shades);
    return this;
  }
  private sheet(rows: readonly (readonly V3[])[], tileU: number, tileV: number, shades?: readonly (string | Rgb)[]): void {
    const R = rows.length, C = rows[0]!.length, n = R * C;
    if (scratch.length < n * 3) { scratch = new Float32Array(n * 6); marks = new Int32Array(n * 2); }
    const P = scratch, mark = marks, m = this.m;
    for (let r = 0, k = 0; r < R; r++) for (let c = 0; c < C; c++, k += 3) {
      const [x, y, z] = rows[r]![c]!;
      P[k] = m[0] * x + m[1] * y + m[2] * z + m[3]; P[k + 1] = m[4] * x + m[5] * y + m[6] * z + m[7]; P[k + 2] = m[8] * x + m[9] * y + m[10] * z + m[11];
    }
    const same = (i: number, j: number) => Math.abs(P[i * 3]! - P[j * 3]!) + Math.abs(P[i * 3 + 2]! - P[j * 3 + 2]!) < 1e-4;
    const closed = same(0, C - 1) && same((R >> 1) * C, (R >> 1) * C + C - 1);
    // First see which pieces are needed, then store only the corners those use.
    mark.fill(-1, 0, n);
    const cells = (R - 1) * (C - 1);
    if (kept.length < cells) kept = new Int8Array(cells * 2);
    let any = 0;
    for (let r = 0, q = 0; r + 1 < R; r++) for (let c = 0; c + 1 < C; c++, q++) {
      const i = r * C + c, a = i * 3, b = a + 3, d = (i + C) * 3, e = d + 3;
      const px = P[e]! - P[a]!, py = P[e + 1]! - P[a + 1]!, pz = P[e + 2]! - P[a + 2]!, qx = P[d]! - P[b]!, qy = P[d + 1]! - P[b + 1]!, qz = P[d + 2]! - P[b + 2]!;
      const nx = py * qz - pz * qy, ny = pz * qx - px * qz, nz = px * qy - py * qx, l = Math.abs(nx) + Math.abs(ny) + Math.abs(nz);
      const list = l < 1e-10 ? -1 : this.listFor(nx, ny, nz, -0.06 * l);
      kept[q] = list;
      if (list >= 0) { any++; mark[i] = mark[i + 1] = mark[i + C] = mark[i + C + 1] = 0; }
    }
    if (!any) return;
    this.room(n); this.used[this.l] = 1;
    const mid = this.middle;
    for (let r = 0; r < R; r++) {
      const col = shades ? rgb(shades[r]!) : this.c;
      for (let c = 0; c < C; c++) {
        const i = r * C + c;
        if (mark[i]! < 0) continue;
        const e = (closed && c === C - 1 ? r * C + 1 : r * C + Math.min(C - 1, c + 1)) * 3, w = (closed && c === 0 ? r * C + C - 2 : r * C + Math.max(0, c - 1)) * 3;
        const u = (Math.min(R - 1, r + 1) * C + c) * 3, d = (Math.max(0, r - 1) * C + c) * 3, k = i * 3;
        const ux = P[e]! - P[w]!, uy = P[e + 1]! - P[w + 1]!, uz = P[e + 2]! - P[w + 2]!, vx = P[u]! - P[d]!, vy = P[u + 1]! - P[d + 1]!, vz = P[u + 2]! - P[d + 2]!;
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.sqrt(nx * nx + ny * ny + nz * nz);
        if (l < 1e-9) { const s = r > 0 ? 1 : -1; nx = m[1] * s; ny = m[5] * s; nz = m[9] * s; l = Math.hypot(nx, ny, nz) || 1; }
        nx /= l; ny /= l; nz /= l;
        if (mid) { const x = P[k]! - mid[0], y = P[k + 1]! - mid[1], z = P[k + 2]! - mid[2], t = 1.3 / (Math.sqrt(x * x + y * y + z * z) || 1); nx += x * t; ny += y * t; nz += z * t; l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l; }
        mark[i] = this.vert(P[k]!, P[k + 1]!, P[k + 2]!, nx * 127, ny * 127, nz * 127, (c / (C - 1)) * tileU, (r / (R - 1)) * tileV, col, 1);
      }
    }
    for (let r = 0, q = 0; r + 1 < R; r++) for (let c = 0; c + 1 < C; c++, q++) {
      const list = kept[q]!, i = r * C + c;
      if (list < 0) continue;
      this.join(list, mark[i]!, mark[i + 1]!, mark[i + C + 1]!); this.join(list, mark[i]!, mark[i + C + 1]!, mark[i + C]!);
    }
  }

  // ── Solids (x, z = centre, y = bottom) ──
  box(x: number, y: number, z: number, w: number, h: number, d: number, o: WallOpts = {}): this {
    const t = o.taper ?? 1, X = w / 2, Z = d / 2, x2 = X * t, z2 = Z * t, y1 = y + h;
    const fl = o.floors, uW = fl ? Math.max(1, Math.round(w / (o.bay ?? 0.42))) : w, uD = fl ? Math.max(1, Math.round(d / (o.bay ?? 0.42))) : d, vH = fl ?? h;
    const foot = o.foot ?? 0.1, s = o.skip ?? "";
    this.size(this.second(w, h, d));
    if (!s.includes("f")) this.face([x - X, y, z + Z], [x + X, y, z + Z], [x + x2, y1, z + z2], [x - x2, y1, z + z2], 0, 0, uW, vH, foot);
    if (!s.includes("r")) this.face([x + X, y, z + Z], [x + X, y, z - Z], [x + x2, y1, z - z2], [x + x2, y1, z + z2], 0, 0, uD, vH, foot);
    if (!s.includes("b")) this.face([x + X, y, z - Z], [x - X, y, z - Z], [x - x2, y1, z - z2], [x + x2, y1, z - z2], 0, 0, uW, vH, foot);
    if (!s.includes("l")) this.face([x - X, y, z - Z], [x - X, y, z + Z], [x - x2, y1, z + z2], [x - x2, y1, z - z2], 0, 0, uD, vH, foot);
    if (!o.open) {
      const c = this.c, l = this.l, g = this.g;
      if (o.top?.color) this.c = rgb(o.top.color);
      this.l = o.top?.layer ? LAYERS[o.top.layer] : fl ? 0 : l;
      this.g = o.top ? 0 : g;
      this.face([x - x2, y1, z + z2], [x + x2, y1, z + z2], [x + x2, y1, z - z2], [x - x2, y1, z - z2], 0, 0, w * t, d * t);
      this.c = c; this.l = l; this.g = g;
    }
    return this;
  }
  /** Extruded outline (any simple polygon, points as [x, z]). */
  prism(poly: readonly P2[], y0: number, y1: number, o: { floors?: number; bay?: number; foot?: number; open?: boolean; top?: { color?: string | Rgb; layer?: LayerName }; walls?: boolean } = {}): this {
    let area = 0;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) area += poly[j]![0] * poly[i]![1] - poly[i]![0] * poly[j]![1];
    const p = area > 0 ? [...poly].reverse() : poly; // now anti-clockwise seen from above (y up)
    this.size(Math.sqrt(Math.abs(area) / 2));
    if (o.walls ?? true) for (let i = 0; i < p.length; i++) {
      const a = p[i]!, b = p[(i + 1) % p.length]!, len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 1e-5) continue;
      this.face([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], 0, 0, o.floors ? Math.max(1, Math.round(len / (o.bay ?? 0.42))) : len, o.floors ?? y1 - y0, o.foot ?? 0.08);
    }
    if (!o.open) {
      const c = this.c, l = this.l;
      if (o.top?.color) this.c = rgb(o.top.color);
      if (o.top?.layer) this.l = LAYERS[o.top.layer]; else if (o.floors) this.l = 0;
      this.lid(p, y1, 1);
      this.c = c; this.l = l;
    }
    return this;
  }
  /** Horizontal polygon, seen from above. */
  flat(poly: readonly P2[], y: number, tile = 1): this { this.level = this.asked < 0 ? MAIN : this.asked; this.lid(poly, y, tile); return this; }
  private lid(poly: readonly P2[], y: number, tile: number): void {
    const n = poly.length, m = this.m;
    const nx = m[1], ny = m[5], nz = m[9], l = 127 / (Math.hypot(nx, ny, nz) || 1), list = this.listFor(nx, ny, nz);
    if (list < 0 || n < 3) return;
    this.room(n); this.used[this.l] = 1;
    const base = this.vertices;
    for (const [x, z] of poly) { const p = this.at(x, y, z); this.vert(p[0], p[1], p[2], nx * l, ny * l, nz * l, x * tile, z * tile, this.c, 1); }
    let left = 0, right = 0;
    for (let i = 0; i < n; i++) {
      const a = poly[i]!, b = poly[(i + 1) % n]!, c = poly[(i + 2) % n]!, k = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
      if (k > 1e-9) left++; else if (k < -1e-9) right++;
    }
    if (!left || !right) { for (let i = 1; i + 1 < n; i++) if (left) this.join(list, base, base + i + 1, base + i); else this.join(list, base, base + i, base + i + 1); return; }
    // The triangulation always turns the same way, whatever the order of the outline.
    for (const t of ShapeUtils.triangulateShape(poly.map(([x, z]) => new Vector2(x, z)), [])) this.join(list, base + t[0]!, base + t[2]!, base + t[1]!);
  }
  /** Round column, cone or drum: r at the bottom, r2 at the top. */
  cyl(x: number, y: number, z: number, r: number, h: number, o: { r2?: number; seg?: number; cap?: boolean; floors?: number; bays?: number; capColor?: string | Rgb } = {}): this {
    const n = o.seg ?? 10, r2 = o.r2 ?? r;
    const ring = (rr: number, yy: number): V3[] => Array.from({ length: n + 1 }, (_, i) => { const a = (-i / n) * Math.PI * 2; return [x + Math.cos(a) * rr, yy, z + Math.sin(a) * rr]; });
    this.size(this.second(2 * Math.max(r, r2), 2 * Math.max(r, r2), h));
    this.sheet([ring(r, y), ring(Math.max(r2, 1e-4), y + h)], o.bays ?? Math.max(1, Math.round(r * 6)), o.floors ?? h);
    if ((o.cap ?? true) && r2 > 0.001) {
      const c = this.c, l = this.l;
      if (o.capColor) { this.c = rgb(o.capColor); this.l = 0; }
      this.lid(Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [x + Math.cos(a) * r2, z + Math.sin(a) * r2] as P2; }), y + h, 1);
      this.c = c; this.l = l;
    }
    return this;
  }
  /** Turned shape: profile of [radius, height] from bottom to top. `shades` = own colour per point of the profile. */
  lathe(x: number, y: number, z: number, profile: readonly P2[], seg = 14, tileU = 1, tileV = 1, shades?: readonly (string | Rgb)[]): this {
    let r = 0;
    for (const p of profile) r = Math.max(r, p[0]);
    this.size(this.second(2 * r, 2 * r, profile[profile.length - 1]![1] - profile[0]![1]));
    this.sheet(profile.map(([r, h]) => Array.from({ length: seg + 1 }, (_, i) => { const a = (-i / seg) * Math.PI * 2; return [x + Math.cos(a) * Math.max(r, 1e-4), y + h, z + Math.sin(a) * Math.max(r, 1e-4)] as V3; })), tileU, tileV, shades);
    return this;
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
    this.size(Math.max(t, t2));
    for (let i = 0; i < 4; i++) { const [p, q] = s[i]!, [u, v] = s[(i + 1) % 4]!; this.face(c(a, u, v, t), c(a, p, q, t), c(b, p, q, t2), c(b, u, v, t2), 0, 0, t, l); }
    this.face(c(b, -1, -1, t2), c(b, -1, 1, t2), c(b, 1, 1, t2), c(b, 1, -1, t2), 0, 0, t2, t2);
    this.face(c(a, -1, -1, t), c(a, 1, -1, t), c(a, 1, 1, t), c(a, -1, 1, t), 0, 0, t, t);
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
    this.size(2 * r); this.sheet(rings, 1, 1);
    return this;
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

  /**
   * One mesh with everything. `userData.parts` holds where every list starts: [shadow only, far, main, near, close, end];
   * the renderer draws the stretch that fits the zoom.
   */
  geometry(): BufferGeometry {
    const g = new BufferGeometry(), n = this.vertices, parts = [0];
    g.setAttribute("position", new BufferAttribute(this.pos.slice(0, n * 3), 3));
    g.setAttribute("normal", new BufferAttribute(this.nor.slice(0, n * 4), 4, true));
    g.setAttribute("aColor", new BufferAttribute(this.col.slice(0, n * 4), 4, true));
    g.setAttribute("uv", new BufferAttribute(this.tuv.slice(0, n * 2), 2));
    g.setAttribute("aTex", new BufferAttribute(this.tex.slice(0, n * 4), 4));
    const idx = n < 65536 ? new Uint16Array(this.indices) : new Uint32Array(this.indices);
    this.lists.forEach((l, i) => { idx.set(l.subarray(0, this.counts[i]!), parts[i]!); parts.push(parts[i]! + this.counts[i]!); });
    g.setIndex(new BufferAttribute(idx, 1));
    g.userData.parts = parts;
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}
