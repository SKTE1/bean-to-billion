import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, applyInstant, chiefPlan, creditLineMax, departmentStaffCost, ensureTeams, loanRate, newGame, resolveWeek, teamAt, teamCost, teamNeed, teamNote, teamPlan, teamPower, teamRunBy, type Executive, type GameState,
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

  /** An office with 33 cafés to look after and enough money. */
  const busy = (chief: boolean) => {
    const s = structuredClone(play(40).state), shop = Object.values(s.shops)[0]!, co = s.entities[s.mainCompanyId]!;
    s.offices.lisbon = { city: "lisbon", address: "1 Test", rentPerFloorWeek: 80_000, floors: [{ dept: "finance", since: 0 }] };
    s.shops = Object.fromEntries(Array.from({ length: 33 }, (_, i) => [`x${i}`, { ...structuredClone(shop), id: `x${i}` }]));
    ensureTeams(s);
    teamAt(s, "finance", "lisbon")!.size = 1;
    co.ledger.cash += 5_000_000_00; co.ledger.equity_capital -= 5_000_000_00;
    if (chief) s.executives.cfo = { id: "e1", role: "cfo", name: "Ada Test", skill: 0.6, salaryWeek: 100_000, bio: "", hiredWeek: 0 } as Executive;
    return s;
  };

  it("a chief keeps the team at the right size, and says so", () => {
    let s = busy(true);
    expect(teamRunBy(s, "finance", "lisbon")?.name).toBe("Ada Test");
    const need = teamNeed(s, "finance", "lisbon"), r = resolveWeek(s, []);
    expect(need).toBeGreaterThan(1);
    expect(teamAt(r.state, "finance", "lisbon")!.size).toBe(Math.min(need, 3));
    expect(r.report.news.some((n) => n.text.includes("Ada Test (CFO) hired") && n.text.includes("Finance"))).toBe(true);
    expect(sum(r.state)).toBe(sum(s));
    // Much less work: the team shrinks again, one by one.
    s = r.state; s.shops = Object.fromEntries(Object.entries(s.shops).slice(0, 5));
    for (let i = 0; i < 4; i++) s = resolveWeek(s, []).state;
    expect(teamAt(s, "finance", "lisbon")!.size).toBe(1);
  });

  it("without a chief, without money or when you decide yourself nobody touches the team", () => {
    expect(teamAt(resolveWeek(busy(false), []).state, "finance", "lisbon")!.size).toBe(1);
    const poor = busy(true), l = poor.entities[poor.mainCompanyId]!.ledger;
    l.equity_capital += l.cash - 100_00; l.cash = 100_00;
    expect(chiefPlan(poor, "finance", "lisbon")!.poor).toBe(true);
    // Your own change keeps the team in your hands, until you give it back.
    let s = applyInstant(busy(true), [{ type: "setTeam", dept: "finance", city: "lisbon", size: 2 }]).state;
    expect(teamRunBy(s, "finance", "lisbon")).toBeUndefined();
    s = resolveWeek(s, []).state;
    expect(teamAt(s, "finance", "lisbon")!.size).toBe(2);
    s = resolveWeek(applyInstant(s, [{ type: "setTeam", dept: "finance", city: "lisbon", chief: true }]).state, []).state;
    expect(teamAt(s, "finance", "lisbon")!.size).toBe(3);
    expect(applyInstant(busy(false), [{ type: "setTeam", dept: "finance", city: "lisbon", chief: true }]).warnings).toHaveLength(1);
  });

  it("in an older save a larger team than needed was your choice and stays", () => {
    const s = busy(true), t = teamAt(s, "finance", "lisbon")!;
    t.size = 9; delete t.byHand; ensureTeams(s); expect(teamRunBy(s, "finance", "lisbon")).toBeUndefined();
    t.size = 1; delete t.byHand; ensureTeams(s); expect(teamRunBy(s, "finance", "lisbon")).toBeDefined();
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
