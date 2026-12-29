import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, APP_PRICES, FREE_PART, PRO_COST, PRO_NEED, PRO_PLANS, aiWeek, appAhead, appChips, appRoom, appSales, applyInstant, dealGpus, migrateState, newGame, post, proAhead, proPart, proSales, resolveWeek, servingGpus, totalGpus, trainingGpus, waysToSell,
  type GameState,
} from "../src/index";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);

/** A lab with an app of ten million people. `lead` is how far its model is ahead of the best other lab. */
function lab(score = 200, lead = 10, chips = 400_000): GameState {
  let s = newGame({ seed: 11, startCity: "lisbon", playerName: "T", companyName: "Bean" });
  post(s.entities[s.mainCompanyId]!, [["cash", 9_000_000_000_00], ["equity_capital", -9_000_000_000_00]]);
  s = applyInstant(s, [{ type: "foundAi", name: "Bean AI", capital: 1_000_000_000_00 }]).state;
  const a = s.ai!;
  a.rivals.forEach((r, i) => { r.score = score - lead - i * 4; });
  a.models = [{ id: "m1", name: "Bean-1", score, week: s.week, efficiency: 1.2, safety: 1 }];
  a.gpusRented = chips;
  a.app = { name: "Ask Bean", since: 0, ready: 0, users: 10_000_000, price: "fair", push: "big", chips: 500, all: true };
  return s;
}
const start = (s: GameState, plan: "pro" | "top" = "pro") => { const r = applyInstant(s, [{ type: "setPro", plan }]); expect(r.warnings).toEqual([]); return r.state; };
const play = (s: GameState, weeks: number, lead?: number) => {
  for (let i = 0; i < weeks; i++) {
    // The other labs stand still, so that only Pro changes.
    if (lead !== undefined) s.ai!.rivals.forEach((r, k) => { r.score = s.ai!.models[0]!.score - lead - k * 4; });
    s = resolveWeek(s, []).state;
  }
  return s;
};

describe("Pro, the dearer plan in the app", () => {
  it("needs a good model and an app, and costs money once", () => {
    const early = lab(PRO_NEED - 1), r = applyInstant(early, [{ type: "setPro", plan: "pro" }]);
    expect(r.warnings.length).toBe(1); expect(r.state.ai!.app!.pro).toBeUndefined(); expect(waysToSell(early).some((x) => x.id === "pro")).toBe(false);
    const none = lab(); delete none.ai!.app;
    expect(applyInstant(none, [{ type: "setPro", plan: "pro" }]).warnings.length).toBe(1);
    const s = lab(), cash = s.entities[s.ai!.companyId]!.ledger.cash, t = start(s);
    expect(cash - t.entities[t.ai!.companyId]!.ledger.cash).toBeLessThanOrEqual(PRO_COST);
    expect(t.ai!.app!.pro).toMatchObject({ plan: "pro", users: 0 }); expect(sum(t)).toBe(0);
  });

  it("more people take it with a better model, and nobody when the others are far ahead", () => {
    expect(proPart(lab(260), "pro")).toBeGreaterThan(proPart(lab(180), "pro"));
    expect(proPart(lab(200, 0), "pro")).toBeLessThan(proPart(lab(200, 5), "pro"));
    expect(proPart(lab(200, -8), "pro")).toBe(0);
    // The dearest plan asks for a clear lead.
    expect(proPart(lab(200, 0), "top") / proPart(lab(200, 10), "top")).toBeLessThan(proPart(lab(200, 0), "pro") / proPart(lab(200, 10), "pro"));
  });

  it("fills up slowly, brings sales, and holds the chips it asks for", () => {
    const ahead = proAhead(lab(), "pro"); let s = start(lab()), before = 0;
    for (let i = 0; i < 40; i++) {
      s = play(s, 1, 10); const p = s.ai!.app!, a = s.ai!;
      expect(p.pro!.users).toBeGreaterThanOrEqual(before); before = p.pro!.users;
      expect(trainingGpus(a) + servingGpus(a) + dealGpus(a)).toBe(totalGpus(a));
    }
    const p = s.ai!.app!, k = s.ai!.history.at(-1)!, plain = structuredClone(s); delete plain.ai!.app!.pro;
    expect(p.pro!.users).toBeGreaterThan(ahead.users * 0.8);
    expect(k.proSales!).toBeGreaterThan(0); expect(k.appSales!).toBeGreaterThan(k.proSales!);
    expect(appChips(s.ai!)).toBeGreaterThan(appChips(plain.ai!)); expect(sum(s)).toBe(0);
  });

  it("goes away fast when another lab passes you, and says so once", () => {
    let s = play(start(lab()), 40, 10); const had = s.ai!.app!.pro!.users, users = s.ai!.app!.users;
    s = play(s, 1, -5); const told = s.ai!.app!.pro!.told;
    s = play(s, 9, -5);
    expect(told).toBeDefined(); expect(s.ai!.app!.pro!.told).toBe(told);
    expect(s.ai!.app!.pro!.users / had).toBeLessThan(0.5); expect(s.ai!.app!.pro!.users / had).toBeLessThan(s.ai!.app!.users / users);
  });

  it("counts what your customers miss when all chips are busy", () => {
    const s = lab(200, 10, 200_000), free = proAhead(s, "pro"); expect(free.lost).toBe(0); expect(free.left).toBeGreaterThan(0);
    const w = aiWeek(s), full = lab(200, 10, 200_000); full.ai!.gpusRented = Math.round(200_000 * (w.demand / w.capacity)) + appChips(s.ai!);
    const busy = proAhead(full, "pro"); expect(busy.lost).toBeGreaterThan(0); expect(busy.left).toBeLessThan(free.left);
    // An app that may not have more chips sends ordinary people away for it.
    const tight = lab(200, 10, 200_000); tight.ai!.app!.all = undefined; tight.ai!.app!.chips = appChips(tight.ai!);
    expect(proAhead(tight, "pro").lost).toBeGreaterThan(0);
  });

  it("another price sends away who finds it too dear, and stopping ends it", () => {
    let s = play(start(lab()), 30, 10); const had = s.ai!.app!.pro!.users;
    s = applyInstant(s, [{ type: "setPro", plan: "top" }]).state;
    expect(s.ai!.app!.pro!.users).toBe(Math.round(had * (PRO_PLANS.top.part / PRO_PLANS.pro.part)));
    s = applyInstant(s, [{ type: "setPro", plan: "none" }]).state;
    expect(s.ai!.app!.pro).toBeUndefined(); expect(resolveWeek(s, []).state.ai!.history.at(-1)!.proSales).toBeUndefined();
  });

  it("keeps paying while the app is free for everybody", () => {
    const s = play(start(lab()), 30, 10), p = s.ai!.app!; p.free = s.week + 5;
    const pro = proSales(p.pro!.users, "pro", p), base = appSales(p.users, p.price), k = resolveWeek(s, []).state.ai!.history.at(-1)!;
    expect(k.proSales).toBe(pro); expect(k.appSales).toBe(Math.round(base * FREE_PART) + pro);
    expect(appAhead(s, appRoom(s), "fair", "big").sales).toBeGreaterThan(appSales(appAhead(s, appRoom(s), "fair", "big").users, "fair"));
    expect(PRO_PLANS.pro.month).toBeGreaterThan(APP_PRICES.high.month);
  });

  it("an app from before 0.76 has no Pro and plays on as it did", () => {
    const s = migrateState(structuredClone(lab())), t = resolveWeek(s, []).state;
    expect(t.ai!.app!.pro).toBeUndefined(); expect(t.ai!.history.at(-1)!.proSales).toBeUndefined();
  });
});
