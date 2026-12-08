import { describe, expect, it } from "vitest";
import { ACCOUNTS, applyInstant, departmentWeeklyCost, newGame, resolveWeek, type GameState } from "../src";

const fresh = () => newGame({ seed: 3, startCity: "lisbon", playerName: "T", companyName: "C" });
const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);

describe("instant bank actions", () => {
  it("repays a loan immediately", () => {
    let s = applyInstant(fresh(), [{ type: "takeLoan", amount: 1_000_000, years: 3 }]).state;
    const loanId = s.entities.co1!.loans[0]!.id;
    const r = applyInstant(s, [{ type: "repayLoan", loanId, amount: 400_000 }]);
    expect(r.warnings).toEqual([]);
    expect(r.state.entities.co1!.loans[0]!.balance).toBe(600_000);
    s = applyInstant(r.state, [{ type: "repayLoan", loanId, amount: 600_000 }]).state;
    expect(s.entities.co1!.loans).toHaveLength(0);
    expect(sum(s)).toBe(0);
  });

  it("reports why a repayment fails", () => {
    const s = applyInstant(fresh(), [{ type: "repayLoan", loanId: "nope", amount: 100 }]);
    expect(s.warnings.length).toBe(1);
  });
});

describe("credit line", () => {
  it("opens, draws, charges interest and repays", () => {
    let s = applyInstant(fresh(), [{ type: "openCreditLine", limit: 1_000_000 }]).state;
    const cl = () => s.entities.co1!.creditLine!;
    expect(cl().limit).toBe(1_000_000);
    s = applyInstant(s, [{ type: "drawCredit", amount: 400_000 }]).state;
    expect(cl().drawn).toBe(400_000);
    expect(s.entities.co1!.ledger.credit_line).toBe(-400_000);
    const before = s.entities.co1!.ledger.interest;
    s = resolveWeek(s, []).state;
    expect(s.entities.co1!.ledger.interest).toBeGreaterThan(before);
    s = applyInstant(s, [{ type: "repayCredit", amount: 400_000 }]).state;
    expect(cl().drawn).toBe(0);
    expect(sum(s)).toBe(0);
  });

  it("caps the limit and covers negative cash automatically", () => {
    expect(applyInstant(fresh(), [{ type: "openCreditLine", limit: 9_000_000 }]).warnings.length).toBe(1);
    let s = applyInstant(fresh(), [{ type: "openCreditLine", limit: 1_500_000 }]).state;
    s.entities.co1!.ledger.cash -= 6_100_000; // simulate a big bill
    s.entities.co1!.ledger.fees += 6_100_000;
    s = resolveWeek(s, []).state;
    expect(s.entities.co1!.creditLine!.drawn).toBeGreaterThan(0);
    expect(sum(s)).toBe(0);
  });
});

describe("office floors", () => {
  it("rents a floor, pays weekly costs and closes it", () => {
    let s = applyInstant(fresh(), [{ type: "rentOfficeFloor", dept: "marketing" }]).state;
    expect(s.office?.floors.map((f) => f.dept)).toEqual(["marketing"]);
    const cost = departmentWeeklyCost(s, "marketing");
    const cash = s.entities.co1!.ledger.cash;
    s = resolveWeek(s, []).state;
    expect(cash - s.entities.co1!.ledger.cash).toBeGreaterThanOrEqual(cost);
    s = applyInstant(s, [{ type: "closeOfficeFloor", dept: "marketing" }]).state;
    expect(s.office).toBeNull();
    expect(sum(s)).toBe(0);
  });
});

describe("land plots", () => {
  it("exist with a best use matching the district", () => {
    const s = fresh();
    expect(s.landPlots.length).toBeGreaterThan(0);
    for (const p of s.landPlots) {
      const kind = s.districts[p.districtId]!.kind;
      if (kind === "business") expect(p.bestUse).toBe("office");
      if (kind === "shopping") expect(p.bestUse).toBe("mall");
      expect(p.price).toBeGreaterThan(0);
    }
  });
});
