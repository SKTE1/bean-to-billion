import { describe, expect, it } from "vitest";
import { EURO_ROUNDS, GROUP_WEEKS, SPORTS, applyInstant, myClubs, newGame, post, resolveWeek, runClubs, seasonWeek, type GameState } from "../src/index";
import { noRivals } from "./helpers";

const IDS = ["madrid-club1", "lisbon-club2", "paris-club1"];
/** Three great football clubs in three countries, all of them in the first cup of the continent. */
function three(): GameState {
  let s = noRivals(newGame({ seed: 5, startCity: "madrid", playerName: "T", companyName: "Bean" }));
  s = resolveWeek({ ...s, cities: s.cities }, []).state;
  post(s.entities[s.mainCompanyId]!, [["cash", 5_000_000_000_000_00], ["equity_capital", -5_000_000_000_000_00]]);
  const r = applyInstant(s, [{ type: "enterCity", city: "lisbon" }, { type: "enterCity", city: "paris" }, { type: "foundSports", name: "Sports" }, ...IDS.map((clubId) => ({ type: "buyClub" as const, clubId }))]);
  expect(r.warnings).toEqual([]); expect(myClubs(r.state)).toHaveLength(3);
  return r.state;
}

describe("the cup between countries", () => {
  it("is one cup for all clubs of yours: one winner, and they can meet", () => {
    const base = three(); let met = 0, finals = 0, won = 0;
    while (seasonWeek({ sport: "football" }, base.week) !== 0) { runClubs(base, () => {}); base.week++; }
    for (let seed = 1; seed <= 40; seed++) {
      const s = structuredClone(base); s.seed = seed * 7919;
      for (const c of myClubs(s)) { c.euro = 1; delete c.season; for (const p of c.squad!) p.lvl = Math.min(99, p.lvl + 14); }
      for (let w = 0; w < SPORTS.football.weeks; w++) {
        runClubs(s, () => {}); s.week++;
        if (w === 0) { const all = myClubs(s).flatMap((c) => c.season!.euro!.group.map((t) => t.name)); expect(new Set(all).size).toBe(all.length); }
      }
      const runs = myClubs(s).map((c) => ({ c, x: c.past!.euro! })); expect(runs).toHaveLength(3);
      const winners = runs.filter(({ x }) => x.won); expect(winners.length).toBeLessThanOrEqual(1); won += winners.length;
      expect(runs.filter(({ c }) => c.titles.some((t) => t.name === "Champions Cup" && s.week - t.week < 45)).length).toBe(winners.length);
      for (const { c, x } of runs) for (const m of x.games.slice(GROUP_WEEKS.length)) {
        // Both sides of a match between two of them tell the same story, and nobody plays on after losing.
        const o = runs.find((k) => k.c.name === m.vs); if (!o) continue;
        const back = o.x.games.find((g) => g.week === m.week)!; met++;
        expect([back.vs, back.us, back.them]).toEqual([c.name, m.them, m.us]); if (m.pens !== undefined) expect(back.pens).toBe(!m.pens);
        expect((m.pens ?? m.us > m.them) ? o.x.out : x.out).toBe(true); expect((m.pens ?? m.us > m.them) ? o.x.games.at(-1) : x.games.at(-1)).toMatchObject({ week: m.week });
      }
      const last = runs.filter(({ x }) => x.games.length === GROUP_WEEKS.length + EURO_ROUNDS.length); expect(last.length).toBeLessThanOrEqual(2);
      if (last.length === 2) { finals++; expect(last[0]!.x.games.at(-1)!.vs).toBe(last[1]!.c.name); expect(winners).toHaveLength(1); }
    }
    expect(met).toBeGreaterThan(10); expect(finals).toBeGreaterThan(0); expect(won).toBeGreaterThan(8);
  });
});
