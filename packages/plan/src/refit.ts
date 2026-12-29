import { Rand, hash2, lineDist, polyBox, polyDist, segDist, uv } from "./geom";
import type { Block, BuildForm, Lot, PlanDraft, PropKind, Vec } from "./types";

/**
 * Tools for `finish` in a city plan: rectangles on the street grid, clearing a block and building it anew.
 * Everything here works in world axes [x, z].
 */
export interface Rect { x0: number; z0: number; x1: number; z1: number }

export const rect = (x0: number, z0: number, x1: number, z1: number): Rect => ({ x0, z0, x1, z1 });
/** Corners of a rectangle on the street grid, as a spec wants them ([u, v]). */
export const rectUV = (x0: number, z0: number, x1: number, z1: number): Vec[] => [uv(x0, z0), uv(x1, z0), uv(x1, z1), uv(x0, z1)];
export const corners = (r: Rect): Vec[] => [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]];
export const within = (r: Rect, x: number, z: number, m = 0): boolean => x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m;
const WALK = 0.32;
export const slab = (b: Block, m = 0): Rect => rect(b.x - b.w / 2 + m, b.z - b.d / 2 + m, b.x + b.w / 2 - m, b.z + b.d / 2 - m);

function filter<T>(xs: T[], keep: (x: T) => boolean): void {
  let n = 0;
  for (const x of xs) if (keep(x)) xs[n++] = x;
  xs.length = n;
}
/** Take away houses and everything that grows or stands in one of these rectangles. */
export function clearRects(d: PlanDraft, rs: readonly Rect[], m = 0): void {
  filter(d.lots, (l) => !rs.some((r) => l.x + l.w / 2 > r.x0 - m && l.x - l.w / 2 < r.x1 + m && l.z + l.d / 2 > r.z0 - m && l.z - l.d / 2 < r.z1 + m));
  filter(d.props, (p) => !rs.some((r) => within(r, p.x, p.z, m)));
}

/** The part of an outline that lies in a rectangle. */
export function clip(poly: readonly Vec[], r: Rect): Vec[] {
  let out = [...poly];
  const cut = (inside: (p: Vec) => boolean, cross: (a: Vec, b: Vec) => Vec) => {
    const src = out; out = [];
    src.forEach((p, i) => { const q = src[(i + src.length - 1) % src.length]!; if (inside(p) !== inside(q)) out.push(cross(q, p)); if (inside(p)) out.push(p); });
  };
  const atX = (x: number) => (a: Vec, b: Vec): Vec => [x, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])];
  const atZ = (z: number) => (a: Vec, b: Vec): Vec => [a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]), z];
  cut((p) => p[0] >= r.x0, atX(r.x0)); cut((p) => p[0] <= r.x1, atX(r.x1)); cut((p) => p[1] >= r.z0, atZ(r.z0)); cut((p) => p[1] <= r.z1, atZ(r.z1));
  return out;
}

/** Points every `step` along a line, `off` to its side: f(x, z, direction of the line, number). */
export function along(pts: readonly Vec[], off: number, step: number, f: (x: number, z: number, dir: number, k: number) => void): void {
  let k = 0, carry = step / 2;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1]!, [bx, bz] = pts[i]!, l = Math.hypot(bx - ax, bz - az);
    if (l < 1e-6) continue;
    for (; carry < l; carry += step) { const t = carry / l; f(ax + (bx - ax) * t - ((bz - az) / l) * off, az + (bz - az) * t + ((bx - ax) / l) * off, Math.atan2(bx - ax, bz - az), k++); }
    carry -= l;
  }
}

/** Free space on a small raster: gives the biggest free rectangle and marks it as taken. */
export class Raster {
  private readonly busy: Uint8Array;
  readonly nx: number; readonly nz: number; blocked = 0;
  private readonly sx: number; private readonly sz: number;
  constructor(readonly r: Rect, cell: number, hit: (x: number, z: number) => boolean) {
    this.nx = Math.max(1, Math.round((r.x1 - r.x0) / cell)); this.nz = Math.max(1, Math.round((r.z1 - r.z0) / cell));
    this.sx = (r.x1 - r.x0) / this.nx; this.sz = (r.z1 - r.z0) / this.nz;
    this.busy = new Uint8Array(this.nx * this.nz);
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) if (hit(r.x0 + (i + 0.5) * this.sx, r.z0 + (j + 0.5) * this.sz)) { this.busy[j * this.nx + i] = 1; this.blocked++; }
  }
  get cells(): number { return this.nx * this.nz; }
  biggest(minSide: number): Rect | null {
    const h = new Int16Array(this.nx), a = Math.ceil(minSide / this.sx - 0.01), b = Math.ceil(minSide / this.sz - 0.01);
    let best = 0, bi = 0, bj = 0, bw = 0, bh = 0;
    for (let j = 0; j < this.nz; j++) {
      for (let i = 0; i < this.nx; i++) h[i] = this.busy[j * this.nx + i] ? 0 : h[i]! + 1;
      for (let i = 0; i < this.nx; i++) { let low = h[i]!; for (let k = i; k < this.nx && low >= b; k++) { low = Math.min(low, h[k]!); const w = k - i + 1; if (low >= b && w >= a && w * low > best) { best = w * low; bi = i; bj = j; bw = w; bh = low; } } }
    }
    if (!best) return null;
    for (let j = bj - bh + 1; j <= bj; j++) for (let i = bi; i < bi + bw; i++) this.busy[j * this.nx + i] = 1;
    return rect(this.r.x0 + bi * this.sx, this.r.z0 + (bj - bh + 1) * this.sz, this.r.x0 + (bi + bw) * this.sx, this.r.z0 + (bj + 1) * this.sz);
  }
  free(x: number, z: number): boolean { const i = Math.floor((x - this.r.x0) / this.sx), j = Math.floor((z - this.r.z0) / this.sz); return i >= 0 && j >= 0 && i < this.nx && j < this.nz && !this.busy[j * this.nx + i]; }
}

export interface Site { d: Pick<PlanDraft, "lots" | "props">; b: Block; id: string; n: number; r: Rand; floors: number; prime: number }
function house(s: Site, x: number, z: number, w: number, d: number, face: Lot["face"], form: BuildForm, floors: number, corner = false): void {
  const m = Math.min(w, d);
  s.d.lots.push({
    id: `${s.id}.${s.n++}`, x, z, w, d, face, district: s.b.district, form, floors: Math.max(1, Math.round(floors)),
    size: m >= 2.2 ? "l" : m >= 1.65 ? "m" : "s", seed: s.r.next(), corner, prime: Math.min(1, s.prime + (corner ? 0.1 : 0)), play: face <= 1 && m >= 1.1,
  });
}
const pieces = (r: Rand, len: number, lo: number, hi: number): [number, number][] => {
  const n = Math.max(1, Math.round(len / r.range(lo, hi))), p = Array.from({ length: n }, () => r.range(0.86, 1.14)), t = p.reduce((a, b) => a + b, 0);
  let at = 0;
  return p.map((q) => { const w = (q / t) * len; at += w; return [at - w / 2, w]; });
};

/** Build a free rectangle: a row, two rows or a ring of houses, or a few big plots where the block had those. */
export function fill(s: Site, q: Rect): void {
  const W = q.x1 - q.x0, D = q.z1 - q.z0, r = s.r, big = s.b.pattern === "towers" || s.b.pattern === "mall" || s.b.pattern === "plots" || s.b.pattern === "estate" || s.b.pattern === "campus";
  const loose = s.b.pattern === "garden", f = () => s.floors + r.range(-0.7, 0.8);
  if (big && Math.min(W, D) >= 2.3) {
    for (const [x, w] of pieces(r, W, 2.9, 4.2)) for (const [z, dd] of pieces(r, D, 2.9, 4.2)) house(s, q.x0 + x, q.z0 + z, w - 0.35, dd - 0.35, z + dd / 2 > D - 0.1 ? 0 : 1, s.b.pattern === "towers" && r.chance(0.7) && Math.min(w, dd) > 2.6 ? "tower" : s.b.pattern === "mall" ? "hall" : "block", s.b.pattern === "mall" ? r.range(1.6, 3) : f());
    return;
  }
  if (loose) {
    for (const [x, w] of pieces(r, W, 2, 2.7)) for (const [z, dd] of pieces(r, D, 2, 2.7)) if (Math.min(w, dd) > 1.5) {
      house(s, q.x0 + x, q.z0 + z, Math.min(1.5, w - 0.55), Math.min(1.45, dd - 0.5), z + dd / 2 > D - 0.1 ? 0 : 1, "villa", r.range(1, 2.4));
      s.d.props.push({ kind: "tree", x: q.x0 + x + w / 2 - 0.16, z: q.z0 + z + r.range(-0.3, 0.3) * dd, rot: 0, s: r.range(0.55, 0.85), seed: r.next() });
    }
    return;
  }
  const gap = 0.03;
  if (Math.min(W, D) >= 4.1) {
    const t = r.range(1.45, 1.75);
    pieces(r, W, 1.3, 1.85).forEach(([x, w], i, a) => { const c = i === 0 || i === a.length - 1; house(s, q.x0 + x, q.z1 - t / 2, w - gap, t, 0, "row", f(), c); house(s, q.x0 + x, q.z0 + t / 2, w - gap, t, 2, "row", f(), c); });
    if (D - 2 * t > 1.1) for (const [z, dd] of pieces(r, D - 2 * t, 1.3, 1.85)) { house(s, q.x1 - t / 2, q.z0 + t + z, t, dd - gap, 1, "row", f()); house(s, q.x0 + t / 2, q.z0 + t + z, t, dd - gap, 3, "row", f()); }
    return;
  }
  const rows = (len: number, dep: number) => (dep >= 2.9 ? [[dep / 4, dep / 2], [(dep * 3) / 4, dep / 2]] as const : [[dep / 2, dep]] as const).map(([c, t]) => ({ c, t, len }));
  if (W >= D) for (const { c, t } of rows(W, D)) pieces(r, W, 1.3, 1.9).forEach(([x, w], i, a) => house(s, q.x0 + x, q.z0 + c, w - gap, t - gap, c + t / 2 > D - 0.1 ? 0 : 2, "row", f(), i === 0 || i === a.length - 1));
  else for (const { c, t } of rows(D, W)) pieces(r, D, 1.3, 1.9).forEach(([z, dd], i, a) => house(s, q.x0 + c, q.z0 + z, t - gap, dd - gap, c + t / 2 > W - 0.1 ? 1 : 3, "row", f(), i === 0 || i === a.length - 1));
}

export const siteOf = (d: Site["d"], b: Block, id: string, own: readonly Lot[]): Site => ({
  d, b, id, n: 0, r: new Rand(Math.floor(hash2(Math.round(b.x * 10), Math.round(b.z * 10)) * 1e9)),
  floors: own.length ? own.reduce((a, l) => a + l.floors, 0) / own.length : { old_town: 3, shopping: 4, business: 7, university: 3, residential: 2 }[b.district],
  prime: own.length ? own.reduce((a, l) => a + l.prime, 0) / own.length : 0.35,
});

/**
 * Blocks that water, a park, a square or a boulevard cuts into are built anew: houses fill what is left in
 * whole rows, and trees stand in the corners that remain, so that no block looks half empty.
 */
export function refit(d: PlanDraft, o: { trees?: PropKind[]; ground?: (b: Block) => Block["ground"]; skip?: (b: Block) => boolean; minSide?: number } = {}): void {
  const solid = d.areas.map((a) => ({ poly: a.poly, box: polyBox(a.poly) })), lines = d.roads.filter((r) => r.kind === "boulevard" || r.kind === "promenade" || r.kind === "tram");
  const byBlock = new Map<string, Lot[]>(), changed = new Map<string, { b: Block; s: Site; g: Raster; at: Rect }>();
  for (const l of d.lots) { const k = l.id.slice(0, l.id.indexOf(".")); (byBlock.get(k) ?? byBlock.set(k, []).get(k)!).push(l); }
  d.blocks.forEach((b, i) => {
    if (b.pattern === "park" || b.pattern === "plaza" || o.skip?.(b)) return;
    const at = slab(b, WALK), half = Math.hypot(b.w, b.d) / 2;
    const near = solid.filter((s) => s.box.x0 < at.x1 && s.box.x1 > at.x0 && s.box.z0 < at.z1 && s.box.z1 > at.z0);
    const wet = d.shore(b.x, b.z) < half + 1, ways = lines.filter((r) => lineDist(b.x, b.z, r.pts) < half + r.width), over = d.bridges.filter((g) => segDist(b.x, b.z, g.a, g.b).d < half + g.width);
    if (!near.length && !wet && !ways.length && !over.length) return;
    const g = new Raster(at, 0.42, (x, z) => (wet && d.shore(x, z) < 0.95) || near.some((s) => polyDist(x, z, s.poly) < 0.3) || ways.some((r) => lineDist(x, z, r.pts) < r.width / 2 + 0.62) || over.some((q) => segDist(x, z, q.a, q.b).d < q.width / 2 + 0.45));
    if (g.blocked < 3) return;
    const id = `b${i}`;
    changed.set(id, { b, g, at, s: siteOf(d, b, id, byBlock.get(id) ?? []) });
  });
  const areas = [...changed.values()].map((c) => c.at);
  filter(d.lots, (l) => !changed.has(l.id.slice(0, l.id.indexOf("."))));
  filter(d.props, (p) => p.kind.startsWith("x_") || p.kind === "lamp" || !areas.some((a) => within(a, p.x, p.z)) || solid.some((s) => p.x > s.box.x0 && p.x < s.box.x1 && p.z > s.box.z0 && p.z < s.box.z1 && polyDist(p.x, p.z, s.poly) < 0));
  for (const { b, g, s, at } of changed.values()) {
    b.ground = o.ground?.(b) ?? "lawn";
    for (let k = 0; k < 4; k++) { const q = g.biggest(o.minSide ?? 1.25); if (!q || (q.x1 - q.x0) * (q.z1 - q.z0) < 2.2) break; fill(s, q); }
    const kinds = o.trees ?? ["tree", "tree2", "bush"];
    for (let x = at.x0 + 0.3; x < at.x1; x += 1.05) for (let z = at.z0 + 0.3; z < at.z1; z += 1.05) {
      const px = x + s.r.range(-0.15, 0.3), pz = z + s.r.range(-0.15, 0.3);
      if (s.r.chance(0.62) && g.free(px, pz) && g.free(px - 0.25, pz) && g.free(px, pz - 0.25)) d.props.push({ kind: s.r.pick(kinds), x: px, z: pz, rot: 0, s: s.r.range(0.6, 0.95), seed: s.r.next() });
    }
  }
}

/** Old quarter: small houses in close rows with narrow lanes between them and here and there a tree. */
export function lanes(d: PlanDraft, pick: (b: Block) => boolean, floors: [number, number], lane = 0.44): void {
  const mine = new Set<string>();
  d.blocks.forEach((b, i) => { if (pick(b)) mine.add(`b${i}`); });
  const prime = new Map<string, Lot[]>();
  for (const l of d.lots) { const k = l.id.slice(0, l.id.indexOf(".")); if (mine.has(k)) (prime.get(k) ?? prime.set(k, []).get(k)!).push(l); }
  const zones = [...mine].map((k) => slab(d.blocks[+k.slice(1)]!, WALK));
  filter(d.lots, (l) => !mine.has(l.id.slice(0, l.id.indexOf("."))));
  filter(d.props, (p) => p.kind.startsWith("x_") || !zones.some((q) => within(q, p.x, p.z)));
  for (const id of mine) {
    const b = d.blocks[+id.slice(1)]!, s = siteOf(d, b, id, prime.get(id) ?? []), q = slab(b, WALK), W = q.x1 - q.x0, D = q.z1 - q.z0;
    b.ground = "cobble"; b.pattern = "rows";
    const n = Math.max(1, Math.round((D + lane) / (1.34 + lane))), t = (D - (n - 1) * lane) / n;
    for (let k = 0; k < n; k++) {
      const z = q.z0 + t / 2 + k * (t + lane), split = W * s.r.range(0.32, 0.68);
      for (const [a, len] of [[0, split - lane / 2], [split + lane / 2, W - split - lane / 2]] as const) for (const [x, w] of pieces(s.r, len, 1.2, 1.6)) {
        if (k > 0 && k < n - 1 && s.r.chance(0.1)) { d.props.push({ kind: "tree", x: q.x0 + a + x, z, rot: 0, s: s.r.range(0.7, 0.95), seed: s.r.next() }); continue; }
        house(s, q.x0 + a + x, z + s.r.range(-0.05, 0.05), w - 0.03, t - s.r.range(0, 0.14), 0, "row", s.r.range(floors[0], floors[1]), a + x - w / 2 < 0.05 || a + x + w / 2 > W - 0.05);
      }
    }
  }
}
