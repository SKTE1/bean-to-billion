import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, applyInstant, creditLineMax, departmentStaffCost, ensureTeams, loanRate, newGame, resolveWeek, teamAt, teamCost, teamNeed, teamNote, teamPlan, teamPower, type GameState,
} from "../src";
import { play } from "./helpers";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const office = () => applyInstant(newGame({ seed: 5, startCity: "lisbon", playerName: "T", companyName: "T" }), (["finance", "marketing", "hr"] as const).map((dept) => ({ type: "rentOfficeFloor", dept, city: "lisbon" }) as const)).state;

describe("office teams", () => {
  it("one specialist in a small company works as it always did; no floor has no effect", () => {
    const none = newGame({ seed: 5, startCity: "lisbon", playerName: "T", companyName: "T" }), s = office(), co = s.entities[s.mainCompanyId]!;
    expect(teamPower(none, "finance")).toBe(0);
    for (const d of ["finance", "marketing", "hr"] as const) { expect(teamPower(s, d, "lisbon")).toBeCloseTo(1, 6); expect(departmentStaffCost(s, d, "lisbon")).toBe(teamCost(s, d, "lisbon", 1, 1)); }
    expect(teamPower(s, "marketing", "madrid")).toBe(0);
    expect(loanRate(s, co, 5)).toBeCloseTo(loanRate(none, none.entities[none.mainCompanyId]!, 5) - 0.005, 6);
    expect(creditLineMax(s) - creditLineMax(none)).toBe(1_000_000);
  });

  it("every extra person brings less, and the extremes stay in range", () => {
    const s = office(), p = [1, 2, 3, 4, 5, 6].map((n) => teamPlan(s, "marketing", "lisbon", n, 1).power);
    for (let i = 2; i < p.length; i++) expect(p[i]! - p[i - 1]!).toBeLessThan(p[i - 1]! - p[i - 2]!);
    expect(teamPlan(s, "marketing", "lisbon", 12, 1.4).power).toBeLessThan(1.8);
    const shop = { ...Object.values(s.shops)[0]!, city: "lisbon" as const };
    s.shops = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`x${i}`, { ...shop, id: `x${i}` }]));
    expect(teamPlan(s, "marketing", "lisbon", 1, 0.85).power).toBeGreaterThan(0.4);
    expect(teamPlan(s, "marketing", "lisbon", 1, 1).power).toBeLessThan(0.7);
    expect(teamPlan(s, "marketing", "lisbon", 8, 1).power).toBeGreaterThan(0.99);
  });

  it("size and pay change costs, skill and mood; letting people go costs two weeks", () => {
    let s = office();
    expect(applyInstant(s, [{ type: "setTeam", dept: "hr", city: "lisbon", size: 13 }]).warnings).toHaveLength(1);
    expect(applyInstant(s, [{ type: "setTeam", dept: "hr", city: "lisbon", pay: 9 }]).warnings).toHaveLength(1);
    s = applyInstant(s, [{ type: "setTeam", dept: "hr", city: "lisbon", size: 4, pay: 1.4 }, { type: "setTeam", dept: "marketing", city: "lisbon", size: 4, pay: 0.85 }]).state;
    for (let i = 0; i < 20; i++) s = resolveWeek(s, []).state;
    const good = teamAt(s, "hr", "lisbon")!, poor = teamAt(s, "marketing", "lisbon")!;
    expect(good.skill).toBeGreaterThan(poor.skill + 0.2);
    expect(good.mood).toBeGreaterThan(poor.mood + 0.2);
    expect(teamNote(s, "hr", "lisbon").length).toBeGreaterThan(5);
    const plan = teamPlan(s, "hr", "lisbon", 1, 1.4), before = s.entities[s.mainCompanyId]!.ledger.cash;
    expect(plan.severance).toBe(2 * (teamCost(s, "hr", "lisbon", 4, 1.4) - teamCost(s, "hr", "lisbon", 1, 1.4)));
    if (before >= plan.severance) expect(applyInstant(s, [{ type: "setTeam", dept: "hr", city: "lisbon", size: 1 }]).state.entities[s.mainCompanyId]!.ledger.cash).toBe(before - plan.severance);
    expect(sum(s)).toBe(0);
  });

  it("an older save gets a team that does the same work", () => {
    const s = office();
    s.shops = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`x${i}`, { id: `x${i}`, city: "lisbon", staff: [] } as never]));
    for (const f of s.offices.lisbon!.floors) delete f.team;
    ensureTeams(s);
    for (const d of ["finance", "marketing", "hr"] as const) { expect(teamAt(s, d, "lisbon")!.size).toBe(teamNeed(s, d, "lisbon")); expect(teamPower(s, d, "lisbon")).toBeGreaterThanOrEqual(1); expect(teamPower(s, d, "lisbon")).toBeLessThan(1.12); }
  });

  it("marketing and HR teams show up in the profit of the cafés in their city", () => {
    const { state } = play(40), profit = (s: GameState) => resolveWeek(s, []).report.shops.reduce((a, x) => a + x.kpis.profit, 0), base = profit(structuredClone(state));
    for (const dept of ["marketing", "hr"] as const) {
      const s = structuredClone(state);
      s.offices.lisbon = { city: "lisbon", address: "1 Test", rentPerFloorWeek: 80_000, floors: [{ dept, since: 0 }] };
      ensureTeams(s);
      expect(profit(s)).toBeGreaterThan(base);
    }
  });
});
