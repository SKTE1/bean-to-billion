import { describe, expect, it } from "vitest";
import { ACCOUNTS, applyInstant, departmentWeeklyCost, hasDept, openCity, newGame, resolveWeek, type GameState } from "../src";

const fresh = () => newGame({ seed: 3, startCity: "lisbon", playerName: "T", companyName: "C" });
const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);

describe("instant bank actions", () => {
  it("repays a loan immediately", () => {
    let s = applyInstant(fresh(), [{ type: "takeLoan", amount: 1_000_000, years: 5 }]).state;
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
    let s = applyInstant(fresh(), [{ type: "rentOfficeFloor", dept: "marketing", city: "lisbon" }]).state;
    expect(s.offices.lisbon?.floors.map((f) => f.dept)).toEqual(["marketing"]);
    const cost = departmentWeeklyCost(s, "marketing");
    const cash = s.entities.co1!.ledger.cash;
    s = resolveWeek(s, []).state;
    expect(cash - s.entities.co1!.ledger.cash).toBeGreaterThanOrEqual(cost);
    s = applyInstant(s, [{ type: "closeOfficeFloor", dept: "marketing", city: "lisbon" }]).state;
    expect(s.offices.lisbon).toBeUndefined();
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

describe("multiple cities", () => {
  it("enters a new city with its own districts, listings and land", () => {
    const s0 = fresh();
    const r = applyInstant(s0, [{ type: "enterCity", city: "madrid" }]);
    expect(r.warnings).toEqual([]);
    const s = r.state;
    expect(s.cities).toEqual(["lisbon", "madrid"]);
    expect(Object.values(s.districts).filter((d) => d.city === "madrid")).toHaveLength(5);
    expect(s.listings.some((l) => l.city === "madrid")).toBe(true);
    expect(s.landPlots.some((l) => l.city === "madrid")).toBe(true);
    expect(s.entities.co1!.ledger.cash).toBeLessThan(s0.entities.co1!.ledger.cash);
    expect(sum(s)).toBe(0);
    // markets keep ticking in both cities
    let t = s;
    for (let i = 0; i < 10; i++) t = resolveWeek(t, []).state;
    expect(t.listings.filter((l) => l.city === "madrid").length).toBeGreaterThanOrEqual(5);
  });
  it("refuses to enter twice", () => {
    const s = applyInstant(fresh(), [{ type: "enterCity", city: "madrid" }]).state;
    expect(applyInstant(s, [{ type: "enterCity", city: "madrid" }]).warnings.length).toBe(1);
  });
});

describe("loan products", () => {
  it("offers 1/5/10-year loans sized by equity (debt ≤ 50% of assets)", async () => {
    const { loanOffer, equityOf } = await import("../src");
    const s = fresh();
    const co = s.entities.co1!;
    expect(equityOf(co)).toBe(6_000_000);
    expect(loanOffer(co, 1)).toBeLessThan(loanOffer(co, 5));
    expect(loanOffer(co, 5)).toBeLessThan(loanOffer(co, 10));
    expect(loanOffer(co, 10)).toBe(6_000_000);
    const r = applyInstant(s, [{ type: "takeLoan", amount: loanOffer(co, 10), years: 10 }]);
    expect(r.warnings).toEqual([]);
    // Fully leveraged now: no more room.
    expect(loanOffer(r.state.entities.co1!, 10)).toBe(0);
    expect(applyInstant(s, [{ type: "takeLoan", amount: 100_000, years: 3 }]).warnings.length).toBe(1);
  });
});

describe("instant spending", () => {
  it("resolving an event applies its cost immediately", () => {
    // Build a state with a pending event by playing until one appears.
    let s = fresh();
    s = applyInstant(s, [{ type: "openShop", listingId: s.listings[0]!.id, name: "", fitout: { machine: 1, decor: 0, seats: 4, beanTier: "commodity" } }]).state;
    for (let i = 0; i < 200 && s.pendingEvents.length === 0; i++) s = resolveWeek(s, []).state;
    const ev = s.pendingEvents[0];
    if (!ev) return;
    const r = applyInstant(s, [{ type: "resolveEvent", eventId: ev.id, choice: 0 }]);
    expect(r.warnings).toEqual([]);
    expect(r.state.pendingEvents.find((e) => e.id === ev.id)).toBeUndefined();
    expect(sum(r.state)).toBe(0);
  });
});

describe("offices per city", () => {
  it("opens an office in each city; marketing/HR are local, finance is company-wide", () => {
    let s = fresh();
    openCity(s, "madrid");
    s = applyInstant(s, [
      { type: "rentOfficeFloor", dept: "finance", city: "madrid" },
      { type: "rentOfficeFloor", dept: "marketing", city: "lisbon" },
      { type: "rentOfficeFloor", dept: "finance", city: "lisbon" },
    ]).state;
    expect(s.hqCity).toBe("madrid");
    expect(Object.keys(s.offices).sort()).toEqual(["lisbon", "madrid"]);
    expect(s.offices.lisbon!.floors.map((f) => f.dept)).toEqual(["marketing"]);
    expect(hasDept(s, "marketing", "lisbon")).toBe(true);
    expect(hasDept(s, "marketing", "madrid")).toBe(false);
    expect(hasDept(s, "finance", "lisbon")).toBe(true);
    s = applyInstant(s, [{ type: "moveHq", city: "lisbon" }]).state;
    expect(s.hqCity).toBe("lisbon");
    s = resolveWeek(s, []).state;
    expect(sum(s)).toBe(0);
  });
});
