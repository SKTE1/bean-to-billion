import { polyBox, segDist, uv, type Bridge, type CityPlan, type RoadKind, type Vec } from "@b2b/plan";

/** A piece of street between two crossings. */
export interface Way {
  pts: Vec[];
  /** Distance from the start at every point. */
  at: number[];
  len: number;
  /** Crossing at each end; -1 = the street just ends. */
  from: number; to: number;
  /** Where the crossings stop and start, as distances along the way. */
  a: number; b: number;
  width: number;
  kind: RoadKind | "bridge";
  bridge?: Bridge;
  /** Half the width of the green strip in the middle; 0 = none. */
  green: number;
}
export interface Crossing { x: number; z: number; ways: number[] }
export interface Streets { ways: Way[]; crossings: Crossing[] }

interface Line { pts: Vec[]; at: number[]; len: number; width: number; kind: Way["kind"]; bridge?: Bridge; cuts: { s: number; n: number }[] }

const DRIVE = new Set<RoadKind>(["street", "avenue", "boulevard", "tram", "motorway"]);

function measure(pts: readonly Vec[]): number[] {
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
  return at;
}

/** Point and direction at a distance along a line: writes x, z, dx, dz. */
export function along(w: { pts: readonly Vec[]; at: readonly number[] }, s: number, out: Float64Array | number[]): void {
  let i = 1;
  while (i < w.at.length - 1 && w.at[i]! < s) i++;
  const a = w.pts[i - 1]!, b = w.pts[i]!, l = w.at[i]! - w.at[i - 1]! || 1, t = (s - w.at[i - 1]!) / l;
  out[0] = a[0] + (b[0] - a[0]) * t; out[1] = a[1] + (b[1] - a[1]) * t; out[2] = (b[0] - a[0]) / l; out[3] = (b[1] - a[1]) / l;
}

/** The part of a line between two distances. */
export function piece(w: { pts: readonly Vec[]; at: readonly number[] }, s0: number, s1: number): Vec[] {
  const p = [0, 0, 0, 0], out: Vec[] = [];
  along(w, s0, p); out.push([p[0]!, p[1]!]);
  w.at.forEach((s, i) => { if (s > s0 + 0.02 && s < s1 - 0.02) out.push(w.pts[i]!); });
  along(w, s1, p); out.push([p[0]!, p[1]!]);
  return out;
}

const cache = new WeakMap<CityPlan, Streets>();
/** The streets of a city as a net of ways and crossings. */
export function streetsOf(plan: CityPlan): Streets {
  let s = cache.get(plan);
  if (!s) cache.set(plan, (s = weave(plan)));
  return s;
}

function weave(plan: CityPlan): Streets {
  const lines: Line[] = [], nodes: { x: number; z: number; on: Set<Line> }[] = [];
  const add = (raw: readonly Vec[], width: number, kind: Way["kind"], bridge?: Bridge) => {
    const pts = raw.filter((p, i) => !i || Math.hypot(p[0] - raw[i - 1]![0], p[1] - raw[i - 1]![1]) > 1e-3), at = measure(pts);
    if (pts.length > 1) lines.push({ pts, at, len: at[at.length - 1]!, width, kind, bridge, cuts: [] });
  };
  for (const r of plan.roads) if (DRIVE.has(r.kind)) add(r.pts, r.width, r.kind);
  for (const g of plan.bridges) add([g.a, g.b], g.width - 0.5, "bridge", g);

  const cut = (l: Line, s: number, n: number) => { l.cuts.push({ s, n }); nodes[n]!.on.add(l); };
  const nodeAt = (x: number, z: number) => {
    let n = nodes.findIndex((q) => Math.abs(q.x - x) < 0.8 && Math.abs(q.z - z) < 0.8);
    if (n < 0) n = nodes.push({ x, z, on: new Set() }) - 1;
    return n;
  };
  const boxes = lines.map((l) => polyBox(l.pts));
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
    const p = boxes[i]!, q = boxes[j]!, l = lines[i]!, m = lines[j]!;
    if (p.x0 > q.x1 + 0.1 || q.x0 > p.x1 + 0.1 || p.z0 > q.z1 + 0.1 || q.z0 > p.z1 + 0.1) continue;
    for (let a = 1; a < l.pts.length; a++) for (let b = 1; b < m.pts.length; b++) {
      const [ax, az] = l.pts[a - 1]!, [bx, bz] = l.pts[a]!, [cx, cz] = m.pts[b - 1]!, [dx, dz] = m.pts[b]!;
      const rx = bx - ax, rz = bz - az, sx = dx - cx, sz = dz - cz, k = rx * sz - rz * sx;
      if (Math.abs(k) < 1e-6) continue;
      const t = ((cx - ax) * sz - (cz - az) * sx) / k, u = ((cx - ax) * rz - (cz - az) * rx) / k;
      if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      const n = nodeAt(ax + rx * t, az + rz * t);
      cut(l, l.at[a - 1]! + t * (l.at[a]! - l.at[a - 1]!), n); cut(m, m.at[b - 1]! + u * (m.at[b]! - m.at[b - 1]!), n);
    }
  }
  const outside = (p: Vec) => { const [u, v] = uv(p[0], p[1]); return Math.abs(u) > plan.w / 2 - 1 || Math.abs(v) > plan.h / 2 - 1; };
  // Loose ends are tied to the nearest street, for instance where a bridge comes down.
  for (const l of lines) for (const last of [false, true]) {
    if (l.cuts.some((c) => Math.abs(c.s - (last ? l.len : 0)) < 1.2)) continue;
    const p = last ? l.pts[l.pts.length - 1]! : l.pts[0]!;
    if (outside(p)) continue;
    let bd = 2.4, to: Line | null = null, s = 0;
    for (const m of lines) if (m !== l) for (let i = 1; i < m.pts.length; i++) { const { d, t } = segDist(p[0], p[1], m.pts[i - 1]!, m.pts[i]!); if (d < bd) { bd = d; to = m; s = m.at[i - 1]! + t * (m.at[i]! - m.at[i - 1]!); } }
    if (!to) continue;
    const q = [0, 0, 0, 0]; along(to, s, q);
    const n = nodeAt(q[0]!, q[1]!), end: Vec = [q[0]!, q[1]!];
    cut(to, s, n);
    if (bd > 0.05) {
      if (!last) for (const c of l.cuts) c.s += bd;
      l.pts = last ? [...l.pts, end] : [end, ...l.pts]; l.at = measure(l.pts); l.len = l.at[l.at.length - 1]!;
    }
    cut(l, last ? l.len : 0, n);
  }
  /** Half the width of what crosses here. */
  const reach = (n: number, own: Line) => { let r = 0; for (const o of nodes[n]!.on) if (o !== own) r = Math.max(r, (o.width / 2) * (o.pts.length > 2 || own.pts.length > 2 || own.kind === "bridge" ? 1.3 : 1)); return r + 0.06; };
  let ways: Way[] = [];
  for (const l of lines) {
    l.cuts.sort((a, b) => a.s - b.s);
    const stops: { s: number; n: number }[] = [];
    for (const c of l.cuts) if (!stops.length || (stops[stops.length - 1]!.n !== c.n && c.s - stops[stops.length - 1]!.s > 0.5)) stops.push(c);
    if (!stops.length || stops[0]!.s > 2.6) stops.unshift({ s: 0, n: -1 });
    if (l.len - stops[stops.length - 1]!.s > 2.6) stops.push({ s: l.len, n: -1 });
    for (let i = 1; i < stops.length; i++) {
      const p = stops[i - 1]!, q = stops[i]!, pts = piece(l, p.s, q.s), at = measure(pts), len = at[at.length - 1]!;
      const a = p.n < 0 ? 0 : reach(p.n, l), e = q.n < 0 ? 0 : reach(q.n, l);
      if (len > a + e + 0.1) ways.push({ pts, at, len, from: p.n, to: q.n, a, b: len - e, width: l.width, kind: l.kind, bridge: l.bridge, green: 0 });
    }
  }
  for (const w of ways) if (w.kind === "boulevard") {
    const p = [0, 0, 0, 0]; let n = 0, hit = 0, half = 0.1;
    const leafy = (o: number) => { const g = plan.groundAt(p[0]! - p[3]! * o, p[1]! + p[2]! * o); return g === "lawn" || g === "grass"; };
    for (let s = w.a + 0.2; s < w.b; s += 0.6, n++) { along(w, s, p); if (leafy(0)) { hit++; let o = 0.1; while (o < w.width / 2 - 0.3 && leafy(o)) o += 0.05; half = Math.max(half, o); } }
    if (hit > n / 3) w.green = half;
  }
  // A bridge that lies on top of the street it continues: the bridge wins.
  const key = (w: Way) => `${Math.min(w.from, w.to)},${Math.max(w.from, w.to)}`, over = new Set(ways.filter((w) => w.kind === "bridge").map(key));
  ways = ways.filter((w) => w.kind === "bridge" || !over.has(key(w)));
  const crossings: Crossing[] = nodes.map((n) => ({ x: n.x, z: n.z, ways: [] }));
  ways.forEach((w, i) => { if (w.from >= 0) crossings[w.from]!.ways.push(i); if (w.to >= 0) crossings[w.to]!.ways.push(i); });
  return { ways, crossings };
}

const open = new WeakMap<CityPlan, boolean[]>();
/** Which ways cars can use: over asphalt or a bridge, never through water, houses or squares. */
export function drivable(plan: CityPlan): boolean[] {
  let ok = open.get(plan);
  if (ok) return ok;
  const p = [0, 0, 0, 0];
  open.set(plan, (ok = streetsOf(plan).ways.map((w) => {
    if (w.kind === "bridge") return true;
    const own = w.kind === "boulevard" || w.kind === "tram" || w.kind === "motorway", x = w.pts.map((q) => q[0]), z = w.pts.map((q) => q[1]);
    const x0 = Math.min(...x) - 3, x1 = Math.max(...x) + 3, z0 = Math.min(...z) - 3, z1 = Math.max(...z) + 3;
    const near = plan.lots.filter((l) => l.form !== "empty" && l.x > x0 && l.x < x1 && l.z > z0 && l.z < z1);
    for (let s = w.a; s <= w.b; s += 0.45) {
      along(w, s, p);
      const [a, c] = p as [number, number, number, number];
      if (plan.hasWater && plan.shore(a, c) < w.width / 2) return false;
      if (!own && plan.groundAt(a, c) !== "asphalt") return false;
      if (near.some((l) => Math.abs(l.x - a) < l.w / 2 + 0.28 && Math.abs(l.z - c) < l.d / 2 + 0.28)) return false;
      if (plan.landmarks.some((l) => Math.abs(l.x - a) < l.w * 0.45 && Math.abs(l.z - c) < l.d * 0.45)) return false;
    }
    return true;
  })));
  return ok;
}
