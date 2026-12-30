import { describe, expect, it } from "vitest";
import { CITIES, FRANCHISE_CITIES, MEN, resolveWeek, type CityId, type GameState } from "../src";
import { nameFor, nameFrom, personName, WORLD, type Home } from "../src/data/names";
import { known } from "../src/people";
import { Rng } from "../src/rng";
import { play } from "./helpers";

const many = (home: Home, n = 4000, how = {}) => { const rng = Rng.fromSeed(11, home); return Array.from({ length: n }, () => personName(rng, home, [], how)); };
const CITY_IDS = Object.keys(CITIES) as CityId[];
const last = (n: string) => n.slice(n.indexOf(" ") + 1);

describe("names", () => {
  it("fit the city: most people were born there", () => {
    const part = (home: Home, list: string[]) => many(home).filter((n) => list.includes(last(n))).length / 4000;
    expect(part("brussels", ["Peeters", "Janssens", "Maes", "Willems", "Dubois", "Lambert", "De Smet", "Claes"])).toBeGreaterThan(0.08);
    expect(part("new_york", ["Peeters", "Janssens", "Maes", "Willems", "Dubois", "De Smet", "Claes"])).toBeLessThan(0.02);
    for (const c of CITY_IDS) {
      const other = CITY_IDS[(CITY_IDS.indexOf(c) + 3) % CITY_IDS.length]!, here = new Set(many(c, 3000, { away: 0 }).map(last)), there = many(other, 2000, { away: 0 }).filter((n) => here.has(last(n))).length / 2000;
      expect(there, `${c} and ${other}`).toBeLessThan(0.12);
      expect(many(c).filter((n) => here.has(last(n))).length / 4000, c).toBeGreaterThan(0.75);
    }
  });

  it("hardly come back: thousands of different people per city", () => {
    for (const c of CITY_IDS) expect(new Set(many(c, 2000)).size, c).toBeGreaterThan(1350);
    expect(new Set(many("brussels", 60)).size).toBeGreaterThan(57);
  });

  it("take two draws, never a name that is taken, and nobody on a short list shares a first name or surname", () => {
    const a = Rng.fromSeed(4, "x"), b = Rng.fromSeed(4, "x");
    personName(a, "paris", ["Chloé Morel"], WORLD); b.next(); b.next();
    expect(a.next()).toBe(b.next());
    for (let seed = 0; seed < 40; seed++) {
      const rng = Rng.fromSeed(seed, "list"), list: string[] = [];
      for (let i = 0; i < 8; i++) list.push(personName(rng, "osaka", [], { apart: list }));
      expect(new Set(list.map((n) => n.split(" ")[0])).size).toBe(8); expect(new Set(list.map(last)).size).toBe(8);
      const one = nameFrom(seed / 40, "madrid"), two = nameFrom(seed / 40, "madrid", [one]);
      expect(two).not.toBe(one);
      expect(MEN.has(personName(rng, "london", [], { men: true }).split(" ")[0]!)).toBe(true);
    }
    expect(nameFor("su12:0", "lisbon")).toBe(nameFor("su12:0", "lisbon"));
    expect(new Set(Array.from({ length: 300 }, (_, i) => nameFor(`su${i}:0`, "lisbon", [], WORLD))).size).toBeGreaterThan(285);
  });

  it("nobody at the top has the name of somebody else", () => {
    let s = structuredClone(play(6).state) as GameState;
    for (let i = 0; i < 6; i++) s = resolveWeek(s, []).state;
    const all = [...Object.values(s.executives).map((x) => x!.name), ...s.execCandidates.map((x) => x.name)];
    expect(new Set(all).size).toBe(all.length);
    for (const n of all) expect(known(s).has(n)).toBe(true);
  });

  it("who asks for a franchise comes from the country of the city", () => {
    let s = structuredClone(play(6).state) as GameState;
    s.franchise = { since: s.week, fee: 0.06, support: 1, auto: false, partners: [], applicants: [], earned: 0, history: [] };
    const seen: { name: string; city: string }[] = [];
    for (let i = 0; i < 60; i++) { s = resolveWeek(s, []).state; for (const a of s.franchise!.applicants) if (!seen.some((x) => x.name === a.name)) seen.push({ name: a.name, city: a.city }); }
    expect(seen.length).toBeGreaterThan(2);
    for (const a of seen) expect(FRANCHISE_CITIES[a.city as keyof typeof FRANCHISE_CITIES]).toBeTruthy();
    const tokyo = seen.filter((a) => a.city === "tokyo"), osaka = new Set(many("osaka", 3000, { away: 0 }).map(last));
    expect(tokyo.filter((a) => osaka.has(last(a.name))).length).toBeGreaterThanOrEqual(tokyo.length - 1);
  });
});
