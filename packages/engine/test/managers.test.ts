import { describe, expect, it } from "vitest";
import { ACCOUNTS, STRATEGY_MULT, refPrice, CITIES, resolveWeek, applyInstant, type GameState } from "../src";
import { play } from "./helpers";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);

function withManager() {
  const { state } = play(10);
  const shop = Object.values(state.shops)[0]!;
  const cand = state.managerCandidates.find((c) => c.city === shop.city)!;
  const r = resolveWeek(state, [{ type: "hireManager", shopId: shop.id, candidateId: cand.id }]);
  return { state: r.state, shopId: shop.id, report: r.report };
}

describe("store managers", () => {
  it("can be hired from the candidate pool and are paid weekly", () => {
    const { state, shopId, report } = withManager();
    const shop = state.shops[shopId]!;
    expect(shop.manager).not.toBeNull();
    expect(shop.followTemplate).toBe(true);
    expect(report.pnl.find((l) => l.label.startsWith("Wages"))!.amount).toBeLessThan(0);
    expect(sum(state)).toBe(0);
  });

  it("apply the chain price strategy", () => {
    let { state, shopId } = withManager();
    state = applyInstant(state, [{ type: "setTemplate", template: { priceStrategy: "premium" } }]).state;
    for (let i = 0; i < 6; i++) state = resolveWeek(state, []).state;
    const shop = state.shops[shopId]!;
    const ratio = shop.menu.cappuccino.price / refPrice(CITIES[shop.city], "cappuccino");
    // Prices round to 10 cents, so cheap cities land a little off target.
    expect(ratio).toBeGreaterThan(STRATEGY_MULT.premium * 0.92);
    expect(ratio).toBeLessThan(STRATEGY_MULT.premium * 1.15);
  });

  it("handle shop-level decision events themselves", () => {
    let { state, shopId } = withManager();
    let shopEvents = 0;
    for (let i = 0; i < 80; i++) {
      state = resolveWeek(state, []).state;
      shopEvents += state.pendingEvents.filter((e) => e.shopId === shopId).length;
    }
    expect(shopEvents).toBe(0);
    expect(state.news.some((n) => n.text.includes(" chose \""))).toBe(true);
  });

  it("can be let go with notice pay", () => {
    const { state, shopId } = withManager();
    const r = resolveWeek(state, [{ type: "fireManager", shopId }]);
    expect(r.state.shops[shopId]!.manager).toBeNull();
    expect(sum(r.state)).toBe(0);
  });
});
