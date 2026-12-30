import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, AI_ASK_WEEKS, WORK, aiCo, aiWeek, applyInstant, busyPeople, exclusiveNow, groupMoney, inboxItems, labMoment, moodFactor, newGame, post, resolveWeek, resultPay, workBlocked,
  type AiAskKind, type EnterpriseDeal, type GameState, type WorkKind,
} from "../src/index";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
function lab(ahead = 2): GameState {
  let s = newGame({ seed: 11, startCity: "lisbon", playerName: "T", companyName: "Bean" });
  post(s.entities[s.mainCompanyId]!, [["cash", 2_000_000_000_00], ["equity_capital", -2_000_000_000_00]]);
  s = applyInstant(s, [{ type: "foundAi", name: "Bean AI", capital: 300_000_000_00 }]).state;
  const a = s.ai!, top = Math.max(...a.rivals.map((r) => r.score));
  a.models = [{ id: "m1", name: "Bean-1", score: top + ahead, week: s.week, efficiency: 1.2, safety: 1 }];
  a.researchers = Array.from({ length: 20 }, (_, i) => ({ id: `r${i}`, name: `R${i} Test`, skill: 0.8, specialty: "scale" as const, salaryWeek: 5_000_00, since: 0 }));
  a.gpusRented = 20_000;
  return s;
}
const deal = (kind: WorkKind, more: Partial<EnterpriseDeal> = {}): EnterpriseDeal => ({ id: `t-${kind}`, client: "Tidy Test", kind, perWeek: 400_000_00, weeks: 52, gpus: WORK[kind].chip ? 800 : 0, expires: 99_999, status: "active", weeksLeft: 40, ...more });
const calm = (s: GameState) => { s.ai!.nextAsk = 99_999; s.ai!.models[0]!.week = s.week; return s; };

describe("Other kinds of work", () => {
  it("grows week after week, in pay and in chips", () => {
    let s = calm(lab()); s.ai!.deals = [deal("grow", { perWeek: 100_000_00, from: 100_000_00, to: 500_000_00, weeksLeft: 52, gpus: 200, chips0: 200 })];
    for (let i = 0; i < 30; i++) s = resolveWeek(s, []).state;
    const d = s.ai!.deals.find((x) => x.id === "t-grow")!;
    expect(d.perWeek).toBeGreaterThan(280_000_00); expect(d.perWeek).toBeLessThan(360_000_00); expect(d.gpus).toBeGreaterThanOrEqual(500);
  });
  it("pays by results: more ahead of the others, less behind them", () => {
    const d = deal("results", { base: 400_000_00 });
    expect(resultPay(lab(4), d)).toBeGreaterThan(400_000_00); expect(resultPay(lab(-6), d)).toBeLessThan(300_000_00);
  });
  it("keeps the lab for one client only, and lets those who are there already stay", () => {
    const s = lab(); s.ai!.deals = [deal("exclusive")];
    expect(exclusiveNow(s.ai!)!.client).toBe("Tidy Test");
    expect(workBlocked(s, deal("licence", { status: "offer" }))).toMatch(/only for Tidy Test/);
    expect(workBlocked(s, deal("licence", { status: "offer", again: 1 }))).toBeNull();
  });
  it("costs customers when people don't like the work", () => {
    const s = lab(), before = aiWeek(s).demand; s.ai!.deals = [deal("doubt")];
    expect(aiWeek(s).demand / before).toBeCloseTo(0.97, 2);
  });
  it("can turn a try into a big contract", () => {
    let won = 0;
    for (let i = 0; i < 12; i++) { let s = calm(lab()); s.seed += i * 77; s.ai!.deals = [deal("pilot", { perWeek: 80_000_00, to: 600_000_00, weeks: 8, weeksLeft: 1 })]; s = resolveWeek(s, []).state; const d = s.ai!.deals.find((x) => x.status === "offer" && x.client === "Tidy Test"); if (d) { won++; expect(d).toMatchObject({ kind: "assistant", perWeek: 600_000_00 }); } }
    expect(won).toBeGreaterThanOrEqual(5); expect(won).toBeLessThan(12);
  });
});

describe("What comes up at a contract", () => {
  const KINDS: Record<AiAskKind, EnterpriseDeal> = {
    more: deal("assistant"), late: deal("custom", { build: { weeks: 12, left: 6, chips: 800, people: 4 }, upfront: 1_000_000_00, reward: 2_000_000_00 }), wrong: deal("assistant"), cheaper: deal("licence"), leak: deal("private"), broke: deal("assistant"),
    person: deal("assistant"), out: deal("assistant"), buy: deal("custom"), press: deal("assistant"), protest: deal("doubt"), boss: deal("assistant"), both: deal("assistant"), prize: deal("assistant"), first: deal("assistant"), jobs: deal("assistant"), dialect: deal("assistant"), voice: deal("assistant"), bill: deal("assistant", { weeks: 52, weeksLeft: 40 }), stuck: deal("research", { perWeek: 0, build: { weeks: 20, left: 8, chips: 300, people: 5 }, upfront: 1_000_000_00, reward: 2_000_000_00 }),
  };
  it("has three ways to go each time, costs what it says, and keeps the books right", () => {
    for (const [kind, d] of Object.entries(KINDS) as [AiAskKind, EnterpriseDeal][]) for (let pick = 0; pick < 3; pick++) {
      const s = lab(); s.ai!.deals = [structuredClone(d), ...(kind === "both" ? [deal("licence")] : [])]; s.ai!.ask = { kind, dealId: d.id, week: s.week, until: s.week + AI_ASK_WEEKS, who: "r3" };
      const m = labMoment(s)!; expect(m, kind).toBeTruthy(); expect(m.options.length).toBe(3);
      const o = m.options[pick]!, before = groupMoney(s), r = applyInstant(s, [{ type: "answerLab", pick }]);
      if (o.off) { expect(r.warnings.length).toBe(1); continue; }
      expect(r.warnings, `${kind} ${pick}`).toEqual([]); expect(r.state.ai!.ask).toBeUndefined(); expect(sum(r.state)).toBe(0);
      if (o.cost) expect(before - groupMoney(r.state), `${kind} ${pick}`).toBe(o.cost); else expect(groupMoney(r.state)).toBeGreaterThanOrEqual(before);
      const next = resolveWeek(r.state, []).state; expect(sum(next)).toBe(0); expect(Number.isFinite(next.ai!.history.at(-1)!.dealRevenue)).toBe(true);
    }
  });
  it("gives a client that can't pay ten weeks of air, and then gets more", () => {
    let s = lab(); s.ai!.deals = [deal("assistant", { weeksLeft: 40 })]; s.ai!.ask = { kind: "broke", dealId: "t-assistant", week: s.week, until: s.week + 4 };
    s = calm(applyInstant(s, [{ type: "answerLab", pick: 0 }]).state); const pay: number[] = [];
    for (let i = 0; i < 12; i++) { s.ai!.deals = s.ai!.deals.filter((d) => d.id === "t-assistant"); s = resolveWeek(s, []).state; pay.push(s.ai!.history.at(-1)!.dealRevenue); }
    expect(pay.slice(0, 10).every((x) => x === 0)).toBe(true); expect(pay[11]).toBe(460_000_00);
  });
  it("lends people to a client, and the world forgets after a while", () => {
    let s = lab(); s.ai!.deals = [deal("assistant")]; s.ai!.ask = { kind: "wrong", dealId: "t-assistant", week: s.week, until: s.week + 4 };
    s = calm(applyInstant(s, [{ type: "answerLab", pick: 1 }]).state); expect(busyPeople(s.ai!)).toBe(3);
    s.ai!.moods = [{ what: "Test", x: -0.1, until: s.week + 5 }]; expect(moodFactor(s)).toBeCloseTo(0.9);
    for (let i = 0; i < 10; i++) { s.ai!.deals = s.ai!.deals.filter((d) => d.id === "t-assistant"); s = resolveWeek(s, []).state; }
    expect(s.ai!.lent).toEqual([]); expect(moodFactor(s)).toBe(1);
  });
  it("comes now and then, tells you, and is settled without you after a month", () => {
    let s = lab(), told = false; const asked = new Set<number>();
    for (let i = 0; i < 90; i++) {
      s.ai!.models[0]!.score = Math.max(...s.ai!.rivals.map((r) => r.score)) + 2; s.ai!.gpusRented = 20_000;
      if (!s.ai!.deals.some((d) => d.status === "active")) s.ai!.deals.push(deal("assistant", { id: `x${i}` }));
      s = resolveWeek(s, []).state; const x = s.ai!.ask; if (x) { asked.add(x.week); told ||= inboxItems(s).some((y) => y.id === `lab:${x.week}`); expect(s.week - x.week).toBeLessThanOrEqual(AI_ASK_WEEKS + 1); }
    }
    expect(told).toBe(true); expect(asked.size).toBeGreaterThanOrEqual(6); expect(asked.size).toBeLessThanOrEqual(16); expect(sum(s)).toBe(0); expect(aiCo(s)).toBeTruthy();
  });
});
