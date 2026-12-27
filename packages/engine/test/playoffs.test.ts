import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, EURO_ROUNDS, LEAGUES, SPORTS, applyInstant, asItStands, clubs, leagueOf, leagueWeeks, migrateState, newGame, playedOf, post, reachOf, resolveWeek, runClubs, seasonWeek, seat, sideOf, tables, weeksOf, winnerOf, yourTie,
  type GameState, type Past, type Row,
} from "../src/index";
import { noRivals } from "./helpers";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
/** A group with one club. */
function withClub(id: string, seed = 11): GameState {
  let s = noRivals(newGame({ seed, startCity: id.startsWith("new_york") ? "new_york" : "madrid", playerName: "T", companyName: "Bean" }));
  s = resolveWeek(s, []).state;
  post(s.entities[s.mainCompanyId]!, [["cash", 5_000_000_000_000_00], ["equity_capital", -5_000_000_000_000_00]]);
  const r = applyInstant(s, [{ type: "foundSports", name: "Sports" }, { type: "buyClub", clubId: id }]); expect(r.warnings).toEqual([]);
  return r.state;
}
const HOOPS = "new_york-club1";
/** Plays on until a season of this club is over, and gives what is kept of it. */
function aSeason(s: GameState, id: string, look?: (s: GameState, w: number) => void): Past {
  for (let i = 0, on = false; i < 110; i++) {
    const c = s.clubs![id]!, w = seasonWeek(c, s.week); if (w === 0) on = true;
    runClubs(s, () => {}); s.week++;
    if (on && w !== null && s.clubs![id]!.season) look?.(s, w);
    if (on && w === SPORTS[c.sport].weeks - 1) return s.clubs![id]!.past!;
  }
  throw new Error("no season");
}

describe("play-offs", () => {
  it("has halves of the same size, and enough weeks for every round", () => {
    const world = resolveWeek(newGame({ seed: 1, startCity: "madrid", playerName: "T", companyName: "B" }), []).state;
    for (const L of Object.values(LEAGUES)) {
      if (!L.playOffs) { expect(L.halves).toBeUndefined(); continue; }
      const P = L.playOffs, sport = L.id.split(":")[0] as keyof typeof SPORTS, c = { league: L.id, sport };
      expect(leagueWeeks(c) + weeksOf(P)).toBe(SPORTS[sport].weeks);
      // Every round halves the teams, until two are left for the final.
      const first = (P.direct + (P.playIn ? 2 : 0)) * (L.halves ? 2 : 1); expect(first).toBe(2 ** P.rounds.length);
      const x = { rows: [...L.teams, ...clubs(world).filter((k) => k.league === L.id)].map((t): Row => ({ name: t.name, won: 0, drawn: 0, lost: 0, for: 0, against: 0 })) };
      const T = tables(L.id, x); expect(T).toHaveLength(L.halves ? 2 : 1); if (L.halves) expect(T[0]!.rows.length).toBe(T[1]!.rows.length);
      expect(T.flatMap((t) => t.rows)).toHaveLength(L.n);
    }
  });

  it("plays a whole year: the table first, then East and West on their own, and the best two meet in the final", () => {
    const s = withClub(HOOPS), L = leagueOf(s.clubs![HOOPS]!); let before = 0;
    const past = aSeason(s, HOOPS, (now, w) => {
      const c = now.clubs![HOOPS]!, x = c.season!;
      if (w === leagueWeeks(c) - 1) { before = playedOf(x.rows[0]!); expect(x.rows.every((r) => playedOf(r) === L.games)).toBe(true); expect(asItStands(L.id, x)).toHaveLength(8); }
      // The table stands still once the play-offs begin.
      if (w >= leagueWeeks(c)) expect(playedOf(x.rows[0]!)).toBe(before);
    });
    const P = past.playOffs!, best = L.playOffs!.rounds.map((r) => r.best), west = new Set(tables(L.id, past)[1]!.rows.map((r) => r.name));
    expect(P.playIn).toHaveLength(6); expect(P.rounds.map((r) => r.length)).toEqual([8, 4, 2, 1]);
    P.rounds.forEach((round, r) => {
      round.forEach((t, i) => {
        const need = (best[r]! + 1) / 2, win = winnerOf(t, best[r]!); expect(Math.max(...t.won)).toBe(need); expect(Math.min(...t.won)).toBeLessThan(need); expect([t.a, t.b]).toContain(win);
        // Only in the final East meets West.
        expect(west.has(t.a) !== west.has(t.b)).toBe(r === 3);
        if (r < 3) expect(sideOf(P.rounds[r + 1]![Math.floor(i / 2)]!, win!)).toBeGreaterThanOrEqual(0);
      });
    });
    // The best six of each half need no play-in, and the first plays the eighth.
    for (const t of tables(L.id, past)) { const first8 = P.rounds[0]!.flatMap((x) => [x.a, x.b]); for (const r of t.rows.slice(0, 6)) expect(first8).toContain(r.name); for (const r of t.rows.slice(10)) expect(first8).not.toContain(r.name); expect(P.rounds[0]!.find((x) => sideOf(x, t.rows[0]!.name) >= 0)!.seeds).toEqual([1, 8]); }
    expect(past.champion).toBe(winnerOf(P.rounds[3]![0]!, 7)); expect(past.place === 1).toBe(past.champion === s.clubs![HOOPS]!.name);
    expect(s.clubs![HOOPS]!.season).toBeUndefined(); expect(s.clubs![HOOPS]!.place).toBe(past.place); expect(sum(s)).toBe(0);
  });

  it("works for every sport: a champion each year, and never a match without a winner", () => {
    const base = withClub(HOOPS), one = new Map(clubs(base).filter((c) => leagueOf(c).playOffs).map((c) => [c.league, c.id])); expect(one.size).toBe(Object.values(LEAGUES).filter((L) => L.playOffs).length);
    for (const [league, id] of one) {
      const s = structuredClone(base); s.clubs![id]!.since ??= s.week; const L = LEAGUES[league]!, past = aSeason(s, id), names = new Set(past.rows.map((r) => r.name));
      expect(names.has(past.champion), league).toBe(true); expect(past.rows.every((r) => playedOf(r) === L.games), league).toBe(true); expect(past.playOffs!.rounds.map((r) => r.length), league).toEqual(L.playOffs!.rounds.map((_, i, all) => 2 ** (all.length - 1 - i)));
      for (const [i, round] of past.playOffs!.rounds.entries()) for (const t of round) expect(winnerOf(t, L.playOffs!.rounds[i]!.best), `${league} ${t.a} ${t.b}`).toBeTruthy();
      for (const m of past.last) if (m.comp === "playoffs") expect(m.us, league).not.toBe(m.them);
    }
  }, 30_000);

  it("counts your own matches in the series, and says how far you came", () => {
    let there = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const s = withClub(HOOPS, seed), c = () => s.clubs![HOOPS]!; for (const p of c().squad!) p.lvl = Math.min(97, p.lvl + 14);
      const past = aSeason(s, HOOPS), y = yourTie(LEAGUES[past.league]!, past.playOffs!, c().name);
      expect(past.reach).toBe(reachOf(past.league, past, c().name));
      if (!y || y.round < 0) continue;
      there++; const me = sideOf(y.tie, c().name) as 0 | 1, won = y.tie.games!.filter((g) => g[me] > g[1 - me]!).length;
      expect(won).toBe(y.tie.won[me]); expect(y.tie.games!.length).toBe(y.tie.won[0] + y.tie.won[1]);
      const last = past.last.at(-1)!; expect(last.comp).toBe("playoffs"); expect(last.round).toBe(y.name); expect([last.us, last.them]).toEqual([y.tie.games!.at(-1)![me], y.tie.games!.at(-1)![1 - me]]);
      if (past.place === 1) expect(c().titles.at(-1)!.name).toBe(LEAGUES[past.league]!.name); else expect(past.reach).toMatch(/^(Out in the|Lost the final)/);
    }
    expect(there).toBeGreaterThanOrEqual(3);
  });

  it("keeps the finished season, and shows the finals of the week with it", () => {
    // In football the European final is in the last week: that is the one that used to be gone at once.
    let found = 0;
    for (let seed = 3; seed <= 6 && !found; seed++) {
      let s = withClub("madrid-club1", seed); for (const p of s.clubs!["madrid-club1"]!.squad!) p.lvl = 98;
      for (let i = 0; i < 120; i++) {
        const w = seasonWeek(s.clubs!["madrid-club1"]!, s.week), last = w === SPORTS.football.weeks - 1;
        if (!last) { runClubs(s, () => {}); s.week++; continue; }
        const r = resolveWeek(s, []), c = r.state.clubs!["madrid-club1"]!, day = r.report.digest!.finals!.find((d) => d.clubId === c.id)!; s = r.state;
        expect(c.season).toBeUndefined(); expect(c.past!.week).toBe(r.report.week); expect(day.end).toMatchObject({ place: c.past!.place, champion: c.past!.champion });
        const run = c.past!.euro; if (run?.games.length === 6 + EURO_ROUNDS.length) { found++; const m = run.games.at(-1)!; expect(day.finals.at(-1)).toMatchObject({ vs: m.vs, us: m.us, them: m.them, won: !!run.won }); expect(JSON.stringify(r.report.digest!.places.find((p) => p.kind === "club"))).toContain(m.vs); }
        const next = resolveWeek(s, []); expect(next.report.digest!.finals).toBeUndefined(); expect(next.state.clubs![c.id]!.past).toEqual(c.past);
      }
    }
    expect(found).toBeGreaterThan(0);
  }, 30_000);

  it("brings a club of an older version into the bigger competition", () => {
    const s = withClub(HOOPS); while (seasonWeek(s.clubs![HOOPS]!, s.week) !== 8) { runClubs(s, () => {}); s.week++; }
    const old = structuredClone(s), c = old.clubs![HOOPS]!; old.schemaVersion = 47; c.season!.rows = c.season!.rows.slice(0, 12); if (!c.season!.rows.some((r) => r.name === c.name)) c.season!.rows[0] = s.clubs![HOOPS]!.season!.rows.find((r) => r.name === c.name)!; c.place = 6;
    const up = migrateState(old), x = up.clubs![HOOPS]!;
    expect(x.season!.rows).toHaveLength(30); expect(x.season!.rows.every((r) => playedOf(r) > 15)).toBe(true); expect(x.place).toBe(14); expect(seat(x, x.season).of).toBe(15);
    expect(up.news.at(-1)!.text).toMatch(/30 teams, an East Conference and a West Conference/); expect(sum(up)).toBe(0);
    expect(aSeason(up, HOOPS).playOffs!.rounds).toHaveLength(4);
  });
});
