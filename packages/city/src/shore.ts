import { uv, xz, type CityPlan, type Vec } from "@b2b/plan";
import { darken, lighten, mix, type MeshBuilder, type V3 } from "./mesh";
import type { CityStyle } from "./styles";
import type { GroundTile } from "./ground";

export const WATER_Y = -0.26;
/** Beyond the map edge the shore and the ground map still have data. */
export const MAP_MARGIN = 7;
/** Height of the promenade behind a quay wall. */
export const QUAY_Y = 0.112;

/** Distance to the shore on a grid along the screen axes, so that wall, water and ground agree. */
export interface ShoreGrid { step: number; nu: number; nv: number; u0: number; v0: number; d: Float32Array }
const grids = new WeakMap<CityPlan, ShoreGrid>(), lines = new WeakMap<CityPlan, Shore[]>();

export function shoreGrid(plan: CityPlan): ShoreGrid {
  let g = grids.get(plan);
  if (g) return g;
  const step = 0.6, m = plan.bounds, u0 = m.u - m.w / 2 - MAP_MARGIN, v0 = m.v - m.h / 2 - MAP_MARGIN, nu = Math.ceil((m.w + 2 * MAP_MARGIN) / step) + 1, nv = Math.ceil((m.h + 2 * MAP_MARGIN) / step) + 1;
  const d = new Float32Array(nu * nv).fill(99);
  grids.set(plan, (g = { step, nu, nv, u0, v0, d }));
  if (!plan.hasWater) return g;
  const at = (i: number, j: number) => { const [x, z] = xz(u0 + i * step, v0 + j * step); return plan.shore(x, z) || 1e-6; };
  // Look roughly first: only near the shore the exact distance matters.
  const S = 4, far = S * step * Math.SQRT2 + 5.2;
  for (let j = 0; j < nv; j += S) for (let i = 0; i < nu; i += S) {
    const c = at(Math.min(nu - 1, i + S / 2), Math.min(nv - 1, j + S / 2));
    for (let b = j; b < Math.min(nv, j + S); b++) for (let a = i; a < Math.min(nu, i + S); a++) d[b * nu + a] = Math.abs(c) > far ? c : at(a, b);
  }
  return g;
}

/** One string of shore points with the direction into the land and what lies there. */
export interface Shore { pts: Vec[]; into: Vec[]; at: number[]; /** 0 = wall, 1 = meadow, 2 = beach; per piece between two points. */ kind: Uint8Array }

/** The line where land meets water, as closed or open strings of points. */
export function shoreline(plan: CityPlan): Vec[][] {
  if (!plan.hasWater) return [];
  const { step, nu, nv, u0, v0, d } = shoreGrid(plan);
  const v = (i: number, j: number) => d[j * nu + i]!;
  // Edges are named so that the pieces of neighbouring cells can be strung together.
  const next = new Map<number, number>(), pos = new Map<number, Vec>();
  const mid = (k: number, i: number, j: number, m: number, n: number) => { if (!pos.has(k)) { const a = v(i, j), b = v(m, n), t = a / (a - b); pos.set(k, xz(u0 + (i + (m - i) * t) * step, v0 + (j + (n - j) * t) * step)); } return k; };
  const h = (i: number, j: number) => mid((j * nu + i) * 2, i, j, i + 1, j), s = (i: number, j: number) => mid((j * nu + i) * 2 + 1, i, j, i, j + 1);
  for (let j = 0; j + 1 < nv; j++) for (let i = 0; i + 1 < nu; i++) {
    const c = (v(i, j) > 0 ? 1 : 0) | (v(i + 1, j) > 0 ? 2 : 0) | (v(i + 1, j + 1) > 0 ? 4 : 0) | (v(i, j + 1) > 0 ? 8 : 0);
    if (c === 0 || c === 15) continue;
    const T = () => h(i, j), B = () => h(i, j + 1), L = () => s(i, j), R = () => s(i + 1, j), add = (a: number, b: number) => next.set(a, b);
    // Land on the left-hand side when walking from the first to the second edge.
    switch (c) {
      case 1: add(L(), T()); break; case 2: add(T(), R()); break; case 3: add(L(), R()); break; case 4: add(R(), B()); break;
      case 5: add(L(), T()); add(R(), B()); break; case 6: add(T(), B()); break; case 7: add(L(), B()); break; case 8: add(B(), L()); break;
      case 9: add(B(), T()); break; case 10: add(T(), R()); add(B(), L()); break; case 11: add(B(), R()); break; case 12: add(R(), L()); break;
      case 13: add(R(), T()); break; case 14: add(T(), L()); break;
    }
  }
  const out: Vec[][] = [], ends = new Set(next.values());
  const walk = (from: number) => { const l: Vec[] = []; let k: number | undefined = from; while (k !== undefined) { l.push(pos.get(k)!); const n: number | undefined = next.get(k); next.delete(k); if (n === from) { l.push(pos.get(from)!); break; } k = n; } if (l.length > 2) out.push(l); };
  for (const k of [...next.keys()]) if (!ends.has(k)) walk(k);
  while (next.size) walk(next.keys().next().value!);
  return out;
}

const green = (g: string) => g === "grass" || g === "forest" || g === "lawn";

export function shoresOf(plan: CityPlan): Shore[] {
  let s = lines.get(plan);
  if (s) return s;
  s = shoreline(plan).map((raw) => {
    // Points that nearly touch give crooked walls: leave them out.
    const pts = raw.filter((p, i) => i === 0 || i === raw.length - 1 || Math.hypot(p[0] - raw[i - 1]![0], p[1] - raw[i - 1]![1]) > 0.12), n = pts.length, loop = Math.hypot(pts[0]![0] - pts[n - 1]![0], pts[0]![1] - pts[n - 1]![1]) < 1e-6;
    let into = pts.map((_, i): Vec => {
      const a = pts[i ? i - 1 : loop ? n - 2 : 0]!, c = pts[i < n - 1 ? i + 1 : loop ? 1 : i]!, m = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
      return [(c[1] - a[1]) / m, -(c[0] - a[0]) / m];
    });
    const m = n >> 1, p = pts[m]!, q = into[m]!;
    if (plan.shore(p[0] + q[0] * 0.3, p[1] + q[1] * 0.3) < plan.shore(p[0] - q[0] * 0.3, p[1] - q[1] * 0.3)) into = into.map(([x, z]) => [-x, -z]);
    const at = [0]; for (let i = 1; i < n; i++) at.push(at[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
    const kind = new Uint8Array(n);
    for (let i = 1; i < n; i++) { const g = plan.groundAt((pts[i]![0] + pts[i - 1]![0]) / 2 + into[i]![0] * 0.8, (pts[i]![1] + pts[i - 1]![1]) / 2 + into[i]![1] * 0.8); kind[i] = g === "sand" ? 2 : green(g) ? 1 : 0;
      // A strip of grass along a street belongs to the town: it gets a wall as well.
      if (kind[i] === 1) for (const k of [2.2, 3.4]) if (!green(plan.groundAt(pts[i]![0] + into[i]![0] * k, pts[i]![1] + into[i]![1] * k))) kind[i] = 0; }
    // A single odd piece follows its neighbours.
    for (let i = 2; i + 1 < n; i++) if (kind[i] !== kind[i - 1] && kind[i] !== kind[i + 1]) kind[i] = kind[i - 1]!;
    kind[0] = kind[1]!;
    return { pts, into, at, kind };
  });
  lines.set(plan, s);
  return s;
}

/** Quay walls with a promenade, beaches with wet sand and green banks, for one tile of the map. */
export function shoreChunk(b: MeshBuilder, plan: CityPlan, st: CityStyle, t: GroundTile): void {
  const quay = st.ground.quay, sand = st.ground.sand, earth = darken(st.ground.grass, 0.03);
  for (const { pts, into, kind } of shoresOf(plan)) for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!, c = pts[i]!, n = into[i - 1]!, m = into[i]!, [u, v] = uv((a[0] + c[0]) / 2, (a[1] + c[1]) / 2);
    if (u < t.u0 || u >= t.u1 || v < t.v0 || v >= t.v1) continue;
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
    /** Band along the shore from `k0` to `k1` units inland, at the given heights; it faces up or towards the water. */
    const band = (k0: number, y0: number, k1: number, y1: number) => {
      const p: V3 = [a[0] + n[0] * k0, y0, a[1] + n[1] * k0], q: V3 = [c[0] + m[0] * k0, y0, c[1] + m[1] * k0], r: V3 = [c[0] + m[0] * k1, y1, c[1] + m[1] * k1], s: V3 = [a[0] + n[0] * k1, y1, a[1] + n[1] * k1];
      const ex = r[0] - p[0], ey = r[1] - p[1], ez = r[2] - p[2], fx = s[0] - q[0], fy = s[1] - q[1], fz = s[2] - q[2];
      const up = ez * fx - ex * fz, out = -(ey * fz - ez * fy) * n[0] - (ex * fy - ey * fx) * n[1], h = Math.hypot(k1 - k0, y1 - y0);
      if (up + out * 0.4 > 0) b.quad(p, q, r, s, [0, 0, l, h]); else b.quad(q, p, s, r, [0, 0, l, h]);
    };
    if (kind[i] === 0) {
      b.paint(darken(quay, 0.24), "stone"); band(0, WATER_Y - 0.1, 0, 0.0);
      b.paint(darken(quay, 0.1), "stone"); band(-0.02, 0.0, -0.02, 0.15);
      b.paint(lighten(quay, 0.16), "plain"); band(-0.02, 0.15, 0.13, 0.15); band(0.13, 0.15, 0.13, QUAY_Y);
      b.paint(st.ground.paving, "paving"); band(0.13, QUAY_Y, 0.66, QUAY_Y);
      b.paint(lighten(quay, 0.05), "plain"); band(0.66, QUAY_Y, 0.74, QUAY_Y); band(0.74, QUAY_Y, 0.74, 0);
    } else {
      const wet = kind[i] === 2 ? darken(sand, 0.22) : darken(earth, 0.18), dry = kind[i] === 2 ? sand : earth;
      b.paint(mix(wet, st.water.shallow, 0.25), "sand"); band(-0.7, WATER_Y - 0.03, -0.16, WATER_Y + 0.05);
      b.paint(wet, "sand"); band(-0.16, WATER_Y + 0.05, 0.12, 0.0);
      b.paint(dry, kind[i] === 2 ? "sand" : "grass"); band(0.12, 0.0, kind[i] === 2 ? 0.8 : 0.34, 0.066); band(kind[i] === 2 ? 0.8 : 0.34, 0.066, kind[i] === 2 ? 1.1 : 0.62, 0.048);
    }
  }
}
