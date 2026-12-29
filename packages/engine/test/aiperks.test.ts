import { describe, expect, it } from "vitest";
import { ACCOUNTS, AI_JOBS, PERKS, PERK_LEVELS, applyInstant, chipBill, jobsNow, newGame, nextJob, ownGpus, perkBlocked, perkGain, perkOf, perksNow, post, researchPerWeek, ownIdeas, resolveWeek, type GameState, type PerkId } from "../src";
import { noRivals } from "./helpers";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
/** A rich group with a café company and a lab whose best model has this score. */
function lab(score: number): GameState {
  let s = noRivals(newGame({ seed: 5, startCity: "lisbon", playerName: "T", companyName: "Bean" }));
  post(s.entities[s.mainCompanyId]!, [["cash", 20_000_000_000_00], ["equity_capital", -20_000_000_000_00]]);
  s = applyInstant(s, [{ type: "foundAi", name: "Bean AI", capital: 300_000_000_00 }]).state;
  s.week = 300; const a = s.ai!;
  a.founded = 200; a.models = [{ id: "m1", name: "Bean 1", score, week: 295, efficiency: 1, safety: 0 }];
  a.rivals.forEach((r) => { r.score = 60; }); a.researchers = Array.from({ length: 10 }, (_, i) => ({ id: `r${i}`, name: `R ${i}`, skill: 0.6, specialty: "scale", salaryWeek: 10_000_00 }) as never);
  a.datacenters = [{ id: "h0", city: "lisbon", gpus: 50_000, status: "online", cost: 0, depreciated: 0 }];
  return s;
}
const teach = (s: GameState, ...ids: PerkId[]) => applyInstant(s, ids.map((perk) => ({ type: "pickPerk", perk })));

describe("What the AI does for the group", () => {
  it("gives one choice for every five points, from a score of 100", () => {
    expect(perksNow(lab(99.9)).free).toBe(0); expect(perksNow(lab(100)).free).toBe(1); expect(perksNow(lab(104.9)).free).toBe(1); expect(perksNow(lab(169.1))).toMatchObject({ free: 14, used: 0, next: 170 });
    expect(perksNow(lab(169.1)).part).toBeCloseTo(0.82, 5);
  });

  it("has more to learn than any model of today, and a new thing to look forward to", () => {
    expect(PERKS.length * PERK_LEVELS).toBeGreaterThan(perksNow(lab(300)).free);
    expect(new Set(PERKS.map((p) => p.id)).size).toBe(PERKS.length); expect(PERKS.map((p) => p.need)).toEqual([...PERKS.map((p) => p.need)].sort((a, b) => a - b));
    expect(PERKS.filter((p) => p.need > 169).length).toBeGreaterThanOrEqual(5);
    expect(AI_JOBS.map((j) => j.need)).toEqual([...AI_JOBS.map((j) => j.need)].sort((a, b) => a - b)); expect(nextJob(lab(169))!.id).toBe("school"); expect(jobsNow(lab(190)).filter((j) => j.can)).toHaveLength(8);
  });

  it("only teaches what the model can learn, what you have, and as long as there are choices left", () => {
    const s = lab(106);
    expect(perkBlocked(s, "power")).toContain("130"); expect(perkBlocked(s, "rooms")).toBe("You have no hotels yet."); expect(perkBlocked(s, "cafes")).toBeNull();
    const r = teach(s, "cafes", "ideas", "cafes");
    expect(r.state.ai!.perks).toEqual({ cafes: 1, ideas: 1 }); expect(r.warnings).toEqual(["The next choice comes at 110."]);
    const top = teach(lab(140), "ideas", "ideas", "ideas", "ideas", "ideas", "ideas"); expect(top.state.ai!.perks!.ideas).toBe(5); expect(top.warnings).toEqual(["It can't get better at this."]);
  });

  it("does what it says for the ideas, the power, the chips and the builders", () => {
    const s = lab(210), a = s.ai!, ideas = teach(s, "ideas", "ideas").state.ai!, power = teach(s, "power").state.ai!, chips = teach(s, "chips").state.ai!;
    expect(researchPerWeek(ideas)).toBeCloseTo(ownIdeas(a) * 1.1, 6); expect(chipBill(power) / chipBill(a)).toBeCloseTo(0.95, 5); expect(ownGpus(chips)).toBe(51_000);
    const site = (x: GameState) => { const y = structuredClone(x); y.ai!.datacenters.push({ id: "h1", city: "lisbon", gpus: 2000, status: "building", cost: 0, depreciated: 0, works: { weeksLeft: 60, toPay: 0, perWeek: 0 } }); let z = y; for (let i = 0; i < 20; i++) z = resolveWeek(z, []).state; return z.ai!.datacenters.find((d) => d.id === "h1")!.works!.weeksLeft; };
    expect(site(s)).toBe(40); expect(site(teach(s, "builders", "builders", "builders", "builders", "builders").state)).toBe(35);
  });

  it("brings the money it promised, and the books still add up", () => {
    const first = resolveWeek(lab(169), []).state, main = first.mainCompanyId, promised = perkGain(first, "cafes", 3) ?? 0, plain = resolveWeek(first, []).state, with3 = resolveWeek(teach(first, "cafes", "cafes", "cafes").state, []).state;
    expect(sum(with3)).toBe(0); expect(perkOf(with3.ai, "cafes")).toBeCloseTo(0.15, 6);
    const more = with3.entities[main]!.credit!.weekly.at(-1)!.revenue - plain.entities[main]!.credit!.weekly.at(-1)!.revenue;
    expect(more).toBe(Math.round(with3.ai!.perkBase!.cafes! * 0.15) || 0); if (promised) expect(more).toBeGreaterThan(0);
  });
});
