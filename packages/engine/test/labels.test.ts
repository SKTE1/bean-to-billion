import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, DIMS, FORMULA, KEEP_AN_EYE, LABEL_WEEKS, applyInstant, askText, branchIn, branches, ceoChoices, chainWeek, chainWorth, chains, changeCost, convertCost, convertGain, fitOf, gripGoal, groupMoney, labelFor, labels, myChains, newGame, opinions, post, resolveWeek, storeCo, storeCost, storesOf, taste, type Decision, type Formula, type GameState, type StoreLabel,
} from "../src/index";

function rich(money = 900_000_000_00): GameState {
  let s = newGame({ seed: 11, startCity: "madrid", playerName: "T", companyName: "Bean" });
  s = resolveWeek(s, []).state;
  post(s.entities[s.mainCompanyId]!, [["cash", money], ["equity_capital", -money]]);
  return s;
}
const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const act = (s: GameState, ...d: Decision[]) => applyInstant(s, d);
const ok = (s: GameState, ...d: Decision[]) => { const r = act(s, ...d); expect(r.warnings).toEqual([]); return r.state; };
const weeks = (s: GameState, n: number, each: (s: GameState) => GameState = (x) => x) => { for (let i = 0; i < n; i++) s = each(resolveWeek(s, []).state); return s; };
/** The way shoppers of Madrid like most (0) or least (2). */
const way = (s: GameState, at: 0 | 2): Formula => Object.fromEntries(DIMS.map((d) => { const t = taste(s, "beauty", "madrid", d), order = [0, 1, 2].sort((a, b) => t[b]! - t[a]!); return [d, FORMULA[d].options[order[at]!]!.id]; })) as unknown as Formula;
const L = (s: GameState): StoreLabel => labelFor(s, "beauty")!;
const begun = (at: 0 | 2 = 0) => { const s = ok(rich(), { type: "foundStores", name: "Stores" }); return ok(s, { type: "startLabel", kind: "beauty", city: "madrid", name: "Maren", color: "#2f7d6b", formula: way(s, at) }); };
/** Three stores and a CEO with money. */
const grown = (extra = 500_000_00) => { let s = weeks(begun(), 12); s = weeks(ok(s, { type: "openLabel", labelId: L(s).id, city: "madrid", n: 2 }), 10); s = ok(s, { type: "hireCeo", labelId: L(s).id, bossId: ceoChoices(s, L(s))[0]!.id }); return ok(s, { type: "setLabel", labelId: L(s).id, extra }); };

describe("a chain of your own", () => {
  it("starts with one store, paid once, and one of every kind", () => {
    const s = ok(rich(), { type: "foundStores", name: "Stores" }), f = way(s, 0), before = groupMoney(s), r = ok(s, { type: "startLabel", kind: "beauty", city: "madrid", name: "Maren", color: "#2f7d6b", formula: f });
    expect(before - groupMoney(r)).toBe(storeCost("beauty", "madrid", f)); expect(sum(r)).toBe(0);
    expect(storesOf(r, L(r))).toBe(0); expect(branchIn(r, L(r), "madrid")!.opening?.stores).toBe(1);
    expect(act(r, { type: "startLabel", kind: "beauty", city: "madrid", name: "Again", color: "#2f7d6b", formula: f }).warnings.length).toBe(1);
    expect(act(r, { type: "startLabel", kind: "food", city: "london", name: "Away", color: "#2f7d6b", formula: f }).warnings.length).toBe(1);
    const open = weeks(r, LABEL_WEEKS + 1); expect(storesOf(open, L(open))).toBe(1); expect(sum(open)).toBe(0);
  });
  it("shoppers say what they think, one thing after the other", () => {
    let s = weeks(begun(2), LABEL_WEEKS); const said: number[] = [];
    for (let i = 0; i < 7; i++) { s = resolveWeek(s, []).state; said.push(opinions(s, L(s), branches(s, L(s))[0]!).filter((o) => o.mood).length); }
    expect(said).toEqual([...said].sort((a, b) => a - b)); expect(said[0]).toBeLessThan(3); expect(said.at(-1)).toBe(4);
    const all = opinions(s, L(s), branches(s, L(s))[0]!); expect(all.every((o) => o.mood === "no" && o.quote.length > 5)).toBe(true);
    const good = weeks(begun(0), 16); expect(opinions(good, L(good), branches(good, L(good))[0]!).every((o) => o.mood === "love")).toBe(true);
  });
  it("a store that fits earns, one that does not loses, and changing costs what the page says", () => {
    const good = weeks(begun(0), 40), bad = weeks(begun(2), 40), profit = (s: GameState) => chainWeek(s, branches(s, L(s))[0]!).profit;
    expect(fitOf(good, "beauty", "madrid", L(good))).toBeGreaterThan(fitOf(bad, "beauty", "madrid", L(bad)) + 0.5);
    expect(profit(good)).toBeGreaterThan(0); expect(profit(bad)).toBeLessThan(0);
    const to = way(bad, 0), dim = DIMS.find((d) => d === "feel" && L(bad)[d] !== to[d])!, cost = changeCost(bad, L(bad), dim, to[dim]), before = groupMoney(bad), r = ok(bad, { type: "setFormula", labelId: L(bad).id, dim, to: to[dim] });
    expect(cost).toBeGreaterThan(0); expect(before - groupMoney(r)).toBe(cost); expect(sum(r)).toBe(0); expect(profit(r)).toBeGreaterThan(profit(bad));
    expect(ok(r, { type: "setFormula", labelId: L(r).id, dim, to: to[dim] }).entities).toEqual(r.entities);
  });
  it("a CEO opens stores from the money you give, and only from that", () => {
    const s = grown(0), id = L(s).id, stop = weeks(ok(s, { type: "setLabel", labelId: id, grow: false }), 30), go = weeks(ok(s, { type: "setLabel", labelId: id, extra: 500_000_00 }), 60);
    expect(storesOf(stop, L(stop))).toBe(3); expect(L(stop).kitty).toBe(0);
    expect(storesOf(go, L(go))).toBeGreaterThan(5); expect(L(go).kitty).toBeGreaterThanOrEqual(0); expect(sum(go)).toBe(0);
    // Turned off for its only city, nothing opens.
    const off = weeks(ok(s, { type: "setLabel", labelId: id, extra: 500_000_00, city: "madrid" }), 30); expect(storesOf(off, L(off))).toBe(3);
  });
  it("growing fast costs quality, and alone you can only watch a few stores", () => {
    const s = grown(2_500_000_00), id = L(s).id, calm = weeks(ok(s, { type: "setLabel", labelId: id, pace: "calm" }), 40), fast = weeks(ok(s, { type: "setLabel", labelId: id, pace: "fast" }), 40);
    expect(storesOf(fast, L(fast))).toBeGreaterThan(storesOf(calm, L(calm))); expect(L(fast).grip).toBeLessThan(L(calm).grip);
    const alone = ok(s, { type: "fireCeo", labelId: id }); expect(gripGoal(alone, L(alone))).toBe(1); expect(gripGoal(alone, L(alone), 5)).toBeLessThan(1 - 0.05 * KEEP_AN_EYE);
  });
  it("asks you things: every answer costs what it says, and silence is answered too", () => {
    let s = grown(), seen = 0; const kinds = new Set<string>();
    for (let i = 0; i < 150 && seen < 6; i++) {
      s = resolveWeek(s, []).state; const l = L(s), a = l.ask; if (!a) continue;
      if (!kinds.has(a.kind)) {
        kinds.add(a.kind); seen++; const t = askText(s, l, a); expect(t.options.length).toBeGreaterThan(1);
        t.options.forEach((o, pick) => { const before = groupMoney(s), r = act(s, { type: "answerLabel", labelId: l.id, pick }); expect(r.warnings, `${a.kind} ${pick}`).toEqual([]); expect(before - groupMoney(r.state), `${a.kind} ${pick}`).toBe(o.cost ?? 0); expect(L(r.state).ask).toBeUndefined(); expect(sum(r.state)).toBe(0); });
      }
      if (seen === 1) { const q = weeks(s, 6); expect(L(q).ask).toBeUndefined(); }
      s = ok(s, { type: "answerLabel", labelId: l.id, pick: askText(s, l, a).options.length - 1 });
    }
    expect(seen).toBeGreaterThan(4);
  });
  it("turns a chain you took over into your own, together with the stores you had there", () => {
    let s = ok(grown(0), { type: "buyChain", chainId: "madrid-beauty" }); const c = s.chains!["madrid-beauty"]!, had = storesOf(s, L(s)) + (branchIn(s, L(s), "madrid")!.opening?.stores ?? 0);
    s = ok(s, { type: "setLabel", labelId: L(s).id, grow: false }); s = weeks(s, 9);
    const n = s.chains![c.id]!.stores, cost = convertCost(L(s), s.chains![c.id]!), gain = convertGain(s, L(s), s.chains![c.id]!), was = chainWeek(s, s.chains![c.id]!).profit + chainWeek(s, branchIn(s, L(s), "madrid")!).profit, before = groupMoney(s), r = ok(s, { type: "convertChain", chainId: c.id });
    expect(before - groupMoney(r)).toBe(cost); expect(act(r, { type: "convertChain", chainId: c.id }).warnings.length).toBe(1);
    const done = weeks(r, 14), all = chains(done).filter((x) => x.label === L(done).id); expect(all.length).toBe(1); expect(all[0]!.stores).toBeGreaterThanOrEqual(n + had - 1); expect(all[0]!.name).toBe("Maren"); expect(sum(done)).toBe(0);
    // The forecast points the right way a year later.
    const later = weeks(done, 60); expect(gain).toBeGreaterThan(0); expect(chainWeek(later, branchIn(later, L(later), "madrid")!, { plain: true }).profit).toBeGreaterThan(was);
    // Sold again, the chain that was there gets its own name back.
    const sold = ok(later, { type: "stopLabel", labelId: L(later).id }); expect(labels(sold)).toEqual([]); expect(chains(sold).some((x) => x.label)).toBe(false); expect(sold.chains!["madrid-beauty"]!.name).not.toBe("Maren"); expect(myChains(sold)).toEqual([]); expect(sum(sold)).toBe(0);
  });
  it("sells for what the page says, and plays the same every time", () => {
    const s = grown(), worth = branches(s, L(s)).reduce((a, c) => a + chainWorth(s, c), 0), pay = L(s).ceo!.salaryWeek * 8, before = groupMoney(s), r = ok(s, { type: "stopLabel", labelId: L(s).id });
    expect(groupMoney(r) - before).toBe(worth - pay); expect(storeCo(r)).toBeDefined(); expect(resolveWeek(r, []).state.storeGroup?.labels ?? []).toEqual([]);
    expect(JSON.stringify(weeks(s, 5))).toBe(JSON.stringify(weeks(JSON.parse(JSON.stringify(s)) as GameState, 5)));
  });
});
