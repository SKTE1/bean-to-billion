import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, CREDIT_LINE_MOST, LOAN_TERMS, areaRooms, creditMove, homeArea, refinanceRate, serviceCreditLine, OVERDRAFT_RATE, RATINGS, applyInstant, annuityWeeklyPayment, bankView, covenantAtRisk, creditLineRate, founderHoursElsewhere,
  leverageRatio, loanOffer, loanRate, newGame, post, resolveWeek, staffHours, trailing, type CreditWeek, type GameState,
} from "../src";
import { play } from "./helpers";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const main = (s: GameState) => s.entities[s.mainCompanyId]!;
const year = (ebitda: number, revenue = 40_000_000): CreditWeek[] => Array.from({ length: 52 }, (_, i) => ({ week: i, revenue, ebitda, interest: 0, negCash: false }));

/** A head office that costs money, next to a lab that earns well. */
function group(): GameState {
  let s = newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "T" });
  const me = main(s);
  post(me, [["cash", 900_000_000_00], ["equity_capital", -900_000_000_00]]);
  s = applyInstant(s, [{ type: "foundAi", name: "Lab", capital: 100_000_000_00 }]).state;
  s.week = 52;
  main(s).credit!.weekly = year(-20_000_000, 1_000_000);
  s.entities[s.ai!.companyId]!.credit!.weekly = year(150_000_000, 600_000_000);
  return s;
}

describe("the bank looks at the whole group", () => {
  it("adds up what all companies earn, owe and have", () => {
    const s = group(), v = bankView(s);
    expect(trailing(main(s)).ebitda).toBeLessThan(0);
    expect(trailing(v).ebitda).toBe(130_000_000 * 52);
    expect(v.ledger.cash).toBe(Object.values(s.entities).filter((e) => e.kind === "company").reduce((a, e) => a + e.ledger.cash, 0));
    // Looking changes nothing.
    expect(main(s).credit!.weekly[0]!.ebitda).toBe(-20_000_000);
  });

  it("is the company itself while there is only one", () => {
    const s = play(12).state;
    expect(bankView(s)).toBe(main(s));
  });

  it("rates the group up although the head office loses money, and keeps the agreement after a year", () => {
    let s = group();
    s = applyInstant(s, [{ type: "takeLoan", amount: 10_000_000_00, years: 10 }]).state;
    const c = main(s);
    c.credit!.covenant.firstBorrowWeek = -10;
    // Everything is spent: what stays is the debt.
    for (const e of Object.values(s.entities)) if (e.kind === "company") post(e, [["fixed_assets", e.ledger.cash - 1_000_000_00], ["cash", -(e.ledger.cash - 1_000_000_00)]]);
    expect(leverageRatio(main(s))).toBe(Infinity);
    expect(leverageRatio(bankView(s))).toBeLessThan(1);
    expect(covenantAtRisk(s)).toBe(false);
    const before = main(s).credit!.score;
    for (let i = 0; i < 13; i++) s = resolveWeek(s, []).state;
    expect(main(s).credit!.covenant.status).toBe("ok");
    expect(main(s).loans[0]!.penalty ?? 0).toBe(0);
    expect(main(s).credit!.score).toBeGreaterThan(before);
    expect(RATINGS.indexOf(main(s).credit!.rating)).toBeLessThan(RATINGS.indexOf("B"));
    expect(sum(s)).toBe(0);
  });

  it("still warns a group that owes too much", () => {
    const s = group();
    main(s).loans.push({ id: "x", principal: 1, balance: 9_000_000_000_00, annualRate: 0.05, weeklyPayment: 1, weeksLeft: 500 });
    expect(covenantAtRisk(s)).toBe(true);
  });
});

describe("a loan is for building, credit for a bad week", () => {
  it("credit costs far more than any loan, for every rating, and never more than a balance below zero", () => {
    const s = newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "T" }), me = main(s);
    for (const rating of RATINGS) for (const base of [0.005, 0.035, 0.09]) {
      me.credit!.rating = rating; s.economy.rates.EUR = base;
      const credit = creditLineRate(s, me);
      expect(credit).toBeLessThanOrEqual(CREDIT_LINE_MOST);
      expect(credit).toBeLessThan(OVERDRAFT_RATE);
      if (base < 0.09) for (const t of LOAN_TERMS) expect(credit).toBeGreaterThan(loanRate(s, me, t) + 0.03);
    }
  });

  it("the longer the loan, the higher the rate and the lower the weekly payment, and the longest costs less a week than credit", () => {
    const s = newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "T" }), me = main(s), rate = LOAN_TERMS.map((t) => loanRate(s, me, t)), week = LOAN_TERMS.map((t, i) => annuityWeeklyPayment(100_000_000, rate[i]!, t * 52));
    expect(rate[0]).toBeLessThan(rate[1]!); expect(rate[1]).toBeLessThan(rate[2]!);
    expect(week[0]).toBeGreaterThan(week[1]!); expect(week[1]).toBeGreaterThan(week[2]!);
    // Paid off in the end, for less a week than the interest on credit alone.
    expect(week[2]).toBeLessThan((100_000_000 * creditLineRate(s, me)) / 52);
  });

  it("the best client still pays something on top of the central bank", () => {
    const s = newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "T" }), me = main(s);
    me.credit!.rating = "AAA";
    for (const t of LOAN_TERMS) expect(loanRate(s, me, t)).toBeGreaterThan(s.economy.rates.EUR);
  });

  it("gives no new loan while you use credit, at home or abroad", () => {
    let s = play(30).state;
    s = applyInstant(s, [{ type: "drawCredit", amount: 500_000 }]).state;
    expect(loanOffer(s, 10)).toBe(0); expect(areaRooms(s).every((x) => x.room === 0)).toBe(true);
    // Not by taking the loan first and paying the credit with it, and not after paying back only a part.
    const both = applyInstant(s, [{ type: "takeLoan", amount: 100_000, years: 10 }, { type: "repayCredit", amount: 100_000 }]);
    expect(both.warnings[0]).toContain("credit line"); expect(main(both.state).loans).toHaveLength(main(s).loans.length); expect(main(both.state).creditLine!.drawn).toBe(400_000); expect(loanOffer(both.state, 10)).toBe(0);
    const clean = applyInstant(both.state, [{ type: "repayCredit", amount: 400_000 }]); expect(clean.warnings).toEqual([]);
    const most = loanOffer(clean.state, 10); expect(most).toBeGreaterThan(0);
    const r = applyInstant(clean.state, [{ type: "takeLoan", amount: most, years: 10 }]); expect(r.warnings).toEqual([]); expect(main(r.state).loans.at(-1)!.balance).toBe(most); expect(sum(r.state)).toBe(0);
  });
});

describe("the bank takes over a part of your credit", () => {
  /** Only the credit line lives through these weeks. */
  const weeks = (s: GameState, n: number, drawn?: number) => { for (let i = 0; i < n; i++) { if (drawn !== undefined) main(s).creditLine!.drawn = drawn; serviceCreditLine(s, main(s), {}); s.week++; } return s; };
  const start = () => { const s = structuredClone(play(30).state) as GameState; main(s).creditLine = { limit: 40_000_000, drawn: 0, annualRate: 0.15 }; return s; };
  it("half of what you used eight weeks long, once a year, and dearer than a loan", () => {
    let s = applyInstant(start(), [{ type: "drawCredit", amount: 20_000_000 }]).state;
    expect(creditMove(s).why).toBe("early"); expect(applyInstant(s, [{ type: "moveCredit" }]).warnings[0]).toContain("8 weeks");
    s = weeks(s, 8); const m = creditMove(s); expect(m.wait).toBe(0); expect(m.amount).toBe(10_000_000);
    expect(m.rate).toBeGreaterThan(loanRate(s, main(s), 10) + 0.02); expect(m.rate).toBeLessThan(creditLineRate(s, main(s)));
    const cash = main(s).ledger.cash, r = applyInstant(s, [{ type: "moveCredit" }]); expect(r.warnings).toEqual([]);
    const me = main(r.state), l = me.loans.at(-1)!; expect(me.ledger.cash).toBe(cash); expect(me.creditLine!.drawn).toBe(10_000_000); expect(l.balance).toBe(10_000_000); expect(l.area).toBe(homeArea(r.state)); expect(sum(r.state)).toBe(0);
    // Not twice, no ordinary loan either as long as the other half is there, and it stays dear when you refinance.
    expect(applyInstant(r.state, [{ type: "moveCredit" }]).warnings[0]).toContain("once a year"); expect(loanOffer(r.state, 10)).toBe(0); expect(refinanceRate(r.state, me, l)).toBeCloseTo(m.rate, 6);
    const later = weeks(structuredClone(r.state) as GameState, 52); expect(creditMove(later).wait).toBe(0); expect(creditMove(later).amount).toBe(5_000_000);
  });
  it("counts the least you used in those weeks, and starts again after you paid everything back", () => {
    // A small amount for weeks and a large one on the last day does not help.
    const s = weeks(weeks(start(), 7, 1_000_000), 1, 30_000_000); expect(creditMove(s).wait).toBe(0); expect(creditMove(s).amount).toBe(500_000);
    weeks(s, 1, 0); expect(main(s).creditLine!.past).toBeUndefined(); main(s).creditLine!.drawn = 1_000_000; expect(creditMove(s).wait).toBe(8);
    // The weeks survive a real week of the whole game.
    const real = weeks(start(), 3, 5_000_000), after = resolveWeek(real, []).state; expect(main(after).creditLine!.past!.length).toBe(4);
  });
});

describe("hands in the café", () => {
  const two = () => { const s = structuredClone(play(12).state) as GameState, a = Object.values(s.shops)[0]!; a.founderHours = 60; s.shops.x2 = { ...structuredClone(a), id: "x2", founderHours: 10 }; return { s, a: a.id }; };
  it("hours you take from one café are free for the other at once", () => {
    const { s, a } = two(), r = applyInstant(applyInstant(s, [{ type: "setFounderHours", shopId: a, hours: 20 }]).state, [{ type: "setFounderHours", shopId: "x2", hours: 50 }]);
    expect(r.warnings).toEqual([]);
    expect(r.state.shops.x2!.founderHours).toBe(50);
    expect(founderHoursElsewhere(r.state, "x2")).toBe(20);
  });
  it("a new barista counts at once, and leaves for free before the first day", () => {
    const { s, a } = two(), city = s.shops[a]!.city, x = s.applicants.find((p) => p.city === city)!;
    const h = applyInstant(s, [{ type: "hire", shopId: a, applicantId: x.id, hoursPerWeek: 20 }]).state, b = h.shops[a]!.staff.at(-1)!;
    expect(staffHours(h.shops[a]!)).toBe(staffHours(s.shops[a]!) + 20);
    const gone = applyInstant(h, [{ type: "fire", shopId: a, baristaId: b.id }]).state;
    expect(gone.shops[a]!.staff.length).toBe(s.shops[a]!.staff.length);
    expect(main(gone).ledger.cash).toBe(main(s).ledger.cash);
    const old = applyInstant(s, [{ type: "fire", shopId: a, baristaId: s.shops[a]!.staff[0]!.id }]).state;
    expect(main(old).ledger.cash).toBeLessThan(main(s).ledger.cash);
  });
});
