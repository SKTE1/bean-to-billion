import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, TIDY_WEEKS, applyInstant, forecastShop, hiringPlan, inboxItems, maxSeats, migrateState, newGame, post, resolveWeek, restaurantEstimate, tickGrowth, tooMany, type GameState, type Restaurant,
} from "../src";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const set = { concept: "bistro" as const, cuisine: "local" as const, kitchen: 2 as const, decor: 2 as const };

/** A rich chain with `n` bistros in one street, all open for a year. */
function crowded(n: number): GameState {
  let s = newGame({ seed: 4, startCity: "paris", playerName: "T", companyName: "Bean" });
  const l = [...s.listings].sort((a, b) => a.sizeM2 - b.sizeM2)[0]!;
  s = resolveWeek(s, [{ type: "openShop", listingId: l.id, name: "One", fitout: { machine: 2, decor: 1, seats: Math.min(maxSeats(l.sizeM2), 20), beanTier: "specialty" } }]).state;
  for (let i = 0; i < 6; i++) s = resolveWeek(s, Object.values(s.shops).flatMap((x) => hiringPlan(s, x))).state;
  const one = Object.values(s.shops)[0]!, others = Object.values(s.districts).filter((d) => d.city === "paris");
  for (let i = 0; i < 4; i++) s.shops[`x${i}`] = { ...structuredClone(one), id: `x${i}`, districtId: others[i % others.length]!.id };
  post(s.entities[s.mainCompanyId]!, [["cash", 60_000_000_00], ["equity_capital", -60_000_000_00]]);
  s = applyInstant(s, [{ type: "foundDining", name: "Bean Dining" }]).state;
  const spot = { ...s.listings[0]!, sizeM2: 110 };
  for (let i = 0; i < n; i++) {
    s.listings.push({ ...spot, id: `b${i}` });
    s = applyInstant(s, [{ type: "openRestaurant", listingId: `b${i}`, name: `Bistro ${i}`, ...set, seats: 40 }]).state;
  }
  for (const r of Object.values(s.restaurants ?? {}) as Restaurant[]) Object.assign(r, { status: "open", openedWeek: s.week - 60, awareness: 0.7, rating: 4, reviewCount: 200 });
  return s;
}
const old = (s: GameState) => migrateState({ ...structuredClone(s), schemaVersion: 38 });
const open = (s: GameState) => Object.values(s.restaurants ?? {}).filter((r) => r.status !== "closed");

describe("the one-time clean-up", () => {
  it("comes once for a game from before, and never for a new one", () => {
    const s = crowded(14);
    expect(s.tidy).toBeUndefined();
    expect(resolveWeek(s, []).state.tidy).toBeUndefined();
    const o = old(s);
    expect(o.tidy!.list.length).toBeGreaterThan(2);
    expect(o.tidy!.list.length).toBeLessThan(14); // the best ones stay
    expect(inboxItems(o).some((i) => i.id === "tidy")).toBe(true);
    // Opening the same game again changes nothing.
    expect(migrateState(structuredClone(o)).tidy).toEqual(o.tidy);
    // One bistro in a street is never in the way.
    expect(old(crowded(1)).tidy?.list.some((x) => x.takes > 0) ?? false).toBe(false);
  });

  it("closing brings what it said, pays back, and does not come back", () => {
    const o = old(crowded(14)), list = o.tidy!.list, dining = o.dining!.companyId;
    const run = (close: string[]) => {
      const first = applyInstant(o, [{ type: "tidyUp", close }]);
      expect(first.warnings).toEqual([]);
      expect(first.state.tidy).toBeUndefined();
      expect(sum(first.state)).toBe(sum(o));
      let s = first.state, earned = 0;
      for (let i = 0; i < 12; i++) { s = resolveWeek(s, []).state; for (const r of open(s)) earned += r.history.at(-1)?.profit ?? 0; }
      expect(s.tidy).toBeUndefined();
      return { cash: first.state.entities[dining]!.ledger.cash, open: open(first.state).length, earned: earned / 12 };
    };
    const keep = run([]), shut = run(list.map((x) => x.id)), back = list.reduce((a, x) => a + x.back, 0);
    expect(keep.open).toBe(14);
    expect(shut.open).toBe(14 - list.length);
    expect(shut.cash - keep.cash).toBe(back);
    const said = list.reduce((a, x) => a + x.takes - x.own, 0);
    expect(shut.earned - keep.earned).toBeGreaterThan(said * 0.5);
  });

  it("closes a café with all that points at it", () => {
    let o = old(crowded(3));
    const x = Object.values(o.shops)[0]!;
    o.tidy = { until: o.week + 9, list: [{ kind: "cafe", id: x.id, own: -1000_00, takes: 0, back: 0 }] };
    o.modifiers.push({ kind: "demand", value: 0.1, weeksLeft: 5, shopId: x.id, label: "test" });
    const n = Object.keys(o.shops).length;
    o = applyInstant(o, [{ type: "tidyUp", close: [x.id] }]).state;
    expect(Object.keys(o.shops).length).toBe(n - 1);
    expect(o.modifiers.some((m) => m.shopId === x.id)).toBe(false);
    for (let i = 0; i < 6; i++) o = resolveWeek(o, []).state;
    expect(sum(o)).toBe(0);
  });

  it("lapses after half a year", () => {
    const o = old(crowded(14));
    o.week = o.tidy!.until + 1;
    expect(o.tidy!.until).toBeLessThanOrEqual(o.week + TIDY_WEEKS);
    expect(resolveWeek(o, []).state.tidy).toBeUndefined();
  });
});

describe("the growth advisor and your own places", () => {
  it("never plans a restaurant in a street that is full, also while the others are being built", () => {
    const s = crowded(9);
    for (const r of open(s)) Object.assign(r, { status: "fitting_out", weeksUntilOpen: 5 });
    const full = open(s)[0]!.districtId, spots = s.listings.filter((l) => l.districtId === full || l.id.startsWith("b"));
    s.listings = spots.length ? spots.map((l) => ({ ...l, sizeM2: 110, weeksLeft: 30 })) : [{ ...s.listings[0]!, districtId: full, sizeM2: 110, weeksLeft: 30 }];
    const e = restaurantEstimate(s, s.listings[0]!, { ...set, seats: 40 });
    expect(e.takes).toBeGreaterThan(0);
    s.growthOfficer = { id: "g", name: "Ana Reis", tier: "partner", hiredWeek: s.week - 50, nextProposalWeek: 0 } as GameState["growthOfficer"];
    for (let i = 0; i < 30; i++) { s.week++; s.proposals = []; tickGrowth(s, () => {}); expect(s.proposals.some((p) => p.kind === "restaurant")).toBe(false); }
  });

  it("takes a plan back when you opened enough there yourself", () => {
    const s = crowded(10), full = open(s)[0]!.districtId, l = { ...s.listings[0]!, id: "late", districtId: full, sizeM2: 110, weeksLeft: 30 };
    s.listings = [l];
    s.growthOfficer = { id: "g", name: "Ana Reis", tier: "partner", hiredWeek: s.week - 50, nextProposalWeek: s.week + 99 } as GameState["growthOfficer"];
    s.proposals = [{ id: "p1", week: s.week, kind: "restaurant", listingId: "late", city: l.city, restaurant: { ...set, seats: 40 }, title: "Bistro · Somewhere", note: "", fitout: { machine: 2, decor: 1, seats: 0, beanTier: "specialty" }, upfront: 300_000_00, estWeeklyProfit: 5_000_00, estVisitsPerDay: 80, estPaybackWeeks: 60, confidence: "high" }];
    const said: string[] = [];
    tickGrowth(s, (t) => said.push(t));
    expect(s.proposals).toEqual([]);
    expect(said.some((t) => /enough restaurants around Somewhere/.test(t))).toBe(true);
  });

  it("counts a café still being built", () => {
    const s = crowded(0), l = s.listings.find((x) => !Object.values(s.shops).some((c) => c.districtId === x.districtId)) ?? s.listings[0]!;
    const fit = { machine: 2 as const, decor: 1 as const, seats: 10, beanTier: "specialty" as const }, before = forecastShop(s, l, fit).steadyVisitsPerDay;
    for (let i = 0; i < 4; i++) s.shops[`n${i}`] = { ...structuredClone(Object.values(s.shops)[0]!), id: `n${i}`, districtId: l.districtId, status: "fitting_out", weeksUntilOpen: 2 };
    expect(forecastShop(s, l, fit).steadyVisitsPerDay).toBeLessThan(before);
    expect(tooMany(s).every((x) => x.kind !== "cafe" || !x.id.startsWith("n"))).toBe(true);
  });
});
