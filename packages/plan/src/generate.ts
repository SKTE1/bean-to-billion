import { Rand, ellipse, hash2, inside, lineDist, polyArea, polyBox, polyDist, segDist, smooth, toXZ, uv, xz } from "./geom";
import { addHearts } from "./hearts";
import { Outline } from "./outline";
import { addOutskirts } from "./outskirts";
import type {
  Area, Block, Bridge, BuildForm, CityPlan, CitySpec, GroundKind, Lot, Pattern, PlanDistrict, Prop, PropKind, Road, RoadKind,
  SiteId, Vec, ZoneSpec,
} from "./types";
import type { Line } from "./edgetown";

/** How far the city is built beyond the visible map edge, so the border never shows. */
const EDGE = 5;
const WALK = 0.32; // sidewalk between the curb and the façades
const QUAY = 0.75; // free strip along the water

const DEFAULT_MIX: Record<PlanDistrict, Partial<Record<Pattern, number>>> = {
  old_town: { perimeter: 8, plaza: 0.8, plots: 0.9 },
  shopping: { perimeter: 5, mall: 2.2, plaza: 0.7, plots: 1 },
  business: { towers: 6, perimeter: 1.5, plaza: 0.6, plots: 1.2 },
  university: { campus: 3, perimeter: 3, park: 0.6, plots: 1 },
  residential: { garden: 5, rows: 2.5, estate: 1, park: 0.7, plots: 0.9 },
};
const DEFAULT_FLOORS: Record<PlanDistrict, [number, number]> = {
  old_town: [2, 4], shopping: [3, 5], business: [6, 18], university: [2, 5], residential: [1, 3],
};


function gridLines(r: Rand, range: [number, number], street: number, avenue: number, every: number, half: number, shift: number): Line[] {
  // Grow outwards from the middle so the centre never changes when the map gets bigger.
  const out: Line[] = [{ at: shift, w: every ? avenue : street }];
  for (const dir of [1, -1]) {
    let at = shift, n = 0, prev = every ? avenue : street;
    while (Math.abs(at) < half) {
      n += 1;
      const w = every && n % every === 0 ? avenue : street;
      at += dir * (r.range(range[0], range[1]) + prev / 2 + w / 2);
      prev = w;
      out.push({ at, w });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

/** The same lines, further out: with numbers of their own, so that the city keeps its streets when the land around it grows. */
function onward(lines: Line[], r: Rand, range: [number, number], street: number, avenue: number, every: number, half: number, shift: number): Line[] {
  const out = [...lines];
  for (const dir of [1, -1]) {
    const far = dir > 0 ? out.at(-1)! : out[0]!;
    let at = far.at, prev = far.w, n = lines.filter((l) => (l.at - shift) * dir > 0.01).length;
    while (Math.abs(at) < half) { n += 1; const w = every && n % every === 0 ? avenue : street; at += dir * (r.range(range[0], range[1]) + prev / 2 + w / 2); prev = w; if (dir > 0) out.push({ at, w }); else out.unshift({ at, w }); }
  }
  return out;
}

/** Outline of all street blocks whose middle lies in `poly`, streets between them included, with rounded corners. */
function fitBlocks(poly: Vec[], xs: Line[], zs: Line[]): Vec[] {
  const has = new Set<string>();
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++)
    if (inside((xs[i]!.at + xs[i + 1]!.at) / 2, (zs[j]!.at + zs[j + 1]!.at) / 2, poly)) has.add(`${i},${j}`);
  // Border edges run clockwise; `in` tells on which side of its street line the park lies.
  const next = new Map<string, { to: [number, number]; vertical: boolean; in: 1 | -1 }>();
  for (const k of has) {
    const [i, j] = k.split(",").map(Number) as [number, number];
    if (!has.has(`${i},${j - 1}`)) next.set(`${i},${j}`, { to: [i + 1, j], vertical: false, in: 1 });
    if (!has.has(`${i + 1},${j}`)) next.set(`${i + 1},${j}`, { to: [i + 1, j + 1], vertical: true, in: -1 });
    if (!has.has(`${i},${j + 1}`)) next.set(`${i + 1},${j + 1}`, { to: [i, j + 1], vertical: false, in: -1 });
    if (!has.has(`${i - 1},${j}`)) next.set(`${i},${j + 1}`, { to: [i, j], vertical: true, in: 1 });
  }
  let best: Vec[] = [];
  while (next.size) {
    const loop: Vec[] = [];
    let at = next.keys().next().value!, before: { vertical: boolean; in: 1 | -1 } | undefined;
    const first = at;
    const corner = (key: string, a: { vertical: boolean; in: 1 | -1 }, b: { vertical: boolean; in: 1 | -1 }) => {
      if (a.vertical === b.vertical) return;
      const [i, j] = key.split(",").map(Number) as [number, number], v = a.vertical ? a : b, h = a.vertical ? b : a;
      loop.push([xs[i]!.at + (v.in * xs[i]!.w) / 2, zs[j]!.at + (h.in * zs[j]!.w) / 2]);
    };
    let start: { vertical: boolean; in: 1 | -1 } | undefined;
    for (let e = next.get(at); e; e = next.get(at)) {
      next.delete(at);
      if (before) corner(at, before, e); else start = e;
      before = e; at = `${e.to[0]},${e.to[1]}`;
    }
    if (at === first && before && start) corner(at, before, start);
    if (Math.abs(polyArea(loop)) > Math.abs(polyArea(best))) best = loop;
  }
  const R = 1.1;
  return best.flatMap((p, i) => {
    const a = best[(i + best.length - 1) % best.length]!, b = best[(i + 1) % best.length]!;
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const s: Vec = [p[0] + ((a[0] - p[0]) / la) * R, p[1] + ((a[1] - p[1]) / la) * R], e: Vec = [p[0] + ((b[0] - p[0]) / lb) * R, p[1] + ((b[1] - p[1]) / lb) * R];
    return [0, 0.25, 0.5, 0.75, 1].map((t): Vec => { const q = (k: 0 | 1) => s[k] * (1 - t) ** 2 + p[k] * 2 * t * (1 - t) + e[k] * t * t; return [q(0), q(1)]; });
  });
}

export function generate(spec: CitySpec): CityPlan {
  const r = new Rand(spec.seed);
  const { w: W, h: H } = spec;
  const half = (W + H) * Math.SQRT1_2 * 0.5 + EDGE;
  const inMap = (x: number, z: number, m = EDGE) => { const [u, v] = uv(x, z); return Math.abs(u) <= W / 2 + m && Math.abs(v) <= H / 2 + m; };

  // ── Water ──
  type Shape = (x: number, z: number) => number;
  const shapes: Shape[] = [];
  const outline = (poly: readonly Vec[], sm?: boolean) => (sm ? smooth(poly, true) : [...poly]).map(toXZ);
  for (const s of spec.water ?? []) {
    if (s.kind === "river") {
      const widths = Array.isArray(s.width) ? s.width : s.pts.map(() => s.width as number);
      const pts = smooth(s.pts, false, 10).map(toXZ);
      const n = pts.length - 1, m = widths.length - 1;
      const wAt = (i: number) => { const t = (i / n) * m, k = Math.min(m - 1, Math.floor(t)); return m > 0 ? widths[k]! + (widths[k + 1]! - widths[k]!) * (t - k) : widths[0]!; };
      const ws = pts.map((_, i) => wAt(i) / 2);
      const line = new Outline(pts, false, ws);
      shapes.push((x, z) => line.dist(x, z));
    } else {
      const edge = new Outline(s.kind === "sea" ? outline(s.poly, s.smooth ?? true) : ellipse(s.at, s.rx, s.ry, s.turn ?? 0).map(toXZ), true);
      shapes.push((x, z) => edge.signed(x, z));
    }
  }
  const islands = (spec.islands ?? []).map((i) => { const poly = outline(i.poly, i.smooth ?? true); return { ...i, poly, box: polyBox(poly), edge: new Outline(poly, true) }; });
  const exactShore = (x: number, z: number): number => {
    let d = Infinity;
    for (const f of shapes) d = Math.min(d, f(x, z));
    for (const i of islands) {
      // An island further away than the water is wide here cannot change the answer.
      const b = i.box, bx = Math.max(b.x0 - x, x - b.x1, 0), bz = Math.max(b.z0 - z, z - b.z1, 0);
      if (bx + bz > 0 && -Math.hypot(bx, bz) <= d) continue;
      d = Math.max(d, -i.edge.signed(x, z));
    }
    return d === Infinity ? 99 : d;
  };
  // Far from the water a rough distance will do: it cannot change faster than you walk.
  const FAR = 8, STEP = 4, coarse = new Map<number, number>();
  const shore = (x: number, z: number): number => {
    const gx = Math.round(x / STEP), gz = Math.round(z / STEP), k = gx * 4096 + gz;
    let d = coarse.get(k);
    if (d === undefined) coarse.set(k, (d = exactShore(gx * STEP, gz * STEP)));
    return Math.abs(d) - Math.abs(x - gx * STEP) - Math.abs(z - gz * STEP) > FAR ? d : exactShore(x, z);
  };
  const hasWater = shapes.length > 0;

  // ── Street grid ──
  const g = spec.grid;
  const av = g.avenue ?? g.street * 1.7, every = g.avenueEvery ?? 0;
  const xs = gridLines(r, g.x, g.street, av, every, half, g.offset?.[0] ?? 0);
  const zs = gridLines(r, g.z, g.street, av, g.crossEvery ?? every, half, g.offset?.[1] ?? 0);
  const nearest = (ls: Line[], at: number) => ls.reduce((a, b) => (Math.abs(b.at - at) < Math.abs(a.at - at) ? b : a));

  // ── Parks, squares, monuments: land that is not built ──
  const areas: Area[] = [];
  const keepOut: { poly: Vec[]; m: number; box: ReturnType<typeof polyBox> }[] = [];
  const keep = (poly: Vec[], m: number) => keepOut.push({ poly, m, box: polyBox(poly) });
  /** Is the point inside, or closer than `m` to, a kept-free area? */
  const hits = (k: (typeof keepOut)[number], x: number, z: number, m: number) =>
    x > k.box.x0 - m && x < k.box.x1 + m && z > k.box.z0 - m && z < k.box.z1 + m && polyDist(x, z, k.poly) < m;
  const parkPlans: { poly: Vec[]; trees: number; species: PropKind[]; paths: Vec[][]; pond?: Vec[] }[] = [];
  const paths: Road[] = [];
  const props: Prop[] = [];
  const prop = (kind: PropKind, x: number, z: number, rot = 0, s = 1) => props.push({ kind, x, z, rot, s, seed: hash2(Math.round(x * 97), Math.round(z * 89)) });

  for (const i of islands) if (!i.build) { areas.push({ poly: i.poly, ground: i.ground ?? "grass", lift: 0.05 }); keep(i.poly, 0.2); }
  for (const p of spec.parks ?? []) {
    let poly: Vec[];
    if (p.poly) { poly = outline(p.poly, p.smooth ?? true); if (p.fit) poly = fitBlocks(poly, xs, zs); }
    else {
      const [cx, cz] = toXZ(p.at!), w = p.w!, d = p.d!;
      let x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
      if (p.snap ?? true) {
        const a = nearest(xs, x0), b = nearest(xs, x1), c = nearest(zs, z0), e = nearest(zs, z1);
        x0 = a.at + a.w / 2; x1 = b.at - b.w / 2; z0 = c.at + c.w / 2; z1 = e.at - e.w / 2;
      }
      poly = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    }
    areas.push({ poly, ground: p.ground ?? "grass", lift: 0.08, name: p.name });
    keep(poly, 0.15);
    let pond: Vec[] | undefined;
    if (p.pond) { pond = ellipse(p.pond.at, p.pond.rx, p.pond.ry, p.pond.turn ?? 0).map(toXZ); const q = pond; shapes.push((x, z) => polyDist(x, z, q)); }
    const ways = (p.paths ?? []).map((l) => smooth(l, false).map(toXZ) as Vec[]);
    for (const l of ways) paths.push({ pts: l, width: 0.55, kind: "path" });
    parkPlans.push({ poly, trees: p.trees ?? 34, species: p.species ?? ["tree", "tree2"], paths: ways, pond });
    for (const e of p.extras ?? []) { const [x, z] = toXZ(e.at); prop(e.kind, x, z, e.rot ?? 0, e.s ?? 1); }
  }
  for (const a of spec.areas ?? []) {
    const poly = outline(a.poly, a.smooth);
    areas.push({ poly, ground: a.ground, lift: a.lift ?? 0.05, name: a.name });
    if (a.clear ?? true) keep(poly, 0.1);
  }
  const landmarks = spec.landmarks.map((l) => {
    const [x, z] = toXZ(l.at), rot = l.rot ?? 0, m = l.margin ?? 1;
    const c = Math.cos(rot), s = Math.sin(rot);
    const box = (e: number): Vec[] => ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => {
      const px = a * (l.w / 2 + e), pz = b * (l.d / 2 + e);
      return [x + px * c + pz * s, z - px * s + pz * c] as Vec;
    });
    if (!l.onWater) { areas.push({ poly: box(m), ground: l.ground ?? "plaza", lift: 0.1 }); }
    keep(box(m), 0.25);
    return { id: l.id, x, z, rot, w: l.w, d: l.d };
  });
  const boulevards: Road[] = (spec.boulevards ?? []).map((b) => ({ pts: (b.smooth ?? true ? smooth(b.pts, false) : [...b.pts]).map(toXZ), width: b.width ?? 1.9, kind: b.kind ?? "boulevard" }));

  const bridges: Bridge[] = (spec.bridges ?? []).map((b) => {
    let a = toXZ(b.a), e = toXZ(b.b);
    if (b.snap) {
      // Line the bridge up with the street it continues.
      if (Math.abs(a[0] - e[0]) < Math.abs(a[1] - e[1])) { const l = nearest(xs, (a[0] + e[0]) / 2).at; a = [l, a[1]]; e = [l, e[1]]; }
      else { const l = nearest(zs, (a[1] + e[1]) / 2).at; a = [a[0], l]; e = [e[0], l]; }
    }
    return { a, b: e, width: b.width ?? 1.5, style: b.style ?? "stone", name: b.name };
  });

  const blockedAt = (x: number, z: number, m = 0): boolean => {
    if (shore(x, z) < m + 0.1) return true;
    return keepOut.some((k) => hits(k, x, z, m + k.m));
  };

  // ── Streets: grid lines cut where water, parks or monuments are ──
  const roads: Road[] = [];
  const addLine = (axis: "x" | "z", l: Line) => {
    const kind: RoadKind = l.w > g.street * 1.3 ? "avenue" : "street";
    let from: number | null = null;
    for (let t = -half; t <= half + 0.01; t += 0.5) {
      const x = axis === "x" ? l.at : t, z = axis === "x" ? t : l.at;
      const ok = t < half && inMap(x, z) && !blockedAt(x, z, -0.05);
      if (ok && from === null) from = t;
      if (!ok && from !== null) {
        if (t - from > 2) roads.push({ pts: axis === "x" ? [[l.at, from], [l.at, t - 0.5]] : [[from, l.at], [t - 0.5, l.at]], width: l.w, kind });
        from = null;
      }
    }
  };
  for (const l of xs) addLine("x", l);
  for (const l of zs) addLine("z", l);

  // ── Zones ──
  const zones = spec.zones.map((z) => ({ ...z, p: toXZ(z.at) }));
  const zoneAt = (x: number, z: number): (ZoneSpec & { p: [number, number] }) & { t: number } => {
    let best = zones[0]!, bd = Infinity;
    for (const q of zones) { const d = Math.hypot(x - q.p[0], z - q.p[1]) / q.r; if (d < bd) { bd = d; best = q; } }
    return { ...best, t: Math.max(0, 1 - bd) };
  };

  // ── Blocks and lots ──
  const blocks: Block[] = [];
  const lots: Lot[] = [];
  /** Houses of the last blocks that stand beyond the old edge of the map: only something to look at. */
  const beyond: Lot[] = [];
  let bi = 0;
  // Every district keeps a few blocks with big plots free for land, hotels and own buildings.
  const forced = new Map<string, Pattern>();
  for (const k of ["old_town", "business", "university", "residential", "shopping"] as const) {
    const cand: { key: string; s: number }[] = [];
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) {
      const cx = (xs[i]!.at + xs[i + 1]!.at) / 2, cz = (zs[j]!.at + zs[j + 1]!.at) / 2;
      const q = zoneAt(cx, cz);
      if (q.district !== k || !inMap(cx, cz, -5) || shore(cx, cz) < 4 || keepOut.some((o) => hits(o, cx, cz, 3))) continue;
      if (boulevards.some((b) => lineDist(cx, cz, b.pts) < 3.5)) continue;
      cand.push({ key: `${i},${j}`, s: Math.abs(q.t - 0.55) + hash2(i * 7 + 3, j * 11 + 5) * 0.35 });
    }
    cand.sort((a, b) => a.s - b.s).slice(0, 6).forEach((c) => forced.set(c.key, "plots"));
  }
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) {
    const a = xs[i]!, b = xs[i + 1]!, c = zs[j]!, e = zs[j + 1]!;
    const x0 = a.at + a.w / 2, x1 = b.at - b.w / 2, z0 = c.at + c.w / 2, z1 = e.at - e.w / 2;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    // Every block draws from its own numbers: a change on one side of town leaves the rest alone.
    const br = new Rand(spec.seed * 31 + Math.floor(hash2(i - 200 + Math.round(a.at), j - 300 + Math.round(c.at)) * 1e9));
    if (!inMap(cx, cz, Math.max(w, d) / 2 + EDGE)) continue;
    const corners: Vec[] = [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [cx, cz]];
    if (corners.every(([x, z]) => shore(x, z) < 0)) continue;
    if (keepOut.some((k) => corners.every(([x, z]) => inside(x, z, k.poly)))) continue;
    const zone = zoneAt(cx, cz);
    const drawn = br.weighted(zone.mix ?? DEFAULT_MIX[zone.district]);
    const pattern = forced.get(`${i},${j}`) ?? drawn;
    const fl = zone.floors ?? DEFAULT_FLOORS[zone.district];
    const id = `b${bi++}`;
    const ground: GroundKind = pattern === "garden" || pattern === "campus" || pattern === "park" || pattern === "estate" ? "lawn" : pattern === "plaza" ? "plaza" : "paving";
    blocks.push({ x: cx, z: cz, w, d, ground, district: zone.district, pattern });
    const free = (x: number, z: number, lw: number, ld: number) => {
      for (const [sx, sz] of [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        const px = x + (sx * lw) / 2, pz = z + (sz * ld) / 2;
        if (shore(px, pz) < QUAY) return false;
        for (const k of keepOut) if (hits(k, px, pz, k.m)) return false;
        for (const v of boulevards) if (lineDist(px, pz, v.pts) < v.width / 2 + 0.45) return false;
        for (const v of bridges) if (segDist(px, pz, v.a, v.b).d < v.width / 2 + 0.3) return false;
      }
      return true;
    };
    let li = 0;
    const lot = (x: number, z: number, lw: number, ld: number, face: Lot["face"], form: BuildForm, floors: number, corner = false) => {
      const n = li++;
      if (!free(x, z, lw, ld)) return;
      if (!inMap(x, z)) {
        const m = Math.min(lw, ld), seed = hash2(Math.round(x * 31), Math.round(z * 37));
        beyond.push({ id: `${id}.${n}`, x, z, w: lw, d: ld, face, district: zone.district, form, floors: Math.max(1, Math.round(floors)), size: m >= 2.2 ? "l" : m >= 1.65 ? "m" : "s", seed, corner, prime: 0, play: false, edge: true });
        return;
      }
      const avenue = (face === 0 && e.w > g.street * 1.3) || (face === 1 && b.w > g.street * 1.3);
      const m = Math.min(lw, ld);
      lots.push({
        id: `${id}.${n}`, x, z, w: lw, d: ld, face, district: zone.district, form, floors: Math.max(1, Math.round(floors)),
        size: m >= 2.2 ? "l" : m >= 1.65 ? "m" : "s", seed: br.next(), corner,
        prime: Math.min(1, zone.t * 0.7 + (avenue ? 0.2 : 0) + (corner ? 0.1 : 0)), play: face <= 1 && m >= 1.1,
      });
    };
    const floorsHere = (bias = 0) => { const t = Math.max(0, Math.min(1, zone.t * 1.15 + bias)); return fl[0] + (fl[1] - fl[0]) * t * t + br.range(-0.6, 0.9); };
    const X0 = x0 + WALK, X1 = x1 - WALK, Z0 = z0 + WALK, Z1 = z1 - WALK, IW = X1 - X0, ID = Z1 - Z0;
    /** Cut a length into plots of about `lo`..`hi`. */
    const cut = (len: number, lo: number, hi: number): number[] => {
      const n = Math.max(1, Math.round(len / br.range(lo, hi)));
      const parts = Array.from({ length: n }, () => br.range(0.85, 1.15)), t = parts.reduce((p, q) => p + q, 0);
      return parts.map((p) => (p / t) * len);
    };
    /** Terraced houses along the four sides, a court in the middle. */
    const perimeter = (form: BuildForm, depth: number, lo: number, hi: number) => {
      const dz = Math.min(depth, ID / 2 - 0.15), dx = Math.min(depth, IW / 2 - 0.15);
      const run = (len: number, f: (at: number, w: number, first: boolean, last: boolean) => void) => { let at = 0; const cs = cut(len, lo, hi); cs.forEach((cw, k) => { f(at + cw / 2, cw, k === 0, k === cs.length - 1); at += cw; }); };
      run(IW, (at, cw, p, q) => lot(X0 + at, Z1 - dz / 2, cw - 0.03, dz, 0, form, floorsHere(), p || q));
      run(IW, (at, cw, p, q) => lot(X0 + at, Z0 + dz / 2, cw - 0.03, dz, 2, form, floorsHere(), p || q));
      if (ID - 2 * dz > 1.1) {
        run(ID - 2 * dz, (at, cw) => lot(X1 - dx / 2, Z0 + dz + at, dx, cw - 0.03, 1, form, floorsHere()));
        run(ID - 2 * dz, (at, cw) => lot(X0 + dx / 2, Z0 + dz + at, dx, cw - 0.03, 3, form, floorsHere()));
        // Trees in the court.
        const ix0 = X0 + dx + 0.4, ix1 = X1 - dx - 0.4, iz0 = Z0 + dz + 0.4, iz1 = Z1 - dz - 0.4;
        if (ix1 > ix0 && iz1 > iz0) for (let k = 0; k < Math.min(6, (ix1 - ix0) * (iz1 - iz0) * 0.8); k++) { const tx = br.range(ix0, ix1), tz = br.range(iz0, iz1); if (free(tx, tz, 0.3, 0.3)) prop("tree", tx, tz, 0, br.range(0.55, 0.8)); }
      }
    };
    const split = (lo: number, hi: number, gap: number, f: (x: number, z: number, w: number, d: number, front: boolean) => void) => {
      const cw = cut(IW, lo, hi), cd = cut(ID, lo, hi);
      let px = X0;
      for (const [m, aw] of cw.entries()) { let pz = Z0; for (const [n, ad] of cd.entries()) { f(px + aw / 2, pz + ad / 2, aw - gap, ad - gap, n === cd.length - 1); pz += ad; } px += aw; void m; }
    };
    switch (pattern) {
      case "perimeter": perimeter("row", br.range(1.5, 1.9), 1.25, 1.8); break;
      case "rows": perimeter("block", br.range(1.6, 2), 1.9, 2.8); break;
      case "towers": split(3, 4.4, 0.5, (x, z, lw, ld, f) => lot(x, z, lw, ld, f ? 0 : 1, br.chance(0.72) ? "tower" : "block", floorsHere(br.range(-0.25, 0.2)))); break;
      case "mall": split(3, 4.6, 0.25, (x, z, lw, ld, f) => lot(x, z, lw, ld, f ? 0 : 1, "hall", br.range(1.6, 3.4))); break;
      case "plots": split(2.9, 3.8, 0.3, (x, z, lw, ld, f) => lot(x, z, lw, ld, f ? 0 : 1, br.chance(0.5) ? "block" : "hall", floorsHere(-0.2))); break;
      case "garden": split(2.1, 2.9, 0.15, (x, z, lw, ld, f) => {
        const hw = Math.min(lw - 0.7, br.range(1.15, 1.55)), hd = Math.min(ld - 0.7, br.range(1.1, 1.45));
        const ox = br.range(-0.12, 0.12), oz = f ? 0.15 : br.range(-0.1, 0.1);
        lot(x + ox, z + oz, hw, hd, f ? 0 : 1, "villa", br.range(1, Math.max(1.4, fl[1])));
        for (let k = 0; k < 2; k++) { const tx = x + (br.chance(0.5) ? 1 : -1) * (lw / 2 - 0.2), tz = z + br.range(-0.45, 0.45) * ld; if (free(tx, tz, 0.3, 0.3)) prop(br.chance(0.6) ? "tree" : "bush", tx, tz, 0, br.range(0.5, 0.9)); }
      }); break;
      case "estate": split(3.2, 5, 1.1, (x, z, lw, ld, f) => {
        const slim = Math.min(lw, ld, 1.7);
        lot(x, z, lw >= ld ? lw : slim, lw >= ld ? slim : ld, f ? 0 : 1, "block", floorsHere(0.25) + 1);
        const tx = x + lw / 2 + 0.35, tz = z + ld / 2 + 0.2; if (free(tx, tz, 0.3, 0.3)) prop("tree2", tx, tz, 0, br.range(0.7, 1));
      }); break;
      case "campus": {
        const n = br.int(1, 2), dd = Math.min(2.2, ID * 0.4);
        lot(cx, Z0 + dd / 2 + 0.2, IW * 0.82, dd, 0, "campus", br.range(2, Math.max(2.5, fl[1])));
        if (n > 1 && ID > 5) lot(X1 - 1.1, cz + 0.6, 1.7, ID - dd - 1.6, 1, "campus", br.range(2, 3.4));
        for (let k = 0; k < 7; k++) { const tx = br.range(X0 + 0.2, X1 - 0.2), tz = br.range(cz, Z1 - 0.2); if (free(tx, tz, 0.3, 0.3) && !lots.some((q) => Math.abs(q.x - tx) < q.w / 2 + 0.35 && Math.abs(q.z - tz) < q.d / 2 + 0.35)) prop(br.pick(["tree", "tree2", "bush"] as const), tx, tz, 0, br.range(0.6, 1)); }
        break;
      }
      case "plaza": {
        if (free(cx, cz, 0.6, 0.6)) prop(br.chance(0.55) ? "fountain" : "statue", cx, cz, 0, 1);
        for (let k = 0; k < 10; k++) { const s = k / 10 * Math.PI * 2, tx = cx + Math.cos(s) * IW * 0.42, tz = cz + Math.sin(s) * ID * 0.42; if (free(tx, tz, 0.3, 0.3)) prop(k % 5 === 4 ? "umbrella" : "tree", tx, tz, 0, 0.75); }
        for (let k = 0; k < 3; k++) { const tx = br.range(X0 + 0.6, X1 - 0.6), tz = br.range(Z0 + 0.6, Z1 - 0.6); if (free(tx, tz, 0.4, 0.4) && Math.hypot(tx - cx, tz - cz) > 1) prop(br.pick(["bench", "kiosk", "umbrella"] as const), tx, tz, br.range(0, 6), 1); }
        break;
      }
      case "park": {
        areas.push({ poly: [[x0 + 0.1, z0 + 0.1], [x1 - 0.1, z0 + 0.1], [x1 - 0.1, z1 - 0.1], [x0 + 0.1, z1 - 0.1]], ground: "grass", lift: 0.09 });
        for (let k = 0; k < w * d * 0.34; k++) { const tx = br.range(X0, X1), tz = br.range(Z0, Z1); if (free(tx, tz, 0.3, 0.3) && Math.abs(tx - tz - (cx - cz)) > 0.55) prop(br.pick(["tree", "tree2", "tree", "bush"] as const), tx, tz, 0, br.range(0.7, 1.1)); }
        paths.push({ pts: [[x0 + 0.2, cz - (cx - x0) + 0.2], [x1 - 0.2, cz + (x1 - cx) - 0.2]].map(([x, z]) => [x!, Math.max(z0 + 0.2, Math.min(z1 - 0.2, z!))] as Vec), width: 0.5, kind: "path" });
        break;
      }
    }
  }

  // ── Trees in the parks ──
  for (const p of parkPlans) {
    const box = polyBox(p.poly), pr = new Rand(Math.round((box.x0 * 13 + box.z1 * 7) * 100));
    const n = Math.round((polyArea(p.poly) / 100) * p.trees);
    for (let k = 0; k < n; k++) {
      const x = pr.range(box.x0, box.x1), z = pr.range(box.z0, box.z1);
      if (!inMap(x, z) || polyDist(x, z, p.poly) > -0.45 || shore(x, z) < 0.45) continue;
      if (p.paths.some((l) => lineDist(x, z, l) < 0.55)) continue;
      if (keepOut.some((q) => q.poly !== p.poly && hits(q, x, z, 0.3)) || boulevards.some((b) => lineDist(x, z, b.pts) < b.width / 2 + 0.4)) continue;
      // Leave open lawns: trees grow in groups.
      if (hash2(Math.round(x / 3.1), Math.round(z / 3.1)) < 0.34) continue;
      prop(pr.pick(p.species), x, z, 0, pr.range(0.75, 1.25));
    }
  }
  // ── Trees and lamps along avenues ──
  const lineUp = (pts: readonly Vec[], off: number, step: number, f: (x: number, z: number, k: number) => void) => {
    let k = 0, carry = step / 2;
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1]!, [bx, bz] = pts[i]!, l = Math.hypot(bx - ax, bz - az);
      if (l < 1e-6) continue;
      const nx = -(bz - az) / l, nz = (bx - ax) / l;
      for (; carry < l; carry += step) { const t = carry / l; f(ax + (bx - ax) * t + nx * off, az + (bz - az) * t + nz * off, k++); }
      carry -= l;
    }
  };
  const crosses = (x: number, z: number, own: number, axis: "x" | "z") => (axis === "x" ? zs : xs).some((l) => Math.abs((axis === "x" ? z : x) - l.at) < l.w / 2 + 0.25) && own >= 0;
  const tree = spec.streetTree ?? "tree";
  for (const rd of roads) {
    const axis = rd.pts[0]![0] === rd.pts[1]![0] ? "x" : "z";
    for (const side of [1, -1]) {
      if (rd.kind === "avenue") lineUp(rd.pts, side * (rd.width / 2 + 0.16), 1.5, (x, z) => { if (!crosses(x, z, 0, axis) && !blockedAt(x, z, 0.05)) prop(tree, x, z, 0, 0.62); });
      lineUp(rd.pts, side * (rd.width / 2 + 0.1), 4.2, (x, z, k) => { if ((k + (side > 0 ? 0 : 1)) % 2 === 0 && !crosses(x, z, 0, axis) && !blockedAt(x, z, 0.05)) prop("lamp", x, z, axis === "x" ? (side > 0 ? 0 : Math.PI) : side > 0 ? -Math.PI / 2 : Math.PI / 2, 1); });
    }
  }
  for (const b of boulevards) if (b.kind === "boulevard") for (const side of [1, -1]) lineUp(b.pts, side * (b.width / 2 + 0.2), 1.4, (x, z) => { if (inMap(x, z) && !blockedAt(x, z, 0.1)) prop(tree, x, z, 0, 0.62); });

  // Nothing grows on a street, a house or a boulevard.
  const cell = 4, near = new Map<string, Lot[]>();
  for (const l of lots) { const k = `${Math.floor(l.x / cell)},${Math.floor(l.z / cell)}`; (near.get(k) ?? near.set(k, []).get(k)!).push(l); }
  const lotsNear = (x: number, z: number) => { const o: Lot[] = [], a = Math.floor(x / cell), b = Math.floor(z / cell); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) o.push(...(near.get(`${a + i},${b + j}`) ?? [])); return o; };
  const clean = props.filter((p) => !lotsNear(p.x, p.z).some((l) => Math.abs(l.x - p.x) < l.w / 2 + 0.08 && Math.abs(l.z - p.z) < l.d / 2 + 0.08)
    && !boulevards.some((b) => lineDist(p.x, p.z, b.pts) < b.width / 2 + 0.05));
  for (const p of spec.props ?? []) { const [x, z] = toXZ(p.at); clean.push({ kind: p.kind, x, z, rot: p.rot ?? 0, s: p.s ?? 1, seed: hash2(Math.round(x * 97), Math.round(z * 89)) }); }

  roads.push(...boulevards, ...paths);
  spec.finish?.({ blocks, areas, roads, bridges, lots, props: clean, landmarks, shore, rand: new Rand(spec.seed + 1) });

  // ── Fixed places ──
  const start: Vec = spec.start ? toXZ(spec.start) : zones.find((z) => z.district === "old_town")?.p ?? [0, 0];
  const districts = {} as Record<PlanDistrict, Vec>;
  for (const k of ["old_town", "business", "university", "residential", "shopping"] as const) {
    const of = lots.filter((l) => l.district === k && inMap(l.x, l.z, -4));
    districts[k] = of.length ? [of.reduce((a, l) => a + l.x, 0) / of.length, of.reduce((a, l) => a + l.z, 0) / of.length] : start;
  }
  const PREFER: [SiteId, PlanDistrict[]][] = [
    ["office", ["business"]], ["bank", ["old_town", "business"]], ["exchange", ["business"]], ["hub", ["university"]],
    ["fund", ["business"]], ["law", ["old_town", "business"]], ["dining", ["shopping", "old_town"]], ["property", ["business", "shopping"]],
    ["hotels", ["shopping", "old_town"]], ["ai", ["university", "business"]],
    // Last, so that the others stay where they were. A works building needs no good address.
    ["roastery", ["residential", "university"]],
    ["stores", ["shopping", "residential"]], ["sports", ["residential", "university"]],
  ];
  // They stand in the part of the town a phone shows with the whole city on it, so that all of them are seen at once, and far
  // enough apart (on the screen) for a sign with a name each.
  const sites = {} as Record<SiteId, Lot>, fit = lots.filter((l) => l.play && Math.min(l.w, l.d) >= 1.7 && inMap(l.x, l.z, -5)).map((l) => uv(l.x, l.z));
  // The middle of that part: near where the map opens, with plenty of room for them.
  let u0 = 0, most = -Infinity;
  for (let u = -W / 2 + 19; u <= W / 2 - 19; u += 2) {
    const n = Math.min(40, fit.filter(([a, v]) => Math.abs(a - u) < 13 && v > -H / 2 + 42 && v < H / 2 - 29).length) - Math.abs(u - uv(start[0], start[1])[0]) * 0.8;
    if (n > most) { most = n; u0 = u; }
  }
  /** How far outside that part. */
  const outside = (l: Lot) => { const [u, v] = uv(l.x, l.z); return Math.max(0, Math.abs(u - u0) - 13) + Math.max(0, -H / 2 + 42 - v) + Math.max(0, v - H / 2 + 29); };
  /** A district keeps enough big plots for the game itself. */
  const scarce = (d: PlanDistrict) => lots.filter((l) => l.play && l.size === "l" && l.district === d).length <= 8;
  const crowded = (a: Lot, b: Lot, du: number, dv: number) => { const [u, v] = uv(a.x - b.x, a.z - b.z); return Math.abs(u) < du && Math.abs(v) < dv; };
  const used: Lot[] = [];
  const settle = (id: SiteId, ds: PlanDistrict[]) => {
    let best: Lot | undefined, bs = -Infinity;
    for (const l of lots) {
      if (!l.play || l.site || Math.min(l.w, l.d) < 1.7 || !inMap(l.x, l.z, -5)) continue;
      const at = ds.indexOf(l.district);
      const spread = used.length ? Math.min(...used.map((q) => Math.hypot(q.x - l.x, q.z - l.z))) : 99;
      if (spread < 4.5 || (l.size === "l" && scarce(l.district))) continue;
      const s = (at < 0 ? -4 : 2 - at) - outside(l) * 9 - used.reduce((a, q) => a + (crowded(l, q, 6, 9.5) ? 12 : crowded(l, q, 14, 8) ? 3 : 0), 0) + Math.min(l.w, l.d) * (id === "roastery" ? 0.1 : 0.5) + (l.face === 0 ? 0.4 : 0) - Math.hypot(l.x - start[0], l.z - start[1]) * 0.055 + (id === "roastery" ? -1.5 : 1) * l.prime;
      if (s > bs) { bs = s; best = l; }
    }
    if (best) { best.site = id; best.play = false; sites[id] = best; used.push(best); }
  };
  for (const [id, ds] of PREFER) settle(id, ds);
  // ── Stadiums: one where the city already had one, the others in place of a whole block, a little way out of the middle ──
  const arenas: Lot[] = [], taken: { x: number; z: number; r: number }[] = [...Object.values(sites).map((l) => ({ x: l.x, z: l.z, r: 4.6 })), ...landmarks.map((l) => ({ x: l.x, z: l.z, r: Math.max(l.w, l.d) / 2 + 3.4 }))];
  const arena = (x: number, z: number, w: number, d: number, district: PlanDistrict) => {
    const l: Lot = { id: `arena.${arenas.length}`, x, z, w, d, face: 0, district, form: "empty", floors: 1, size: "l", seed: hash2(Math.round(x * 13), Math.round(z * 17)), prime: 0.3, corner: true, play: false, arena: arenas.length };
    const inside = (p: { x: number; z: number }, m: number) => Math.abs(p.x - x) < w / 2 + m && Math.abs(p.z - z) < d / 2 + m;
    for (let i = lots.length - 1; i >= 0; i--) if (inside(lots[i]!, 0)) lots.splice(i, 1);
    for (let i = clean.length - 1; i >= 0; i--) if (inside(clean[i]!, 0.1)) clean.splice(i, 1);
    lots.push(l); arenas.push(l); taken.push({ x, z, r: 9 });
  };
  const old = clean.findIndex((p) => p.kind === "x_stadium" || p.kind === "x_ballpark");
  if (old >= 0) { const { x, z } = clean[old]!, r = spec.arenaAt ?? 6; arena(x, z, r, r, zoneAt(x, z).district); }
  const inParts = [-0.5, -0.25, 0, 0.25, 0.5];
  /** A district with few places left for the game gives up nothing. */
  const room = (b: Block) => lots.filter((l) => l.play && l.district === b.district).length - lots.filter((l) => l.play && Math.abs(l.x - b.x) < b.w / 2 && Math.abs(l.z - b.z) < b.d / 2).length >= 50;
  const grounds = blocks.filter((b) => b.pattern !== "park" && b.pattern !== "plaza" && b.pattern !== "plots" && inMap(b.x, b.z, -3) && room(b) && inParts.every((i) => inParts.every((j) => {
    const x = b.x + i * b.w, z = b.z + j * b.d;
    return shore(x, z) >= QUAY && !keepOut.some((k) => hits(k, x, z, k.m)) && !boulevards.some((v) => lineDist(x, z, v.pts) < v.width / 2 + 0.3) && !bridges.some((v) => segDist(x, z, v.a, v.b).d < v.width / 2 + 0.3);
  })) && !lots.some((l) => (l.site || (l.size === "l" && l.play && scarce(l.district))) && Math.abs(l.x - b.x) < b.w / 2 && Math.abs(l.z - b.z) < b.d / 2));
  while (arenas.length < (spec.arenas ?? 2)) {
    let best: Block | undefined, bs = -Infinity;
    for (const b of grounds) {
      const gap = Math.min(...taken.map((q) => Math.hypot(q.x - b.x, q.z - b.z) - q.r));
      if (gap < 0) continue;
      // Not behind tall houses: the viewer looks from the front.
      const [u, v] = uv(b.x, b.z), tall = Math.max(0, ...lots.filter((l) => { const [a, e] = uv(l.x, l.z); return Math.abs(a - u) < 4 && e > v + 1 && e < v + 9; }).map((l) => l.floors - 7 - (uv(l.x, l.z)[1] - v)), ...landmarks.filter((l) => { const [a, e] = uv(l.x, l.z); return Math.abs(a - u) < l.w / 2 + 3 && e > v + 1 && e < v + 14; }).map(() => 9), ...clean.filter((p) => { const [a, e] = uv(p.x, p.z); return p.kind.startsWith("x_") && Math.abs(a - u) < 3.4 && e > v + 1 && e < v + 16; }).map(() => 8)), away = Math.max(0, Math.abs(u - u0) - 17) + Math.max(0, -H / 2 + 34 - v) + Math.max(0, v - H / 2 + 24), s = Math.min(b.w, b.d, 6.5) * 3 - away * 1.2 - zoneAt(b.x, b.z).t * 3 + Math.min(gap, 6) * 0.3 - tall * 1.2;
      if (s > bs) { bs = s; best = b; }
    }
    if (!best) break;
    best.ground = "plaza"; best.pattern = "plaza"; arena(best.x, best.z, best.w - 0.3, best.d - 0.3, best.district);
  }
  // Every quarter without a face of its own gets one. Not in the big parks, the gardens and on the beach: those are something already.
  const grand = areas.filter((a) => Math.abs(polyArea(a.poly)) > 90);
  const hearts = addHearts({
    seed: spec.seed, blocks, lots, props: clean, landmarks, scarce, seen: [...landmarks, ...Object.values(sites), ...arenas], inside: (x, z) => inMap(x, z, -4) && shore(x, z) > 1.5,
    free: (x, z, w, d) => [-0.5, 0, 0.5].every((i) => [-0.5, 0, 0.5].every((j) => { const a = x + i * w, b = z + j * d; return shore(a, b) > 1 && !keepOut.some((k) => hits(k, a, b, 0.3)) && !grand.some((k) => inside(a, b, k.poly)) && !boulevards.some((v) => lineDist(a, b, v.pts) < v.width / 2 + 0.3) && !bridges.some((v) => segDist(a, b, v.a, v.b).d < v.width / 2 + 0.4); })),
  });
  // Everything stands. Outside the city comes the land with the airport.
  const boatLanes: Vec[][] = (spec.boatLanes ?? []).map((l) => smooth(l, false).map(toXZ));
  const more = new Rand(spec.seed * 17 + 3), wide = half + 48;
  const outer = addOutskirts({
    city: spec.city, seed: spec.seed, w: W, h: H, edge: EDGE - 0.4, blocks, areas, roads, bridges, lots, props: clean, boatLanes, shore, beyond, street: g.street, tree, zoneAt, landmarks,
    xs: onward(xs, more, g.x, g.street, av, every, wide, g.offset?.[0] ?? 0), zs: onward(zs, more, g.z, g.street, av, g.crossEvery ?? every, wide, g.offset?.[1] ?? 0),
    known: (x, z, w, d) => inMap(x, z, Math.max(w, d) / 2 + EDGE),
  });
  sites.air = outer.air; sites.airport = outer.airport; sites.energy = outer.energy; sites.mega = outer.mega; sites.industry = outer.industry; if (outer.isle) sites.isle = outer.isle;
  // The outer quarter is a place to live too: it has a heart or more of its own.
  const { roam } = outer, solid = roads.filter((q) => q.kind === "boulevard" || q.kind === "motorway" || q.kind === "promenade");
  hearts.push(...addHearts({
    seed: spec.seed + 5, blocks, lots, props: clean, landmarks, scarce: () => false, first: lots.filter((l) => l.id.startsWith("heart.")).length, most: 4, seen: [...landmarks, ...arenas, ...hearts],
    inside: (x, z) => { const [u, v] = uv(x, z); return !inMap(x, z) && Math.abs(v - roam.v) < roam.h / 2 - 5 && v * roam.v > 0 && Math.abs(u) < W / 2 - 6 && outer.shore(x, z) > 1.5; },
    free: (x, z, w, d) => [-0.5, 0, 0.5].every((i) => [-0.5, 0, 0.5].every((j) => { const a = x + i * w, b = z + j * d; return outer.shore(a, b) > 1 && !solid.some((v) => lineDist(a, b, v.pts) < v.width / 2 + 0.3) && !bridges.some((v) => segDist(a, b, v.a, v.b).d < v.width / 2 + 0.4); })),
  }));
  const ground = [...areas].sort((a, b) => a.lift - b.lift);
  return {
    city: spec.city, w: W, h: H, start, blocks, areas: ground, roads, bridges, lots, props: clean, landmarks, sites, arenas, districts, hearts,
    boatLanes, shore: outer.shore, bounds: outer.bounds, roam: outer.roam, soft: outer.soft, hasWater,
    groundAt: (x, z) => {
      if (outer.shore(x, z) < 0) return "water";
      for (let i = ground.length - 1; i >= 0; i--) if (inside(x, z, ground[i]!.poly)) return ground[i]!.ground;
      for (const b of blocks) if (Math.abs(b.x - x) < b.w / 2 && Math.abs(b.z - z) < b.d / 2) return b.ground;
      return "asphalt";
    },
  };
}

export { xz };
