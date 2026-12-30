import { describe, expect, it } from "vitest";
import { shelfWantsKg } from "../src/shelves";
import {
  ACCOUNTS, CHAIN_TAX, GOOD_YEARS, STORES_MIN_VALUE, STORE_STEP, USUAL_RIVAL, applyInstant, bossAdds, bossBuilds, bossKitty, bossPlan, chainAsk, chainForecast, chainRefitCost, chainWeek, chains, groupMoney, myChains, newGame, openCost, openGain, post, resolveWeek, roomFor, storeBosses, storeCo, storeSeason, storesValue, valuation, wiseOpen, type Decision, type GameState,
} from "../src/index";

/** A game with money to spend. */
function rich(money = 900_000_000_00): GameState {
  let s = newGame({ seed: 11, startCity: "madrid", playerName: "T", companyName: "Bean" });
  s = resolveWeek(s, []).state;
  post(s.entities[s.mainCompanyId]!, [["cash", money], ["equity_capital", -money]]);
  return s;
}
const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const act = (s: GameState, ...d: Decision[]) => { const r = applyInstant(s, d); return r; };
const started = () => { const r = act(rich(), { type: "foundStores", name: "Test Stores" }); expect(r.warnings).toEqual([]); return r.state; };

describe("chains of stores", () => {
  it("needs a big company, and every city has three chains", () => {
    const poor = resolveWeek(newGame({ seed: 11, startCity: "madrid", playerName: "T", companyName: "Bean" }), []).state;
    expect(valuation(poor).equity).toBeLessThan(STORES_MIN_VALUE);
    expect(act(poor, { type: "foundStores", name: "x" }).warnings.length).toBe(1);
    const s = started();
    expect(chains(s).filter((c) => c.city === "madrid").map((c) => c.kind).sort()).toEqual(["beauty", "food", "home"]);
  });
  it("sells more of your coffee when your supermarkets sell more", () => {
    let s = started(); const c = chains(s).find((x) => x.city === "madrid" && x.kind === "food")!, x = { since: -99, pack: "fine" as const }, kg = () => shelfWantsKg(s, "madrid", x, 0), before = kg();
    s = act(s, { type: "buyChain", chainId: c.id }).state; expect(kg()).toBeGreaterThan(before);
    s = resolveWeek(s, []).state; const mine = s.chains![c.id]!, week = mine.history.at(-1)!, a = kg(); week.sales *= 1.3; expect(kg()).toBeCloseTo(a * 1.3, 0);
    // A supermarket with a name of your own next to it adds its part.
    s.chains!["own1-madrid"] = { ...structuredClone(mine), id: "own1-madrid", label: "own1", stores: 2, history: [{ ...week, sales: week.sales / 10 }] }; expect(kg()).toBeCloseTo(a * 1.43, 0);
  });
  it("is paid once, for the price on the page", () => {
    const s = started(), c = chains(s).find((x) => x.city === "madrid" && x.kind === "beauty")!, ask = chainAsk(s, c), before = groupMoney(s);
    const r = act(s, { type: "buyChain", chainId: c.id });
    expect(r.warnings).toEqual([]);
    expect(before - groupMoney(r.state)).toBe(ask + Math.round(ask * CHAIN_TAX));
    expect(myChains(r.state).map((x) => x.id)).toEqual([c.id]); expect(sum(r.state)).toBe(0);
    expect(act(r.state, { type: "buyChain", chainId: c.id }).warnings.length).toBe(1);
    // It counts for what you paid, not for less, right after the deal.
    expect(storesValue(r.state)).toBeGreaterThan(ask * 0.9);
  });
  it("feels bad times in its own way: people at home buy more food and less perfume", () => {
    const s = rich(), sold = (kind: string, now: boolean) => { const c = { ...chains(s).find((x) => x.kind === kind)!, since: s.week, mods: [] }; return chainWeek(s, c, { now }).sales; };
    for (const k of ["food", "beauty", "home"]) expect(sold(k, true)).toBe(sold(k, false));
    s.crises = { next: 1e9, past: [], asked: [], now: { id: "x", kind: "home", week: s.week - 12, end: s.week + 24, depth: 1, bite: 1, plan: "hold", extra: 0 } } as never;
    expect(sold("food", true) / sold("food", false)).toBeGreaterThan(1.1); expect(sold("home", true) / sold("home", false)).toBeGreaterThan(1.05); expect(sold("beauty", true) / sold("beauty", false)).toBeLessThan(0.75);
    expect(storeSeason("beauty", 50)).toBeGreaterThan(1.4); expect(storeSeason("food", 20)).toBe(1);
  });
  it("refuses what is not in your cities or too dear", () => {
    const s = started(), away = chains(s).find((x) => x.city === "london")!;
    expect(act(s, { type: "buyChain", chainId: away.id }).warnings.length).toBe(1);
    const e = storeCo(s)!; for (const x of [s.entities[s.mainCompanyId]!, e]) post(x, [["cash", 100 - x.ledger.cash], ["equity_capital", x.ledger.cash - 100]]);
    expect(act(s, { type: "buyChain", chainId: chains(s).find((x) => x.city === "madrid")!.id }).warnings.length).toBe(1);
  });
  it("earns about what was promised, and refits and new stores do their work", () => {
    let s = started(); const id = "madrid-beauty"; s = act(s, { type: "buyChain", chainId: id }).state;
    const today = chainForecast(s, s.chains![id]!).today, look = s.chains![id]!.look, stores = s.chains![id]!.stores;
    s = resolveWeek(s, []).state;
    expect(Math.abs(s.chains![id]!.history.at(-1)!.profit * 0.75 - today)).toBeLessThan(Math.abs(today) * 0.6);
    const m = groupMoney(s), fix = chainRefitCost(s.chains![id]!), r = act(s, { type: "refitChain", chainId: id }); expect(r.warnings).toEqual([]);
    expect(m - groupMoney(r.state)).toBe(fix); s = r.state;
    const n = groupMoney(s), o = act(s, { type: "openStores", chainId: id }); expect(o.warnings).toEqual([]); expect(n - groupMoney(o.state)).toBe(openCost(s.chains![id]!, STORE_STEP)); s = o.state;
    for (let i = 0; i < 15; i++) s = resolveWeek(s, []).state;
    expect(s.chains![id]!.look).toBeGreaterThan(look + 0.1); expect(s.chains![id]!.stores).toBe(stores + STORE_STEP);
    expect(sum(s)).toBe(0);
  });
  it("lets you choose how many new stores, keeps the promise, and says when the city has enough", () => {
    let s = started(); const id = "madrid-beauty"; s = act(s, { type: "buyChain", chainId: id }).state;
    s = act(s, { type: "hireStoreBoss", bossId: [...storeBosses(s)].sort((x, y) => y.skill - x.skill)[0]!.id }, { type: "setStorePurse", purse: "none" }).state; s.storeGroup!.nextScene = 99_999; const c = s.chains![id]!, { best, most } = roomFor(c);
    c.rival = { name: "Test", strength: USUAL_RIVAL }; c.look = 0.9; c.liked = 0.7; c.ownBrand = 0.3; c.goal = 0.3; c.stores = 18; const wise = wiseOpen(s, c);
    expect(wise).toBeGreaterThan(0); expect(openCost(c)).toBeLessThanOrEqual(52 * GOOD_YEARS * openGain(s, c, 1, c.stores + wise - 1));
    // The more there are, the less one more brings, and past the full city it is no good plan.
    expect(openGain(s, c, 1, best + 3)).toBeLessThan(openGain(s, c, 1, best - 1)); c.stores = best + 3; expect(wiseOpen(s, c)).toBe(0); c.stores = 18;
    const run = (n: number) => { const r = n ? act(s, { type: "openStores", chainId: id, n }) : { state: s, warnings: [] }; expect(r.warnings).toEqual([]); let x = r.state, sum = 0; for (let i = 0; i < 65; i++) { x = resolveWeek(x, []).state; if (i >= 52) sum += x.chains![id]!.history.at(-1)!.profit; } return { x, week: (sum / 13) * 0.75 }; };
    const without = run(0), more = run(3), promise = openGain(s, c, 3); expect(more.x.chains![id]!.stores).toBe(21); expect(Math.abs(more.week - without.week - promise)).toBeLessThan(promise * 0.35);
    // Never more than the city holds, and no nonsense.
    c.stores = most - 1; expect(act(s, { type: "openStores", chainId: id, n: 10 }).state.chains![id]!.opening!.stores).toBe(1); c.stores = most; expect(act(s, { type: "openStores", chainId: id, n: 1 }).warnings.length).toBe(1);
  });
  it("has a boss who spends only what the stores earned", () => {
    let s = started(); for (const id of ["madrid-beauty", "madrid-home"]) s = act(s, { type: "buyChain", chainId: id }).state;
    s = act(s, { type: "hireStoreBoss", bossId: storeBosses(s)[0]!.id }, { type: "setStorePurse", purse: "profit" }).state;
    expect(s.storeGroup!.boss).toBeTruthy();
    let earned = 0; for (let i = 0; i < 60; i++) { s = resolveWeek(s, []).state; for (const c of myChains(s)) earned += c.history.at(-1)!.profit; }
    expect(myChains(s).some((c) => c.ownBrand > 0.2)).toBe(true); expect(earned).toBeGreaterThan(0);
    // With "No, I decide" nothing is built any more.
    s = act(s, { type: "setStorePurse", purse: "none" }).state; for (let i = 0; i < 16; i++) s = resolveWeek(s, []).state;
    expect(myChains(s).every((c) => !c.refit && !c.opening)).toBe(true);
  });
  it("has a boss who puts the profit into new stores, and says what the money is for", () => {
    let s = act(started(), { type: "buyChain", chainId: "madrid-home" }).state; const c0 = s.chains!["madrid-home"]!; c0.stores = 9; c0.look = 1;
    s = act(s, { type: "hireStoreBoss", bossId: [...storeBosses(s)].sort((x, y) => y.skill - x.skill)[0]!.id }).state;
    // What you pay for yourself is not taken from what the boss may spend.
    s = act(s, { type: "openStores", chainId: "madrid-home", n: 1 }).state; for (let i = 0; i < 15; i++) s = resolveWeek(s, []).state;
    const c = s.chains!["madrid-home"]!; expect(c.stores).toBeGreaterThanOrEqual(10); expect(wiseOpen(s, c)).toBeGreaterThan(1);
    s.storeGroup!.kitty = 0; delete c.opening; c.look = 1; const week = bossAdds(s); expect(week).toBeGreaterThan(0); expect(bossPlan(s)!.text).toMatch(/^Saves for a new store for .*weeks to go$/); expect(bossPlan(s)).toMatchObject({ have: 0, need: openCost(c) });
    const next = resolveWeek(s, []).state; expect(bossKitty(next)).toBe(week); expect(next.chains!["madrid-home"]!.opening).toBeUndefined();
    // Money for two: both are built, and the pot is empty again. The store company may be empty itself: the group pays.
    s.storeGroup!.kitty = openCost(c, 2) - week; const e = storeCo(s)!, main = s.entities[s.mainCompanyId]!, x = e.ledger.cash; post(e, [["cash", -x], ["equity_capital", x]]); post(main, [["cash", x], ["equity_capital", -x]]);
    const built = resolveWeek(s, []).state; expect(built.chains!["madrid-home"]!.opening!.stores).toBe(2); expect(bossKitty(built)).toBe(0); expect(sum(built)).toBe(0);
    // Little money in the group: the boss waits. And "no" is no, also with money ready.
    const off = act(s, { type: "setStorePurse", purse: "none" }).state; expect(bossBuilds(off)).toBe(false); expect(bossPlan(off)).toBeNull(); expect(resolveWeek(off, []).state.chains!["madrid-home"]!.opening).toBeUndefined();
    const given = act(off, { type: "setStorePurse", purse: "none", extra: 1_000_000_00 }).state; expect(bossAdds(given)).toBe(1_000_000_00); expect(bossBuilds(given)).toBe(true);
    const m = groupMoney(s) - openCost(c), poor = structuredClone(s); post(poor.entities[poor.mainCompanyId]!, [["cash", -m], ["equity_capital", m]]); expect(bossPlan(poor)!.text).toContain("on your balance"); expect(resolveWeek(poor, []).state.chains!["madrid-home"]!.opening).toBeUndefined();
  });
  it("can be sold again, for less than a chain in good shape", () => {
    let s = started(); s = act(s, { type: "buyChain", chainId: "madrid-home" }).state; const m = groupMoney(s), r = act(s, { type: "sellChain", chainId: "madrid-home" });
    expect(r.warnings).toEqual([]); expect(groupMoney(r.state)).toBeGreaterThan(m); expect(myChains(r.state)).toEqual([]); expect(sum(r.state)).toBe(0);
    expect(groupMoney(r.state) - m).toBeLessThan(s.chains!["madrid-home"]!.paid!);
  });
  it("can be proposed by the growth officer: approving buys it and makes the stores new", () => {
    const s = started(), c = s.chains!["madrid-home"]!; c.eager = s.week + 20; c.look = 0.5;
    s.proposals.push({ id: "p-chain", week: s.week, kind: "chain", listingId: "", chainId: c.id, city: c.city, upfront: 0, estWeeklyProfit: 0, estVisitsPerDay: 0, estPaybackWeeks: null, confidence: "high", note: "" } as unknown as GameState["proposals"][number]);
    const r = act(s, { type: "approveProposal", proposalId: "p-chain" });
    expect(r.warnings).toEqual([]); expect(myChains(r.state).map((x) => x.id)).toEqual([c.id]); expect(r.state.chains![c.id]!.refit).toBeTruthy(); expect(r.state.proposals.some((p) => p.id === "p-chain")).toBe(false); expect(sum(r.state)).toBe(0);
  });
});
