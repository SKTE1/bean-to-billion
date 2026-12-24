import { describe, expect, it } from "vitest";
import { migrateState, newGame, resolveWeek, weekDigest, type GameState, type WeekDigest } from "../src";
import { play } from "./helpers";

/** Plays one more week after changing the game. */
function next(s: GameState, change: (s: GameState) => void = () => {}) {
  const prev = structuredClone(s);
  change(prev);
  const { state, report } = resolveWeek(prev, []);
  return { prev, state, report, d: report.digest! };
}
const sane = (d: WeekDigest) => {
  expect(JSON.stringify(d)).not.toMatch(/NaN|undefined|Infinity|\$-/);
  for (const p of d.people) { expect(p.mark).toBeGreaterThanOrEqual(1); expect(p.mark).toBeLessThanOrEqual(5); expect(p.line.length).toBeGreaterThan(3); }
  for (const a of [...d.agenda.map((x) => x.amount ?? 0), ...d.people.map((x) => x.brought ?? 0), ...d.places.map((x) => x.profit), ...d.result.reasons.map((x) => x.amount)]) expect(Number.isInteger(a)).toBe(true);
  expect(d.agenda.map((x) => x.week)).toEqual(d.agenda.map((x) => x.week).sort((a, b) => a - b));
};
const base = play(40);

describe("week digest", () => {
  it("reads well in every week of a young company", () => {
    for (const r of base.reports) sane(r.digest!);
    const first = base.reports[0]!.digest!;
    expect(first.result.before).toBeNull();
    expect(first.result.reasons).toEqual([]);
    expect(first.people).toEqual([]);
  });

  it("puts the opening of a café in the week it really opens", () => {
    const i = base.reports.findIndex((r) => r.digest!.agenda.some((a) => a.title.endsWith("opens")));
    const a = base.reports[i]!.digest!.agenda.find((x) => x.title.endsWith("opens"))!;
    expect(Object.values(base.state.shops)[0]!.openedWeek).toBe(a.week);
  });

  it("explains the change against last week, and leaves the games it reads alone", () => {
    const { prev, state, report, d } = next(base.state);
    expect(d.result.before).toBe(base.reports.at(-1)!.netProfit);
    expect(d.result.trend.at(-1)).toEqual({ week: d.week, profit: report.netProfit });
    const a = JSON.stringify(prev), b = JSON.stringify(state);
    expect(weekDigest(prev, state, report)).toEqual(d);
    expect(JSON.stringify(prev)).toBe(a);
    expect(JSON.stringify(state)).toBe(b);
  });

  it("works for a save without last week's lines, and without an exchange", () => {
    const { d } = next(base.state, (s) => { delete s.digestMemo; delete s.exchange; });
    sane(d);
    expect(d.market).toBeNull();
    sane(next(migrateState(newGame({ seed: 3, startCity: "paris", playerName: "T", companyName: "C" }))).d);
  });

  it("marks a manager lower when stock runs out and queues grow", () => {
    const withManager = next(base.state, (s) => { const x = Object.values(s.shops)[0]!; x.manager = { id: "m1", name: "Aiko Ito", skill: 0.8, hourlyWage: 1000, weeksEmployed: 20 }; });
    const { prev, state, report, d } = next(withManager.state);
    const before = d.people.find((p) => p.id === "m1")!;
    const k = Object.values(state.shops)[0]!.history.at(-1)!;
    k.stockoutRate = 0.3; k.lostCustomers = k.visits; k.profit = -Math.round(k.revenueNet * 0.2);
    const after = weekDigest(prev, state, report).people.find((p) => p.id === "m1")!;
    expect(after.mark).toBeLessThan(before.mark);
    expect(after.mark).toBe(1);
    expect(after.line).toMatch(/lost/i);
    expect(after.link).toEqual({ kind: "shop", shopId: Object.keys(state.shops)[0] });
  });

  it("reads the whole C-suite, also in a bad week", () => {
    const { d } = next(base.state, (s) => {
      for (const role of ["cfo", "coo", "cmo", "chro", "gc"] as const) s.executives[role] = { id: `x-${role}`, role, name: `Zed ${role}`, skill: 0.6, salaryWeek: 100_000, bio: "", hiredWeek: 1 };
      s.entities[s.mainCompanyId]!.ledger.cash = -50_000_00;
      s.entities[s.mainCompanyId]!.creditLine = null;
    });
    sane(d);
    expect(d.people.filter((p) => p.id.startsWith("x-"))).toHaveLength(5);
    expect(d.people.find((p) => p.role === "cfo")!.mark).toBeLessThan(3);
    expect(d.agenda.some((a) => a.icon === "warning" && a.needsYou)).toBe(true);
  });

  it("shows how your own shares did", () => {
    const { state, d } = next(base.state, (s) => { const c = Object.values(s.exchange!.companies)[0]!; c.holders[s.holdingId] = 1000; });
    const c = Object.values(state.exchange!.companies)[0]!, own = d.market!.own[0]!;
    expect(own.id).toBe(c.id);
    expect(own.gain).toBe(1000 * (c.price - Object.values(base.state.exchange!.companies)[0]!.price));
    expect(d.agenda.some((a) => a.title.startsWith(c.name) && a.link?.kind === "listed")).toBe(true);
    for (const m of d.market!.up) expect(m.change).toBeGreaterThan(0);
    for (const m of d.market!.down) expect(m.change).toBeLessThan(0);
  });

  it("lists lawsuits, offers, research and loans with money and a page", () => {
    const { d, state } = next(base.state, (s) => {
      s.ownership.offers = [{ id: "o1", kind: "angel", name: "Ann", amount: 5_000_00, stake: 0.1, preMoney: 45_000_00, boardSeat: false, targetGrowthQ: 0, weeksLeft: 4 }];
      s.research.current = { id: "roasting", weeksLeft: 5, spent: 0 };
      s.entities[s.mainCompanyId]!.loans.push({ id: "l1", principal: 100_000, balance: 100_000, annualRate: 0.05, weeklyPayment: 10_000, weeksLeft: 10 });
    });
    sane(d);
    expect(d.agenda.find((a) => a.title.includes("Ann"))).toMatchObject({ amount: 5_000_00, needsYou: true });
    expect(d.agenda.find((a) => a.icon === "flask")!.week).toBe(state.week + 3);
    expect(d.agenda.some((a) => a.title.startsWith("Loan payment") && (a.amount ?? 0) < 0 && a.link?.kind === "bank")).toBe(true);
  });

  it("offers in the agenda are really gone after their week", () => {
    const { d, state } = next(base.state, (s) => { s.ownership.offers = [{ id: "o1", kind: "angel", name: "Ann", amount: 5_000_00, stake: 0.1, preMoney: 45_000_00, boardSeat: false, targetGrowthQ: 0, weeksLeft: 4 }]; });
    let s = state;
    const last = d.agenda.find((a) => a.title.includes("Ann"))!.week;
    while (s.week <= last) { expect(s.ownership.offers.some((o) => o.id === "o1")).toBe(true); s = resolveWeek(s, []).state; }
    expect(s.ownership.offers.some((o) => o.id === "o1")).toBe(false);
  });
});
