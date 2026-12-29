import { describe, expect, it } from "vitest";
import { labBooks, researchPerWeek } from "../src/ai";
import {
  ACCOUNTS, APP_COST, WORK, aiValue, appAhead, appChips, appRoom, applyInstant, bidChance, busyPeople, dealGpus, isBuilding, kindOf, migrateState, newGame, post, resolveWeek, servingGpus, totalGpus, trainingGpus, workBlocked, workNow, workRoom,
  type EnterpriseDeal, type GameState, type WorkKind,
} from "../src/index";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);

/** A lab with a good model, a team and thousands of idle chips. */
function lab(safety = 1): GameState {
  let s = newGame({ seed: 11, startCity: "lisbon", playerName: "T", companyName: "Bean" });
  post(s.entities[s.mainCompanyId]!, [["cash", 2_000_000_000_00], ["equity_capital", -2_000_000_000_00]]);
  s = applyInstant(s, [{ type: "foundAi", name: "Bean AI", capital: 300_000_000_00 }]).state;
  const a = s.ai!, top = Math.max(...a.rivals.map((r) => r.score));
  a.models = [{ id: "m1", name: "Bean-1", score: top + 2, week: s.week, efficiency: 1.2, safety }];
  a.researchers = Array.from({ length: 20 }, (_, i) => ({ id: `r${i}`, name: `R ${i}`, skill: 0.8, specialty: "scale" as const, salaryWeek: 5_000_00, since: 0 }));
  a.gpusRented = 20_000;
  return s;
}
const deal = (kind: WorkKind, more: Partial<EnterpriseDeal> = {}): EnterpriseDeal => ({ id: `t-${kind}`, client: "Tidy Test", kind, perWeek: 400_000_00, weeks: 52, gpus: WORK[kind].chip ? 800 : 0, expires: 99_999, status: "offer", weeksLeft: 0, ...more });
const say = (s: GameState, d: EnterpriseDeal, price?: "low" | "fair" | "high") => applyInstant(s, [{ type: "answerDeal", dealId: d.id, accept: true, ...(price ? { price } : {}) }]);

describe("Work for companies", () => {
  it("brings every kind of work in a few years, and never more than there is room for", () => {
    let s = lab(); const seen = new Set<WorkKind>();
    for (let i = 0; i < 420 && seen.size < Object.keys(WORK).length; i++) {
      s.ai!.models[0]!.score = Math.max(...s.ai!.rivals.map((r) => r.score)) + 1; s.ai!.gpusRented = 20_000;
      s = resolveWeek(s, []).state;
      for (const d of s.ai!.deals) if (d.status === "offer") { seen.add(kindOf(d)); if (kindOf(d) !== "exclusive" && !workBlocked(s, d)) s = say(s, d, "fair").state; }
      expect(s.ai!.deals.filter((d) => d.status === "offer" || d.status === "bid").length).toBeLessThanOrEqual(6);
    }
    expect([...seen].sort()).toEqual((Object.keys(WORK) as WorkKind[]).sort());
    expect(workNow(s.ai!)).toBeLessThan(workRoom(s) * 1.6);
    expect(sum(s)).toBe(0);
  });

  it("builds an AI first, with your chips and people, and gets paid every week after that", () => {
    let s = lab(); const d = deal("custom", { build: { weeks: 3, left: 3, chips: 1_000, people: 5 }, upfront: 1_000_000_00, reward: 2_000_000_00 });
    const ideas = researchPerWeek(s.ai!), held = dealGpus(s.ai!);
    s.ai!.deals = [d]; s = say(s, d).state;
    expect(isBuilding(s.ai!.deals[0]!)).toBe(true);
    expect(dealGpus(s.ai!)).toBe(held + 1_000);
    expect(busyPeople(s.ai!)).toBe(5);
    expect(researchPerWeek(s.ai!)).toBeLessThan(ideas);
    const once: number[] = [], weekly: number[] = [];
    for (let i = 0; i < 4; i++) { s = resolveWeek(s, []).state; const k = s.ai!.history.at(-1)!; once.push(k.once ?? 0); weekly.push(k.dealRevenue); }
    expect(once).toEqual([1_000_000_00, 0, 2_000_000_00, 0]);
    expect(weekly).toEqual([0, 0, 0, 400_000_00]);
    expect(busyPeople(s.ai!)).toBe(0);
    expect(sum(s)).toBe(0);
  });

  it("refuses work without a safe model, enough people or enough chips", () => {
    const s = lab(0.5);
    expect(workBlocked(s, deal("private", { safe: true }))).toMatch(/safe model/);
    expect(workBlocked(s, deal("research", { build: { weeks: 9, left: 9, chips: 0, people: 9 } }))).toMatch(/researchers/);
    expect(workBlocked(s, deal("assistant", { gpus: 30_000 }))).toMatch(/free chips/);
    expect(workBlocked(s, deal("licence"))).toBeNull();
  });

  it("wins a public order more often with a sharp price, and is paid the price of the bid", () => {
    let s = lab();
    expect(bidChance(s, "low")).toBeGreaterThan(bidChance(s, "fair"));
    expect(bidChance(s, "fair")).toBeGreaterThan(bidChance(s, "high"));
    s.ai!.deals = [deal("tender")]; s = say(s, s.ai!.deals[0]!, "low").state;
    expect(s.ai!.deals[0]).toMatchObject({ status: "bid", perWeek: 320_000_00 });
    for (let i = 0; i < 4; i++) s = resolveWeek(s, []).state;
    expect(s.ai!.deals.find((x) => x.id === "t-tender")?.status ?? "done").not.toBe("bid");
  });
});

describe("The app for everybody", () => {
  it("costs money first, grows week after week, and uses only the chips it may", () => {
    let s = lab(); const room = appRoom(s), chips = Math.round(room / 200) * 100, x = appAhead(s, chips, "fair", "big");
    expect(room).toBeGreaterThan(1_000);
    const before = s.entities[s.ai!.companyId]!.ledger.cash, r = applyInstant(s, [{ type: "startApp", price: "fair", push: "big", chips }]);
    expect(r.warnings).toEqual([]); s = r.state;
    expect(before - s.entities[s.ai!.companyId]!.ledger.cash).toBeLessThanOrEqual(APP_COST);
    const users: number[] = [];
    for (let i = 0; i < 40; i++) { s = resolveWeek(s, []).state; users.push(s.ai!.app!.users); expect(appChips(s.ai!)).toBeLessThanOrEqual(chips); }
    expect(users[5]).toBe(0); expect(users[20]!).toBeGreaterThan(users[10]!);
    expect(users.at(-1)!).toBeLessThanOrEqual(x.users * 1.3); // the world of apps grows meanwhile
    const b = labBooks(s)!, k = s.ai!.history.at(-1)!;
    expect(b.app).toBeGreaterThan(0); expect(b.cash - b.wear).toBe(b.profit); expect(b.profit).toBe(k.profit);
    expect(sum(s)).toBe(0);
    expect(aiValue(s)).toBeGreaterThan(0);
    s = applyInstant(s, [{ type: "stopApp" }]).state;
    expect(s.ai!.app).toBeUndefined();
  });

  it("takes what it needs by itself, and never what a training or a contract holds", () => {
    let s = applyInstant(lab(), [{ type: "startApp", price: "low", push: "huge", chips: 500, all: true }]).state;
    for (let i = 0; i < 30; i++) {
      s = resolveWeek(s, []).state; const a = s.ai!;
      expect(dealGpus(a)).toBeLessThanOrEqual(totalGpus(a)); expect(trainingGpus(a) + servingGpus(a) + dealGpus(a)).toBe(totalGpus(a));
    }
    expect(appChips(s.ai!)).toBeGreaterThan(500);
    // Back to a number: what it uses now and a little more, so nobody is sent away.
    const use = appChips(s.ai!), t = applyInstant(s, [{ type: "setApp", all: false }]).state;
    expect(t.ai!.app!.all).toBeUndefined(); expect(appChips(t.ai!)).toBeLessThanOrEqual(use); expect(t.ai!.app!.chips).toBeGreaterThanOrEqual(Math.min(use, appRoom(t)));
  });

  it("an older save with far more chips for the app than it uses gets the switch", () => {
    const s = applyInstant(lab(), [{ type: "startApp", price: "fair", push: "big", chips: 2_000 }]).state, app = s.ai!.app!;
    app.ready = 0; app.users = 100_000; s.schemaVersion = 49;
    expect(migrateState(structuredClone(s)).ai!.app!.all).toBe(true);
    const full = structuredClone(s); full.ai!.app!.users = 1e9;
    expect(migrateState(full).ai!.app!.all).toBeUndefined();
  });

  it("asks for a model and free chips first", () => {
    const s = lab(); s.ai!.gpusRented = 0;
    expect(applyInstant(s, [{ type: "startApp", price: "fair", push: "some", chips: 500 }]).warnings.length).toBe(1);
    s.ai!.models = [];
    expect(applyInstant(s, [{ type: "startApp", price: "fair", push: "some", chips: 500 }]).warnings.length).toBe(1);
  });
});
