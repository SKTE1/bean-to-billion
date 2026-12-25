import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, applyInstant, fundBlocked, fundHoldings, launchQuote, migrateState, netWorthParts, packagesLeft, post, resolveWeek, ROUND_WEEKS, roundLeft, runFunds, type FundSettings, type GameState,
} from "../src";
import { play } from "./helpers";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const SET: FundSettings = { target: "both", risk: "balanced", deploy: 0.9, speed: "fast", on: true };

function rich(): GameState {
  const s = structuredClone(play(20).state) as GameState;
  s.ownListing = { ticker: "BEAN", listedWeek: s.week, price: 3_000_00, history: [], sentiment: 0, expectedQ: 0, lastQ: 0, reportsAt: s.week + 13, raised: 0 } as never;
  post(s.entities[s.mainCompanyId]!, [["cash", 50_000_000_00], ["equity_capital", -50_000_000_00]]);
  return s;
}

describe("fund manager", () => {
  it("is locked for a small company", () => {
    expect(fundBlocked(play(10).state)).toMatch(/worth/);
  });

  it("raises a fund, earns fees, buys, then sells and pays everyone back", () => {
    let s = rich();
    expect(fundBlocked(s)).toBeNull();
    const q = launchQuote(s, 0.1);
    const cash0 = s.entities[s.mainCompanyId]!.ledger.cash;
    s = applyInstant(s, [{ type: "launchFund", commit: 0.1, settings: SET }]).state;
    const f = Object.values(s.funds!)[0]!;
    expect(f.size).toBe(q.size);
    expect(s.entities[s.mainCompanyId]!.ledger.cash).toBe(cash0 - q.yourCommit);
    expect(f.lps.reduce((a, l) => a + l.commit, 0) + f.yourCommit).toBe(f.size);
    expect(fundBlocked(s)).toMatch(/still investing/);
    expect(s.fundHouse?.city).toBe(s.hqCity ?? s.startCity);
    for (let i = 0; i < 26; i++) s = resolveWeek(s, []).state;
    const g = s.funds![f.id]!;
    expect(g.feesEarned).toBeGreaterThan(0);
    expect(fundHoldings(s, g).length).toBeGreaterThan(0);
    expect(netWorthParts(s).some((p) => p.kind === "funds")).toBe(true);
    expect(sum(s)).toBe(0);
    // Jump to the end of its life: everything is sold and paid back.
    s.week = g.closeBy;
    runFunds(s, () => {});
    expect(g.phase).toBe("closed");
    expect(g.distributed).toBeGreaterThan(0);
    expect(fundHoldings(s, g).length).toBe(0);
    expect(sum(s)).toBe(0);
    expect(fundBlocked(s)).toBeNull();
  });

  const steer = (s: GameState, x: Partial<FundSettings>) => applyInstant(s, [{ type: "launchFund", commit: 0.1, settings: { ...SET, ...x } }]).state;

  it("joins a startup round before you can buy, and only once", () => {
    let s = steer(rich(), { target: "startups", risk: "risky" }), seen = 0;
    const f = Object.keys(s.funds!)[0]!;
    for (let i = 0; i < 16; i++) {
      s = resolveWeek(s, []).state;
      for (const st of Object.values(s.startups)) {
        const r = st.round;
        if (!r?.fundPaid) continue;
        if (r.closesWeek - s.week === ROUND_WEEKS - 1) seen++;
        expect(st.shareholders[f]).toBeGreaterThan(0);
        expect(roundLeft(r)).toBe(r.raise - r.youPaid - r.fundPaid);
        // Buy everything that is left: the round is then exactly full.
        for (const pct of packagesLeft(st)) s = applyInstant(s, [{ type: "investStartup", startupId: st.id, how: { kind: "package", pct } }]).state;
        const now = s.startups[st.id]!.round!;
        expect(now.youPaid + now.fundPaid!).toBeLessThanOrEqual(now.raise);
      }
      expect(sum(s)).toBe(0);
    }
    expect(seen).toBeGreaterThan(0);
  });

  it("keeps the startups only the fund is in, and an older game gets the lost money back", () => {
    let s = steer(rich(), { target: "startups", risk: "risky" });
    for (let i = 0; i < 26; i++) s = resolveWeek(s, []).state;
    const f = Object.values(s.funds!)[0]!, live = fundHoldings(s, f);
    expect(live.length).toBeGreaterThan(0);
    expect(live.reduce((a, h) => a + h.cost, 0)).toBe(f.invested);
    const old = structuredClone(s), g = old.funds![f.id]!, all = g.cash + g.invested;
    for (const h of live) delete old.startups[h.id];
    old.schemaVersion = 39;
    const back = migrateState(old).funds![f.id]!;
    expect(back.cash).toBe(all);
    expect(back.invested).toBe(0);
  });

  it("looks first at companies you own, but not only there", () => {
    const base = rich(), yours = new Set<string>();
    for (const c of Object.values(base.exchange!.companies).slice(0, 12)) { c.holders[base.holdingId] = 1000; c.holders.public! -= 1000; yours.add(c.id); }
    const share = (own: boolean) => {
      let s = structuredClone(base);
      if (!own) for (const id of yours) { const h = s.exchange!.companies[id]!.holders; h.public! += h[s.holdingId]!; delete h[s.holdingId]; }
      s = steer(s, { target: "listed" });
      for (let i = 0; i < 20; i++) s = resolveWeek(s, []).state;
      const all = fundHoldings(s, Object.values(s.funds!)[0]!), mine = all.filter((h) => yours.has(h.id));
      return { mine: mine.reduce((a, h) => a + h.cost, 0) / all.reduce((a, h) => a + h.cost, 0), others: all.length - mine.length };
    };
    const own = share(true), not = share(false);
    expect(own.mine).toBeGreaterThan(not.mine);
    expect(own.others).toBeGreaterThan(0);
    expect(own.mine).toBeLessThan(0.9);
  });
});
