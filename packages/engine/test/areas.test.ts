import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, HOME_WEEKS, LOAN_TERMS, RATE_AREAS, applyInstant, areaOf, areaRooms, borrowingCapacity, buildPay, creditLineRate, homeArea, homeIn, loanArea, loanOffer, loanRate,
  newGame, ownedIn, owedIn, post, resolveWeek, valuation, type Building, type CreditWeek, type GameState,
} from "../src";
import { groupProfit } from "../src/bankView";
import { openCity } from "../src/game";

const main = (s: GameState) => s.entities[s.mainCompanyId]!;
const books = (s: GameState) => { for (const e of Object.values(s.entities)) expect(ACCOUNTS.reduce((a, k) => a + e.ledger[k], 0)).toBe(0); };
const weeks = (profit: number, n = 52): CreditWeek[] => Array.from({ length: n }, (_, i) => ({ week: i + 1, revenue: 10_000_000, ebitda: Math.max(profit, 0) * 2, interest: 0, negCash: false, profit }));

/** Began in Lisbon, head office there, and one let building in New York. */
function rich(): GameState {
  let s = newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "T" });
  post(main(s), [["cash", 500_000_000_00], ["equity_capital", -500_000_000_00]]);
  s = applyInstant(s, [{ type: "foundProperty", name: "P" }]).state;
  openCity(s, "new_york");
  const d = Object.values(s.districts).find((x) => x.city === "new_york")!, cost = 20_000_000_00;
  s.buildings = { b1: {
    city: "new_york", districtId: d.id, address: "1 Street", landM2: 500, landCost: cost, status: "open", history: [], depreciated: 0, buildCost: 0, floors: 4, id: "b1", name: "Block", kind: "office", tier: 1,
    m2: 0, modules: [], rentLevel: 1, occupancy: 0, works: null, completedWeek: s.week, agent: true,
  } as unknown as Building };
  const p = Object.values(s.entities).find((e) => e.name === "P")!;
  post(p, [["fixed_assets", cost], ["equity_capital", -cost]]);
  return s;
}

describe("a bank for every country", () => {
  it("lends against the whole group at home, and elsewhere at most what you own there", () => {
    const s = rich(), own = ownedIn(s), rooms = areaRooms(s);
    expect(homeArea(s)).toBe("EUR");
    expect(own.USD).toBeGreaterThan(0);
    for (const r of rooms) {
      expect(r.home).toBe(r.area === "EUR");
      if (r.home) expect(r.room).toBe(borrowingCapacity(s));
      else expect(r.room).toBeLessThanOrEqual(Math.min(borrowingCapacity(s), own[r.area]));
    }
    // Nothing there: no loan there.
    expect(own.JPY).toBe(0);
    for (const t of LOAN_TERMS) expect(loanOffer(s, t, "JPY")).toBe(0);
    expect(applyInstant(s, [{ type: "takeLoan", amount: 1_000_000, years: 10, area: "JPY" }]).warnings.length).toBe(1);
  });

  it("counts everything you own once", () => {
    const s = rich(), own = ownedIn(s), all = RATE_AREAS.reduce((a, x) => a + own[x], 0);
    expect(Math.abs(all - valuation(s).equity)).toBeLessThan(1_000);
  });

  it("what stands nowhere counts at the head office, wherever the company was founded", () => {
    const at = (city: "lisbon" | "new_york") => {
      const s = applyInstant(rich(), [{ type: "foundAi", name: "Lab", capital: 100_000_000_00 }]).state, lab = s.entities[s.ai!.companyId]!;
      lab.hqCity = city;
      return ownedIn(s);
    };
    expect(at("new_york")).toEqual(at("lisbon"));
  });

  it("follows the rate of the country where you borrow, and keeps it", () => {
    let s = rich();
    s.economy.rates = { ...s.economy.rates, EUR: 0.02, USD: 0.05 };
    expect(loanRate(s, main(s), 10, "USD") - loanRate(s, main(s), 10, "EUR")).toBeCloseTo(0.03, 6);
    const rate = loanRate(s, main(s), 10, "USD"), amount = Math.min(1_000_000_00, loanOffer(s, 10, "USD")), before = loanOffer(s, 10, "USD");
    expect(amount).toBeGreaterThan(0);
    s = applyInstant(s, [{ type: "takeLoan", amount, years: 10, area: "USD" }]).state;
    const l = main(s).loans.at(-1)!;
    expect([l.area, loanArea(s, l), owedIn(s, "USD"), owedIn(s, "EUR")]).toEqual(["USD", "USD", amount, 0]);
    expect(l.annualRate).toBeCloseTo(rate, 6);
    expect(loanOffer(s, 10, "USD")).toBeLessThanOrEqual(before);
    // The rate moves later: this loan does not.
    s.economy.rates = { ...s.economy.rates, USD: 0.09 };
    s = resolveWeek(s, []).state;
    expect(main(s).loans.at(-1)!.annualRate).toBeCloseTo(rate, 6);
    books(s);
  });

  it("a loan without a country comes from the bank at home", () => {
    const s = rich(), r = applyInstant(s, [{ type: "takeLoan", amount: 1_000_000_00, years: 5 }]);
    expect(r.warnings).toEqual([]);
    expect(main(r.state).loans.at(-1)!.area).toBe("EUR");
  });

  it("the bank that pays for a building asks the rate of that city", () => {
    const s = rich();
    s.economy.rates = { ...s.economy.rates, EUR: 0.02, USD: 0.05, JPY: 0.005 };
    const rate = (c: "lisbon" | "new_york" | "osaka") => buildPay(s, c, 10_000_000_00, 40, true).rate;
    expect(rate("new_york") - rate("lisbon")).toBeCloseTo(0.03, 6);
    expect(rate("osaka")).toBeLessThan(rate("lisbon"));
  });

  it("changes nothing for somebody with one city", () => {
    const s = newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "T" });
    for (const t of LOAN_TERMS) { expect(loanOffer(s, t, "EUR")).toBe(loanOffer(s, t)); expect(loanRate(s, main(s), t, "EUR")).toBe(loanRate(s, main(s), t)); }
  });
});

describe("when the head office moves", () => {
  const moved = () => {
    let s = rich();
    s = applyInstant(s, [{ type: "rentOfficeFloor", dept: "hr", city: "lisbon" }, { type: "rentOfficeFloor", dept: "hr", city: "new_york" }]).state;
    s.week = 10;
    return applyInstant(s, [{ type: "moveHq", city: "new_york" }]).state;
  };

  it("the banks need a year before the new country counts as home", () => {
    const s = moved();
    expect(areaOf(s.hqCity!)).toBe("USD");
    expect([homeArea(s), homeIn(s)]).toEqual(["EUR", HOME_WEEKS]);
    s.week = 10 + HOME_WEEKS - 1;
    expect([homeArea(s), homeIn(s)]).toEqual(["EUR", 1]);
    s.week++;
    expect([homeArea(s), homeIn(s)]).toEqual(["USD", 0]);
  });

  it("going back at once costs nothing, and the credit follows the home country", () => {
    const s = moved(), back = applyInstant(s, [{ type: "moveHq", city: "lisbon" }]).state;
    expect([homeArea(back), homeIn(back), back.hqMove]).toEqual(["EUR", 0, undefined]);
    s.economy.rates = { ...s.economy.rates, EUR: 0.02, USD: 0.05 };
    const early = creditLineRate(s, main(s));
    s.week = 10 + HOME_WEEKS;
    expect(creditLineRate(s, main(s)) - early).toBeCloseTo(0.03, 6);
  });
});

describe("the exchange looks at the whole group", () => {
  const listed = () => {
    const s = rich(), co = main(s), other = Object.values(s.entities).find((e) => e.name === "P")!;
    s.week = 52;
    co.credit!.weekly = weeks(-1_000_000);
    other.credit!.weekly = weeks(5_000_000);
    s.ownListing = { ticker: "TEST", listedWeek: 1, price: 1000, history: [1000], sentiment: -0.33, expectedQ: 1, lastQ: -13_000_000, surprise: -13_000_000, reported: 44, reportsAt: 5, raised: 0 };
    return s;
  };

  it("adds up the profit of all companies, week by week", () => {
    const s = listed();
    expect(groupProfit(s, -13)).toBe(4_000_000 * 13);
    expect(groupProfit(s, -26, -13)).toBe(4_000_000 * 13);
  });

  it("an old game is no longer punished for the costs of the head office", () => {
    const s = resolveWeek(listed(), []).state, L = s.ownListing!;
    expect(L.whole).toBe(true);
    expect(L.sentiment).toBeGreaterThanOrEqual(0);
    expect(L.lastQ).toBe(4_000_000 * 13);
    expect(L.expectedQ).toBeGreaterThan(L.lastQ);
    books(s);
  });
});
