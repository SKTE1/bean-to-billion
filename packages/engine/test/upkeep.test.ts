import { describe, expect, it } from "vitest";
import { ACCOUNTS, CARE_YEARS, FACILITY_IDS, applyInstant, careBudget, careChoices, careHands, careTeam, careOf, groupMoney, hotelCo, hotels, migrateState, newGame, post, resolveWeek, upgradesFor, worthDoing, type Decision, type GameState, type Hotel } from "../src";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const act = (s: GameState, ...d: Decision[]) => applyInstant(s, d);
/** A rich company with three open hotels that miss nearly everything. */
function withHotels(): GameState {
  let s = newGame({ seed: 5, startCity: "paris", playerName: "T", companyName: "Bean" });
  post(s.entities[s.mainCompanyId]!, [["cash", 400_000_000_00], ["equity_capital", -400_000_000_00]]);
  s = act(s, { type: "foundHotels", name: "Bean Hotels", capital: 0 }).state;
  const d = Object.values(s.districts).filter((x) => x.city === "paris");
  s.hotels = Object.fromEntries([0, 1, 2].map((i) => [`h${i}`, {
    id: `h${i}`, name: `Hotel ${i}`, city: "paris", districtId: d[i]!.id, address: "", landM2: 1500, landCost: 6_000_000_00, status: "open", stars: 4, floors: 8, rooms: 140, suitePct: 0.1, facilities: ["restaurant"], buildCost: 30_000_000_00, depreciated: 0,
    priceLevel: 1, seasonal: true, staff: 90, marketingPerWeek: 5_000_00, gm: null, awareness: 0.6, rating: 4, reviewCount: 60, openedWeek: 0, history: [],
  } satisfies Hotel]));
  post(hotelCo(s)!, [["fixed_assets", 108_000_000_00], ["equity_capital", -108_000_000_00]]);
  return s;
}
const weeks = (s: GameState, n: number) => { for (let i = 0; i < n; i++) s = resolveWeek(s, []).state; return s; };

describe("the head of upgrades", () => {
  it("knows what pays off: the best first, and nothing twice", () => {
    const s = withHotels(), all = upgradesFor(s, "hotels");
    expect(all.length).toBeGreaterThan(9);
    for (let i = 1; i < all.length; i++) expect(all[i]!.years).toBeGreaterThanOrEqual(all[i - 1]!.years);
    const todo = worthDoing(s, "hotels");
    expect(new Set(todo.map((u) => u.id)).size).toBe(todo.length); for (const u of todo) expect(u.years).toBeLessThanOrEqual(CARE_YEARS);
    // Guests of four stars expect a gym: cheap, so it pays back fast.
    expect(todo.some((u) => u.facility === "gym")).toBe(true);
  });
  it("does the upgrades by themselves, within what they may spend and without a loan", () => {
    let s = weeks(withHotels(), 12); const had = hotels(s).reduce((a, h) => a + h.facilities.length, 0);
    const b = careChoices(s, "hotels").at(-1)!; let r = act(s, { type: "hireCare", of: "hotels", bossId: b.id }, { type: "setCare", of: "hotels", share: 0.5 }); expect(r.warnings).toEqual([]); s = r.state;
    expect(careOf(s, "hotels").boss!.name).toBe(b.name);
    for (let i = 0; i < 60; i++) {
      s = weeks(s, 1); const c = careOf(s, "hotels"), now = c.jobs.filter((j) => j.week === s.week - 1 || j.week === s.week);
      expect(now.length).toBeLessThanOrEqual(careTeam(s, "hotels")); expect(groupMoney(s)).toBeGreaterThan(0);
    }
    const c = careOf(s, "hotels");
    expect(c.jobs.length).toBeGreaterThan(2); expect(hotels(s).reduce((a, h) => a + h.facilities.length, 0)).toBeGreaterThan(had + 2);
    expect(careBudget(s, "hotels").spent).toBeLessThanOrEqual(careBudget(s, "hotels").year * 1.6); expect(hotelCo(s)!.loans.length).toBe(0); expect(s.entities[s.mainCompanyId]!.loans.length).toBe(0); expect(sum(s)).toBe(0);
    for (const h of hotels(s)) expect(new Set(h.facilities).size).toBe(h.facilities.length); expect(FACILITY_IDS.length).toBe(8);
    r = act(s, { type: "fireCare", of: "hotels" }); expect(r.warnings).toEqual([]); const n = careOf(r.state, "hotels").jobs.length; expect(careOf(weeks(r.state, 9), "hotels").jobs.length).toBe(n);
  });
  it("has a team that grows with the number of places", () => {
    expect(careHands(0.9)).toBe(5); expect(careHands(0.9, 9)).toBe(5); expect(careHands(0.9, 90)).toBe(14); expect(careHands(0.3, 90)).toBeLessThan(careHands(0.9, 90));
  });
  it("leaves everything alone with nothing to spend, and without a company", () => {
    let s = weeks(withHotels(), 12); s = act(s, { type: "hireCare", of: "hotels", bossId: careChoices(s, "hotels")[0]!.id }, { type: "setCare", of: "hotels", share: 0 }).state;
    expect(careOf(weeks(s, 20), "hotels").jobs).toEqual([]);
    expect(act(s, { type: "hireCare", of: "property", bossId: "x" }).warnings.length).toBe(1);
  });
  it("opens an older game that never had a sports club", () => {
    const s = newGame({ seed: 5, startCity: "paris", playerName: "T", companyName: "Bean" }) as GameState & { version?: number }; delete s.clubs; s.version = 44;
    expect(Object.keys(migrateState(structuredClone(s)).clubs ?? {}).length).toBeGreaterThan(30);
  });
});
