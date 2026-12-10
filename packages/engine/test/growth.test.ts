import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, GOALS, applyInstant, currentChapter, forecastShop, growthWeeklyCost, inboxItems, newGame, resolveWeek, type GameState,
} from "../src";
import { play } from "./helpers";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);

describe("growth officer", () => {
  it("is hired for a signing fee, paid weekly, and proposes cafés", () => {
    let s = newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "T" });
    const cash = s.entities.co1!.ledger.cash;
    s = applyInstant(s, [{ type: "hireGrowthOfficer", tier: "senior" }]).state;
    expect(s.growthOfficer?.tier).toBe("senior");
    expect(s.entities.co1!.ledger.cash).toBe(cash - growthWeeklyCost(s, "senior") * 2);
    for (let i = 0; i < 6; i++) s = resolveWeek(s, []).state;
    expect(s.proposals.length).toBeGreaterThan(0);
    const p = s.proposals[0]!;
    expect(p.estWeeklyProfit).toBeGreaterThan(0);
    expect(s.listings.some((l) => l.id === p.listingId)).toBe(true);
    expect(sum(s)).toBe(0);
  });

  it("approving a proposal signs the lease right away", () => {
    let s = newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "T" });
    s = applyInstant(s, [{ type: "hireGrowthOfficer", tier: "partner" }]).state;
    s = resolveWeek(s, []).state;
    s = resolveWeek(s, []).state;
    const p = s.proposals[0]!;
    const r = applyInstant(s, [{ type: "approveProposal", proposalId: p.id }]);
    expect(Object.keys(r.state.shops).length).toBe(1);
    expect(r.state.proposals.some((x) => x.id === p.id)).toBe(false);
    expect(r.state.entities.co1!.ledger.cash).toBe(s.entities.co1!.ledger.cash - p.upfront);
  });

  it("junior advisors misjudge sites more than partners", () => {
    const errs = { junior: [] as number[], partner: [] as number[] };
    for (const tier of ["junior", "partner"] as const) {
      for (let seed = 1; seed <= 6; seed++) {
        let s = newGame({ seed, startCity: "madrid", playerName: "T", companyName: "T" });
        s = applyInstant(s, [{ type: "hireGrowthOfficer", tier }]).state;
        for (let i = 0; i < 5 && s.proposals.length === 0; i++) s = resolveWeek(s, []).state;
        const p = s.proposals[0];
        if (!p) continue;
        const l = s.listings.find((x) => x.id === p.listingId)!;
        const truth = forecastShop(s, l, p.fitout, 52).steadyProfit;
        errs[tier].push(Math.abs(p.estWeeklyProfit - truth));
      }
    }
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
    expect(errs.partner.length).toBeGreaterThan(3);
    expect(avg(errs.junior)).toBeGreaterThan(avg(errs.partner));
  });
});

describe("talent market", () => {
  it("rivals try to poach good managers; you can match", () => {
    const { state } = play(10);
    const s: GameState = structuredClone(state);
    const shop = Object.values(s.shops)[0]!;
    shop.manager = { id: "m", name: "Ana Star", skill: 0.95, hourlyWage: 100, weeksEmployed: 30, star: true };
    let st = s;
    for (let i = 0; i < 300 && st.poachOffers.length === 0; i++) {
      st = resolveWeek(st, []).state;
      const m = Object.values(st.shops)[0]!.manager;
      if (!m) { Object.values(st.shops)[0]!.manager = { id: "m", name: "Ana Star", skill: 0.95, hourlyWage: 100, weeksEmployed: 30, star: true }; }
    }
    expect(st.poachOffers.length).toBe(1);
    const o = st.poachOffers[0]!;
    expect(inboxItems(st).some((i) => i.poachOfferId === o.id && i.priority === "urgent")).toBe(true);
    const wage = st.shops[o.shopId]!.manager!.hourlyWage;
    const r = applyInstant(st, [{ type: "answerPoach", offerId: o.id, match: true }]).state;
    expect(r.shops[o.shopId]!.manager!.hourlyWage).toBeGreaterThanOrEqual(Math.round(wage * (1 + o.raise)));
    expect(r.poachOffers.length).toBe(0);
  });
});

describe("goals", () => {
  it("are reached in order of play and move you to chapter 2", () => {
    const fresh = newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "T" });
    expect(currentChapter(fresh)).toBe(1);
    const { state, reports } = play(80);
    expect(state.goals.first_cafe).toBeDefined();
    expect(state.goals.first_profit).toBeDefined();
    expect(state.goals.first_profit!).toBeGreaterThan(state.goals.first_cafe!);
    expect(reports.flatMap((r) => r.news).some((n) => n.text.startsWith("🏆 Goal reached"))).toBe(true);
    expect(GOALS.length).toBeGreaterThanOrEqual(10);
  });
});

describe("CEO inbox", () => {
  it("puts urgent items first and links them somewhere", () => {
    const { state } = play(10);
    const s: GameState = structuredClone(state);
    s.entities.co1!.ledger.cash = -100; // just for the inbox view
    const items = inboxItems(s);
    expect(items[0]!.priority).toBe("urgent");
    expect(items[0]!.link).toEqual({ kind: "bank" });
  });
});
