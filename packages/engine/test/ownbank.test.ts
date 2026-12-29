import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, OWNER_COVENANT, OWN_BANK_STEPS, RATE_AREAS, applyInstant, bankCo, borrowingCapacity, covenantLimit, creditLineRate, ensureFeatures, gapLine, loanRate,
  newGame, ownBank, post, rateLine, rateOutlook, resolveWeek, takeLoan, weeksToMeeting, type GameState,
} from "../src";

const fresh = () => newGame({ seed: 5, startCity: "lisbon", playerName: "T", companyName: "T" });
const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const rich = () => {
  const s = fresh(), co = s.entities[s.mainCompanyId]!;
  post(co, [["cash", 50_000_000_00], ["equity_capital", -50_000_000_00]]);
  co.credit!.rating = "A";
  return s;
};
const hold = (s: GameState, stake: number) => { const c = bankCo(s)!; c.holders[s.holdingId] = Math.ceil(c.shares * stake); };

describe("rates over time", () => {
  it("keeps two years per central bank and per country, ending at today's rate", () => {
    let s = fresh();
    for (const a of RATE_AREAS) expect(rateLine(s, a).at(-1)).toEqual([-1, s.economy.rates[a]]);
    for (let i = 0; i < 14; i++) s = resolveWeek(s, []).state;
    for (const a of RATE_AREAS) {
      const l = rateLine(s, a);
      expect(l).toHaveLength(105);
      expect(l.at(-1)).toEqual([s.week - 1, s.economy.rates[a]]);
    }
    expect(gapLine(s, "Portugal").at(-1)![1]).toBeCloseTo(s.economy.countries.Portugal!.gap, 1);
  });

  it("gives an older save a believable past", () => {
    const s = fresh();
    s.week = 200;
    s.economy.history = Array.from({ length: 104 }, (_, i) => ({ week: 96 + i, world: 0.4 - i * 0.012 }));
    s.economy.rates.EUR = 0.02;
    delete s.banking;
    ensureFeatures(s);
    const l = rateLine(s, "EUR").map((p) => p[1]);
    expect(l.at(-1)).toBe(0.02);
    expect(Math.max(...l)).toBeGreaterThan(0.025);
    for (let i = 1; i < l.length; i++) expect(Math.abs(l[i]! - l[i - 1]!)).toBeLessThanOrEqual(0.0051);
  });

  it("says what the next meeting will do", () => {
    const s = fresh();
    s.week = 5;
    expect(weeksToMeeting(5)).toBe(0);
    expect(weeksToMeeting(6)).toBe(5);
    s.economy.countries.Japan!.gap = 1;
    const o = rateOutlook(s, "JPY");
    expect(o.move).toBe(1);
    expect(o.sure).toBe("very likely");
    expect(resolveWeek(s, []).state.economy.rates.JPY).toBeGreaterThan(o.rate);
  });
});

describe("a bank of your own", () => {
  it("each step makes loans cheaper, and selling the shares ends it", () => {
    let s = rich();
    const co = () => s.entities[s.mainCompanyId]!;
    expect(takeLoan(s, co(), 5_000_000_00, 5)).toBeTypeOf("object");
    const normal = loanRate(s, co(), 5), line = creditLineRate(s, co()), pay = co().loans[0]!.weeklyPayment;
    expect(applyInstant(s, [{ type: "bankPerk", on: true }]).warnings[0]).toMatch(/10%/);
    for (const step of OWN_BANK_STEPS) {
      const t = structuredClone(s);
      hold(t, step.stake);
      const r = applyInstant(t, [{ type: "bankPerk", on: true }]);
      expect(r.warnings).toEqual([]);
      const c = r.state.entities[r.state.mainCompanyId]!;
      expect(loanRate(r.state, c, 5)).toBeCloseTo(normal - step.cut, 6);
      expect(creditLineRate(r.state, c)).toBeCloseTo(line - step.cut, 6);
      expect(c.loans[0]!.annualRate).toBeCloseTo(normal - step.cut, 6);
      expect(c.loans[0]!.weeklyPayment).toBeLessThan(pay);
      expect(covenantLimit(c)).toBe(OWNER_COVENANT);
    }
    hold(s, 0.12);
    s = applyInstant(s, [{ type: "bankPerk", on: true }]).state;
    s = resolveWeek(s, []).state;
    expect(ownBank(s)!.saved).toBeGreaterThan(0);
    expect(ownBank(s)!.costs).toBe(OWN_BANK_STEPS[0].audit);
    hold(s, 0.02);
    s = resolveWeek(s, []).state;
    expect(ownBank(s)!.on).toBe(false);
    expect(co().loans[0]!.annualRate).toBeCloseTo(normal, 6);
    expect(covenantLimit(co())).toBe(4);
    expect(sum(s)).toBe(0);
  });

  it("only pays off for who borrows a lot", () => {
    const s = rich();
    hold(s, 0.1);
    expect(ownBank(s)!.yearNow).toBeLessThan(0);
    const step = ownBank(s)!.step!;
    expect(ownBank(s)!.breakEven(step)).toBeGreaterThan(5_000_000_00);
    expect(borrowingCapacity(s)).toBeGreaterThan(ownBank(s)!.breakEven(step));
  });
});
