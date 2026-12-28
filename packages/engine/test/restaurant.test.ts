import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, restaurantEstimate, restaurantsNear, applyInstant, chefsFor, diningWhoDoes, gmsFor, diningBlocked, diningCo, diningValue, hiringPlan, maxSeats, newGame, post, resolveWeek, valuation, type GameState,
} from "../src";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);

function chain(): GameState {
  let s = newGame({ seed: 4, startCity: "paris", playerName: "T", companyName: "Bean" });
  const l = [...s.listings].sort((a, b) => a.sizeM2 - b.sizeM2)[0]!;
  s = resolveWeek(s, [{ type: "openShop", listingId: l.id, name: "One", fitout: { machine: 2, decor: 1, seats: Math.min(maxSeats(l.sizeM2), 20), beanTier: "specialty" } }]).state;
  for (let i = 0; i < 6; i++) s = resolveWeek(s, Object.values(s.shops).flatMap((x) => hiringPlan(s, x))).state;
  const one = Object.values(s.shops)[0]!;
  for (let i = 0; i < 4; i++) s.shops[`x${i}`] = { ...structuredClone(one), id: `x${i}` };
  return s;
}

describe("restaurant group", () => {
  it("unlocks at 5 cafés and $1M", () => {
    const s = chain();
    expect(diningBlocked(s, valuation(s).equity)).toMatch(/worth/);
    post(s.entities[s.mainCompanyId]!, [["cash", 2_000_000_00], ["equity_capital", -2_000_000_00]]);
    expect(diningBlocked(s, valuation(s).equity)).toBeNull();
  });

  it("founds a company, opens a restaurant, serves guests and keeps the books balanced", () => {
    let s = chain();
    post(s.entities[s.mainCompanyId]!, [["cash", 3_000_000_00], ["equity_capital", -3_000_000_00]]);
    s = applyInstant(s, [{ type: "foundDining", name: "Bean Dining", capital: 1_500_000_00 }]).state;
    const d = diningCo(s)!;
    expect(d.ledger.cash).toBe(1_500_000_00);
    expect(d.shareholders[s.mainCompanyId]).toBe(d.sharesOutstanding);
    const l = { ...s.listings[0]!, id: "big", sizeM2: 140 };
    s.listings.push(l);
    s = applyInstant(s, [{ type: "openRestaurant", listingId: "big", name: "Le Test", concept: "brasserie", cuisine: "local", kitchen: 2, decor: 2, seats: 60 }]).state;
    const id = Object.keys(s.restaurants!)[0]!;
    expect(s.restaurants![id]!.status).toBe("fitting_out");
    s = applyInstant(s, [{ type: "hireChef", restaurantId: id, chefId: chefsFor(s, "paris")[0]!.id }]).state;
    for (let i = 0; i < 30; i++) s = resolveWeek(s, []).state;
    const r = s.restaurants![id]!;
    expect(r.status).toBe("open");
    expect(r.history.at(-1)!.covers).toBeGreaterThan(100);
    expect(diningValue(s)).toBeGreaterThan(0);
    expect(sum(s)).toBe(0);
    // Money back to the coffee company, then close.
    const before = s.entities[s.mainCompanyId]!.ledger.cash;
    s = applyInstant(s, [{ type: "fundDining", amount: -100_000_00 }]).state;
    expect(s.entities[s.mainCompanyId]!.ledger.cash).toBe(before + 100_000_00);
    s = applyInstant(s, [{ type: "closeRestaurant", restaurantId: id }]).state;
    expect(s.restaurants![id]!.status).toBe("closed");
    expect(sum(s)).toBe(0);
  });

  it("your own restaurants in one district share its guests", () => {
    let s = chain();
    post(s.entities[s.mainCompanyId]!, [["cash", 9_000_000_00], ["equity_capital", -9_000_000_00]]);
    s = applyInstant(s, [{ type: "foundDining", name: "Bean Dining" }]).state;
    const l = { ...s.listings[0]!, sizeM2: 220 }, set = { concept: "brasserie" as const, cuisine: "local" as const, kitchen: 2 as const, decor: 2 as const, seats: 100 };
    const alone = restaurantEstimate(s, l, set);
    s.listings = [{ ...l, id: "a" }, ...s.listings];
    s = applyInstant(s, [{ type: "openRestaurant", listingId: "a", name: "First", ...set }]).state;
    const first = Object.values(s.restaurants!)[0]!;
    // The one still being built counts already: both will be open by then. And the first loses guests to the second.
    const second = restaurantEstimate(s, l, set);
    expect(second.covers).toBeLessThan(alone.covers);
    expect(alone.takes).toBe(0);
    expect(second.takes).toBeGreaterThan(0);
    first.status = "open";
    expect(restaurantEstimate(s, l, set)).toEqual(second);
    for (let i = 0; i < 7; i++) s.restaurants![`r${i}`] = { ...structuredClone(first), id: `r${i}` };
    expect(restaurantsNear(s, l.districtId)).toBe(8);
    const crowded = restaurantEstimate(s, l, set);
    expect(crowded.covers).toBeLessThan(alone.covers * 0.6);
    // Another kind of restaurant is hurt less, another district not at all.
    const fine = { ...set, concept: "fine" as const, seats: 40 }, other = Object.keys(s.districts).find((d) => d !== l.districtId && s.districts[d]!.city === l.city)!;
    const calm = structuredClone(s); calm.restaurants = {};
    expect(restaurantEstimate(s, l, fine).covers / restaurantEstimate(calm, l, fine).covers).toBeGreaterThan(crowded.covers / alone.covers);
    expect(restaurantEstimate(s, { ...l, districtId: other }, set)).toEqual(restaurantEstimate(calm, { ...l, districtId: other }, set));
  });

  it("managers, the C-suite and the group figures", () => {
    let s = chain();
    post(s.entities[s.mainCompanyId]!, [["cash", 3_000_000_00], ["equity_capital", -3_000_000_00]]);
    s = applyInstant(s, [{ type: "foundDining", name: "Bean Dining", capital: 1_500_000_00 }]).state;
    s.listings.push({ ...s.listings[0]!, id: "big", sizeM2: 140 }, { ...s.listings[0]!, id: "big2", sizeM2: 120 });
    s = applyInstant(s, [
      { type: "openRestaurant", listingId: "big", name: "A", concept: "brasserie", cuisine: "local", kitchen: 2, decor: 2, seats: 60 },
      { type: "openRestaurant", listingId: "big2", name: "B", concept: "bistro", cuisine: "local", kitchen: 2, decor: 2, seats: 60 },
    ]).state;
    const [a, b] = Object.keys(s.restaurants!);
    // You pick a manager from the market.
    const cand = gmsFor(s, "paris")[0]!;
    s = applyInstant(s, [{ type: "hireGm", restaurantId: a!, candidateId: cand.id! }]).state;
    expect(s.restaurants![a!]!.gm?.name).toBe(cand.name);
    // A CHRO staffs the other one before it opens and finds it a chef.
    s.executives = { ...s.executives, chro: { id: "x1", name: "Hal", skill: 0.7, role: "chro", salaryWeek: 100_00, bio: "", hiredWeek: 0 }, cmo: { id: "x2", name: "Cy", skill: 0.7, role: "cmo", salaryWeek: 100_00, bio: "", hiredWeek: 0 } };
    let report;
    for (let i = 0; i < 26; i++) ({ state: s, report } = resolveWeek(s, []));
    const rb = s.restaurants![b!]!;
    expect(rb.gm).not.toBeNull();
    expect(rb.chef).not.toBeNull();
    expect(rb.priceLevel).not.toBe(1);
    // The cafés, the restaurants, and what is paid for both of them.
    expect(report!.group!.parts.map((p) => p.icon)).toEqual(["☕", "🍽️", "🏛️"]);
    expect(report!.group!.revenue).toBe(report!.group!.parts.reduce((x, p) => x + p.revenue, 0));
    expect(sum(s)).toBe(0);
  });

  it("the manager hires a head chef, replaces one who leaves with someone as good, and sets the hours", () => {
    let s = chain();
    post(s.entities[s.mainCompanyId]!, [["cash", 3_000_000_00], ["equity_capital", -3_000_000_00]]);
    s = applyInstant(s, [{ type: "foundDining", name: "Bean Dining", capital: 1_500_000_00 }]).state;
    s.listings.push({ ...s.listings[0]!, id: "big", sizeM2: 140 });
    s = applyInstant(s, [{ type: "openRestaurant", listingId: "big", name: "A", concept: "bistro", cuisine: "local", kitchen: 2, decor: 2, seats: 60 }]).state;
    const id = Object.keys(s.restaurants!)[0]!;
    s = applyInstant(s, [{ type: "hireGm", restaurantId: id, candidateId: gmsFor(s, "paris")[0]!.id! }]).state;
    expect(diningWhoDoes(s, s.restaurants![id]!, "chef")).toBe("manager");
    expect(diningWhoDoes(s, s.restaurants![id]!, "hours")).toBe("manager");
    for (let i = 0; i < 16; i++) s = resolveWeek(s, []).state;
    const r = s.restaurants![id]!;
    expect(r.status).toBe("open");
    expect(r.chef).not.toBeNull();
    // The chef walks out: the manager finds one at least as good.
    const was = 0.9;
    r.chef = null;
    r.chefLeftSkill = was;
    s = resolveWeek(s, []).state;
    const r2 = s.restaurants![id]!;
    expect(r2.chef).not.toBeNull();
    expect(r2.chef!.skill).toBeGreaterThanOrEqual(was);
    expect(r2.chefLeftSkill).toBeUndefined();
    // Hours: an empty lunch room gets closed at the next four-weekly review.
    r2.lunch = true;
    s.districts[r2.districtId]!.footfall = 50;
    for (let i = 0; i < 4; i++) s = resolveWeek(s, []).state;
    expect(s.restaurants![id]!.lunch).toBe(false);
    expect(s.restaurants![id]!.dinner).toBe(true);
    expect(sum(s)).toBe(0);
  });
});
