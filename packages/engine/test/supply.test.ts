import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, RESEARCH, applyInstant, farmPrice, resolveWeek, roasteryBuildCost, roasteryFixedWeek, unitCosts, type GameState,
} from "../src";
import { play } from "./helpers";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);

function hq(cafes = 1): GameState {
  const s = structuredClone(play(20).state) as GameState;
  const base = Object.values(s.shops)[0]!;
  for (let i = 1; i < cafes; i++) s.shops[`x${i}`] = { ...structuredClone(base), id: `x${i}` };
  s.entities.co1!.ledger.cash += 200_000_000; s.entities.co1!.ledger.equity_capital -= 200_000_000;
  return applyInstant(s, [{ type: "rentOfficeFloor", dept: "finance", city: s.startCity }]).state;
}
const done = (s: GameState, ...ids: (keyof typeof RESEARCH)[]) => { for (const id of ids) s.research.done[id] = 0; return s; };

describe("R&D", () => {
  it("needs a head office, runs for its weeks, is paid as it goes and unlocks things", () => {
    const bare = structuredClone(play(10).state) as GameState;
    expect(applyInstant(bare, [{ type: "startResearch", id: "roasting" }]).warnings[0]).toMatch(/head office/);
    let s = hq();
    expect(applyInstant(s, [{ type: "startResearch", id: "direct_trade" }]).warnings[0]).toMatch(/Roasting/);
    s = applyInstant(s, [{ type: "startResearch", id: "roasting" }]).state;
    const cash = s.entities.co1!.ledger.cash;
    for (let i = 0; i < RESEARCH.roasting.weeks; i++) s = resolveWeek(s, []).state;
    expect(s.research.done.roasting).toBeDefined();
    expect(s.research.current).toBeNull();
    expect(sum(s)).toBe(0);
    expect(cash - s.entities.co1!.ledger.cash).toBeGreaterThan(0);
  });
});

describe("roastery", () => {
  it("makes your cafés' beans cheaper and pays off at scale", () => {
    let s = done(hq(8), "roasting");
    const shop = Object.values(s.shops)[0]!;
    const before = unitCosts(shop, s).beanPerG;
    s = applyInstant(s, [{ type: "buildRoastery", city: s.startCity }]).state;
    expect(s.entities.co1!.ledger.fixed_assets).toBeGreaterThanOrEqual(roasteryBuildCost(s.startCity));
    s = resolveWeek(s, []).state;
    expect(s.supply.coverage).toBeGreaterThan(0.5);
    expect(unitCosts(s.shops[shop.id]!, s).beanPerG).toBeLessThan(before * 0.75);
    expect(s.supply.roastery!.savings).toBeGreaterThan(0);
    expect(sum(s)).toBe(0);
  });

  it("with wholesale of spare capacity it earns more than it costs at 8 cafés", () => {
    const base = done(hq(8), "roasting");
    let a = applyInstant(base, [{ type: "buildRoastery", city: base.startCity }, { type: "setRoasterySurplus", on: true }]).state;
    let b = base;
    for (let i = 0; i < 6; i++) { a = resolveWeek(a, []).state; b = resolveWeek(b, []).state; }
    const gain = a.entities.co1!.ledger.cash + roasteryBuildCost(base.startCity) - b.entities.co1!.ledger.cash;
    expect(gain).toBeGreaterThan(0);
    expect(roasteryFixedWeek(base.startCity)).toBeGreaterThan(0);
  });
});

describe("plantations", () => {
  it("cost money weekly and bring in a harvest once a year", () => {
    let s = done(hq(), "roasting", "direct_trade");
    expect(applyInstant(hq(), [{ type: "buyPlantation", origin: "brazil" }]).warnings[0]).toMatch(/direct trade/);
    s = applyInstant(s, [{ type: "buyPlantation", origin: "brazil" }]).state;
    expect(s.supply.farms).toHaveLength(1);
    expect(s.entities.co1!.ledger.fixed_assets).toBeGreaterThanOrEqual(farmPrice("brazil"));
    for (let i = 0; i < 80 && !s.supply.farms[0]!.lastHarvestWeek; i++) s = resolveWeek(s, []).state;
    expect(s.supply.farms[0]!.lastHarvestKg).toBeGreaterThan(20_000);
    expect(s.news.some((n) => n.text.includes("harvest"))).toBe(true);
    expect(sum(s)).toBe(0);
  });
});
