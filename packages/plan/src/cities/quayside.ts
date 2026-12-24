import { hash2, inside, lineDist, polyBox, segDist } from "../geom";
import type { Lot, PlanDraft, PropKind, Vec } from "../types";

/** Small tools for the `finish` of cities on the water (Osaka, Sydney). Everything here is on world axes. */

export const put = (d: PlanDraft, kind: PropKind, x: number, z: number, rot = 0, s = 1): void => {
  d.props.push({ kind, x, z, rot, s, seed: hash2(Math.round(x * 97), Math.round(z * 89)) });
};

/** Keep only what passes the test; the lists of a draft are changed in place. */
export function keepOnly<T>(list: T[], ok: (t: T) => boolean): void {
  let n = 0;
  for (const t of list) if (ok(t)) list[n++] = t;
  list.length = n;
}

/** A plot placed by hand. */
export function addLot(d: PlanDraft, l: Pick<Lot, "id" | "x" | "z" | "w" | "d" | "face" | "district" | "form" | "floors"> & { prime?: number; corner?: boolean }): void {
  const m = Math.min(l.w, l.d);
  d.lots.push({ corner: false, prime: 0.6, ...l, seed: d.rand.next(), size: m >= 2.2 ? "l" : m >= 1.65 ? "m" : "s", play: l.face <= 1 && m >= 1.1 });
}

/** Cut a stretch into plots of about `lo`..`hi`: [middle, width] each. */
export function plots(d: PlanDraft, from: number, to: number, lo: number, hi: number): [number, number][] {
  const n = Math.max(1, Math.round((to - from) / d.rand.range(lo, hi)));
  const parts = Array.from({ length: n }, () => d.rand.range(0.8, 1.2)), sum = parts.reduce((a, b) => a + b, 0);
  let at = from;
  return parts.map((p) => { const w = (p / sum) * (to - from); at += w; return [at - w / 2, w]; });
}

/** The street lines of the grid: `x` = streets with a fixed x, running along z. */
export function streetLines(d: PlanDraft, axis: "x" | "z"): { at: number; w: number }[] {
  const k = axis === "x" ? 0 : 1, m = new Map<number, number>();
  for (const r of d.roads) if ((r.kind === "street" || r.kind === "avenue") && r.pts.length === 2 && r.pts[0]![k] === r.pts[1]![k]) m.set(r.pts[0]![k]!, r.width);
  return [...m].map(([at, w]) => ({ at, w })).sort((a, b) => a.at - b.at);
}

/** Take a stretch out of the grid street at `at` (a line with fixed x or z). */
export function cutStreet(d: PlanDraft, axis: "x" | "z", at: number, from: number, to: number): void {
  const k = axis === "x" ? 0 : 1, o = 1 - k;
  for (const r of d.roads.filter((q) => (q.kind === "street" || q.kind === "avenue") && q.pts[0]![k] === q.pts[1]![k] && Math.abs(q.pts[0]![k] - at) < 0.3)) {
    const a = r.pts[0]![o]!, b = r.pts[1]![o]!;
    if (a >= to || b <= from) continue;
    const piece = (s: number, e: number) => { if (e - s > 1.5) d.roads.push({ ...r, pts: (k ? [[s, r.pts[0]![1]], [e, r.pts[0]![1]]] : [[r.pts[0]![0], s], [r.pts[0]![0], e]]) as Vec[] }); };
    piece(a, from); piece(to, b);
    d.roads.splice(d.roads.indexOf(r), 1);
  }
}

/** Take away the houses and trees that stand closer than `m` to a line. */
export function clearLine(d: PlanDraft, line: readonly Vec[], m: number): void {
  keepOnly(d.lots, (l) => {
    const r = Math.hypot(l.w, l.d) / 2;
    if (lineDist(l.x, l.z, line) > m + r) return true;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (lineDist(l.x + (i * l.w) / 4, l.z + (j * l.d) / 4, line) < m) return false;
    return true;
  });
  keepOnly(d.props, (p) => p.kind === "lamp" || lineDist(p.x, p.z, line) > m);
}

/** Points along the shore, `off` units inland, starting near `from` with the water on the right-hand side. */
export function alongShore(d: PlanDraft, from: Vec, off: number, length: number, step = 0.8): Vec[] {
  const out: Vec[] = [];
  let [x, z] = from;
  for (let k = 0; k * step < length; k++) {
    let gx = 0, gz = 0;
    for (let i = 0; i < 3; i++) { // walk straight to the wanted distance from the water
      gx = d.shore(x + 0.2, z) - d.shore(x - 0.2, z); gz = d.shore(x, z + 0.2) - d.shore(x, z - 0.2);
      const l = Math.hypot(gx, gz) || 1, e = off - d.shore(x, z);
      gx /= l; gz /= l; x += gx * e; z += gz * e;
    }
    out.push([x, z]);
    x -= gz * step; z += gx * step;
  }
  return out;
}

/** Blocks cut off by water, parks or a railway keep empty corners: plant them, or furnish them like a small square. */
export function fillGaps(d: PlanDraft, o: { green: PropKind[]; paved: PropKind[]; busy?: (x: number, z: number) => boolean; chance?: number }): void {
  const CELL = 3, key = (x: number, z: number) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);
  const lots = new Map<number, Lot[]>(), props = new Map<number, { x: number; z: number }[]>();
  const add = <T extends { x: number; z: number }>(m: Map<number, T[]>, t: T) => { const k = key(t.x, t.z), l = m.get(k); if (l) l.push(t); else m.set(k, [t]); };
  const near = <T>(m: Map<number, T[]>, x: number, z: number, f: (t: T) => boolean) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of m.get(key(x + i * CELL, z + j * CELL)) ?? []) if (f(t)) return true; return false; };
  for (const l of d.lots) add(lots, l);
  for (const p of d.props) add(props, p);
  const areas = d.areas.map((a) => ({ poly: a.poly, box: polyBox(a.poly) }));
  const ways = d.roads.filter((r) => r.kind !== "street" && r.kind !== "avenue");
  for (const k of d.blocks) {
    if (k.pattern === "plaza" || k.pattern === "park" || k.pattern === "campus") continue;
    let built = 0;
    for (const l of d.lots) if (Math.abs(l.x - k.x) < k.w / 2 && Math.abs(l.z - k.z) < k.d / 2) built += l.w * l.d;
    const lawn = k.ground === "lawn";
    if (built > k.w * k.d * (lawn ? 0.16 : 0.42)) continue;
    const nx = Math.max(1, Math.round(k.w / 1.15)), nz = Math.max(1, Math.round(k.d / 1.15));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const q = d.rand.next(), x = k.x - k.w / 2 + ((i + 0.5) * k.w) / nx + (q - 0.5) * 0.3, z = k.z - k.d / 2 + ((j + 0.5) * k.d) / nz + (d.rand.next() - 0.5) * 0.3;
      if (d.shore(x, z) < 0.62 || d.rand.next() > (o.chance ?? 0.62) || o.busy?.(x, z)) continue;
      if (near(lots, x, z, (l) => Math.abs(l.x - x) < l.w / 2 + 0.36 && Math.abs(l.z - z) < l.d / 2 + 0.36) || near(props, x, z, (p) => Math.hypot(p.x - x, p.z - z) < 0.62)) continue;
      if (areas.some((a) => x > a.box.x0 && x < a.box.x1 && z > a.box.z0 && z < a.box.z1 && inside(x, z, a.poly)) || ways.some((r) => lineDist(x, z, r.pts) < r.width / 2 + 0.5)) continue;
      if (d.bridges.some((b) => segDist(x, z, b.a, b.b).d < b.width / 2 + 0.4) || d.landmarks.some((l) => Math.hypot(l.x - x, l.z - z) < Math.max(l.w, l.d) * 0.62)) continue;
      const list = lawn ? o.green : o.paved, kind = list[Math.floor(q * list.length)]!;
      put(d, kind, x, z, q * 6.28, kind.startsWith("tree") || kind === "pine" ? 0.7 + q * 0.35 : 1);
      add(props, { x, z });
    }
  }
}
