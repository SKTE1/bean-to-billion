import { describe, expect, it } from "vitest";
import { planFor } from "@b2b/plan";
import { TIP_IDS, applyInstant, closeness, migrateState, newGame, post, tipNow, type GameState } from "../src";

const fresh = () => newGame({ seed: 5, startCity: "lisbon", playerName: "Jan", companyName: "Bean" });
const rich = (s: GameState, dollars: number) => { post(s.entities[s.mainCompanyId]!, [["cash", dollars * 100], ["equity_capital", -dollars * 100]]); return s; };

describe("features that explain themselves once", () => {
  it("says nothing to a beginner", () => { expect(tipNow(fresh())).toBeNull(); });

  it("tells one a week, and never twice", () => {
    let s = rich(fresh(), 150_000_000_000); const told: string[] = [];
    for (let i = 0; i < 6; i++) { const id = tipNow(s); if (id) { told.push(id); s = applyInstant(s, [{ type: "tipSeen", id }]).state; expect(tipNow(s)).toBeNull(); } s.week++; }
    expect(told).toEqual(["small", "playon"]); expect(tipNow(migrateState(structuredClone(s)))).toBeNull();
  });

  it("does not explain what you use already", () => {
    const s = rich(fresh(), 30_000_000_000); expect(tipNow(s)).toBe("small");
    s.small = { limit: 1_000_000_00, done: [] }; expect(tipNow(s)).toBeNull();
  });

  it("knows every one of them", () => {
    const s = fresh(); for (const id of TIP_IDS) expect(applyInstant(s, [{ type: "tipSeen", id }]).warnings).toEqual([]);
    expect(applyInstant(s, [{ type: "tipSeen", id: "nothing" as never }]).warnings).toHaveLength(1);
  });
});

describe("places of your own that are near each other", () => {
  it("take each other's guests next door, and hardly at the other end of a large quarter", () => {
    const l = planFor("london").lots.filter((x) => x.district === "residential" && !x.site), at = (lot: { id: string }) => ({ city: "london" as const, lot: lot.id });
    const a = l[0]!, by = l.map((x) => ({ x, m: Math.hypot(x.x - a.x, x.z - a.z) })).sort((p, q) => p.m - q.m);
    expect(closeness(at(a), at(by[1]!.x))).toBe(1); expect(closeness(at(a), at(by.at(-1)!.x))).toBeLessThan(0.3);
    // Without a spot on the map: as if next door.
    expect(closeness({ city: "london" }, at(a))).toBe(1);
  });
});
