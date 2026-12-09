import { describe, expect, it } from "vitest";
import { ACCOUNTS, SEVERANCE_WEEKS, applyInstant, execLocked, loanRate, resolveWeek, unitCosts, type GameState } from "../src";
import { play } from "./helpers";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);

function chainWithHq(): GameState {
  const { state } = play(10);
  const s: GameState = structuredClone(state);
  const base = Object.values(s.shops)[0]!;
  for (const id of ["x1", "x2"]) s.shops[id] = { ...structuredClone(base), id, name: `${base.name} ${id}` };
  s.entities.co1!.ledger.cash += 50_000_000;
  s.entities.co1!.ledger.equity_capital -= 50_000_000;
  return applyInstant(s, [{ type: "rentOfficeFloor", dept: "finance", city: s.startCity }]).state;
}

describe("C-suite", () => {
  it("needs a head office and 3 cafés", () => {
    const { state } = play(10);
    expect(execLocked(state)).toMatch(/head office/);
    expect(execLocked(chainWithHq())).toBeNull();
  });

  it("headhunters shortlist candidates; hiring a CFO and COO pays off in rates and costs", () => {
    let s = resolveWeek(chainWithHq(), []).state;
    for (const r of ["cfo", "coo", "cmo", "chro"]) expect(s.execCandidates.filter((c) => c.role === r).length).toBe(3);
    const co = s.entities.co1!;
    const rate0 = loanRate(s, co);
    const shop = Object.values(s.shops)[0]!;
    const cost0 = unitCosts(shop, s).beanPerG;
    const cfo = s.execCandidates.find((c) => c.role === "cfo")!;
    const coo = s.execCandidates.find((c) => c.role === "coo")!;
    s = applyInstant(s, [{ type: "hireExecutive", candidateId: cfo.id }, { type: "hireExecutive", candidateId: coo.id }]).state;
    expect(s.executives.cfo?.name).toBe(cfo.name);
    expect(s.execCandidates.some((c) => c.role === "cfo")).toBe(false);
    expect(loanRate(s, s.entities.co1!)).toBeLessThan(rate0);
    expect(unitCosts(Object.values(s.shops)[0]!, s).beanPerG).toBeLessThan(cost0);
    const cash = s.entities.co1!.ledger.cash;
    s = applyInstant(s, [{ type: "fireExecutive", role: "cfo" }]).state;
    expect(cash - s.entities.co1!.ledger.cash).toBe(cfo.salaryWeek * SEVERANCE_WEEKS);
    s = resolveWeek(s, []).state;
    expect(sum(s)).toBe(0);
  });
});
