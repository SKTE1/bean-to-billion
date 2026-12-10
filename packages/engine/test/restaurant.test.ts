import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, applyInstant, chefsFor, diningBlocked, diningCo, diningValue, hiringPlan, maxSeats, newGame, post, resolveWeek, valuation, type GameState,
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
});
