import { appendFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, applyInstant, buildingValue, buildings, designForecast, mortgageRoom, newGame, post, premisesPrice, propertyBlocked, propertyCo, propertyValue, resolveWeek, valuation, type GameState,
} from "../src";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const LOG = process.env.PROP_LOG;
const log = (...a: unknown[]) => { if (LOG) appendFileSync(LOG, a.join(" ") + "\n"); };

function rich(city: "lisbon" | "paris" | "new_york" = "lisbon"): GameState {
  const s = newGame({ seed: 7, startCity: city, playerName: "T", companyName: "Bean" });
  post(s.entities[s.mainCompanyId]!, [["cash", 60_000_000_00], ["equity_capital", -60_000_000_00]]);
  return s;
}

describe("property company", () => {
  it("unlocks at a $5M company", () => {
    const s = newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "Bean" });
    expect(propertyBlocked(s, valuation(s).equity)).toMatch(/worth/);
    expect(propertyBlocked(rich(), valuation(rich()).equity)).toBeNull();
  });

  for (const city of ["lisbon", "paris", "new_york"] as const) it(`develops, lets, mortgages and sells in ${city}`, () => {
    let s = rich(city);
    s = applyInstant(s, [{ type: "foundProperty", name: "Bean Properties", capital: 40_000_000_00 }]).state;
    const e = propertyCo(s)!;
    expect(e.ledger.cash).toBe(40_000_000_00);
    const plot = { ...s.landPlots[0]!, id: "plotX", sizeM2: 1000 };
    s.landPlots.push(plot);
    const design = { kind: "residential" as const, tier: 2 as const, floors: 6, modules: ["lift" as const] };
    const f = designForecast(s, plot, design);
    log(city, "plot$", plot.price / 100, "build$", f.total / 100, "weeks", f.weeks, "m2", f.m2, "rent/yr$", f.rentYear / 100, "noi$", f.noiYear / 100, "yield", ((f.noiYear / (f.total + plot.price)) * 100).toFixed(1) + "%", "value$", f.value / 100);
    s = applyInstant(s, [{ type: "buyLand", plotId: "plotX" }]).state;
    const id = Object.keys(s.buildings!)[0]!;
    s = applyInstant(s, [{ type: "develop", buildingId: id, ...design }]).state;
    expect(s.buildings![id]!.status).toBe("building");
    for (let i = 0; i < f.weeks + 60; i++) s = resolveWeek(s, []).state;
    const b = s.buildings![id]!;
    expect(b.status).toBe("let");
    expect(b.occupancy).toBeGreaterThan(0.75);
    const h = b.history.at(-1)!;
    log(city, "after", b.history.length, "wk let: occ", b.occupancy.toFixed(2), "rent/wk$", h.rent / 100, "noi/wk$", h.noi / 100, "value$", buildingValue(s, b) / 100, "cost$", (b.landCost + b.buildCost) / 100, "rentLevel", b.rentLevel);
    expect(h.noi).toBeGreaterThan(0);
    // Mortgage against it.
    const room = mortgageRoom(s);
    expect(room).toBeGreaterThan(0);
    s = applyInstant(s, [{ type: "takeMortgage", amount: room }]).state;
    expect(mortgageRoom(s)).toBe(0);
    // Buy a building off the market.
    const l = s.property!.listings[0];
    if (l) { s = applyInstant(s, [{ type: "buyBuilding", listingId: l.id }]).state; log(city, "listing", l.kind, l.m2, "m2 price$", l.price / 100, "occ", l.occupancy); }
    // Sell the development.
    s = applyInstant(s, [{ type: "sellBuilding", buildingId: id, on: true }]).state;
    for (let i = 0; i < 12; i++) s = resolveWeek(s, []).state;
    expect(s.buildings![id]!.status).toBe("sold");
    expect(propertyValue(s)).toBeGreaterThan(0);
    expect(sum(s)).toBe(0);
  });

  it("buys your own café's building: the rent stays in the group", () => {
    let s = rich();
    s = applyInstant(s, [{ type: "foundProperty", name: "Bean Properties", capital: 5_000_000_00 }]).state;
    const l = [...s.listings].sort((a, b) => a.sizeM2 - b.sizeM2)[0]!;
    s = resolveWeek(s, [{ type: "openShop", listingId: l.id, name: "One", fitout: { machine: 2, decor: 1, seats: 10, beanTier: "specialty" } }]).state;
    const shop = Object.values(s.shops)[0]!;
    expect(premisesPrice(s, "shop", shop.id)).toBeGreaterThan(0);
    s = applyInstant(s, [{ type: "buyPremises", kind: "shop", id: shop.id }]).state;
    expect(buildings(s).some((b) => b.status === "premises")).toBe(true);
    const r = resolveWeek(s, []);
    const parts = r.report.group!.parts;
    expect(parts[1]!.revenue).toBe(shop.rentPerWeek);
    expect(r.report.group!.revenue).toBe(parts.reduce((a, p) => a + p.revenue, 0) - shop.rentPerWeek);
    expect(sum(r.state)).toBe(0);
  });
});
