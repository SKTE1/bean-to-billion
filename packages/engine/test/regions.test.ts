import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, CITIES, DEPOT_WEEKS, OPEN_WEEKS, STORE_REGIONS, allStores, applyInstant, chainWorth, chains, depotCost, depotReady, depotWeek, depotsWeek, fullChains, fullText, groupMoney, inboxItems, myChains, newGame, nextRegions, openRegions, outCost, outGain, outIn, post, regionLook, regionOf, resolveWeek, roomFor, roomOut, wiseOut,
  type CityId, type Decision, type GameState,
} from "../src/index";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const act = (s: GameState, ...d: Decision[]) => applyInstant(s, d);
const ID = "madrid-food", REGION = "madrid:valencia";
/** A supermarket chain in Madrid that is as big as the city allows, and money enough. */
function full(): GameState {
  let s = resolveWeek(newGame({ seed: 11, startCity: "madrid", playerName: "T", companyName: "Bean" }), []).state;
  post(s.entities[s.mainCompanyId]!, [["cash", 2_000_000_000_00], ["equity_capital", -2_000_000_000_00]]);
  s = act(s, { type: "foundStores", name: "Test Stores" }, { type: "buyChain", chainId: ID }).state;
  const c = s.chains![ID]!; c.stores = roomFor(c).best; c.look = 0.9; c.liked = 0.7;
  return s;
}
const weeks = (s: GameState, n: number) => { for (let i = 0; i < n; i++) s = resolveWeek(s, []).state; return s; };

describe("chains outside the city", () => {
  it("has three regions around every city, each with its own place on the map", () => {
    for (const city of Object.keys(CITIES) as CityId[]) { const l = STORE_REGIONS.filter((r) => r.city === city); expect(l.length).toBe(3); expect(new Set(l.map((r) => r.at)).size).toBe(3); }
    expect(new Set(STORE_REGIONS.map((r) => r.id)).size).toBe(30);
  });
  it("says when a city is full, and what would come next", () => {
    const s = full(); expect(fullChains(s).map((c) => c.id)).toEqual([ID]); expect(fullText(s)).toContain("no room left in Madrid");
    expect(inboxItems(s).some((x) => x.id === "regions")).toBe(true);
    const next = nextRegions(s); expect(next.every((x) => x.r.city === "madrid")).toBe(true); expect(next.length).toBe(3);
    expect([...next].sort((a, b) => a.years - b.years)).toEqual(next);
  });
  it("needs a depot first, that is paid once and takes its time", () => {
    let s = full(); const r = regionOf(REGION)!, money = groupMoney(s);
    expect(act(s, { type: "openOut", chainId: ID, regionId: REGION, n: 2 }).warnings.length).toBe(1);
    const x = act(s, { type: "openRegion", regionId: REGION }); expect(x.warnings).toEqual([]); s = x.state;
    expect(money - groupMoney(s)).toBe(depotCost(r)); expect(act(s, { type: "openRegion", regionId: REGION }).warnings.length).toBe(1);
    expect(act(s, { type: "openRegion", regionId: "london:manchester" }).warnings.length).toBe(1);
    expect(depotsWeek(s)).toBe(0); s = weeks(s, DEPOT_WEEKS - 1); expect(depotReady(s, REGION)).toBe(false); s = weeks(s, 1); expect(depotReady(s, REGION)).toBe(true);
    expect(depotsWeek(s)).toBe(depotWeek(r)); expect(openRegions(s, s.chains![ID]!).map((k) => k.id)).toEqual([REGION]); expect(sum(s)).toBe(0);
  });
  it("sells more with stores out there, and keeps to the room", () => {
    let s = weeks(act(full(), { type: "openRegion", regionId: REGION }).state, DEPOT_WEEKS); const r = regionOf(REGION)!, c = () => s.chains![ID]!, here = c().stores, worth = chainWorth(s, c()), n = Math.max(1, Math.min(3, wiseOut(s, c(), r)));
    expect(outGain(s, c(), r, n)).toBeGreaterThan(0);
    const money = groupMoney(s), cost = outCost(s, c(), r, n), x = act(s, { type: "openOut", chainId: ID, regionId: REGION, n }); expect(x.warnings).toEqual([]); s = x.state;
    expect(money - groupMoney(s)).toBe(cost); expect(act(s, { type: "openOut", chainId: ID, regionId: REGION, n: 1 }).warnings.length).toBe(1);
    s = weeks(s, OPEN_WEEKS); expect(outIn(c(), REGION)).toBe(n); expect(c().outNew).toBeUndefined(); expect(allStores(c())).toBe(here + n); expect(chainWorth(s, c())).toBeGreaterThan(worth * 0.8);
    expect(regionLook(s, r).stores).toBe(n); expect(regionLook(s, r).now).toBeGreaterThan(0);
    c().out = { [REGION]: roomOut(c(), r) }; expect(act(s, { type: "openOut", chainId: ID, regionId: REGION, n: 1 }).warnings.length).toBe(1); expect(sum(s)).toBe(0);
  });
  it("closes a depot only when nobody needs it, and a sold chain leaves nothing behind", () => {
    let s = weeks(act(full(), { type: "openRegion", regionId: REGION }).state, DEPOT_WEEKS); s.chains![ID]!.out = { [REGION]: 2 };
    expect(act(s, { type: "closeRegion", regionId: REGION }).warnings.length).toBe(1);
    s = act(s, { type: "sellChain", chainId: ID }).state; expect(myChains(s).length).toBe(0); expect(chains(s).find((c) => c.id === ID)?.out).toBeUndefined();
    const x = act(s, { type: "closeRegion", regionId: REGION }); expect(x.warnings).toEqual([]); expect(x.state.storeGroup!.regions![REGION]).toBeUndefined(); expect(sum(x.state)).toBe(0);
  });
  it("lets the boss open the stores", () => {
    let s = weeks(act(full(), { type: "openRegion", regionId: REGION }).state, DEPOT_WEEKS); const G = s.storeGroup!;
    G.boss = { id: "b", name: "Bo Test", skill: 0.8, salaryWeek: 10_000_00 }; G.purse = "profit"; G.extra = 5_000_000_00; if (G.plan) G.plan = "grow";
    s = weeks(s, 40); expect(outIn(s.chains![ID]!, REGION)).toBeGreaterThan(0); expect(outIn(s.chains![ID]!, REGION)).toBeLessThanOrEqual(roomOut(s.chains![ID]!, regionOf(REGION)!)); expect(sum(s)).toBe(0);
  });
});
