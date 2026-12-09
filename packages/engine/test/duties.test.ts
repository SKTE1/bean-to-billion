import { describe, expect, it } from "vitest";
import { ACCOUNTS, applyInstant, resolveWeek, staffGap, whoDoes, type GameState } from "../src";
import { play } from "./helpers";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const base = () => structuredClone(play(12).state) as GameState;

describe("who does what", () => {
  it("without a manager nobody hires for you", () => {
    const s = base();
    const shop = Object.values(s.shops)[0]!;
    shop.staff = [];
    shop.founderHours = 0;
    const next = resolveWeek(s, []).state;
    expect(next.shops[shop.id]!.staff.length).toBe(0);
    expect(staffGap(next.shops[shop.id]!)).toBeGreaterThan(0);
    expect(whoDoes(next, shop, "hiring")).toBe("you");
  });

  it("the founder can split up to 70 hours over cafés", () => {
    const s = base();
    const a = Object.values(s.shops)[0]!;
    s.shops.x2 = { ...structuredClone(a), id: "x2", founderHours: 0 };
    const r = applyInstant(s, [{ type: "setFounderHours", shopId: a.id, hours: 50 }, { type: "setFounderHours", shopId: "x2", hours: 40 }]).state;
    expect(r.shops[a.id]!.founderHours).toBe(50);
    expect(r.shops.x2!.founderHours).toBe(20);
  });

  it("with no reorder rule a café runs dry; with one it doesn't", () => {
    const s = base();
    const shop = Object.values(s.shops)[0]!;
    shop.policy.reorderAt = 0;
    let t = s;
    for (let i = 0; i < 4; i++) t = resolveWeek(t, []).state;
    expect(t.shops[shop.id]!.history.at(-1)!.stockoutRate).toBeGreaterThan(0.3);
    const ok = resolveWeek(base(), []).state;
    expect(ok.shops[shop.id]!.history.at(-1)!.stockoutRate).toBeLessThan(0.05);
  });

  it("a manager sets marketing; a CMO takes it over per city", () => {
    const s = base();
    const shop = Object.values(s.shops)[0]!;
    shop.manager = { id: "m", name: "M", skill: 0.7, hourlyWage: 1500, weeksEmployed: 1 };
    shop.marketingPerWeek = 0;
    const m = resolveWeek(s, []).state;
    expect(m.shops[shop.id]!.marketingPerWeek).toBeGreaterThan(0);
    expect(whoDoes(m, shop, "marketing")).toBe("manager");
    m.executives.cmo = { id: "c", role: "cmo", name: "C", skill: 0.8, salaryWeek: 200_000, bio: "", hiredWeek: 0 };
    m.cmoBudgetPct = 0.1;
    const c = resolveWeek(m, []).state;
    const rev = m.shops[shop.id]!.history.at(-1)!.revenueNet;
    expect(c.shops[shop.id]!.marketingPerWeek).toBe(Math.round(rev * 0.1 / 1000) * 1000);
    expect(sum(c)).toBe(0);
  });

  it("a CHRO replaces a manager who quits with someone as good", () => {
    const s = base();
    const shop = Object.values(s.shops)[0]!;
    s.executives.chro = { id: "h", role: "chro", name: "H", skill: 0.5, salaryWeek: 200_000, bio: "", hiredWeek: 0 };
    shop.manager = null;
    shop.managerLeftSkill = 0.82;
    const r = resolveWeek(s, []).state;
    expect(r.shops[shop.id]!.manager).not.toBeNull();
    expect(r.shops[shop.id]!.manager!.skill).toBeGreaterThanOrEqual(0.82);
    expect(r.shops[shop.id]!.managerLeftSkill).toBeUndefined();
    expect(sum(r)).toBe(0);
  });
});
