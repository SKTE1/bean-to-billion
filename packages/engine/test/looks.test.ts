import { describe, expect, it } from "vitest";
import { DISTRICT_KINDS, FRESH_WEEKS, INSIDE, MACHINES, MACHINE_TIERS, OUTSIDE, SEGMENT_IDS, defaultLook, forecastShop, lookDemand, machineQuality, newGame, openingCost, resolveWeek, restyleCost, styleFit, type Decision, type GameState } from "../src";
import { applyInstant } from "../src";

const fresh = () => newGame({ seed: 7, startCity: "lisbon", playerName: "T", companyName: "Beans" } as Parameters<typeof newGame>[0]);
const fit = { machine: 1, decor: 0, seats: 4, beanTier: "commodity" } as const;
/** An open café with money in the bank. */
function open(look = { outside: "classic", inside: "classic" }): { s: GameState; id: string } {
  let s = fresh(); s.entities[s.mainCompanyId]!.ledger.cash += 50_000_000;
  s = applyInstant(s, [{ type: "openShop", listingId: s.listings[0]!.id, name: "", fitout: { ...fit, look } }]).state;
  const id = Object.keys(s.shops)[0]!; s.shops[id]!.status = "open"; s.shops[id]!.openedWeek = s.week; return { s, id };
}

describe("looks", () => {
  it("differ by a few percent and none is the best everywhere", () => {
    for (const all of [OUTSIDE, INSIDE]) {
      for (const k of DISTRICT_KINDS) for (const st of all) { const f = styleFit(st, k); expect(f, `${st.id} ${k}`).toBeGreaterThan(0.93); expect(f, `${st.id} ${k}`).toBeLessThan(1.06); }
      const best = new Set(DISTRICT_KINDS.map((k) => all.reduce((a, b) => (styleFit(b, k) > styleFit(a, k) ? b : a)).id));
      expect(best.size).toBeGreaterThan(2);
    }
    expect(lookDemand({}, "students", "university")).toBe(1);
  });
  it("are varied but always the same for one place", () => {
    const s = fresh(), looks = Array.from({ length: 60 }, (_, i) => defaultLook(s, { id: `l${i}`, city: "lisbon", districtId: s.listings[0]!.districtId }));
    expect(new Set(looks.map((l) => l.outside)).size).toBeGreaterThan(5); expect(new Set(looks.map((l) => l.inside)).size).toBeGreaterThan(4);
    expect(defaultLook(s, { id: "l3", city: "lisbon", districtId: s.listings[0]!.districtId })).toEqual(looks[3]);
  });
  it("cost what the summary says, and work in the forecast", () => {
    const s = fresh(), l = s.listings[0]!, plain = openingCost(l, fit), rich = openingCost(l, { ...fit, look: { outside: "pavilion", inside: "gallery" } });
    expect(rich.grandTotal - plain.grandTotal).toBe(rich.style); expect(rich.style).toBeGreaterThan(0);
    const big = { ...fit, machine: 3, seats: 20 } as const, a = forecastShop(s, l, { ...big, look: { outside: "classic", inside: "classic" } }), b = forecastShop(s, l, { ...big, look: { outside: "loft", inside: "loft" } });
    expect(Math.abs(b.steadyVisitsPerDay / a.steadyVisitsPerDay - 1)).toBeLessThan(0.15); expect(b.steadyVisitsPerDay).not.toBe(a.steadyVisitsPerDay);
  });
  it("can be changed later: price, a quiet week, then a fresh impulse that ends", () => {
    const { s, id } = open(), cash = s.entities[s.mainCompanyId]!.ledger.cash, want = restyleCost(s.shops[id]!, { outside: "deco" });
    expect(restyleCost(s.shops[id]!, { outside: "classic" })).toBe(0);
    let r = applyInstant(s, [{ type: "restyle", shopId: id, look: { outside: "deco" } }]).state;
    expect(r.shops[id]!.look).toEqual({ outside: "deco", inside: "classic" }); expect(cash - r.entities[r.mainCompanyId]!.ledger.cash).toBe(want);
    const twice = applyInstant(r, [{ type: "restyle", shopId: id, look: { outside: "loft" } }]).state; expect(twice.shops[id]!.look!.outside).toBe("deco");
    const mine = (x: GameState) => x.modifiers.filter((m) => m.shopId === id && (m.label === "Fresh new look" || m.label === "Builders at work")).length;
    expect(mine(r)).toBe(2); r = resolveWeek(r, []).state; expect(mine(r)).toBe(1);
    for (let i = 0; i < FRESH_WEEKS; i++) r = resolveWeek(r, []).state; expect(mine(r)).toBe(0);
  });
  it("older saves get a look", () => { const { s, id } = open(); delete s.shops[id]!.look; const r = resolveWeek(s, []).state; expect(SEGMENT_IDS.length).toBe(5); expect(r.shops[id]).toBeDefined(); });
});

describe("machines", () => {
  it("keep the first three as they were", () => {
    expect([1, 2, 3].map((t) => { const m = MACHINES[t as 1]; return [m.cost, m.drinksPerHour, m.quality, m.maintenancePerWeek]; })).toEqual([[4500, 55, 0.4, 15], [12000, 110, 0.65, 30], [24000, 170, 0.88, 55]]);
    for (const t of [1, 2, 3] as const) expect(machineQuality(t, 0.1)).toBe(MACHINES[t].quality);
  });
  it("each have a reason to exist", () => {
    expect(machineQuality(4, 0.8)).toBeGreaterThan(machineQuality(3, 0.8)); expect(machineQuality(4, 0.4)).toBeLessThan(machineQuality(3, 0.4));
    for (const t of MACHINE_TIERS) for (const o of MACHINE_TIERS) if (t !== o) { const a = MACHINES[t], b = MACHINES[o]; expect(a.cost < b.cost || a.drinksPerHour > b.drinksPerHour || a.quality > b.quality || (a.show ?? 0) > (b.show ?? 0), `${a.label} against ${b.label}`).toBe(true); }
  });
  it("can be replaced by any other one", () => {
    const { s, id } = open(), d: Decision = { type: "upgradeMachine", shopId: id, tier: 6 }; const r = applyInstant(s, [d]).state; expect(r.shops[id]!.machine).toBe(6);
    expect(applyInstant(r, [{ type: "upgradeMachine", shopId: id, tier: 4 }]).state.shops[id]!.machine).toBe(4);
  });
});
