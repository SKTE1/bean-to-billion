import { inside, lineDist, polyBox, segDist, uv } from "../geom";
import type { Area, PlanDraft, PropKind, Road, Vec } from "../types";

/**
 * Small tools for `finish()`: London and New York are designed along their street grid, so everything here
 * works in world axes (x = lower right, z = lower left).
 */

/** World axes → the [u, v] a spec wants. */
export const at = (x: number, z: number): Vec => uv(x, z);
/** A rectangle along the streets, for a spec. */
export const rect = (x0: number, z0: number, x1: number, z1: number): Vec[] => [at(x0, z0), at(x1, z0), at(x1, z1), at(x0, z1)];

export function put(d: PlanDraft, kind: PropKind, x: number, z: number, rot = 0, s = 1): void { d.props.push({ kind, x, z, rot, s, seed: d.rand.next() }); }

/** Keep only what passes, in the same array. */
export function keepOnly<T>(xs: T[], ok: (x: T) => boolean): void { let n = 0; for (const x of xs) if (ok(x)) xs[n++] = x; xs.length = n; }

/** Middle and size of a named park or square. */
export function spot(d: PlanDraft, name: string): { x: number; z: number; w: number; d: number } {
  const a = d.areas.find((q) => q.name === name);
  if (!a) throw new Error(`No area called ${name}`);
  const b = polyBox(a.poly);
  return { x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2, w: b.x1 - b.x0, d: b.z1 - b.z0 };
}

/** Take the lot nearest to a point out of the game, to put a building of its own there. */
export function take(d: PlanDraft, x: number, z: number, min = 2.4): { x: number; z: number; w: number; d: number } {
  let k = -1, best = Infinity;
  d.lots.forEach((l, i) => { const q = Math.hypot(l.x - x, l.z - z); if (Math.min(l.w, l.d) >= min && q < best) { best = q; k = i; } });
  const [l] = d.lots.splice(k, 1);
  return l!;
}

/** Remove lots and small things around a point. */
export function clear(d: PlanDraft, x: number, z: number, r: number): void {
  keepOnly(d.lots, (l) => Math.hypot(Math.max(0, Math.abs(l.x - x) - l.w / 2), Math.max(0, Math.abs(l.z - z) - l.d / 2)) > r);
  keepOnly(d.props, (p) => Math.hypot(p.x - x, p.z - z) > r);
}

const straight = (r: Road) => (r.kind === "street" || r.kind === "avenue") && r.pts.length === 2;

/** Little bridges wherever a street stops at narrow water and goes on at the other side. */
export function bridgeGaps(d: PlanDraft, max: number): void {
  const lines = new Map<string, Road[]>();
  for (const r of d.roads) if (straight(r)) { const a = r.pts[0]!, x = a[0] === r.pts[1]![0], k = x ? `x${a[0].toFixed(3)}` : `z${a[1].toFixed(3)}`; (lines.get(k) ?? lines.set(k, []).get(k)!).push(r); }
  for (const [k, rs] of lines) {
    const i = k[0] === "x" ? 1 : 0;
    rs.sort((a, b) => a.pts[0]![i] - b.pts[0]![i]);
    for (let n = 1; n < rs.length; n++) {
      const a = rs[n - 1]!.pts[1]!, b = rs[n]!.pts[0]!, gap = b[i] - a[i];
      if (gap < 0.8 || gap > max || d.shore((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) > -0.2) continue;
      if (d.bridges.some((g) => segDist((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, g.a, g.b).d < 1)) continue;
      const e = 0.35;
      d.bridges.push(i ? { a: [a[0], a[1] - e], b: [b[0], b[1] + e], width: rs[n]!.width, style: "stone" } : { a: [a[0] - e, a[1]], b: [b[0] + e, b[1]], width: rs[n]!.width, style: "stone" });
    }
  }
}

/** Walk along a line: `f` gets the point, the direction and a running number. */
export function along(pts: readonly Vec[], off: number, step: number, f: (x: number, z: number, dir: number, k: number) => void): void {
  let carry = step / 2, k = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!, b = pts[i]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 1e-6) continue;
    const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
    for (; carry < l; carry += step) f(a[0] + dx * carry - dz * off, a[1] + dz * carry + dx * off, Math.atan2(dx, dz), k++);
    carry -= l;
  }
}

/** Tells whether something small can stand somewhere: not in water, houses, streets, bridges, squares or on other things. */
export function freeSpots(d: PlanDraft): (x: number, z: number, m: number) => boolean {
  const cell = 3, key = (x: number, z: number) => Math.floor(x / cell) * 4096 + Math.floor(z / cell);
  const grid = <T extends { x: number; z: number }>(xs: readonly T[]) => { const m = new Map<number, T[]>(); for (const q of xs) { const k = key(q.x, q.z); (m.get(k) ?? m.set(k, []).get(k)!).push(q); } return m; };
  const near = <T>(m: Map<number, T[]>, x: number, z: number, f: (q: T) => boolean) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (m.get(key(x + i * cell, z + j * cell))?.some(f)) return true; return false; };
  const lots = grid(d.lots), props = grid(d.props);
  const streets = d.roads.filter(straight), curves = d.roads.filter((r) => !straight(r)).map((r) => ({ r, b: polyBox(r.pts) }));
  const xs = [...new Set(streets.filter((r) => r.pts[0]![0] === r.pts[1]![0]).map((r) => r.pts[0]![0]))], zs = [...new Set(streets.filter((r) => r.pts[0]![1] === r.pts[1]![1]).map((r) => r.pts[0]![1]))];
  const areas = d.areas.map((a) => ({ a, b: polyBox(a.poly) }));
  return (x, z, m) => {
    if (d.shore(x, z) < m + 0.25) return false;
    if (xs.some((q) => Math.abs(q - x) < 0.5 + m) || zs.some((q) => Math.abs(q - z) < 0.5 + m)) return false;
    if (near(lots, x, z, (l) => Math.abs(l.x - x) < l.w / 2 + m && Math.abs(l.z - z) < l.d / 2 + m)) return false;
    if (near(props, x, z, (p) => Math.hypot(p.x - x, p.z - z) < m + 0.3)) return false;
    if (areas.some(({ a, b }) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && inside(x, z, a.poly))) return false;
    if (d.bridges.some((g) => segDist(x, z, g.a, g.b).d < g.width / 2 + m + 0.2)) return false;
    if (curves.some(({ r, b }) => x > b.x0 - 2 && x < b.x1 + 2 && z > b.z0 - 2 && z < b.z1 + 2 && lineDist(x, z, r.pts) < r.width / 2 + 0.35 + m)) return false;
    return !d.landmarks.some((l) => { const c = Math.cos(l.rot), s = Math.sin(l.rot), dx = x - l.x, dz = z - l.z; return Math.abs(dx * c - dz * s) < l.w / 2 + m + 0.2 && Math.abs(dx * s + dz * c) < l.d / 2 + m + 0.2; });
  };
}

/** Corners that stayed empty (along the water, beside a slanting road) become small green spots. */
export function greenGaps(d: PlanDraft, trees: readonly PropKind[], density = 0.5): void {
  const free = freeSpots(d), step = 0.95, r = d.rand;
  const placed: Vec[] = [];
  for (const b of d.blocks) {
    const spots: Vec[] = [];
    let n = 0;
    for (let x = b.x - b.w / 2 + 0.5; x < b.x + b.w / 2 - 0.4; x += step) for (let z = b.z - b.d / 2 + 0.5; z < b.z + b.d / 2 - 0.4; z += step) { n++; const p: Vec = [x + r.range(-0.2, 0.2), z + r.range(-0.2, 0.2)]; if (free(p[0], p[1], 0.22)) spots.push(p); }
    if (spots.length > n * 0.3 && b.ground === "paving") b.ground = "lawn";
    for (const [x, z] of spots) if (r.chance(density)) { placed.push([x, z]); put(d, r.chance(0.72) ? r.pick(trees) : "bush", x, z, 0, r.range(0.6, 0.95)); }
  }
}

/** Area with a name, as a rectangle around a point (for a square that a building stands on). */
export const square = (x: number, z: number, w: number, d: number, ground: Area["ground"], name: string, trees = 0) => ({ at: at(x, z), w, d, ground, name, trees });
