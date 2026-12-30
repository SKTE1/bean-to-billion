import { describe, expect, it } from "vitest";
import { ACCOUNTS, applyInstant, departmentWeeklyCost, LOAN_TERMS, hasDept, isHotelLand, loanOffer, migrateState, openCity, newGame, updateCreditLine, resolveWeek, type GameState } from "../src";

const fresh = () => newGame({ seed: 3, startCity: "lisbon", playerName: "T", companyName: "C" });
const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);

describe("instant bank actions", () => {
  it("repays a loan immediately", () => {
    let s = applyInstant(fresh(), [{ type: "takeLoan", amount: 1_000_000, years: 10 }]).state;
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
  it("is there from the first day; draws, charges interest and repays", () => {
    let s = fresh();
    const cl = () => s.entities.co1!.creditLine!;
    expect(cl()).toMatchObject({ limit: 1_800_000, drawn: 0 });
    s = applyInstant(s, [{ type: "drawCredit", amount: 400_000 }]).state;
    expect(cl().drawn).toBe(400_000);
    expect(s.entities.co1!.ledger.credit_line).toBe(-400_000);
    const before = s.entities.co1!.ledger.interest;
    s = resolveWeek(s, []).state;
    expect(s.entities.co1!.ledger.interest).toBeGreaterThan(before);
    s = applyInstant(s, [{ type: "repayCredit", amount: 400_000 }]).state;
    expect(cl().drawn).toBe(0);
    const idle = s.entities.co1!.ledger.interest;
    s = resolveWeek(s, []).state;
    expect(s.entities.co1!.ledger.interest).toBe(idle); // a line you don't use is free
    expect(sum(s)).toBe(0);
  });

  it("is never used by itself: below zero is below zero", () => {
    let s = fresh();
    s.entities.co1!.ledger.cash -= 6_100_000; // simulate a big bill
    s.entities.co1!.ledger.fees += 6_100_000;
    s = resolveWeek(s, []).state;
    expect(s.entities.co1!.creditLine!.drawn).toBe(0);
    expect(s.entities.co1!.ledger.cash).toBeLessThan(0);
    expect(s.entities.co1!.weeksInsolvent).toBe(1);
    expect(sum(s)).toBe(0);
  });

  it("follows the value of the group, never below what is used, and closes in default", () => {
    const s = fresh(), e = s.entities.co1!, small = e.creditLine!.limit;
    e.ledger.cash += 100_000_000; e.ledger.equity_capital -= 100_000_000;
    updateCreditLine(s);
    expect(e.creditLine!.limit).toBeGreaterThan(small * 3);
    e.creditLine!.drawn = 5_000_000; e.credit!.rating = "D";
    updateCreditLine(s);
    expect(e.creditLine!.limit).toBe(5_000_000);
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
      if (!isHotelLand(p) && kind === "business") expect(p.bestUse).toBe("office");
      if (!isHotelLand(p) && kind === "shopping") expect(p.bestUse).toBe("mall");
      expect(p.price).toBeGreaterThan(0);
    }
  });

  it("are for a hotel or for building, never both, and every city has the two kinds", () => {
    let s = applyInstant(fresh(), [{ type: "enterCity", city: "madrid" }]).state;
    for (const city of s.cities) for (const hotel of [true, false]) expect(s.landPlots.some((p) => p.city === city && isHotelLand(p) === hotel)).toBe(true);
    s.entities.co1!.ledger.cash += 900_000_000_00; s.entities.co1!.ledger.equity_capital -= 900_000_000_00;
    s = applyInstant(s, [{ type: "foundHotels", name: "H", capital: 200_000_000_00 }, { type: "foundProperty", name: "P", capital: 200_000_000_00 }]).state;
    const forHotel = s.landPlots.find(isHotelLand)!, forHomes = s.landPlots.find((p) => !isHotelLand(p))!;
    expect(applyInstant(s, [{ type: "buyLand", plotId: forHotel.id }]).warnings[0]).toMatch(/for a hotel/);
    expect(applyInstant(s, [{ type: "buyHotelLand", plotId: forHomes.id }]).warnings[0]).toMatch(/can't build a hotel/);
    expect(applyInstant(s, [{ type: "buyLand", plotId: forHomes.id }, { type: "buyHotelLand", plotId: forHotel.id }]).warnings).toEqual([]);
  });

  it("old games get both kinds, and a plan for a hotel keeps its plot", () => {
    const s = fresh();
    s.landPlots = s.landPlots.filter((p) => !isHotelLand(p)).slice(0, 2);
    s.proposals = [{ id: "pr1", kind: "hotel", plotId: s.landPlots[1]!.id } as never];
    s.schemaVersion = 33 as never;
    const up = migrateState(s);
    expect(isHotelLand(up.landPlots.find((p) => p.id === s.landPlots[1]!.id)!)).toBe(true);
    expect(up.landPlots.filter(isHotelLand).length).toBe(2);
    expect(up.landPlots.filter((p) => !isHotelLand(p)).length).toBe(3);
  });
});

describe("multiple cities", () => {
  it("enters a new city with its own districts, listings and land", () => {
    const s0 = fresh();
    const r = applyInstant(s0, [{ type: "enterCity", city: "madrid" }]);
    expect(r.warnings).toEqual([]);
    const s = r.state;
    expect(s.cities).toEqual(["lisbon", "madrid"]);
    expect(Object.values(s.districts).filter((d) => d.city === "madrid")).toHaveLength(6);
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

describe("the three loan offers", () => {
  it("are small and short, medium, or large and long, and follow the value of the group", () => {
    const s = fresh(), all = () => LOAN_TERMS.map((y) => loanOffer(s, y));
    expect(LOAN_TERMS).toEqual([2, 5, 10]);
    expect(all()).toEqual([1_500_000, 3_300_000, 6_000_000]);
    const richer = structuredClone(s);
    richer.entities.co1!.ledger.cash += 6_000_000; richer.entities.co1!.ledger.equity_capital -= 6_000_000;
    expect(loanOffer(richer, 10)).toBe(10_300_000);
    const r = applyInstant(s, [{ type: "takeLoan", amount: loanOffer(s, 10), years: 10 }]);
    expect(r.warnings).toEqual([]);
    expect(loanOffer(r.state, 10)).toBe(0); // fully borrowed: no more room
    expect(applyInstant(s, [{ type: "takeLoan", amount: 100_000, years: 3 }]).warnings.length).toBe(1);
  });
});
