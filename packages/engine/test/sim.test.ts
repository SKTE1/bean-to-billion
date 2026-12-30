import { isOuter } from "../src/lots";
import { OUTER_UNITS } from "../src/market";
import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, CITY_ORDER, annuityWeeklyPayment, balanceSheet, newGame, resolveWeek, type GameState,
} from "../src";
import { cheapestOpen, play } from "./helpers";

const ledgerSum = (s: GameState) =>
  Object.values(s.entities).reduce((sum, e) => sum + ACCOUNTS.reduce((a, k) => a + e.ledger[k], 0), 0);

describe("accounting invariants", () => {
  it("every ledger stays balanced (sum of balances = 0) for 2 years in every city", { timeout: 60_000 }, () => {
    for (const city of CITY_ORDER) {
      const { states } = play(104, city, 11);
      for (const s of states) expect(ledgerSum(s)).toBe(0);
    }
  });

  it("all balances are integer cents", () => {
    const { state } = play(60);
    for (const e of Object.values(state.entities)) for (const k of ACCOUNTS) expect(Number.isInteger(e.ledger[k])).toBe(true);
  });

  it("equity equals founder capital plus cumulative profit", () => {
    const { state, reports } = play(52);
    const co = state.entities[state.mainCompanyId]!;
    const bs = balanceSheet(co);
    const cumulative = reports.reduce((a, r) => a + r.netProfit, 0);
    // Closing entries and inventory revaluation are not in weekly P&L → allow small drift.
    expect(Math.abs(bs.equity - (6_000_000 + cumulative))).toBeLessThan(5_000_00);
  });
});

describe("determinism", () => {
  it("same seed + decisions → identical state", () => {
    const a = play(80, "paris", 99).state;
    const b = play(80, "paris", 99).state;
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
  it("different seeds diverge", () => {
    expect(JSON.stringify(play(10, "paris", 1).state.listings)).not.toBe(JSON.stringify(play(10, "paris", 2).state.listings));
  });
  it("resolveWeek never mutates its input", () => {
    const { state } = play(20);
    const snap = JSON.stringify(state);
    resolveWeek(state, cheapestOpen(state));
    expect(JSON.stringify(state)).toBe(snap);
  });
});

describe("shop lifecycle", () => {
  it("fits out for 2 weeks, then opens and gets customers", () => {
    const { reports, state } = play(12);
    expect(reports[0]!.shops).toHaveLength(0);
    expect(reports[1]!.shops).toHaveLength(0);
    expect(reports[2]!.shops).toHaveLength(1);
    const shop = Object.values(state.shops)[0]!;
    expect(shop.status).toBe("open");
    expect(shop.staff.length).toBeGreaterThan(0);
    expect(reports[11]!.shops[0]!.kpis.visits).toBeGreaterThan(reports[2]!.shops[0]!.kpis.visits);
  });

  it("autopilot keeps stock-outs low once running", () => {
    const { reports } = play(40);
    const late = reports.slice(10).map((r) => r.shops[0]!.kpis.stockoutRate);
    // Event-driven demand spikes may cause a short dip; on average stock keeps up.
    expect(late.reduce((a, b) => a + b, 0) / late.length).toBeLessThan(0.04);
    expect(Math.max(...late)).toBeLessThan(0.3);
  });

  it("raising prices far above the market loses customers", () => {
    const base = play(30).state;
    const shop = Object.values(base.shops)[0]!;
    const hike = (s: GameState) => (["espresso", "cappuccino", "latte", "filter", "tea"] as const).map((item) => ({
      type: "setPrice" as const, shopId: shop.id, item, price: s.shops[shop.id]!.menu[item].price * 2,
    }));
    let normal = base, pricey = base;
    for (let i = 0; i < 6; i++) {
      normal = resolveWeek(normal, []).state;
      pricey = resolveWeek(pricey, i === 0 ? hike(pricey) : []).state;
    }
    expect(pricey.shops[shop.id]!.history.at(-1)!.visits).toBeLessThan(normal.shops[shop.id]!.history.at(-1)!.visits * 0.6);
  });

  it("a shop with no staff goes bankrupt", () => {
    const noStaff = (s: GameState) => {
      const d = cheapestOpen(s);
      const shop = Object.values(s.shops)[0];
      if (shop && shop.policy.autoStaff) return [{ type: "setPolicy" as const, shopId: shop.id, policy: { autoStaff: false } }, { type: "setFounderHours" as const, shopId: shop.id, hours: 0 }];
      return d;
    };
    // No hiring at all (the play() helper would hire for the founder).
    let state = newGame({ seed: 3, startCity: "new_york", playerName: "T", companyName: "C" });
    for (let i = 0; i < 200 && !state.gameOver; i++) state = resolveWeek(state, noStaff(state)).state;
    expect(state.gameOver).not.toBeNull();
  });
});

describe("tax & finance", () => {
  it("pays sales tax and corporate tax every week, not in one go at quarter end", () => {
    const { states } = play(30);
    for (const i of [5, 13, 20]) expect(states[i]!.entities.co1!.ledger.vat_payable).toBe(0);
    const midQ2 = states[20]!.entities.co1!;
    const profit = -Object.entries(midQ2.quarterPnl).filter(([k]) => k !== "corporate_tax").reduce((a, [, v]) => a + (v ?? 0), 0);
    if (profit > midQ2.taxLossCarryforward) expect(midQ2.quarterPnl.corporate_tax ?? 0).toBeGreaterThan(0);
  });

  it("annuity loans amortise to zero", () => {
    const pay = annuityWeeklyPayment(1_000_000, 0.07, 52);
    expect(pay).toBeGreaterThan(1_000_000 / 52);
    let s = newGame({ seed: 1, startCity: "lisbon", playerName: "T", companyName: "C" });
    s = resolveWeek(s, [{ type: "takeLoan", amount: 1_000_000, years: 2 }]).state;
    expect(s.entities.co1!.loans).toHaveLength(1);
    for (let i = 0; i < 104; i++) s = resolveWeek(s, []).state;
    expect(s.entities.co1!.loans).toHaveLength(0);
    expect(s.entities.co1!.ledger.loans).toBe(0);
  });

  it("caps starter credit", () => {
    const s = newGame({ seed: 1, startCity: "lisbon", playerName: "T", companyName: "C" });
    const r = resolveWeek(s, [{ type: "takeLoan", amount: 10_000_000, years: 10 }]);
    expect(r.report.warnings.length).toBe(1);
    expect(r.state.entities.co1!.loans).toHaveLength(0);
  });
});

describe("property market", () => {
  it("changes calmly: most listings survive a week, a few new ones appear", () => {
    const { states } = play(40, "london", 5, () => []);
    for (let i = 1; i < states.length; i++) {
      const inner = states[i]!.listings.filter((l) => !isOuter(l)), outer = states[i]!.listings.filter(isOuter);
      expect(outer.length, "always something to rent in the outer quarter").toBeGreaterThan(0); expect(outer.length).toBeLessThanOrEqual(OUTER_UNITS);
      const prev = new Set(states[i - 1]!.listings.filter((l) => !isOuter(l)).map((l) => l.id)), cur = inner;
      const kept = cur.filter((l) => prev.has(l.id)).length;
      expect(cur.length - kept).toBeLessThanOrEqual(3);
      expect(kept).toBeGreaterThanOrEqual(Math.floor(prev.size / 3));
      expect(cur.length).toBeGreaterThanOrEqual(5);
    }
  });
  it("prime spots are rare", () => {
    const { states } = play(52, "paris", 5, () => []);
    const all = new Map(states.flatMap((s) => s.listings).map((l) => [l.id, l]));
    const prime = [...all.values()].filter((l) => l.prime).length;
    expect(prime / all.size).toBeLessThan(0.25);
  });
});

describe("golden master", () => {
  it("2-year Lisbon run is stable", () => {
    const { state, reports } = play(104, "lisbon", 20270104);
    const shop = Object.values(state.shops)[0]!;
    expect({
      cash: state.entities.co1!.ledger.cash,
      visitsLastWeek: reports.at(-1)!.shops[0]!.kpis.visits,
      rating: Math.round(shop.rating * 100),
      staff: shop.staff.length,
      listings: state.listings.length,
      nextId: state.nextId,
    }).toMatchSnapshot();
  });
});
