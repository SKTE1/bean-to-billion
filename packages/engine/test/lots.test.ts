import { describe, expect, it } from "vitest";
import { lotById, onMap, planFor } from "@b2b/plan";
import { CITIES, CLUBS, ensureLots, findLot, migrateState, newGame, openCity, sportsIn, spots, stadiumOf, type CityId, type GameState } from "../src";
import { play } from "./helpers";

const taken = (s: GameState) => {
  const seen = new Map<string, string>();
  for (const { p } of spots(s)) {
    expect(p.lot, p.id).toBeTruthy();
    const l = lotById(p.city, p.lot!)!;
    expect(l, p.id).toBeTruthy();
    expect(l.site).toBeUndefined(); expect(l.arena).toBeUndefined();
    expect(onMap(planFor(p.city), l), `${p.id} can be seen`).toBe(true);
    const k = `${p.city}/${p.lot}`;
    expect(seen.get(k), `${p.id} shares ${k}`).toBeUndefined();
    seen.set(k, p.id);
  }
  return seen;
};

describe("lots on the city plan", () => {
  it("gives everything on the map a spot of its own in its district", () => {
    const s = newGame({ seed: 3, startCity: "lisbon", playerName: "T", companyName: "C" });
    openCity(s, "paris");
    expect(taken(s).size).toBeGreaterThan(30);
    for (const { p } of spots(s)) expect(lotById(p.city, p.lot!)!.district).toBe(p.districtId.split(":")[1]);
  });
  it("has a stadium for every sport of every city", () => {
    for (const city of Object.keys(CITIES) as CityId[]) {
      const all = sportsIn(city), at = all.map((x) => stadiumOf(city, x));
      expect(new Set(all)).toEqual(new Set(CLUBS[city].map((c) => c.sport)));
      expect(at.every(Boolean), city).toBe(true); expect(new Set(at).size).toBe(all.length); expect(planFor(city).arenas.length).toBe(all.length);
    }
  });
  it("spreads what is on offer over the whole district instead of piling it up in the middle", () => {
    for (const city of ["madrid", "new_york", "london"] as const) {
      const s = newGame({ seed: 11, startCity: city, playerName: "T", companyName: "C" }), used = new Set<string>(), at: { x: number; z: number }[] = [];
      const kind = "residential", own = planFor(city).lots.filter((l) => l.play && !l.site && l.district === kind && onMap(planFor(city), l));
      for (let i = 0; i < 24; i++) { const id = findLot(s, { id: `t${i}`, city, districtId: `${city}:${kind}` }, "unit", 0.4, used)!, l = lotById(city, id)!; expect(l.district).toBe(kind); used.add(id); at.push(l); }
      // Every place has room around it: as a rule more than a block.
      const near = at.map((a) => Math.min(...at.filter((b) => b !== a).map((b) => Math.hypot(a.x - b.x, a.z - b.z)))).sort((a, b) => a - b);
      expect(near[12]!, city).toBeGreaterThan(6);
      // And no part of the district stays empty.
      const empty = own.filter((l) => !at.some((a) => Math.hypot(a.x - l.x, a.z - l.z) < 24)); expect(empty.length / own.length, city).toBeLessThan(0.1);
    }
  });
  it("looks for a new spot for offers once in a running game, and never moves what you own", () => {
    const { state: r } = play(3), mine = structuredClone(Object.values(r.shops)[0]!); expect(r.spread).toBe(1);
    // An older game: everything on offer in one corner.
    delete r.spread; const lots = planFor("lisbon").lots.filter((l) => l.play && !l.site && onMap(planFor("lisbon"), l) && l.id !== mine.lot); r.listings.forEach((x, i) => { x.lot = lots[i]!.id; });
    const before = r.listings.map((x) => x.lot); ensureLots(r); expect(r.spread).toBe(1); taken(r);
    expect(r.listings.filter((x, i) => x.lot !== before[i]).length).toBeGreaterThan(r.listings.length / 2);
    expect(r.shops[mine.id]!.lot).toBe(mine.lot);
    // The next time everything stays.
    const now = r.listings.map((x) => x.lot); ensureLots(r); expect(r.listings.map((x) => x.lot)).toEqual(now);
  });
  it("keeps the spot when a unit to let becomes your café, week after week", () => {
    const { states } = play(12);
    const first = states.find((s) => Object.keys(s.shops).length > 0)!;
    const shop = Object.values(first.shops)[0]!;
    const before = states[0]!.listings.find((l) => l.address === shop.address)!;
    expect(shop.lot).toBe(before.lot);
    for (const s of states) taken(s);
    const last = states.at(-1)!;
    expect(last.shops[shop.id]!.lot).toBe(shop.lot);
    for (const l of last.listings) { const old = first.listings.find((x) => x.id === l.id); if (old) expect(l.lot).toBe(old.lot); }
  });
  it("gives older saves their spots and repairs unknown or double ones", () => {
    const { state } = play(6);
    const old = structuredClone(state) as GameState;
    old.schemaVersion = 31;
    for (const { p } of spots(old)) delete p.lot;
    taken(migrateState(old));
    old.listings[0]!.lot = "gone"; old.listings[1]!.lot = old.listings[2]!.lot;
    ensureLots(old);
    taken(old);
  });
});
