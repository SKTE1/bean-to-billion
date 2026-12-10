import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, applyInstant, fundBlocked, fundHoldings, launchQuote, netWorthParts, post, resolveWeek, runFunds, type FundSettings, type GameState,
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
});
