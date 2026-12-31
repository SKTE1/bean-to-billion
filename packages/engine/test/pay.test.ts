import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, FIND_WEEKS, JOBS, MOST_RAISE, WORK, aJob, airBosses, airPay, applyInstant, growthWeeklyCost, grown, newGame, post, resolveWeek, reviewPay, yoursToAnswer,
  type EnterpriseDeal, type GameState, type WorkKind,
} from "../src/index";
import { noRivals } from "./helpers";

const sum = (s: GameState) => Math.round(Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0));
const rich = () => { const s = noRivals(newGame({ seed: 11, startCity: "lisbon", playerName: "T", companyName: "Bean" })); post(s.entities[s.mainCompanyId]!, [["cash", 3e11], ["equity_capital", -3e11]]); return s; };
const ok = (s: GameState, d: Parameters<typeof applyInstant>[1][number]) => { const r = applyInstant(s, [d]); expect(r.warnings).toEqual([]); return r.state; };

describe("what people who run a part of your group cost", () => {
  it("pays more for a bigger company, but not in step with it", () => {
    expect(grown(0, 1e6)).toBe(1);
    const x = grown(100e6 * 100, 1e6) / grown(10e6 * 100, 1e6); expect(x).toBeGreaterThan(1.7); expect(x).toBeLessThan(2.1);
  });
  it("asks a third of a year's pay to find somebody, and a raise once a year", () => {
    let s = ok(rich(), { type: "foundAir", name: "Air" }); const b = airBosses(s)[0]!, before = s.entities[s.air!.companyId]!.ledger.fees;
    s = ok(s, { type: "hireAirBoss", bossId: b.id });
    expect(s.entities[s.air!.companyId]!.ledger.fees - before).toBe(s.air!.boss!.salaryWeek * FIND_WEEKS); expect(s.air!.boss!.salaryWeek).toBe(b.salaryWeek); expect(sum(s)).toBe(0);
    const pay = s.air!.boss!.salaryWeek, big = () => { s.entities[s.air!.companyId]!.credit!.weekly = Array.from({ length: 4 }, () => ({ revenue: 5e10, ebitda: 1e9 })) as never; };
    big(); expect(airPay(s)(0.8)).toBeGreaterThan(100_000);
    const said: string[] = []; s.week = 51; reviewPay(s, (t) => said.push(t)); expect(s.air!.boss!.salaryWeek).toBe(pay);
    s.week = 52; reviewPay(s, (t) => said.push(t)); expect(s.air!.boss!.salaryWeek).toBe(Math.round(pay * MOST_RAISE)); expect(said).toHaveLength(1);
    // Never less, also when the company shrinks.
    s.entities[s.air!.companyId]!.credit!.weekly = []; s.week += 52; reviewPay(s, () => undefined); expect(s.air!.boss!.salaryWeek).toBe(Math.round(pay * MOST_RAISE));
  });
  it("makes a growth officer dearer for a bigger group", () => {
    const s = rich(), small = growthWeeklyCost(s, "partner"); s.entities[s.mainCompanyId]!.credit!.weekly = Array.from({ length: 4 }, () => ({ revenue: 1e10, ebitda: 1e9 })) as never;
    expect(growthWeeklyCost(s, "partner")).toBeGreaterThan(small * 2);
    expect(growthWeeklyCost(s, "junior")).toBeLessThan(growthWeeklyCost(s, "senior"));
  });
  it("gives every job its own name", () => {
    expect(new Set(Object.values(JOBS)).size).toBe(Object.keys(JOBS).length); expect(aJob(JOBS.air)).toBe("an Airline CEO"); expect(aJob(JOBS.club)).toBe("a Club Director");
  });
});

describe("a chief who handles the contracts", () => {
  it("signs everyday work, turns down what can't be done, and leaves work with consequences to you", () => {
    let s = ok(rich(), { type: "foundAi", name: "Lab", capital: 1e11 }); const a = s.ai!;
    a.models = [{ id: "m1", name: "M", score: Math.max(...a.rivals.map((r) => r.score)) + 2, week: s.week, efficiency: 1.2, safety: 1 }];
    a.researchers = Array.from({ length: 20 }, (_, i) => ({ id: `r${i}`, name: `R ${i}`, skill: 0.8, specialty: "scale" as const, salaryWeek: 5e5 }));
    a.scientist = { id: "c", name: "Ada Park", skill: 0.8, specialty: "scale", salaryWeek: 5e6 }; a.datacenters.push({ id: "own", city: "lisbon", gpus: 40_000, status: "online", weeksLeft: 0, cost: 1e11, depreciated: 0 } as never); a.chiefSigns = true; a.chiefChips = false; a.chiefTeam = false;
    const deal = (id: string, kind: WorkKind, more: Partial<EnterpriseDeal> = {}): EnterpriseDeal => ({ id, client: `Client ${id}`, kind, perWeek: 4e7, weeks: 52, gpus: WORK[kind].chip ? 100 : 0, expires: 9999, status: "offer", weeksLeft: 0, ...more });
    a.deals = [deal("help", "assistant"), deal("again", "rescue", { again: 3 }), deal("only", "exclusive"), deal("shady", "doubt"), deal("huge", "assistant", { gpus: 9_000_000 })];
    s = resolveWeek(s, []).state; const now = (id: string) => s.ai!.deals.find((d) => d.id === id)?.status;
    expect([now("help"), now("again")]).toEqual(["active", "active"]); expect(now("huge")).toBe("done"); expect([now("only"), now("shady")]).toEqual(["offer", "offer"]);
    for (let i = 0; i < 30; i++) { s = resolveWeek(s, []).state; expect(s.ai!.deals.filter((d) => d.status === "offer" && !yoursToAnswer(s, d))).toEqual([]); }
    expect(sum(s)).toBe(0);
  });
});
