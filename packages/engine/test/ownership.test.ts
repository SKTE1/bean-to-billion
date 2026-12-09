import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, MIN_CONTROL, applyInstant, distributable, investorsLocked, resolveWeek, stakeOf, tickInvestors, valuation, type GameState,
} from "../src";
import { play } from "./helpers";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);

function chain(): GameState {
  const s = structuredClone(play(40).state) as GameState;
  const base = Object.values(s.shops)[0]!;
  for (let i = 1; i < 3; i++) s.shops[`x${i}`] = { ...structuredClone(base), id: `x${i}` };
  // Steady growth in the bank's eyes so investors and the board have numbers to look at.
  s.entities.co1!.credit!.weekly = Array.from({ length: 30 }, (_, i) => ({ week: i, revenue: 1_500_000 + i * 30_000, ebitda: 300_000, interest: 0, negCash: false, profit: 200_000 }));
  return s;
}
const offerFrom = (s: GameState, kind: "angel" | "family_office" | "vc" = "family_office") => {
  for (let w = 0; w < 200 && !s.ownership.offers.some((o) => o.kind === kind); w++) { s.week += 1; s.ownership.nextOfferWeek = 0; s.ownership.offers = []; tickInvestors(s, () => {}); }
  return s.ownership.offers.find((o) => o.kind === kind)!;
};

describe("valuation and investors", () => {
  it("values the company on EBITDA and only lets investors in from 3 cafés with history", () => {
    expect(investorsLocked(play(10).state)).toMatch(/3 cafés/);
    const s = chain();
    expect(investorsLocked(s)).toBeNull();
    const v = valuation(s);
    expect(v.multiple).toBeGreaterThan(6);
    expect(v.equity).toBeGreaterThan(0);
  });

  it("an investment brings cash, dilutes the holding but never below control", () => {
    let s = chain();
    const o = offerFrom(s);
    expect(o.boardSeat).toBe(true);
    const cash = s.entities.co1!.ledger.cash;
    s = applyInstant(s, [{ type: "acceptInvestment", offerId: o.id }]).state;
    const co = s.entities.co1!;
    expect(co.ledger.cash - cash).toBe(o.amount);
    expect(stakeOf(co, "holding")).toBeCloseTo(1 - o.stake, 2);
    expect(stakeOf(co, "holding")).toBeGreaterThanOrEqual(MIN_CONTROL);
    expect(s.ownership.board?.confidence).toBe(60);
    expect(sum(s)).toBe(0);
    // Buy them back out at a premium.
    co.ledger.cash += 100_000_000; co.ledger.equity_capital -= 100_000_000;
    s = applyInstant(s, [{ type: "buyOutInvestor", investorId: s.ownership.investors[0]!.id }]).state;
    expect(s.ownership.investors).toHaveLength(0);
    expect(s.ownership.board).toBeNull();
    expect(stakeOf(s.entities.co1!, "holding")).toBe(1);
    expect(sum(s)).toBe(0);
  });
});

describe("dividends", () => {
  it("only out of profits; the holding gets its share", () => {
    let s = chain();
    const co = s.entities.co1!;
    const max = distributable(co);
    expect(applyInstant(s, [{ type: "payDividend", amount: max + 100 }]).warnings[0]).toMatch(/only pay out profits/);
    const amt = Math.min(max, co.ledger.cash, 500_000);
    if (amt <= 0) return;
    const before = s.entities.holding!.ledger.cash;
    s = applyInstant(s, [{ type: "payDividend", amount: amt }]).state;
    expect(s.entities.holding!.ledger.cash - before).toBe(amt);
    expect(sum(s)).toBe(0);
  });
});

describe("board", () => {
  it("meets every quarter, sets an agenda, lapsed items cost confidence, low confidence vetoes loans", () => {
    let s = chain();
    s = applyInstant(s, [{ type: "acceptInvestment", offerId: offerFrom(s).id }]).state;
    while ((s.week + 1) % 13 !== 0) s = resolveWeek(s, []).state;
    s = resolveWeek(s, []).state;
    const b = s.ownership.board!;
    expect(b.agenda.length).toBeGreaterThan(0);
    expect(s.news.some((n) => n.text.includes("Board meeting"))).toBe(true);
    const plan = b.agenda.find((x) => x.kind === "plan")!;
    s = applyInstant(s, [{ type: "boardVote", itemId: plan.id, option: 1 }]).state;
    expect(s.ownership.board!.targetOverride).toBeGreaterThan(0);
    s.ownership.board!.confidence = 20;
    expect(applyInstant(s, [{ type: "takeLoan", amount: 1_000_000, years: 3 }]).warnings[0]).toMatch(/board blocks/);
    expect(sum(s)).toBe(0);
  });
});
