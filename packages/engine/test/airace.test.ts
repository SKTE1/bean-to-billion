import { describe, expect, it } from "vitest";
import { ACCOUNTS, EXTRA, applyInstant, extraCost, labKind, labShares, newGame, ownIdeas, post, raceMoment, researchPerWeek, resolveWeek, rivalModel, rumour, type Decision, type GameState, type LabStyle } from "../src";
import { noRivals } from "./helpers";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
/** A rich group with a lab that sells for a lot of money, and other labs just behind it. */
function lab(lead = 4, gpus = 400_000): GameState {
  let s = noRivals(newGame({ seed: 5, startCity: "lisbon", playerName: "T", companyName: "Bean" }));
  post(s.entities[s.mainCompanyId]!, [["cash", 20_000_000_000_00], ["equity_capital", -20_000_000_000_00]]);
  s = applyInstant(s, [{ type: "foundAi", name: "Bean AI", capital: 300_000_000_00 }]).state;
  const week = (s.week = 300), a = s.ai!;
  a.founded = 200; a.researchPoints = 3000;
  a.models = [{ id: "m1", name: "Bean 1", score: 120, week: week - 5, efficiency: 1, safety: 0 }];
  a.rivals.forEach((r, i) => { r.score = 120 - lead - i; delete r.next; });
  a.researchers = Array.from({ length: 10 }, (_, i) => ({ id: `r${i}`, name: `R ${i}`, skill: 0.6, specialty: "scale", salaryWeek: 10_000_00 }) as never);
  a.datacenters = [{ id: "h0", city: "lisbon", gpus, status: "online", cost: 0, depreciated: 0 }];
  return s;
}
const weeks = (s: GameState, n: number, each?: (s: GameState) => void): GameState => { for (let i = 0; i < n; i++) { s = resolveWeek(s, []).state; each?.(s); } return s; };
const act = (s: GameState, d: Decision) => applyInstant(s, [d]);
/** The same lab with an attack of this kind on the table. */
function attack(kind: LabStyle, change?: (s: GameState) => void): GameState {
  const s = weeks(lab(), 1), a = s.ai!;
  change?.(s);
  a.race = { kind, lab: a.rivals.find((r) => labKind(r).style === kind)!.id, week: s.week, until: s.week + 4, ...(kind === "work" ? { deals: a.deals.filter((d) => d.status === "active").map((d) => d.id) } : {}) };
  return s;
}

describe("The race of the AI labs", () => {
  it("other labs keep bringing out models under their own names, with a rumour before it", () => {
    let s = weeks(lab(), 1);
    const before = s.ai!.rivals.map((r) => r.score), names = new Set<string>();
    let rumours = 0;
    s = weeks(s, 60, (x) => { for (const r of x.ai!.rivals) { names.add(rivalModel(r)); if (rumour(x, r)) rumours++; } });
    s.ai!.rivals.forEach((r, i) => expect(r.score).toBeGreaterThan(before[i]! + 1));
    expect(names.size).toBeGreaterThan(7);
    expect(rumours).toBeGreaterThan(10);
    expect(s.news.some((n) => /brings out/.test(n.text)) || s.ai!.rivals.some((r) => (r.n ?? 0) > 1)).toBe(true);
    expect(Math.abs(sum(s))).toBe(0);
  });

  it("labs that are ahead of a young lab take it easy", () => {
    const run = (lead: number) => { const s = lab(lead); const b = s.ai!.rivals.map((r) => r.score); const e = weeks(s, 52); return e.ai!.rivals.reduce((t, r, i) => t + r.score - b[i]!, 0) / b.length; };
    expect(run(-25)).toBeLessThan(run(6) * 0.75);
  });

  it("shares of all labs together are the whole market", () => {
    const s = weeks(lab(), 1), l = labShares(s);
    expect(l).toHaveLength(s.ai!.rivals.length + 1);
    expect(l.reduce((t, x) => t + x.share, 0)).toBeCloseTo(1, 6);
  });

  it("a lab at half the price takes customers when you say nothing, and lowering yours stops that", () => {
    const s = attack("cheap"), q = raceMoment(s)!;
    expect(q.options).toHaveLength(3);
    const quiet = weeks(structuredClone(s), 5), r = act(s, { type: "answerRace", pick: 0 });
    expect(r.warnings).toEqual([]);
    expect(r.state.ai!.race).toBeUndefined();
    expect(quiet.ai!.race).toBeUndefined();
    expect(quiet.ai!.rivals.some((x) => (x.pull?.x ?? 1) > 1.5)).toBe(true);
    expect(weeks(r.state, 5).ai!.rivals.some((x) => x.pull)).toBe(false);
    expect(act(r.state, { type: "answerRace", pick: 0 }).warnings).toEqual(["This is already settled."]);
  });

  it("an answer that costs money is paid once, and refused without the money", () => {
    const s = attack("cheap"), cost = raceMoment(s)!.options[1]!.cost!, cash = (x: GameState) => Object.values(x.entities).filter((e) => e.kind === "company").reduce((t, e) => t + e.ledger.cash, 0);
    expect(cost).toBeGreaterThan(0);
    const r = act(s, { type: "answerRace", pick: 1 });
    expect(r.warnings).toEqual([]);
    expect(cash(s) - cash(r.state)).toBe(cost);
    for (const e of Object.values(s.entities)) if (e.kind === "company") { const c = e.ledger.cash; post(e, [["cash", -c], ["equity_capital", c]]); }
    expect(act(s, { type: "answerRace", pick: 1 }).warnings).toHaveLength(1);
  });

  it("an app that others give away loses people when you wait, and earns less when you make it free", () => {
    const s = attack("app", (x) => { x.ai!.app = { ...(x.ai!.app ?? {}), name: "Ask Bean", users: 100_000_000, push: "some", ready: 0, chips: 100_000, price: "fair", since: 250 } as never; });
    const q = raceMoment(s);
    expect(q?.title).toMatch(/gives its app away/);
    expect(act(s, { type: "answerRace", pick: 2 }).state.ai!.app!.users).toBe(70_000_000);
    const free = act(s, { type: "answerRace", pick: 0 }).state.ai!.app!;
    expect(free.users).toBe(100_000_000);
    expect(free.free).toBeGreaterThan(s.week);
  });

  it("nobody bothers a small lab", () => {
    let seen = 0;
    weeks(lab(-20, 2_000), 60, (x) => { if (x.ai!.race) seen++; });
    expect(seen).toBe(0);
  });

  it("research outside the lab costs a part of the sales and brings more ideas", () => {
    const s = weeks(lab(), 3), own = ownIdeas(s.ai!);
    expect(researchPerWeek(s.ai!)).toBeCloseTo(own, 6);
    const r = act(s, { type: "setAi", patch: { extra: "much" } });
    expect(r.warnings).toEqual([]);
    expect(researchPerWeek(r.state.ai!)).toBeCloseTo(own * (1 + EXTRA.much.x), 6);
    expect(extraCost(r.state.ai!, "most")).toBeGreaterThan(extraCost(r.state.ai!, "some"));
    const after = weeks(r.state, 1);
    expect(Math.abs(sum(after))).toBe(0);
    expect(act(after, { type: "setAi", patch: { extra: "none" } }).state.ai!.extra).toBeUndefined();
  });

  /** Every company has spent all it had, just before the week ends. */
  const broke = (s: GameState): GameState => { s = structuredClone(s); for (const e of Object.values(s.entities)) if (e.kind === "company" && e.ledger.cash > 0) post(e, [["fixed_assets", e.ledger.cash], ["cash", -e.ledger.cash]]); return s; };
  it("research outside the lab goes on when you spent all your money: the sales of the week pay for it", () => {
    const s = act(weeks(lab(4, 60_000), 6), { type: "setAi", patch: { extra: "most" } }).state, was = s.ai!.researchPoints, after = weeks(broke(s), 1);
    expect(after.ai!.extra).toBe("most"); expect(after.ai!.extraMissed).toBeUndefined();
    expect(after.ai!.researchPoints - was).toBeCloseTo(ownIdeas(s.ai!) * 2, 4);
  });
  it("without any money it waits a week, says so once, and goes on by itself", () => {
    const s = act(weeks(lab(), 6), { type: "setAi", patch: { extra: "most" } }).state, poor = broke(s);
    // No model, so nobody buys anything.
    const models = poor.ai!.models; poor.ai!.models = []; poor.ai!.deals = []; const one = resolveWeek(poor, []);
    expect(one.state.ai!.extra).toBe("most"); expect(one.state.ai!.extraMissed).toBe(poor.week); expect(one.report.news.filter((n) => n.text.includes("research outside"))).toHaveLength(1);
    const rich = structuredClone(one.state); rich.ai!.models = models; post(rich.entities[rich.mainCompanyId]!, [["cash", 5_000_000_000_00], ["fixed_assets", -5_000_000_000_00]]);
    const two = resolveWeek(rich, []).state; expect(two.ai!.extraMissed).toBe(poor.week); expect(two.ai!.researchPoints - rich.ai!.researchPoints).toBeCloseTo(ownIdeas(rich.ai!) * 2, 4);
  });
});
