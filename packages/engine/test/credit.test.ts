import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, COVENANT_GRACE_WEEKS, Rng, applyInstant, borrowingCapacity, economyDemand, equityOf, loanRate, newGame,
  post, resolveWeek, testCovenant, tickEconomy, updateCredit, type GameState,
} from "../src";
import { play } from "./helpers";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);

describe("economic cycle", () => {
  it("moves through phases and keeps gaps and rates in a sane range", () => {
    const s = newGame({ seed: 11, startCity: "madrid", playerName: "T", companyName: "T" });
    const rng = Rng.fromSeed(11, "econ-test");
    const phases = new Set<string>();
    for (let w = 0; w < 520; w++) {
      s.week = w;
      tickEconomy(s, rng);
      phases.add(s.economy.phase);
      for (const c of Object.values(s.economy.countries)) expect(Math.abs(c.gap)).toBeLessThanOrEqual(1.3);
      for (const r of Object.values(s.economy.rates)) { expect(r).toBeGreaterThanOrEqual(0); expect(r).toBeLessThan(0.12); }
    }
    expect(phases.size).toBeGreaterThanOrEqual(3);
  });

  it("hits tourists harder than students in a recession", () => {
    const s = newGame({ seed: 1, startCity: "lisbon", playerName: "T", companyName: "T" });
    s.economy.countries.Portugal!.gap = -0.8;
    expect(economyDemand(s, "lisbon", "tourists")).toBeLessThan(economyDemand(s, "lisbon", "students"));
    expect(economyDemand(s, "lisbon", "students")).toBeLessThan(1);
  });

  it("feeds rate changes into new loan offers", () => {
    const s = newGame({ seed: 1, startCity: "lisbon", playerName: "T", companyName: "T" });
    const co = s.entities[s.mainCompanyId]!;
    const before = loanRate(s, co, 5);
    s.economy.rates.EUR += 0.01;
    expect(loanRate(s, co, 5)).toBeCloseTo(before + 0.01, 6);
  });
});

describe("credit rating", () => {
  it("starts at B and a healthy café earns upgrades", () => {
    const fresh = newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "T" });
    expect(fresh.entities.co1!.credit!.rating).toBe("B");
    const { state } = play(80);
    const c = state.entities.co1!.credit!;
    expect(c.weekly.length).toBe(52);
    expect(["BB", "BBB"]).toContain(c.rating);
  });

  it("better grades mean more borrowing room and lower rates", () => {
    const s = newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "T" });
    const co = s.entities.co1!;
    const capB = borrowingCapacity(co), rateB = loanRate(s, co, 5);
    co.credit!.rating = "BBB";
    expect(borrowingCapacity(co)).toBeGreaterThan(capB);
    expect(borrowingCapacity(co)).toBe(Math.round(equityOf(co) * 1.25));
    expect(loanRate(s, co, 5)).toBeLessThan(rateB);
  });

  it("drops to D after weeks overdrawn", () => {
    const s = newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "T" });
    const co = s.entities.co1!;
    co.weeksInsolvent = 5;
    const news: string[] = [];
    updateCredit(co, 10, { revenue: 0, ebitda: -100_000, interest: 0, negCash: true }, (t) => news.push(t));
    expect(co.credit!.rating).toBe("D");
    expect(news[0]).toMatch(/default/);
    const r = applyInstant(s, [{ type: "takeLoan", amount: 100_000, years: 1 }]);
    expect(r.warnings[0]).toMatch(/default/);
  });
});

describe("loan covenant", () => {
  function indebted() {
    const s = newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "T" });
    let st = applyInstant(s, [{ type: "takeLoan", amount: 2_000_000, years: 10 }]).state;
    const co = st.entities.co1!;
    // A year of weak results: EBITDA far below the debt.
    co.credit!.weekly = Array.from({ length: 52 }, (_, i) => ({ week: i, revenue: 300_000, ebitda: 5_000, interest: 15_000, negCash: false }));
    // Spend the cash on equipment so net debt stays high.
    post(co, [["fixed_assets", co.ledger.cash - 100_000], ["cash", -(co.ledger.cash - 100_000)]]);
    st = { ...st, week: COVENANT_GRACE_WEEKS + 1 };
    return st;
  }

  it("waiver first, then shorter loans and no new lending", () => {
    const s = indebted();
    const co = s.entities.co1!;
    const pay0 = co.loans[0]!.weeklyPayment;
    const news: string[] = [];
    testCovenant(co, s.week, {}, (t) => news.push(t));
    expect(co.credit!.covenant.status).toBe("waiver");
    expect(co.loans[0]!.penalty).toBe(0.01);
    expect(co.loans[0]!.weeklyPayment).toBeGreaterThan(pay0);
    const pay1 = co.loans[0]!.weeklyPayment;
    testCovenant(co, s.week + 13, {}, (t) => news.push(t));
    expect(co.credit!.covenant.status).toBe("breach");
    expect(co.loans[0]!.weeklyPayment).toBeGreaterThan(pay1);
    expect(borrowingCapacity(co)).toBe(0);
    expect(news.length).toBe(2);
    expect(sum(s)).toBe(0);
  });

  it("is not tested during the first year", () => {
    const s = indebted();
    const co = s.entities.co1!;
    testCovenant(co, 20, {}, () => {});
    expect(co.credit!.covenant.status).toBe("ok");
  });
});

describe("refinancing", () => {
  it("swaps a loan to a lower rate for a 1% fee", () => {
    let s = newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "T" });
    s = applyInstant(s, [{ type: "takeLoan", amount: 2_000_000, years: 10 }]).state;
    const id = s.entities.co1!.loans[0]!.id;
    const old = s.entities.co1!.loans[0]!.annualRate;
    expect(applyInstant(s, [{ type: "refinanceLoan", loanId: id }]).warnings[0]).toMatch(/isn't lower/);
    s.economy.rates.EUR -= 0.01;
    const cash = s.entities.co1!.ledger.cash;
    const r = applyInstant(s, [{ type: "refinanceLoan", loanId: id }]).state;
    expect(r.entities.co1!.loans[0]!.annualRate).toBeCloseTo(old - 0.01, 6);
    expect(r.entities.co1!.ledger.cash).toBe(cash - 20_000);
    expect(sum(r)).toBe(0);
  });

  it("keeps the ledger balanced over a long run with the economy", () => {
    const { state } = play(156, "lisbon", 4);
    expect(sum(state)).toBe(0);
    expect(state.economy.history.length).toBeGreaterThan(50);
    expect(resolveWeek(state, []).state.week).toBe(state.week + 1);
  });
});
