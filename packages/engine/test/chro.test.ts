import { describe, expect, it } from "vitest";
import { ACCOUNTS, applyInstant, resolveWeek, staffGap, type GameState } from "../src";
import { play } from "./helpers";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);

describe("CHRO hiring", () => {
  it("staffs every café, even when no applicants are walking in", () => {
    const s = structuredClone(play(12).state) as GameState;
    const a = Object.values(s.shops)[0]!;
    for (const id of ["x1", "x2", "x3"]) s.shops[id] = { ...structuredClone(a), id, staff: [], founderHours: 0 };
    a.staff = []; a.founderHours = 0;
    s.applicants = [];
    s.executives.chro = { id: "h", role: "chro", name: "H", skill: 0.5, salaryWeek: 200_000, bio: "", hiredWeek: 0 };
    const r = resolveWeek(s, []).state;
    for (const shop of Object.values(r.shops)) expect(staffGap(shop)).toBe(0);
    // Hired at the start of the week, so they served customers this week.
    expect(r.shops[a.id]!.history.at(-1)!.visits).toBeGreaterThan(0);
    expect(sum(r)).toBe(0);
  });

  it("starts filling gaps the moment you hire them", () => {
    const s = structuredClone(play(12).state) as GameState;
    const a = Object.values(s.shops)[0]!;
    for (const id of ["x1", "x2"]) s.shops[id] = { ...structuredClone(a), id };
    a.staff = []; a.founderHours = 0;
    s.entities.co1!.ledger.cash += 50_000_000; s.entities.co1!.ledger.equity_capital -= 50_000_000;
    let t = applyInstant(s, [{ type: "rentOfficeFloor", dept: "hr", city: "lisbon" }]).state;
    t = resolveWeek(t, []).state;
    const c = t.execCandidates.find((x) => x.role === "chro")!;
    t.shops[a.id]!.staff = [];
    t = applyInstant(t, [{ type: "hireExecutive", candidateId: c.id }]).state;
    expect(staffGap(t.shops[a.id]!)).toBe(0);
  });
});

describe("CHRO covers cafés nobody runs", () => {
  it("hires a manager for an open café without manager or founder hours, not where you work", async () => {
    const { applyInstant, resolveWeek } = await import("../src");
    const { play } = await import("./helpers");
    let s = structuredClone(play(20).state);
    const base = Object.values(s.shops)[0]!;
    s.shops.x1 = { ...structuredClone(base), id: "x1", name: "Second", founderHours: 0, manager: null };
    s.shops.x2 = { ...structuredClone(base), id: "x2", name: "Third", founderHours: 0, manager: null };
    s.entities.co1!.ledger.cash += 50_000_000; s.entities.co1!.ledger.equity_capital -= 50_000_000;
    s.executives = { chro: { id: "c", role: "chro", name: "C", skill: 0.6, salaryWeek: 100000, bio: "", hiredWeek: 0 } };
    s = resolveWeek(s, []).state;
    expect(s.shops.x1!.manager).toBeTruthy();
    expect(s.shops.x2!.manager).toBeTruthy();
    expect(s.shops[base.id]!.manager).toBeFalsy();
    void applyInstant;
  });
});
