import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, RESEARCH, ROAST_LOSS, ORIGINS, ORIGIN_IDS, farmOutlook, farmPromise, tickFarmMarket, applyInstant, ROAST_SIZE, ROAST_TRACKS, bestRoastUpgrade, migrateState, resolveWeek, roastTop, roastUpgrade, roasteryBuildCost, roasteryFixedWeek, roasteryWeek, unitCosts, type GameState, type Origin, type Plantation,
} from "../src";
import { play } from "./helpers";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);

function hq(cafes = 1, seed = 7): GameState {
  const s = structuredClone(play(20, "lisbon", seed).state) as GameState;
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
    // One game alone swings a quarter up or down, so four of them together.
    let gain = 0, said = 0;
    for (const seed of [1, 2, 3, 4]) {
      const base = done(hq(8, seed), "roasting");
      let a = applyInstant(base, [{ type: "buildRoastery", city: base.startCity }]).state;
      let b = base;
      const ahead = () => a.entities.co1!.ledger.cash + roasteryBuildCost(base.startCity) - b.entities.co1!.ledger.cash;
      let begin = 0, before = 0;
      for (let i = 0; i < 14; i++) {
        a = resolveWeek(a, []).state; b = resolveWeek(b, []).state;
        if (i === 3) { begin = ahead(); before = a.supply.roastery!.earned; } // the shelves are full of your own beans by now
      }
      expect(ahead() - begin).toBeGreaterThan(0);
      gain += ahead() - begin; said += a.supply.roastery!.earned - before;
      expect(roasteryFixedWeek(base.startCity)).toBeGreaterThan(0);
    }
    // What the page says it brought is what really came in, give or take a bit.
    expect(said).toBeGreaterThan(gain * 0.75);
    expect(said).toBeLessThan(gain * 1.25);
  });

  it("grows in size, taste and sales, and every step is paid for", () => {
    let s = done(hq(8), "roasting");
    expect(applyInstant(s, [{ type: "upgradeRoastery", track: "size" }]).warnings[0]).toMatch(/Build a roastery/);
    s = applyInstant(s, [{ type: "buildRoastery", city: s.startCity }]).state;
    s.entities.co1!.ledger.cash += 5_000_000_000; s.entities.co1!.ledger.equity_capital -= 5_000_000_000;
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
    // The biggest one also runs: farms for sale, the week and the books.
    for (let i = 0; i < 12; i++) s = resolveWeek(s, []).state;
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

describe("coffee farms", () => {
  const farmer = (n = 4) => { const s = done(hq(n), "roasting", "direct_trade"); s.supply.farmsOpen = undefined; tickFarmMarket(s); return s; };
  const land = (origin: Origin, hectares = 40, boughtWeek = 0): Plantation => ({ id: `f_${origin}_${hectares}`, origin, hectares, boughtWeek, price: 100_000_00, lastHarvestKg: 0, lastHarvestWeek: null });

  it("are bought from a list that changes, not made to order", () => {
    let s = farmer();
    expect(applyInstant(hq(), [{ type: "buyPlantation", offerId: "x" }]).warnings[0]).toMatch(/direct trade/);
    expect(s.supply.forSale).toHaveLength(5);
    expect(new Set(s.supply.forSale.map((x) => ORIGINS[x.origin].tier)).size).toBe(3);
    const first = s.supply.forSale[0]!;
    s = applyInstant(s, [{ type: "buyPlantation", offerId: first.id }]).state;
    expect(s.supply.farms[0]).toMatchObject({ origin: first.origin, name: first.name, hectares: first.hectares });
    expect(s.supply.forSale).toHaveLength(4);
    expect(applyInstant(s, [{ type: "buyPlantation", offerId: first.id }]).warnings[0]).toMatch(/no longer for sale/);
    expect(sum(s)).toBe(0);
    const seen = new Set<string>();
    for (let i = 0; i < 60; i++) { s.week++; tickFarmMarket(s); expect(s.supply.forSale.length).toBeLessThanOrEqual(5); expect(s.supply.forSale.every((x) => x.until > s.week)).toBe(true); s.supply.forSale.forEach((x) => seen.add(x.id)); }
    expect(seen.size).toBeGreaterThan(12);
    expect(seen.size).toBeLessThan(40);
  });

  it("cost money weekly and bring in a harvest once a year, in the week that was promised", () => {
    let s = farmer();
    s.supply.farms = [land("brazil"), land("vietnam"), land("vietnam", 20)];
    for (let n = 0; n < 3; n++) {
      const next = farmOutlook(s).next!;
      while (s.week <= next.week) { expect(s.supply.farms.some((f) => f.lastHarvestWeek === next.week)).toBe(false); s = resolveWeek(s, []).state; }
      expect([...new Set(s.supply.farms.filter((f) => f.lastHarvestWeek === next.week).map((f) => f.origin))]).toEqual(next.origins);
      expect(s.news.some((x) => x.week === next.week && x.text.includes("harvest"))).toBe(true);
    }
    // One country has one kind of weather, for all its farms.
    const [, a, b] = s.supply.farms;
    expect(a!.lastHarvestKg / 40).toBeCloseTo(b!.lastHarvestKg / 20, -1);
    expect(sum(s)).toBe(0);
  });

  it("only help with the kind of bean they grow", () => {
    const s = applyInstant(farmer(), [{ type: "buildRoastery", city: "lisbon" }]).state, none = roasteryWeek(s, s.supply.roastery!);
    expect(none.use.specialty).toBeCloseTo(none.cafesKg + none.soldKg, 6);
    s.supply.green.commodity = 1e6;
    expect(roasteryWeek(s, s.supply.roastery!).net).toBe(none.net);
    s.supply.green.specialty = 1e6;
    expect(roasteryWeek(s, s.supply.roastery!).net).toBeGreaterThan(none.net);
    const vietnam = farmPromise(s, { origin: "vietnam", hectares: 10, price: 1 }), colombia = farmPromise(s, { origin: "colombia", hectares: 10, price: 1 });
    expect(vietnam.useKg).toBe(0);
    expect(colombia.useKg).toBeGreaterThan(5_000);
  });

  it("can't fill a whole year from one country, but can from two", () => {
    const s = applyInstant(farmer(), [{ type: "buildRoastery", city: "lisbon" }]).state, year = () => farmOutlook(s).kinds.find((k) => k.tier === "specialty")!;
    s.supply.farms = [land("colombia", 900)];
    expect(year().share).toBeCloseTo(39 / 52, 2);
    expect(year().months.filter((m) => m < 0.01).length).toBeGreaterThanOrEqual(2);
    s.supply.farms = [land("colombia", 900), land("peru", 900)];
    expect(year().share).toBeCloseTo(1, 6);
  });

  it("are a fair buy everywhere, and only for beans you roast", () => {
    const s = applyInstant(farmer(), [{ type: "buildRoastery", city: "lisbon" }]).state, lots = { commodity: 1e8, specialty: 1e8, single_origin: 1e8 }, nothing = { commodity: 0, specialty: 0, single_origin: 0 };
    for (const o of ORIGIN_IDS) {
      const x = { origin: o, hectares: 10, price: ORIGINS[o].pricePerHa * 10 * 100 };
      expect(farmPromise(s, x, lots).payback!, o).toBeGreaterThan(2);
      expect(farmPromise(s, x, lots).payback!, o).toBeLessThan(4.5);
      expect(farmPromise(s, x, nothing).payback ?? 99, o).toBeGreaterThan(9);
    }
  });

  it("sorts the beans of an older game by what it roasts, and lets old farms go for their price", () => {
    const s = applyInstant(farmer(), [{ type: "buildRoastery", city: "lisbon" }]).state, old = structuredClone(s) as unknown as { schemaVersion: number; supply: Record<string, unknown> };
    old.schemaVersion = 37;
    for (const k of ["green", "ownShare", "forSale", "farmsOpen"]) delete old.supply[k];
    Object.assign(old.supply, { greenKg: 9_000, ownGreenShare: 1, farms: [land("vietnam", 30)] });
    const up = migrateState(old as unknown as GameState), cash = up.entities.co1!.ledger.cash;
    expect(up.supply.green.commodity + up.supply.green.specialty + up.supply.green.single_origin).toBeCloseTo(9_000, -1);
    expect(up.supply.green.specialty).toBeGreaterThan(8_000);
    expect(up.supply.forSale).toHaveLength(5);
    expect("greenKg" in up.supply).toBe(false);
    const sold = applyInstant(up, [{ type: "sellPlantation", farmId: "f_vietnam_30" }]).state;
    expect(sold.entities.co1!.ledger.cash - cash).toBe(100_000_00);
    expect(sum(resolveWeek(up, []).state)).toBe(sum(up));
  });
});
