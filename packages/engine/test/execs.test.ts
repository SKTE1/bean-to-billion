import { describe, expect, it } from "vitest";
import { ACCOUNTS, SEVERANCE_WEEKS, applyInstant, cashBuffer, execLocked, resolveWeek, runCoo, type Executive, type ExecRole, type GameState } from "../src";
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
    for (const r of ["cfo", "coo", "cmo", "chro"]) expect(s.execCandidates.filter((c) => c.role === r).length).toBe(3);
    const cfo = s.execCandidates.find((c) => c.role === "cfo")!;
    s = applyInstant(s, [{ type: "hireExecutive", candidateId: cfo.id }]).state;
    expect(s.executives.cfo?.name).toBe(cfo.name);
    const cash = s.entities.co1!.ledger.cash;
    s = applyInstant(s, [{ type: "fireExecutive", role: "cfo" }]).state;
    expect(cash - s.entities.co1!.ledger.cash).toBe(cfo.salaryWeek * SEVERANCE_WEEKS);
    expect(sum(resolveWeek(s, []).state)).toBe(0);
  });

  it("CFO does not borrow to have cash in the account, unless you ask; below zero the bank still covers it", () => {
    const s = structuredClone(play(20).state) as GameState, co = s.entities.co1!, before = co.creditLine?.drawn ?? 0;
    s.executives.cfo = exec("cfo");
    co.ledger.fixed_assets += co.ledger.cash - 3_000_00; co.ledger.cash = 3_000_00;
    expect(cashBuffer(s)).toBeGreaterThan(3_000_00);
    const off = resolveWeek(s, []).state.entities.co1!, on = resolveWeek(applyInstant(s, [{ type: "setExecPolicy", cfoBorrow: true }]).state, []).state.entities.co1!;
    expect(on.creditLine!.drawn).toBeGreaterThan(before);
    expect(off.creditLine?.drawn ?? 0).toBeLessThan(on.creditLine!.drawn);
    const short = structuredClone(s);
    short.entities.co1!.ledger.fixed_assets += 20_000_00; short.entities.co1!.ledger.cash -= 20_000_00;
    const saved = resolveWeek(short, []).state.entities.co1!;
    expect(saved.creditLine!.drawn).toBeGreaterThan(0);
    expect(saved.ledger.cash).toBeGreaterThanOrEqual(0);
  });

  it("CFO keeps a cash buffer with the credit line when asked, and repays it later", () => {
    const s = applyInstant(structuredClone(play(20).state) as GameState, [{ type: "setExecPolicy", cfoBorrow: true }]).state;
    s.executives.cfo = exec("cfo");
    const co = s.entities.co1!;
    co.ledger.fixed_assets += co.ledger.cash - 10_000; co.ledger.cash = 10_000; // nearly broke
    let t = resolveWeek(s, []).state;
    expect(t.entities.co1!.creditLine?.drawn ?? 0).toBeGreaterThan(0);
    expect(t.entities.co1!.ledger.cash).toBeGreaterThan(0);
    t.entities.co1!.ledger.cash += 100_000_000; t.entities.co1!.ledger.equity_capital -= 100_000_000;
    t = resolveWeek(t, []).state;
    expect(t.entities.co1!.creditLine!.drawn).toBe(0);
    expect(t.entities.co1!.ledger.cash).toBeGreaterThan(cashBuffer(t));
    expect(sum(t)).toBe(0);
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
