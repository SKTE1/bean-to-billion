import { describe, expect, it } from "vitest";
import { ACCOUNTS, HOARD_PLANS, applyInstant, chainWeek, chains, hoardAhead, hoardBest, hoardNow, hoardWeek, inboxItems, myChains, newGame, post, resolveWeek, storeBosses, type Decision, type GameState, type HoardPlan } from "../src/index";
import { runHoard } from "../src/hoard";

const books = (s: GameState) => Object.values(s.entities).every((e) => Math.abs(ACCOUNTS.reduce((a, k) => a + e.ledger[k], 0)) < 1);
const act = (s: GameState, ...d: Decision[]) => { const r = applyInstant(s, d); expect(r.warnings).toEqual([]); return r.state; };
/** A group with a supermarket chain, in the middle of the empty streets. */
function start(kind = "food"): GameState {
  let s = newGame({ seed: 11, startCity: "madrid", playerName: "T", companyName: "Bean" }); post(s.entities[s.mainCompanyId]!, [["cash", 2e12], ["equity_capital", -2e12]]);
  s = resolveWeek(s, []).state; s = act(s, { type: "foundStores", name: "Stores" }); s = act(s, { type: "buyChain", chainId: chains(s).find((c) => c.kind === kind && c.city === "madrid")!.id });
  s.crises = { since: 0, dials: {}, next: 1e9, past: [], asked: [], now: { id: "home:1", kind: "home", week: s.week - 9, end: s.week + 60, depth: 1, bite: 1, plan: "hold", planWeek: 0, ran: { hold: 0, save: 0, push: 0 }, extra: 0, later: 0, before: { sales: 0, worth: 0, by: {} }, line: [], start: 0, missed: 0, saved: 0, spent: 0, owed: 0, nextAsk: 1e9 } } as never;
  return s;
}
const silent = () => {};
/** Only the shelves, week after week. */
const until = (s: GameState, stop: (s: GameState) => boolean, most = 60) => { let n = 0; while (!stop(s) && n++ < most) { runHoard(s, silent); s.week++; } return n; };
const PLANS = Object.keys(HOARD_PLANS) as HoardPlan[];

describe("empty shelves", () => {
  it("first sell more than ever, then nearly nothing is left, and in the end they are full again", () => {
    const s = start(); expect(until(s, (x) => !!hoardNow(x))).toBeLessThan(30);
    const h = hoardNow(s)!; expect(h.sold).toBeGreaterThan(1.2); const sold = [h.sold], full = [h.stock];
    until(s, (x) => { const y = hoardNow(x); if (y) { sold.push(y.sold); full.push(y.stock); } return !y; });
    expect(hoardNow(s)).toBeUndefined(); expect(Math.min(...full)).toBeLessThan(0.12); expect(Math.min(...sold)).toBeLessThan(0.75); expect(sold.length).toBeGreaterThan(9); expect(sold.length).toBeLessThan(26);
    until(s, () => false, 60); expect(s.storeGroup!.hoards!.n).toBeLessThanOrEqual(2);
  });
  it("only happen when people stay at home, and only to somebody who sells food", () => {
    const calm = start(); delete calm.crises!.now; until(calm, () => false, 40); expect(hoardNow(calm)).toBeUndefined();
    const freeze = start(); freeze.crises!.now!.kind = "freeze"; until(freeze, () => false, 40); expect(hoardNow(freeze)).toBeUndefined();
    const perfume = start("beauty"); until(perfume, () => false, 40); expect(hoardNow(perfume)).toBeUndefined();
  });
  it("leave a real choice, and own factories help", () => {
    const run = (plan: HoardPlan, own = 0) => { let h = { peak: 0.8, stock: 1, pantry: 0 }, sold = 0, miss = 0, liked = 0; for (let t = 0; t < 12; t++) { const x = hoardWeek(h, t, own, plan); h = { ...h, ...x }; sold += x.sold; miss += x.miss; liked += x.liked; } return { sold, miss, liked }; };
    const [first, ration, pay] = PLANS.map((p) => run(p)) as [ReturnType<typeof run>, ReturnType<typeof run>, ReturnType<typeof run>];
    expect(ration.sold).toBeGreaterThan(first.sold); expect(pay.sold).toBeGreaterThan(ration.sold); expect(pay.liked).toBeGreaterThan(ration.liked); expect(ration.liked).toBeGreaterThan(first.liked);
    for (const p of PLANS) expect(run(p, 0.4).miss).toBeLessThan(run(p).miss);
  });
  it("show in the week of the supermarket, in the choice and on the desk, and the books stay right", () => {
    let s = start(); until(s, (x) => !!hoardNow(x)); const c = myChains(s)[0]!, plain = chainWeek(s, c, { now: true, full: true });
    hoardNow(s)!.sold = 0.6; expect(chainWeek(s, c, { now: true }).sales / plain.sales).toBeCloseTo(0.6, 2); expect(chainWeek(s, c).sales).toBeCloseTo(chainWeek(s, c, { full: true }).sales, -3);
    const x = hoardAhead(s); expect(PLANS.map((p) => p).sort((a, b) => x[b].week - x[a].week)[2]).not.toBe("ration"); expect(PLANS).toContain(hoardBest(s));
    expect(inboxItems(s).some((i) => i.title === "People empty your supermarkets")).toBe(true);
    expect(applyInstant(s, [{ type: "setHoard", plan: null }]).warnings[0]).toMatch(/Nobody else/);
    s = act(s, { type: "setHoard", plan: "pay" }); expect(hoardNow(s)).toMatchObject({ plan: "pay", mine: true }); expect(inboxItems(s).some((i) => i.title === "People empty your supermarkets")).toBe(false);
    for (let i = 0; i < 4; i++) { s = resolveWeek(s, []).state; expect(books(s)).toBe(true); }
    expect(applyInstant(start(), [{ type: "setHoard", plan: "pay" }]).warnings[0]).toMatch(/full/);
  });
  it("are left to the boss when you say nothing", () => {
    let s = start(); s = act(s, { type: "hireStoreBoss", bossId: storeBosses(s).sort((a, b) => b.skill - a.skill)[0]!.id }); until(s, (x) => !!hoardNow(x)); expect(hoardNow(s)!.plan).toBe("first");
    until(s, (x) => (hoardNow(x)?.past.length ?? 9) >= 5); expect(hoardNow(s)!.plan).not.toBe("first");
    s = act(s, { type: "setHoard", plan: "first" }); until(s, (x) => (hoardNow(x)?.past.length ?? 99) >= 8); expect(hoardNow(s)!.plan).toBe("first");
    s = act(s, { type: "setHoard", plan: null }); expect(hoardNow(s)!.mine).toBeUndefined();
  });
});
