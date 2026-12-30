import { describe, expect, it } from "vitest";
import { AIRFIELDS, ENERGY_FIELD, INDUSTRY_FIELD, ISLE, MEGA_FIELD, SPECS, STRIP_WIDTH, generate, inside, isHeart, lineDist, onMap, planFor, uv, type PlanCity, type PlanDistrict, type SiteId } from "../src";

const CITIES = Object.keys(SPECS) as PlanCity[];
const DISTRICTS: PlanDistrict[] = ["old_town", "business", "university", "residential", "shopping"];
const SITES: SiteId[] = ["office", "bank", "exchange", "hub", "fund", "law", "dining", "property", "hotels", "ai", "roastery", "stores", "sports"];

describe.each(CITIES)("city plan of %s", (city) => {
  const p = planFor(city);
  it("is the same every time", () => {
    const q = generate(SPECS[city]);
    expect(q.lots.map((l) => [l.id, l.x, l.z, l.floors])).toEqual(p.lots.map((l) => [l.id, l.x, l.z, l.floors]));
  });
  it("has unique lots with room for the game in every district", () => {
    expect(new Set(p.lots.map((l) => l.id)).size).toBe(p.lots.length);
    for (const d of DISTRICTS) {
      const own = p.lots.filter((l) => l.district === d && l.play);
      expect(own.length, `${d}: playable lots`).toBeGreaterThanOrEqual(44);
      expect(own.filter((l) => l.size === "l").length, `${d}: big plots`).toBeGreaterThanOrEqual(8);
    }
  });
  it("has no bridge that ends in the water", () => {
    const short = p.bridges.flatMap((b) => [b.a, b.b].filter(([x, z]) => p.shore(x, z) < -0.05 && Math.abs(uv(x, z)[0]) < p.w / 2 && Math.abs(uv(x, z)[1]) < p.h / 2).map(([x, z]) => `${b.name ?? b.style} ends at ${x.toFixed(1)}, ${z.toFixed(1)}: ${p.shore(x, z).toFixed(2)}`));
    expect(short).toEqual([]);
  });
  it("has all company and institution sites, on the map and apart", () => {
    for (const s of SITES) {
      const l = p.sites[s]!;
      expect(l, s).toBeTruthy();
      const [u, v] = uv(l.x, l.z);
      expect(Math.abs(u), s).toBeLessThan(p.w / 2 - 3);
      expect(Math.abs(v), s).toBeLessThan(p.h / 2 - 3);
    }
  });
  it("has its airport outside the city: on dry land, beyond the last street, with nothing on it", () => {
    const a = p.sites.airport!, air = p.sites.air!, b = p.bounds, f = AIRFIELDS[city], [u, v] = uv(a.x, a.z);
    expect([a.w, a.d]).toEqual([f.w, f.d]);
    expect(Math.abs(v)).toBeGreaterThan(p.h / 2 + 4); expect(Math.abs(v - b.v)).toBeLessThan(b.h / 2); expect(Math.abs(u) + a.w / 2).toBeLessThan(b.w / 2 + 4);
    for (const x of [-0.5, 0, 0.5]) for (const z of [-0.5, 0, 0.5]) expect(p.shore(a.x + x * a.w, a.z + z * a.d), "dry land").toBeGreaterThan(0.3);
    expect(p.lots.filter((l) => !l.site?.startsWith("air") && Math.abs(l.x - a.x) < (a.w + l.w) / 2 && Math.abs(l.z - a.z) < (a.d + l.d) / 2).map((l) => l.id)).toEqual([]);
    expect(Math.abs(air.x - a.x) + air.w / 2).toBeLessThan(a.w / 2); expect(Math.abs(air.z - a.z) + air.d / 2).toBeLessThan(a.d / 2);
    for (const h of f.halls) { expect(Math.abs(h.x) + h.w / 2, "hall").toBeLessThanOrEqual(f.w / 2); expect(Math.abs(h.z) + h.d / 2, "hall").toBeLessThanOrEqual(f.d / 2); }
    for (const s of f.strips) { const [w, d] = s.side ? [STRIP_WIDTH, s.length] : [s.length, STRIP_WIDTH]; expect(Math.abs(s.x) + w / 2, "runway").toBeLessThanOrEqual(f.w / 2 + 0.3); expect(Math.abs(s.z) + d / 2, "runway").toBeLessThanOrEqual(f.d / 2 + 0.3); }
    expect(f.start.halls).toBeLessThanOrEqual(f.halls.length); expect(f.start.strips).toBeLessThanOrEqual(f.strips.length);
  });
  it("has room for power outside the city, next to nothing else", () => {
    const e = p.sites.energy!, a = p.sites.airport!, b = p.bounds, [u, v] = uv(e.x, e.z);
    expect([e.w, e.d]).toEqual([ENERGY_FIELD.w, ENERGY_FIELD.d]); expect(Math.abs(v)).toBeGreaterThan(p.h / 2 + 4); expect(Math.abs(v - b.v)).toBeLessThan(b.h / 2); expect(Math.abs(u) + 8).toBeLessThan(b.w / 2);
    for (const x of [-0.5, 0, 0.5]) for (const z of [-0.5, 0, 0.5]) expect(p.shore(e.x + x * e.w, e.z + z * e.d), "dry land").toBeGreaterThan(0.2);
    expect(Math.abs(e.x - a.x) > (e.w + a.w) / 2 + 1 || Math.abs(e.z - a.z) > (e.d + a.d) / 2 + 1).toBe(true);
    const on = (q: { x: number; z: number }) => Math.abs(q.x - e.x) < e.w / 2 && Math.abs(q.z - e.z) < e.d / 2;
    expect(p.lots.filter((l) => l !== e && on(l)).map((l) => l.id)).toEqual([]); expect(p.props.filter(on)).toEqual([]); expect(p.roads.filter((r) => r.pts.some(([x, z]) => on({ x, z })))).toEqual([]);
  });
  it("has a field for big plans, and room in the sea where there is a sea", () => {
    const m = p.sites.mega!, b = p.bounds, [, v] = uv(m.x, m.z), i = p.sites.isle;
    expect([m.w, m.d]).toEqual([MEGA_FIELD.w, MEGA_FIELD.d]); expect(Math.abs(v)).toBeGreaterThan(p.h / 2 + 4); expect(Math.abs(v - b.v)).toBeLessThan(b.h / 2 - 2);
    for (const x of [-0.5, 0, 0.5]) for (const z of [-0.5, 0, 0.5]) expect(p.shore(m.x + x * m.w, m.z + z * m.d), "dry land").toBeGreaterThan(0.2);
    for (const o of [p.sites.airport!, p.sites.energy!]) expect(Math.abs(m.x - o.x) > (m.w + o.w) / 2 + 1 || Math.abs(m.z - o.z) > (m.d + o.d) / 2 + 1).toBe(true);
    const on = (l: { x: number; z: number; w: number; d: number }) => (q: { x: number; z: number }) => Math.abs(q.x - l.x) < l.w / 2 && Math.abs(q.z - l.z) < l.d / 2;
    expect(p.lots.filter((l) => l !== m && on(m)(l)).map((l) => l.id)).toEqual([]); expect(p.props.filter(on(m))).toEqual([]);
    expect(!!i).toBe(["lisbon", "dubai", "los_angeles", "osaka", "new_york"].includes(city));
    if (i) { expect([i.w, i.d]).toEqual([ISLE.w, ISLE.d]); for (const x of [-0.5, 0, 0.5]) for (const z of [-0.5, 0, 0.5]) expect(p.shore(i.x + x * i.w, i.z + z * i.d), "sea").toBeLessThan(-0.3); expect(p.lots.filter((l) => l !== i && on(i)(l))).toEqual([]); expect(p.props.filter(on(i))).toEqual([]); for (const l of p.boatLanes) for (const [x, z] of l) expect(on(i)({ x, z })).toBe(false); }
  });
  it("has a field for a factory, on dry land and next to nothing else", () => {
    const f = p.sites.industry!, b = p.bounds, [u, v] = uv(f.x, f.z); expect([f.w, f.d]).toEqual([INDUSTRY_FIELD.w, INDUSTRY_FIELD.d]); expect(Math.abs(v)).toBeGreaterThan(p.h / 2 + 4); expect(Math.abs(u) + 8).toBeLessThan(b.w / 2);
    for (const x of [-0.5, 0, 0.5]) for (const z of [-0.5, 0, 0.5]) expect(p.shore(f.x + x * f.w, f.z + z * f.d), "dry land").toBeGreaterThan(0.2);
    for (const o of [p.sites.airport!, p.sites.energy!, p.sites.mega!]) expect(Math.abs(f.x - o.x) > (f.w + o.w) / 2 + 1 || Math.abs(f.z - o.z) > (f.d + o.d) / 2 + 1).toBe(true);
    const on = (q: { x: number; z: number }) => Math.abs(q.x - f.x) < f.w / 2 && Math.abs(q.z - f.z) < f.d / 2; expect(p.lots.filter((l) => l !== f && on(l)).map((l) => l.id)).toEqual([]); expect(p.props.filter(on)).toEqual([]);
  });
  it("lets nobody build on a lonely island: every field has land or bridges all the way to the city", () => {
    const key = (x: number, z: number) => `${x},${z}`, dry = (x: number, z: number) => { const [u, v] = uv(x, z); return Math.abs(u) < p.w / 2 + 2 && Math.abs(v - p.bounds.v) < p.bounds.h / 2 && p.shore(x, z) > 0.2; }, home = (x: number, z: number) => Math.abs(uv(x, z)[1]) < p.h / 2 - 2;
    // Both ends of a bridge, a step onto the land.
    const ends = p.bridges.map((b) => { const l = Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]) || 1, dx = (b.b[0] - b.a[0]) / l, dz = (b.b[1] - b.a[1]) / l; return [[b.a[0] - dx * 1.2, b.a[1] - dz * 1.2], [b.b[0] + dx * 1.2, b.b[1] + dz * 1.2]].map(([x, z]) => [Math.round(x!), Math.round(z!)] as const); });
    for (const f of [p.sites.airport!, p.sites.energy!, p.sites.mega!, p.sites.industry!]) {
      const seen = new Set<string>(), todo: (readonly [number, number])[] = [[Math.round(f.x), Math.round(f.z)]]; let there = false;
      while (todo.length && !there) {
        const [x, z] = todo.pop()!; if (seen.has(key(x, z))) continue; seen.add(key(x, z)); if (home(x, z)) there = true;
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (!seen.has(key(x + a, z + b)) && dry(x + a, z + b)) todo.push([x + a, z + b]);
        for (const [a, b] of ends) { if (Math.abs(a![0] - x) + Math.abs(a![1] - z) < 2) todo.push(b!); if (Math.abs(b![0] - x) + Math.abs(b![1] - z) < 2) todo.push(a!); }
      }
      expect(there, f.id).toBe(true);
    }
    // And no boat sails through a field.
    for (const f of [p.sites.airport!, p.sites.energy!, p.sites.mega!, p.sites.industry!]) for (const l of p.boatLanes) for (let i = 1; i < l.length; i++) for (let t = 0; t <= 1; t += 0.1) { const x = l[i - 1]![0] + (l[i]![0] - l[i - 1]![0]) * t, z = l[i - 1]![1] + (l[i]![1] - l[i - 1]![1]) * t; expect(Math.abs(x - f.x) < f.w / 2 + 1 && Math.abs(z - f.z) < f.d / 2 + 1).toBe(false); }
  });
  it("has room for you around the airport: shops in every block of houses, and big places in small centres of their own", () => {
    const out = p.lots.filter((l) => l.out && l.play); expect(out.length).toBeGreaterThan(65); expect(out.filter((l) => l.size === "l").length).toBeGreaterThan(8);
    // A house at the back of a block is no place for you, there as in the rest of the city.
    for (const l of p.lots) if (l.out) expect(l.play, l.id).toBe(l.face <= 1 && Math.min(l.w, l.d) >= 1.1);
    for (const l of out) { expect(l.site).toBeUndefined(); expect(l.edge).toBeUndefined(); expect(onMap(p, l), l.id).toBe(true); expect(p.shore(l.x, l.z), l.id).toBeGreaterThan(0.5); }
    expect(new Set(p.lots.map((l) => l.id)).size).toBe(p.lots.length);
    const hearts = p.hearts.filter((h) => Math.abs(uv(h.x, h.z)[1]) > p.h / 2); expect(hearts.length).toBeGreaterThan(0);
  });
  it("goes on behind that: houses and companies, only something to look at", () => {
    const town = p.lots.filter((l) => l.edge && !l.id.startsWith("heart.")), fields = [p.sites.airport!, p.sites.energy!, p.sites.mega!, p.sites.industry!, ...(p.sites.isle ? [p.sites.isle] : [])];
    expect(town.filter((l) => l.form === "villa").length).toBeGreaterThan(30); expect(town.filter((l) => l.form !== "villa").length).toBeGreaterThan(7);
    for (const l of town) {
      expect(l.play).toBe(false); expect(l.out).toBeUndefined(); expect(l.site).toBeUndefined();
      expect(p.shore(l.x, l.z), `${l.id} on land`).toBeGreaterThan(0.5);
      for (const f of fields) expect(Math.abs(l.x - f.x) > (l.w + f.w) / 2 || Math.abs(l.z - f.z) > (l.d + f.d) / 2, `${l.id} on ${f.id}`).toBe(true);
      for (const r of p.roads) if (r.kind === "motorway") expect(lineDist(l.x, l.z, r.pts), `${l.id} on the road`).toBeGreaterThan(r.width / 2 + Math.min(l.w, l.d) / 2);
    }
    // Every field lies as a whole on the part of the map that can be seen, and the land goes on behind it.
    for (const f of [p.sites.airport!, p.sites.energy!, p.sites.mega!, p.sites.industry!]) expect(p.roam.h / 2 - Math.abs(uv(f.x, f.z)[1] - p.roam.v), f.id).toBeGreaterThan((f.w + f.d) / 2 / Math.SQRT2);
    expect(p.bounds.v - p.bounds.h / 2).toBeLessThan(p.roam.v - p.roam.h / 2); expect(p.bounds.v + p.bounds.h / 2).toBeGreaterThan(p.roam.v + p.roam.h / 2);
  });
  it("gives every quarter a heart of its own, and takes no place of the game for it", () => {
    // Half of Los Angeles is sea and hills.
    expect(p.hearts.length).toBeGreaterThanOrEqual(city === "los_angeles" ? 8 : 10);
    const civic = p.lots.filter(isHeart), own = new Set(p.hearts.flatMap((h) => h.lots));
    expect(new Set(civic.map((l) => l.form)).size).toBe(6); expect(civic.length).toBeGreaterThan(14);
    for (const l of civic) { expect(l.site, l.id).toBeUndefined(); expect(l.play, l.id).toBe(!l.id.startsWith("heart.")); expect(own.has(l.id), l.id).toBe(true); expect(onMap(p, l), l.id).toBe(true); }
    for (const l of civic) for (const o of p.lots) if (o !== l) expect(Math.abs(o.x - l.x) > (o.w + l.w) / 2 - 0.35 || Math.abs(o.z - l.z) > (o.d + l.d) / 2 - 0.35, `${l.id} on ${o.id}`).toBe(true);
    for (const h of p.hearts) for (const o of p.hearts) if (o !== h) expect(Math.hypot(o.x - h.x, o.z - h.z)).toBeGreaterThan(8.9);
    // A quarter is never far from something with a face: a monument, a stadium, a company of yours or its own heart.
    const face = [...p.hearts, ...p.landmarks, ...p.arenas, ...SITES.map((s) => p.sites[s]!)], far = p.lots.filter((l) => l.play && onMap(p, l) && !face.some((f) => Math.hypot(f.x - l.x, f.z - l.z) < 20));
    expect(far.filter((l) => !l.out).length / p.lots.length).toBeLessThan(0.05); expect(far.length / p.lots.length).toBeLessThan(0.07);
  });
  it("has a ground for every stadium, a whole block that nothing else uses", () => {
    expect(p.arenas.length).toBe(SPECS[city].arenas ?? 2);
    for (const a of p.arenas) {
      const [u, v] = uv(a.x, a.z), on = (q: { x: number; z: number }) => Math.abs(q.x - a.x) < a.w / 2 && Math.abs(q.z - a.z) < a.d / 2;
      expect(Math.min(a.w, a.d)).toBeGreaterThan(3.6); expect(a.play).toBe(false);
      expect(Math.abs(u)).toBeLessThan(p.w / 2 - 3); expect(Math.abs(v)).toBeLessThan(p.h / 2 - 3);
      expect(p.lots.filter((l) => l !== a && on(l))).toEqual([]); expect(p.props.filter(on)).toEqual([]);
      for (const b of [...SITES.map((s) => p.sites[s]!), ...p.landmarks, ...p.arenas.filter((x) => x !== a)]) expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeGreaterThan(4);
    }
  });
  it("shows its three monuments and keeps houses out of them, out of the water and out of each other", () => {
    expect(p.landmarks).toHaveLength(3);
    for (const l of p.lots) {
      if (l === p.sites.isle) continue;
      expect(p.shore(l.x, l.z)).toBeGreaterThan(0);
      for (const m of p.landmarks) {
        const c = Math.cos(m.rot), s = Math.sin(m.rot);
        const box = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => { const px = (a * m.w) / 2, pz = (b * m.d) / 2; return [m.x + px * c + pz * s, m.z - px * s + pz * c] as const; });
        expect(inside(l.x, l.z, box), `${l.id} stands in ${m.id}`).toBe(false);
      }
    }
  });
  it("is several phone screens wide and starts on land", () => {
    expect(p.w).toBeGreaterThanOrEqual(76);
    expect(p.h).toBeGreaterThanOrEqual(90);
    expect(p.shore(p.start[0], p.start[1])).toBeGreaterThan(0);
  });
});
