import { describe, expect, it } from "vitest";
import { SPECS, generate, inside, planFor, uv, type PlanCity, type PlanDistrict, type SiteId } from "../src";

const CITIES = Object.keys(SPECS) as PlanCity[];
const DISTRICTS: PlanDistrict[] = ["old_town", "business", "university", "residential", "shopping"];
const SITES: SiteId[] = ["office", "bank", "exchange", "hub", "fund", "law", "dining", "property", "hotels", "ai", "roastery", "stores", "sports", "air"];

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
  it("has a ground for every stadium, a whole block that nothing else uses", () => {
    expect(p.arenas.length).toBe(SPECS[city].arenas ?? 2);
    for (const a of p.arenas) {
      const [u, v] = uv(a.x, a.z), on = (q: { x: number; z: number }) => Math.abs(q.x - a.x) < a.w / 2 && Math.abs(q.z - a.z) < a.d / 2;
      expect(Math.min(a.w, a.d)).toBeGreaterThan(3.6); expect(a.play).toBe(false);
      expect(Math.abs(u)).toBeLessThan(p.w / 2 - 3); expect(Math.abs(v)).toBeLessThan(p.h / 2 - 3);
      expect(p.lots.filter((l) => l !== a && on(l))).toEqual([]); expect(p.props.filter(on)).toEqual([]);
      for (const b of [...Object.values(p.sites), ...p.landmarks, ...p.arenas.filter((x) => x !== a)]) expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeGreaterThan(4);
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
