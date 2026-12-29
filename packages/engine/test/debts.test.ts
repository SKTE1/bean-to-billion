import { describe, expect, it } from "vitest";
import { ACCOUNTS, allDebts, applyInstant, debtAhead, debtsToCome, groupDebt, newGame, post, resolveWeek, type Decision, type GameState } from "../src";
import { noRivals } from "./helpers";

const books = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const ok = (s: GameState, d: Decision): GameState => { const r = applyInstant(s, [d]); expect(r.warnings).toEqual([]); return r.state; };
const weeks = (s: GameState, n: number): GameState => { for (let i = 0; i < n; i++) s = resolveWeek(s, []).state; return s; };
const total = (s: GameState) => allDebts(s).reduce((t, d) => t + d.balance, 0);
/** A rich group with a lab that builds a hall. */
function start(): GameState {
  let s = noRivals(newGame({ seed: 5, startCity: "lisbon", playerName: "T", companyName: "Bean" }));
  post(s.entities[s.mainCompanyId]!, [["cash", 2_000_000_000_00], ["equity_capital", -2_000_000_000_00]]);
  s = ok(s, { type: "foundAi", name: "Bean AI", capital: 300_000_000_00 });
  return ok(s, { type: "buildDatacenter", city: "lisbon", gpus: 8000 });
}

describe("Everything you owe", () => {
  it("is empty without debts", () => {
    const s = noRivals(newGame({ seed: 5, startCity: "lisbon", playerName: "T", companyName: "Bean" }));
    expect(allDebts(s)).toEqual([]);
    expect(debtsToCome(s)).toEqual([]);
  });

  it("shows what still comes while a building goes up, and the same amount as a debt once it is open", () => {
    let s = start();
    const soon = debtsToCome(s);
    expect(soon).toHaveLength(1);
    expect(soon[0]).toMatchObject({ kind: "ai", bank: false, rate: 0 });
    expect(soon[0]!.balance).toBeGreaterThan(0);
    const ahead = debtAhead(s);
    expect(ahead[0]![1]).toBe(total(s));
    expect(Math.max(...ahead.map(([, v]) => v))).toBeGreaterThan(soon[0]!.balance * 0.5);
    expect(ahead.at(-1)![1]).toBe(0);
    s = weeks(s, soon[0]!.inWeeks);
    expect(debtsToCome(s)).toEqual([]);
    const d = allDebts(s).find((x) => x.siteId === soon[0]!.id)!;
    expect(d).toMatchObject({ kind: "ai", lender: "builders", name: "Datacenter in Lisbon", interest: 0 });
    expect(Math.abs(d.start - soon[0]!.balance)).toBeLessThanOrEqual(1_00);
    expect(total(s)).toBe(groupDebt(s));
  });

  it("counts loans and the credit line of your company, and every one can be paid back", () => {
    let s = weeks(start(), 1);
    s = ok(s, { type: "takeLoan", amount: 1_000_000_00, years: 5 });
    const loan = allDebts(s).find((d) => d.kind === "company")!;
    expect(loan).toMatchObject({ main: true, lender: "bank", balance: 1_000_000_00 });
    expect(loan.interest).toBeGreaterThan(0);
    expect(total(s)).toBe(groupDebt(s));
    s = ok(s, { type: "repayLoan", loanId: loan.id, amount: loan.balance });
    expect(allDebts(s).some((d) => d.id === loan.id)).toBe(false);
    expect(books(s)).toBe(0);
  });
});
