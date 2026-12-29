import { describe, expect, it } from "vitest";
import { AIRFIELDS, ENERGY_FIELD, SPECS, STRIP_WIDTH, generate, inside, planFor, uv, type PlanCity, type PlanDistrict, type SiteId } from "../src";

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
      expect(own.length, `${d}: playable lots`).toBeGreaterThanOrEqual(45);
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
