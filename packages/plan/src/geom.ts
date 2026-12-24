import type { Vec } from "./types";

const R2 = Math.SQRT1_2;
/** World [x, z] → screen axes [u, v]. */
export const uv = (x: number, z: number): [number, number] => [(x - z) * R2, (x + z) * R2];
/** Screen axes [u, v] → world [x, z]. */
export const xz = (u: number, v: number): [number, number] => [(u + v) * R2, (v - u) * R2];
export const toXZ = (p: Vec): [number, number] => xz(p[0], p[1]);

/** Small fast deterministic random numbers. */
export class Rand {
  private s: number;
  constructor(seed: number) { this.s = (seed ^ 0x9e3779b9) >>> 0; }
  next(): number {
    let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number): number { return a + (b - a) * this.next(); }
  int(a: number, b: number): number { return Math.floor(this.range(a, b + 1)); }
  chance(p: number): boolean { return this.next() < p; }
  pick<T>(xs: readonly T[]): T { return xs[Math.floor(this.next() * xs.length)]!; }
  weighted<K extends string>(w: Partial<Record<K, number>>): K {
    const e = Object.entries(w) as [K, number][];
    let r = this.next() * e.reduce((a, [, x]) => a + x, 0);
    for (const [k, x] of e) { r -= x; if (r <= 0) return k; }
    return e[e.length - 1]![0];
  }
}

/** Number 0..1 from any two numbers (same input, same output). */
export function hash2(a: number, b: number): number {
  let h = Math.imul((a * 73856093) | 0, 1) ^ Math.imul((b * 19349663) | 0, 1);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function segDist(px: number, pz: number, a: Vec, b: Vec): { d: number; t: number } {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const l = dx * dx + dz * dz;
  const t = l ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / l)) : 0;
  return { d: Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t), t };
}

export function lineDist(px: number, pz: number, pts: readonly Vec[]): number {
  let m = Infinity;
  for (let i = 1; i < pts.length; i++) m = Math.min(m, segDist(px, pz, pts[i - 1]!, pts[i]!).d);
  return m;
}

export function inside(px: number, pz: number, poly: readonly Vec[]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!, b = poly[j]!;
    if (a[1] > pz !== b[1] > pz && px < ((b[0] - a[0]) * (pz - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

/** Signed distance to a closed outline: negative inside. */
export function polyDist(px: number, pz: number, poly: readonly Vec[]): number {
  let m = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) m = Math.min(m, segDist(px, pz, poly[j]!, poly[i]!).d);
  return inside(px, pz, poly) ? -m : m;
}

/** Catmull-Rom through the points. */
export function smooth(pts: readonly Vec[], closed = false, steps = 8): Vec[] {
  const n = pts.length;
  if (n < 3) return [...pts];
  const at = (i: number): Vec => (closed ? pts[((i % n) + n) % n]! : pts[Math.max(0, Math.min(n - 1, i))]!);
  const out: Vec[] = [];
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    for (let k = 0; k < steps; k++) {
      const t = k / steps, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  if (!closed) out.push(pts[n - 1]!);
  return out;
}

export function ellipse(c: Vec, rx: number, ry: number, turn = 0, n = 28): Vec[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2, x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    return [c[0] + x * Math.cos(turn) - y * Math.sin(turn), c[1] + x * Math.sin(turn) + y * Math.cos(turn)] as Vec;
  });
}

export function polyBox(poly: readonly Vec[]): { x0: number; z0: number; x1: number; z1: number } {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  return { x0, z0, x1, z1 };
}

export function polyArea(poly: readonly Vec[]): number {
  let a = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += poly[j]![0] * poly[i]![1] - poly[i]![0] * poly[j]![1];
  return Math.abs(a / 2);
}
