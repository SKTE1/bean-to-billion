import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, applyInstant, claimEventCost, claimSize, inboxItems, legal, post, premium, resolveWeek, settleOffer, totalPremium, yearTotals, type GameState, type Lawsuit, Rng, valuation,
} from "../src";
import { play } from "./helpers";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);

function suit(s: GameState, over: Partial<Lawsuit> = {}): Lawsuit {
  const L = legal(s);
  const x: Lawsuit = {
    id: `law${L.nextId++}`, kind: "injury", title: "A customer sues over an injury", text: "", plaintiff: "Test", city: s.startCity, claim: 40_000_00, merit: 0.5,
    filed: s.week, answerBy: s.week + 3, status: "open", fees: 0, paid: 0, insured: 0, policy: null, ...over,
  };
  L.suits.push(x);
  return x;
}

describe("insurance", () => {
  it("charges a weekly premium and pays claims above the excess", () => {
    let s = structuredClone(play(20).state) as GameState;
    expect(totalPremium(s)).toBe(0);
    s = applyInstant(s, [{ type: "setInsurance", policy: "property", on: true, deductible: "high" }]).state;
    expect(premium(s, "property", "low")).toBeGreaterThan(premium(s, "property", "high"));
    const p = totalPremium(s);
    expect(p).toBeGreaterThan(0);
    const cash0 = s.entities[s.mainCompanyId]!.ledger.cash;
    claimEventCost(s, "burglary", 5_000_00, s.startCity, "Break-in", () => {});
    const paid = s.insurance!.claims[0]!.paid;
    expect(paid).toBeGreaterThan(0);
    expect(paid).toBeLessThan(5_000_00);
    expect(s.entities[s.mainCompanyId]!.ledger.cash).toBe(cash0 + paid);
    // A claim makes next year's premium dearer.
    expect(totalPremium(s)).toBeGreaterThan(p);
    expect(sum(s)).toBe(0);
  });
});

describe("lawsuits", () => {
  it("asks a young company for what it can bear", () => {
    const s = play(20).state;
    const most = Math.max(50_000_00, valuation(s).equity * 0.15);
    for (let i = 0; i < 200; i++) expect(claimSize(s, "trademark", "new_york", Rng.fromSeed(i, "claim"))).toBeLessThanOrEqual(most + 1);
    // One guest with a broken chair asks even less, but a big chain pays the usual amounts.
    const guest = (g: GameState) => Array.from({ length: 200 }, (_, i) => claimSize(g, "injury", "new_york", Rng.fromSeed(i, "claim")));
    expect(Math.max(...guest(s))).toBeLessThanOrEqual(Math.max(6_000_00, valuation(s).equity * 0.05) + 1);
    const co = s.entities[s.mainCompanyId]!; post(co, [["cash", 50_000_000_00], ["equity_capital", -50_000_000_00]]);
    expect(Math.max(...guest(s))).toBeGreaterThan(60_000_00);
  });

  it("settling pays the offer, and liability insurance pays most of it", () => {
    const s = structuredClone(play(20).state) as GameState;
    const a = suit(s);
    const offer = settleOffer(s, a);
    const r = applyInstant(s, [{ type: "answerSuit", suitId: a.id, how: "settle" }]).state;
    expect(r.legal!.suits[0]!.status).toBe("settled");
    expect(r.legal!.suits[0]!.paid).toBe(offer);
    const t = applyInstant(s, [{ type: "setInsurance", policy: "liability", on: true }]).state;
    const b = t.legal!.suits[0]!;
    b.policy = "liability";
    const u = applyInstant(t, [{ type: "answerSuit", suitId: b.id, how: "settle" }]).state;
    expect(u.legal!.suits[0]!.insured).toBeGreaterThan(0);
    expect(sum(u)).toBe(0);
  });

  it("ignored without lawyers it is lost by default; with a firm they answer", () => {
    let s = structuredClone(play(20).state) as GameState;
    suit(s);
    for (let i = 0; i < 4; i++) s = resolveWeek(s, []).state;
    expect(s.legal!.suits[0]!.status).toBe("lost");
    expect(s.legal!.suits[0]!.paid).toBe(40_000_00);
    let t = structuredClone(play(20).state) as GameState;
    t = applyInstant(t, [{ type: "setCounsel", counsel: "firm" }]).state;
    suit(t);
    for (let i = 0; i < 4; i++) t = resolveWeek(t, []).state;
    expect(["settled", "court"]).toContain(t.legal!.suits[0]!.status);
    expect(sum(t)).toBe(0);
  });
});

describe("statistics", () => {
  it("records a point a week and the big moments", () => {
    const s = play(60).state;
    expect(s.stats!.length).toBe(60);
    expect(s.timeline!.some((m) => /first café/.test(m.text))).toBe(true);
    expect(yearTotals(s)[0]!.revenue).toBeGreaterThan(0);
  });
});

describe("general counsel", () => {
  it("answers every new case and keeps the cafés insured, so nothing waits on the desk", () => {
    let s = structuredClone(play(20).state) as GameState;
    s.executives = { ...s.executives, gc: { id: "g", role: "gc", name: "Lee", skill: 0.8, salaryWeek: 100_00, bio: "", hiredWeek: 0 } };
    const x = suit(s);
    const before = settleOffer(s, x);
    s = resolveWeek(s, []).state;
    const y = s.legal!.suits.find((z) => z.id === x.id)!;
    expect(y.status === "settled" || y.status === "court").toBe(true);
    expect(s.insurance?.policies.property).toBeTruthy();
    expect(s.insurance?.policies.liability).toBeTruthy();
    expect(inboxItems(s).some((i) => i.id.startsWith("law:"))).toBe(false);
    // In-house counsel gets a better deal than none at all.
    const s2 = structuredClone(play(20).state) as GameState;
    expect(before).toBeLessThan(settleOffer(s2, suit(s2)));
    expect(sum(s)).toBe(0);
  });
});

