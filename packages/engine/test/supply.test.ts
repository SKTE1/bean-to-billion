import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, RESEARCH, ROAST_LOSS, farmOutlook, nextHarvestWeek, applyInstant, ROAST_SIZE, ROAST_TRACKS, bestRoastUpgrade, farmPrice, migrateState, resolveWeek, roastTop, roastUpgrade, roasteryBuildCost, roasteryFixedWeek, roasteryWeek, unitCosts, type GameState,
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
    expect(s.supply.roastery!.last!.beans).toBeGreaterThan(0);
    expect(sum(s)).toBe(0);
  });

  it("earns more than it costs at 8 cafés", () => {
    const base = done(hq(8), "roasting");
    let a = applyInstant(base, [{ type: "buildRoastery", city: base.startCity }]).state;
    let b = base;
    const ahead = () => a.entities.co1!.ledger.cash + roasteryBuildCost(base.startCity) - b.entities.co1!.ledger.cash;
    let begin = 0, before = 0;
    for (let i = 0; i < 14; i++) {
      a = resolveWeek(a, []).state; b = resolveWeek(b, []).state;
      if (i === 3) { begin = ahead(); before = a.supply.roastery!.earned; } // the shelves are full of your own beans by now
    }
    const gain = ahead() - begin;
    expect(gain).toBeGreaterThan(0);
    expect(roasteryFixedWeek(base.startCity)).toBeGreaterThan(0);
    // What the page says it brought is what really came in, give or take a bit.
    const said = a.supply.roastery!.earned - before;
    expect(said).toBeGreaterThan(gain * 0.7);
    expect(said).toBeLessThan(gain * 1.3);
  });

  it("grows in size, taste and sales, and every step is paid for", () => {
    let s = done(hq(8), "roasting");
    expect(applyInstant(s, [{ type: "upgradeRoastery", track: "size" }]).warnings[0]).toMatch(/Build a roastery/);
    s = applyInstant(s, [{ type: "buildRoastery", city: s.startCity }]).state;
    s.entities.co1!.ledger.cash += 500_000_000; s.entities.co1!.ledger.equity_capital -= 500_000_000;
    for (const track of ROAST_TRACKS) {
      const u = roastUpgrade(s, track)!, cash = s.entities.co1!.ledger.cash;
      s = applyInstant(s, [{ type: "upgradeRoastery", track }]).state;
      expect(s.supply.roastery![track]).toBe(1);
      expect(cash - s.entities.co1!.ledger.cash).toBe(u.cost);
      expect(s.supply.roastery!.step).toMatchObject({ week: s.week });
      for (let i = 1; i < roastTop(track); i++) s = applyInstant(s, [{ type: "upgradeRoastery", track }]).state;
      expect(s.supply.roastery![track]).toBe(roastTop(track));
      expect(applyInstant(s, [{ type: "upgradeRoastery", track }]).warnings[0]).toMatch(/as good as it gets/);
    }
    expect(sum(s)).toBe(0);
  });

  it("never hands out more than it roasts, and advises bigger only when it is full", () => {
    const build = (n: number) => { const s = done(hq(n), "roasting"); return applyInstant(s, [{ type: "buildRoastery", city: s.startCity }]).state; };
    const small = build(3), big = build(60);
    for (const s of [small, big]) {
      const w = roasteryWeek(s, s.supply.roastery!);
      expect(w.bottlesKg + w.cafesKg + w.soldKg).toBeLessThanOrEqual(w.canKg + 0.001);
      expect(w.net).toBe(w.beans + w.taste + w.sold + w.bottles - w.run);
    }
    expect(roastUpgrade(small, "size")!.payback).toBeNull();
    const full = roasteryWeek(big, big.supply.roastery!);
    expect(full.cafesKg).toBeLessThan(full.needKg);
    expect(roastUpgrade(big, "size")!.gain).toBeGreaterThan(0);
    expect(bestRoastUpgrade(big)).not.toBeNull();
  });

  it("an old roastery keeps its cold brew and gets room to grow", () => {
    const s = done(hq(8), "roasting", "bottled_cold_brew") as GameState;
    for (const c of s.cities) s.brand[c] = 0.9;
    (s.supply as { roastery: unknown }).roastery = { city: s.startCity, builtWeek: 1, capacityKg: 400, sellSurplus: false, roastedKg: 300, wholesaleKg: 0, savings: 0 };
    s.schemaVersion = 32 as GameState["schemaVersion"];
    const up = migrateState(s), r = up.supply.roastery!;
    expect(ROAST_SIZE[r.size]!.kg).toBeGreaterThanOrEqual(roasteryWeek(up, r).bottlesKg);
    expect(r).toMatchObject({ taste: 0, sales: 0, history: [], earned: 0 });
    expect(sum(resolveWeek(up, []).state)).toBe(0);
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

  it("tells beforehand when the next harvest comes, and it comes that week", () => {
    let s = done(hq(), "roasting", "direct_trade");
    s = applyInstant(s, [{ type: "buyPlantation", origin: "brazil" }, { type: "buyPlantation", origin: "vietnam" }]).state;
    for (let n = 0; n < 3; n++) {
      const next = farmOutlook(s).next!;
      expect(next.week).toBe(Math.min(...s.supply.farms.map((f) => nextHarvestWeek(f, s.week))));
      while (s.week <= next.week) { expect(s.supply.farms.some((f) => f.lastHarvestWeek === next.week)).toBe(false); s = resolveWeek(s, []).state; }
      expect(s.supply.farms.filter((f) => f.lastHarvestWeek === next.week).map((f) => f.origin)).toEqual(next.origins);
    }
  });

  it("compares what the farms bring with what the roastery uses", () => {
    let s = done(hq(4), "roasting", "direct_trade");
    s = applyInstant(s, [{ type: "buildRoastery", city: s.startCity }, { type: "buyPlantation", origin: "ethiopia" }]).state;
    const w = roasteryWeek(s, s.supply.roastery!), week = (w.bottlesKg + w.cafesKg + w.soldKg) * ROAST_LOSS;
    s.supply.greenKg = week * 5.5;
    const o = farmOutlook(s);
    expect(o).toMatchObject({ growKg: 16_500, stockWeeks: 5 });
    expect(o.needKg).toBeCloseTo(week * 52, 3);
    expect(o.share).toBeCloseTo(Math.min(1, 16_500 / (week * 52)), 6);
    s.supply.farms = [];
    expect(farmOutlook(s).next).toBeNull();
  });
});
