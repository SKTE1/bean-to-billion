import { describe, expect, it } from "vitest";
import {
  PLACE_WEEKS, PNL_ACCOUNTS, applyInstant, chefsFor, ensureFeatures, hiringPlan, maxSeats, newGame, post, resolveWeek, restaurantName, tickMarket, yearBooks, type GameState,
} from "../src";

/** A café group with two restaurants on one street, played for a year and a half. */
function group(weeks: number): GameState {
  let s = newGame({ seed: 4, startCity: "paris", playerName: "T", companyName: "Bean" });
  const l = [...s.listings].sort((a, b) => a.sizeM2 - b.sizeM2)[0]!;
  s = resolveWeek(s, [{ type: "openShop", listingId: l.id, name: "One", fitout: { machine: 2, decor: 1, seats: Math.min(maxSeats(l.sizeM2), 20), beanTier: "specialty" } }]).state;
  for (let i = 0; i < 6; i++) s = resolveWeek(s, Object.values(s.shops).flatMap((x) => hiringPlan(s, x))).state;
  const one = Object.values(s.shops)[0]!;
  for (let i = 0; i < 4; i++) s.shops[`x${i}`] = { ...structuredClone(one), id: `x${i}` };
  post(s.entities[s.mainCompanyId]!, [["cash", 9_000_000_00], ["equity_capital", -9_000_000_00]]);
  s = applyInstant(s, [{ type: "foundDining", name: "Bean Dining" }]).state;
  const base = { ...s.listings[0]!, sizeM2: 140 }, set = { concept: "brasserie" as const, cuisine: "local" as const, kitchen: 2 as const, decor: 2 as const, seats: 60 };
  s.listings.push({ ...base, id: "a", address: "12 Rue Test" }, { ...base, id: "b", address: "30 Rue Test" }, { ...base, id: "c", address: "44 Rue Test" });
  s = applyInstant(s, [{ type: "openRestaurant", listingId: "a", name: "", ...set }, { type: "openRestaurant", listingId: "b", name: "", ...set }, { type: "openRestaurant", listingId: "c", name: "Chez Moi", ...set }]).state;
  for (const id of Object.keys(s.restaurants!)) s = applyInstant(s, [{ type: "hireChef", restaurantId: id, chefId: chefsFor(s, "paris")[0]!.id }]).state;
  for (let i = 0; i < weeks; i++) s = resolveWeek(s, Object.values(s.shops).filter((x) => x.status !== "closed").flatMap((x) => hiringPlan(s, x))).state;
  return s;
}

describe("names, books and what is remembered", () => {
  const s = group(75);

  it("a restaurant without a name is called after its street, the next one there with its number", () => {
    expect(Object.values(s.restaurants!).map((r) => r.name)).toEqual(["Brasserie Rue Test", "Brasserie 30 Rue Test", "Chez Moi"]);
    expect(restaurantName("fine", "7 Rue Haute", new Set())).toBe("Restaurant Rue Haute");
  });

  it("the many that were all called Local Brasserie get the name of their street, your own names stay", () => {
    const old = structuredClone(s);
    for (const r of Object.values(old.restaurants!)) if (r.name !== "Chez Moi") r.name = "Local Brasserie";
    ensureFeatures(old);
    expect(Object.values(old.restaurants!).map((r) => r.name)).toEqual(["Brasserie Rue Test", "Brasserie 30 Rue Test", "Chez Moi"]);
  });

  it("a place remembers a year and a bit, not more", () => {
    expect(PLACE_WEEKS).toBeGreaterThan(52);
    for (const x of [...Object.values(s.shops), ...Object.values(s.restaurants!)]) expect(x.history.length).toBeLessThanOrEqual(PLACE_WEEKS);
    expect(Object.values(s.restaurants!)[0]!.history.length).toBe(PLACE_WEEKS);
  });

  it("the books of the year add up to those of every company", () => {
    const b = yearBooks(s), ours = Object.values(s.entities).filter((e) => e.kind === "company" && (e.id === s.mainCompanyId || e.shareholders[s.mainCompanyId]));
    const left = -ours.reduce((t, e) => t + PNL_ACCOUNTS.reduce((q, a) => q + e.ledger[a], 0), 0);
    expect(b.parts.length).toBeGreaterThan(1);
    expect(b.netProfit).toBe(left);
    expect(b.parts.reduce((t, p) => t + p.netProfit, 0)).toBe(left);
    for (const p of b.parts) expect(p.pnl.reduce((t, l) => t + l.amount, 0)).toBe(p.netProfit);
  });

  it("the small cafés keep a part of the street, however many you have", () => {
    const full = structuredClone(s);
    for (const x of Object.values(full.shops)) for (const h of x.history) h.visits = 1e7;
    tickMarket(full, ["paris"]);
    const m = full.market.paris!, share = m.playerPerDay / m.totalPerDay;
    expect(m.independentsPerDay).toBeGreaterThan(0);
    expect(share).toBeLessThan(1);
    expect(Math.abs(m.playerPerDay + m.independentsPerDay + Object.values(m.chains).reduce((a, b) => a + b, 0) - m.totalPerDay)).toBeLessThan(1);
  });
});
