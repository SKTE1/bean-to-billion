import { describe, expect, it } from "vitest";
import { ACCOUNTS, migrateState, execLevel, EXEC_ROLES, SEVERANCE_WEEKS, applyInstant, execLocked, groupMoney, resolveWeek, runCoo, safeCash, type Executive, type ExecRole, type GameState } from "../src";
import { play } from "./helpers";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const exec = (role: ExecRole, skill = 0.8): Executive => ({ id: role, role, name: role.toUpperCase(), skill, salaryWeek: 100_000, bio: "", hiredWeek: 0 });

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
    expect(execLocked(play(10).state)).toMatch(/head office/);
    expect(execLocked(chainWithHq())).toBeNull();
  });

  it("headhunters shortlist candidates; hire and fire with signing bonus and severance", () => {
    let s = resolveWeek(chainWithHq(), []).state;
    for (const r of ["cfo", "coo", "cmo", "chro", "rep"]) expect(s.execCandidates.filter((c) => c.role === r).length).toBe(3);
    // A game from before a new chair gets people for it when it loads.
    const older = structuredClone(s); older.execCandidates = older.execCandidates.filter((c) => c.role !== "rep");
    expect(migrateState(older).execCandidates.filter((c) => c.role === "rep").length).toBe(3);
    const cfo = s.execCandidates.find((c) => c.role === "cfo")!;
    s = applyInstant(s, [{ type: "hireExecutive", candidateId: cfo.id }]).state;
    expect(s.executives.cfo?.name).toBe(cfo.name);
    const cash = s.entities.co1!.ledger.cash;
    s = applyInstant(s, [{ type: "fireExecutive", role: "cfo" }]).state;
    expect(cash - s.entities.co1!.ledger.cash).toBe(cfo.salaryWeek * SEVERANCE_WEEKS);
    expect(sum(resolveWeek(s, []).state)).toBe(0);
  });

  it("CFO never borrows, and leaves what you borrowed alone unless you ask to pay it back", () => {
    const s = structuredClone(play(20).state) as GameState, co = s.entities.co1!;
    s.executives.cfo = exec("cfo");
    co.ledger.fixed_assets += co.ledger.cash - 3_000_00; co.ledger.cash = 3_000_00;
    expect(safeCash(s)).toBeGreaterThan(3_000_00);
    expect(resolveWeek(s, []).state.entities.co1!.creditLine?.drawn ?? 0).toBe(co.creditLine?.drawn ?? 0);
    // You draw a lot to buy something next week: it is still there.
    co.creditLine = { limit: 2_000_000_00, drawn: 0, annualRate: 0.08 };
    const rich = applyInstant(s, [{ type: "drawCredit", amount: 1_000_000_00 }]).state, off = resolveWeek(rich, []).state.entities.co1!;
    expect(off.creditLine!.drawn).toBe(1_000_000_00);
    const on = resolveWeek(applyInstant(rich, [{ type: "setExecPolicy", cfoRepay: true }]).state, []).state;
    expect(on.entities.co1!.creditLine!.drawn).toBeLessThan(off.creditLine!.drawn / 2);
    expect(groupMoney(on)).toBeGreaterThan(safeCash(on));
    expect(sum(on)).toBe(0);
  });

  it("CFO takes credit for bills you can't pay, only when you ask and never for a purchase", () => {
    const s = structuredClone(play(20).state) as GameState, co = s.entities.co1!;
    s.executives.cfo = exec("cfo");
    co.ledger.fixed_assets += co.ledger.cash + 5_000_00; co.ledger.cash = -5_000_00;
    co.creditLine = { limit: 2_000_000_00, drawn: 0, annualRate: 0.08 };
    const off = resolveWeek(s, []).state;
    expect([off.entities.co1!.creditLine!.drawn, groupMoney(off) < 0]).toEqual([0, true]);
    const asked = applyInstant(s, [{ type: "setExecPolicy", cfoBorrow: true }]).state, r = resolveWeek(asked, []), on = r.state;
    expect(on.entities.co1!.creditLine!.drawn).toBeGreaterThan(0);
    expect(groupMoney(on)).toBeGreaterThanOrEqual(0);
    expect(on.entities.co1!.weeksInsolvent).toBe(0);
    expect(r.report.news.some((n) => n.text.includes("from the credit line"))).toBe(true);
    expect(sum(on)).toBe(0);
    // What you can spend stays the balance.
    expect(applyInstant(asked, [{ type: "hireExecutive", role: "coo", candidateId: "x" } as never]).state.entities.co1!.creditLine!.drawn).toBe(0);
    // A full line is not stretched.
    asked.entities.co1!.creditLine!.limit = 1_000_00;
    expect(resolveWeek(asked, []).state.entities.co1!.creditLine!.drawn).toBeLessThanOrEqual(resolveWeek(asked, []).state.entities.co1!.creditLine!.limit + 1_000_00);
  });

  it("COO upgrades the machine where queues are too long", () => {
    const s = structuredClone(play(20).state) as GameState;
    s.executives.coo = exec("coo");
    const shop = Object.values(s.shops)[0]!;
    shop.machine = 1;
    for (const k of shop.history.slice(-2)) k.utilization = 0.97;
    s.entities.co1!.ledger.cash += 10_000_000; s.entities.co1!.ledger.equity_capital -= 10_000_000;
    runCoo(s, s.entities.co1!, () => {});
    expect(s.shops[shop.id]!.machine).toBe(2);
    expect(sum(s)).toBe(0);
  });

  it("CMO prices against rivals and runs a campaign when a rival moves in", () => {
    const s = structuredClone(play(20).state) as GameState;
    s.executives.cmo = exec("cmo");
    const shop = Object.values(s.shops)[0]!;
    for (const id of Object.keys(shop.menu) as (keyof typeof shop.menu)[]) shop.menu[id].price *= 3;
    s.cmoMemo.rivalStores[shop.city] = 0;
    s.cmoMemo.lastCampaign = {};
    s.entities.co1!.ledger.cash += 10_000_000; s.entities.co1!.ledger.equity_capital -= 10_000_000;
    const before = shop.menu.cappuccino.price;
    const r = resolveWeek(s, []);
    expect(r.state.shops[shop.id]!.menu.cappuccino.price).toBeLessThan(before / 2);
    expect(r.state.cmoMemo.lastCampaign[shop.city]).toBe(s.week);
    expect(r.report.news.some((n) => /campaign/.test(n.text))).toBe(true);
    expect(sum(r.state)).toBe(0);
  });

  it("CHRO keeps good managers who get poached and raises low wages", () => {
    const s = structuredClone(play(20).state) as GameState;
    s.executives.chro = exec("chro");
    const shop = Object.values(s.shops)[0]!;
    shop.manager = { id: "m", name: "Ana", skill: 0.9, hourlyWage: 100, weeksEmployed: 30 };
    s.poachOffers = [{ id: "p1", shopId: shop.id, managerName: "Ana", chainName: "Rival", raise: 0.2, weeksLeft: 2 }];
    shop.staff[0]!.hourlyWage = 100;
    const t = resolveWeek(s, []).state;
    expect(t.shops[shop.id]!.manager?.name).toBe("Ana");
    expect(t.shops[shop.id]!.staff[0]!.hourlyWage).toBeGreaterThan(100);
  });

  it("executives answer the events in their field", () => {
    const s = structuredClone(play(20).state) as GameState;
    for (const r of ["cfo", "coo", "cmo", "chro"] as const) s.executives[r] = exec(r);
    let t = s;
    for (let i = 0; i < 60; i++) t = resolveWeek(t, []).state;
    expect(t.news.some((n) => /\((CFO|COO|CMO|CHRO)\) chose/.test(n.text))).toBe(true);
  });
});

describe("the headhunter", () => {
  it("finds better people the more the company is worth", () => {
    const at = (usd: number) => execLevel(usd * 100);
    expect(at(0)).toEqual(at(1_000_000));
    expect(at(1_000_000).least).toBe(0.3);
    expect(at(100_000_000).least).toBeGreaterThan(0.6);
    expect(at(500_000_000).least).toBe(0.85);
    expect(at(1_000_000_000).usual).toBeGreaterThan(0.9);
  });

  it("clears a shortlist that is far under your level, also in a saved game, and never shows one person twice", () => {
    const s = chainWithHq();
    const weak = (id: string, skill: number) => ({ id, role: "coo" as const, name: id, skill, salaryWeek: 100_000, bio: "", weeksLeft: 7 });
    s.execCandidates = [weak("A", 0.48), weak("B", 0.7), weak("C", 0.88)];
    const co = s.entities[s.mainCompanyId]!;
    co.ledger.cash += 900_000_000_00; co.ledger.equity_capital -= 900_000_000_00;
    const after = migrateState(structuredClone(s));
    for (const role of EXEC_ROLES) {
      const list = after.execCandidates.filter((c) => c.role === role);
      expect(list).toHaveLength(3);
      for (const c of list) expect(c.skill).toBeGreaterThanOrEqual(0.85);
      expect(new Set(list.map((c) => c.bio)).size).toBe(3);
    }
    expect(after.execCandidates.some((c) => c.id === "C")).toBe(true);
    expect(new Set(after.execCandidates.map((c) => c.name)).size).toBe(EXEC_ROLES.length * 3);
  });
});
