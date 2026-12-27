import { describe, expect, it } from "vitest";
import { planFor } from "@b2b/plan";
import {
  ACCOUNTS, CITY_ORDER, MONUMENTS, SIGHTS_MAX, applyInstant, concessionOf, crowdMix, inboxItems, leftText, longerTerm, migrateState, monumentCafePrice, monumentForecast, monumentLoan, monumentPrice, monumentVisitors,
  monumentsIn, neighboursOf, netWorth, newGame, passersPerDay, post, propertyCo, propertyValue, pullOf, resolveWeek, restorePrice, sightsFactor, sightsNear, sightsRent, sightsWhy, type CityId, type GameState, type LandmarkId, type SightEffect,
} from "../src";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const ids = Object.keys(MONUMENTS) as LandmarkId[];
const start = (city: CityId = "lisbon") => newGame({ seed: 7, startCity: city, playerName: "T", companyName: "Bean" });
function rich(city: CityId = "lisbon", money = 2_000_000_000_00): GameState {
  const s = start(city);
  post(s.entities[s.mainCompanyId]!, [["cash", money], ["equity_capital", -money]]);
  return applyInstant(s, [{ type: "foundProperty", name: "Bean Properties", capital: 5_000_000_00 }]).state;
}
const weeks = (s: GameState, n: number) => { for (let i = 0; i < n; i++) s = resolveWeek(s, []).state; return s; };

describe("the streets around a sight", () => {
  it("brings more people the closer a spot lies, within limits", () => {
    for (const city of CITY_ORDER) {
      const s = start(city), seen: SightEffect[] = [];
      for (const l of planFor(city).lots) {
        const f = sightsFactor(s, { city, lot: l.id }), near = sightsNear(s, { city, lot: l.id });
        expect(f).toBeGreaterThanOrEqual(1);
        expect(f).toBeLessThanOrEqual(1 + SIGHTS_MAX);
        seen.push(...near);
        for (const x of near) { expect(x.pct).toBeLessThanOrEqual(pullOf(MONUMENTS[x.id]) + 1e-9); expect(x.metres).toBeLessThanOrEqual(280); }
      }
      for (const m of monumentsIn(city)) {
        const by = seen.filter((x) => x.id === m.id).sort((a, b) => a.metres - b.metres);
        for (let i = 1; i < by.length; i++) if (by[i]!.metres > by[i - 1]!.metres) expect(by[i]!.pct).toBeLessThan(by[i - 1]!.pct);
      }
    }
  }, 30_000);
  it("says why, raises the rent by less, and brings tourists above all", () => {
    const s = start(), city = "lisbon" as const, lot = planFor(city).lots.map((l) => l.id).sort((a, b) => sightsFactor(s, { city, lot: b }) - sightsFactor(s, { city, lot: a }))[0]!;
    const p = { city, lot, districtId: "lisbon:old_town", visibility: 0.5 }, f = sightsFactor(s, p);
    expect(f).toBeGreaterThan(1.15);
    expect(sightsRent(s, p) - 1).toBeCloseTo((f - 1) * 0.6, 9);
    expect(sightsWhy(s, p)!.text).toMatch(/^\+\d+% from .+, \d+ m/);
    expect(sightsWhy(s, { city })).toBeNull();
    expect(passersPerDay(s, p)).toBeCloseTo(passersPerDay(s, { ...p, lot: undefined }) * f, 6);
    const mix = { students: 0.2, office: 0.3, tourists: 0.2, snobs: 0.1, families: 0.2 }, m = crowdMix(s, p, mix);
    expect(Object.values(m).reduce((a, x) => a + x, 0)).toBeCloseTo(1, 9);
    expect(m.tourists).toBeGreaterThan(0.2);
    // Nobody who came before stays away.
    for (const k of Object.keys(mix) as (keyof typeof mix)[]) expect(m[k] * f).toBeGreaterThanOrEqual(mix[k]);
  });
  it("lists the neighbours with distance and direction", () => {
    const s = rich(), all = monumentsIn("lisbon").flatMap((m) => neighboursOf(s, m.id));
    expect(all.length).toBeGreaterThan(0);
    for (const n of all) { expect(n.metres).toBeLessThanOrEqual(280); expect(n.way).toMatch(/north|south|east|west/); }
  });
});

describe("running a monument", () => {
  it("asks tens to hundreds of millions for 4 to 7% a year", () => {
    for (const id of ids) {
      const price = monumentPrice(id) / 100, f = monumentForecast({ ...start(MONUMENTS[id].city), economy: undefined } as unknown as GameState, id);
      expect(price, id).toBeGreaterThanOrEqual(10e6);
      expect(price, id).toBeLessThanOrEqual(700e6);
      expect(f.yieldPct, id).toBeGreaterThan(0.04);
      expect(f.yieldPct, id).toBeLessThan(0.07);
      expect(monumentVisitors(start(MONUMENTS[id].city), id, 30)).not.toBe(monumentVisitors(start(MONUMENTS[id].city), id, 2));
    }
  });
  it("is only for large groups that are in the city", () => {
    const poor = applyInstant(start(), [{ type: "buyMonument", id: "belem_tower" }]);
    expect(poor.warnings[0]).toMatch(/worth/);
    expect(applyInstant(rich("lisbon"), [{ type: "buyMonument", id: "star_arch" }]).warnings[0]).toMatch(/Paris/);
  });
  it("earns what the page promised, keeps the books straight and the net worth whole", () => {
    let s = rich("paris");
    const before = netWorth(s), promised = monumentForecast(s, "star_arch");
    s = applyInstant(s, [{ type: "buyMonument", id: "star_arch" }]).state;
    expect(sum(s)).toBe(0);
    expect(Math.abs(netWorth(s) - before)).toBeLessThan(2);
    s = weeks(s, 52);
    const o = concessionOf(s, "star_arch")!;
    const got = o.history.reduce((a, x) => a + x.result, 0);
    expect(got / promised.result).toBeGreaterThan(0.85);
    expect(got / promised.result).toBeLessThan(1.15);
    expect(o.writtenOff / promised.writeOff).toBeCloseTo(1, 1);
    expect(sum(s)).toBe(0);
    expect(s.modifiers.filter((m) => m.label.startsWith("Host of"))).toHaveLength(1);
  });
  it("pays in parts, opens the café, restores, changes the price and gives it back", () => {
    let s = rich();
    const id = "castle_hill" as const, price = monumentPrice(id);
    s = applyInstant(s, [{ type: "buyMonument", id, parts: true }]).state;
    expect(monumentLoan(s, id)!.balance).toBe(price - Math.round(price * 0.4));
    s = applyInstant(s, [{ type: "monumentCafe", id }, { type: "restoreMonument", id }, { type: "setMonument", id, ticket: "low" }]).state;
    expect(concessionOf(s, id)!.cost).toBe(price + monumentCafePrice(id) + restorePrice(id));
    const during = monumentVisitors(s, id);
    s = weeks(s, 27);
    expect(concessionOf(s, id)).toMatchObject({ restored: true, cafe: true, ticket: "low" });
    expect(monumentVisitors(s, id, 0)).toBeGreaterThan(during);
    expect(monumentForecast(s, id, { ticket: "high" }).result).toBeGreaterThan(monumentForecast(s, id, { ticket: "low" }).result);
    s = applyInstant(s, [{ type: "payMonument", id }]).state;
    expect(monumentLoan(s, id)).toBeUndefined();
    const value = propertyValue(s);
    s = applyInstant(s, [{ type: "leaveMonument", id }]).state;
    expect(concessionOf(s, id)).toBeUndefined();
    expect(propertyValue(s)).toBeLessThan(value);
    expect(sum(s)).toBe(0);
    const e = propertyCo(s)!;
    expect(e.ledger.fixed_assets + e.ledger.accum_depreciation).toBe(0);
  });
  it("offers more years in the last ten, cheaper the earlier you say yes", () => {
    const id = "castle_hill" as const, m = MONUMENTS[id];
    let s = applyInstant(rich(), [{ type: "buyMonument", id }, { type: "monumentCafe", id }]).state;
    expect(leftText(longerTerm(s, id)!.left)).toBe("75 years left");
    expect(longerTerm(s, id)!.opensIn).toBe(65 * 52);
    expect(applyInstant(s, [{ type: "extendMonument", id }]).warnings[0]).toMatch(/last 10 years/);
    concessionOf(s, id)!.until = s.week + 521;
    expect(inboxItems(s).some((x) => x.id === `monument:${id}`)).toBe(false);
    s = weeks(s, 2);
    expect(s.news.some((x) => /offers you 75 more years/.test(x.text))).toBe(true);
    expect(inboxItems(s).find((x) => x.id === `monument:${id}`)!.link).toEqual({ kind: "monument", id });
    const late = structuredClone(s); concessionOf(late, id)!.until = late.week + 40;
    const early = longerTerm(s, id)!;
    expect(early.price).toBeLessThan(longerTerm(late, id)!.price);
    expect(longerTerm(late, id)!.price).toBe(monumentPrice(id));
    const cost = concessionOf(s, id)!.cost, left = early.left;
    const one = applyInstant(s, [{ type: "extendMonument", id }]);
    expect(one.warnings).toEqual([]);
    expect(concessionOf(one.state, id)).toMatchObject({ cafe: true, cost: cost + early.price, until: s.week + left + m.years * 52 });
    expect(applyInstant(one.state, [{ type: "extendMonument", id }]).warnings).toHaveLength(1);
    expect(sum(one.state)).toBe(0);
    // In parts: a part now, the rest is a loan of the city.
    const two = applyInstant(late, [{ type: "extendMonument", id, parts: true }]).state;
    expect(monumentLoan(two, id)!.balance).toBe(monumentPrice(id) - Math.round(monumentPrice(id) * 0.4));
    expect(sum(weeks(two, 45))).toBe(0);
  });
  it("ends with the concession, and loads saves without monuments", () => {
    let s = rich();
    s = applyInstant(s, [{ type: "buyMonument", id: "belem_tower" }]).state;
    concessionOf(s, "belem_tower")!.until = s.week + 3;
    s = weeks(s, 4);
    expect(concessionOf(s, "belem_tower")).toBeUndefined();
    expect(sum(s)).toBe(0);
    const old = structuredClone(s) as GameState;
    delete old.monuments;
    expect(migrateState(old).monuments).toEqual({ owned: {} });
  });
});
