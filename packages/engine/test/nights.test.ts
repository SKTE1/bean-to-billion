import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, AVATAR_PARTS, CITY_ORDER, LAUNCHES, START_YEAR, applyInstant, bigNight, chanceNow, cutRibbon, decided, finalAhead, finalsOf, finishNight, groupMoney, kickOff, launchModel, migrateState, minutesOf, myClubs, newGame, nightPlans, okAvatar, playOn, post, promise, remember, resolveWeek, runClubs, seasonWeek, shows, stageShows, tickShows, trophies, wishNow, writeYear, yearDue,
  type Avatar, type BigNight, type Club, type Decision, type GameState, type SportId,
} from "../src";
import { noRivals, play } from "./helpers";

const quiet = () => undefined;
const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const act = (s: GameState, ...d: Decision[]) => applyInstant(s, d);
/** One good club of every sport, in the first weeks of a game. */
const sporty = (() => {
  let s = noRivals(resolveWeek(newGame({ seed: 11, startCity: "madrid", playerName: "T", companyName: "Bean" }), []).state);
  post(s.entities[s.mainCompanyId]!, [["cash", 5_000_000_000_000_00], ["equity_capital", -5_000_000_000_000_00]]);
  s = act(s, ...CITY_ORDER.filter((c) => !s.cities.includes(c)).map((city) => ({ type: "enterCity" as const, city })), { type: "foundSports", name: "Test Sports" }).state;
  for (const sport of ["football", "basketball", "gridiron", "baseball", "rugby", "cricket", "aussie"] as SportId[]) {
    const c = Object.values(s.clubs!).filter((x) => x.sport === sport).sort((a, b) => b.level - a.level)[0]!, r = act(s, { type: "buyClub", clubId: c.id });
    expect(r.warnings, sport).toEqual([]); s = r.state;
  }
  return s;
})();
const of = (s: GameState, sport: SportId): Club => myClubs(s).find((c) => c.sport === sport)!;
const night = (gap = 0, comp: BigNight["comp"] = "cup"): BigNight => ({ comp, cup: "Test Cup", vs: "Test Rovers", gap, ...(comp === "euro" ? { tier: 1 as const } : {}) });

describe("the final you play yourself", () => {
  it("shows a whole match in every sport, and leaves a clear winner", () => {
    for (const c of myClubs(sporty)) for (let seed = 1; seed <= 12; seed++) for (let i = 0; i < 4; i++) {
      const s = structuredClone(sporty); s.seed = seed; const me = of(s, c.sport), x = kickOff(s, me, night(4, c.sport === "football" ? "cup" : "playoffs")), M = minutesOf(c.sport);
      expect(x.first.at(-1)).toMatchObject({ at: M, us: x.us, them: x.them }); expect(x.odds).toBeGreaterThanOrEqual(0); expect(x.odds).toBeLessThanOrEqual(1);
      if (i >= nightPlans(x).length) { expect(playOn(s, x, i)).toBeTypeOf("string"); continue; }
      const r = playOn(s, x, i); if (typeof r === "string") throw new Error(r);
      const last = x.rest!.at(-1)!; expect([last.us, last.them]).toEqual([x.end!.us, x.end!.them]); expect(last.at).toBeGreaterThanOrEqual(2 * M);
      for (const list of [x.first, x.rest!]) list.reduce((a, b) => { expect(b.at).toBeGreaterThanOrEqual(a.at); expect(b.us).toBeGreaterThanOrEqual(a.us); expect(b.them).toBeGreaterThanOrEqual(a.them); return b; });
      expect(r.good).toBe(x.end!.pens ?? x.end!.us > x.end!.them); if (x.end!.pens === undefined) expect(x.end!.us).not.toBe(x.end!.them); else expect(x.end!.us).toBe(x.end!.them);
      expect(me.tonight).toMatchObject({ week: s.week, us: x.end!.us, them: x.end!.them }); expect(`${r.head}${r.text}`).not.toMatch(/undefined|NaN/); expect(playOn(s, x, 0)).toBeTypeOf("string");
    }
  });

  it("is as hard as it was: doing nothing wins as often, and a good answer to what the bench saw helps a little", () => {
    const s = structuredClone(sporty), c = of(s, "football"), rate = (gap: number) => { let w = 0; for (let i = 0; i < 700; i++) { s.seed = i + 1; const x = kickOff(s, c, night(gap)); const r = playOn(s, x, 0); w += typeof r !== "string" && r.good ? 1 : 0; } return w / 700; };
    expect(rate(0)).toBeGreaterThan(0.42); expect(rate(0)).toBeLessThan(0.58); expect(rate(8)).toBeGreaterThan(0.64); expect(rate(8)).toBeLessThan(0.8);
    const x = { sport: "football" as const, gap: 0, us: 0, them: 1, club: "x" };
    expect(chanceNow({ ...x, note: "tired" }, "4-4-2", "attack")).toBeGreaterThan(chanceNow({ ...x, note: "tired" }, "4-4-2", "keep") + 0.03);
    expect(chanceNow({ ...x, us: 1, them: 0, note: "counter" }, "4-4-2", "guard")).toBeGreaterThan(chanceNow({ ...x, us: 1, them: 0, note: "counter" }, "4-4-2", "attack") + 0.05);
  });

  it("counts: what you saw is what the season writes down, also when you said nothing", () => {
    let found = 0;
    for (let seed = 1; seed <= 40 && found < 3; seed++) {
      const s = structuredClone(sporty); s.seed = seed; delete s.party; s.stats = []; s.shows = { last: s.week - 30, seen: {}, call: s.week + 999, calls: [], covers: [] };
      for (let i = 0; i < 60; i++) {
        // Who plays the final is only known once the round before it is over.
        expect(() => finalAhead(s)).not.toThrow(); runClubs(s, quiet); const f = finalAhead(s);
        if (f) {
          stageShows(s, quiet); const open = s.shows!.open; if (open?.kind !== "final") delete s.shows!.open; else {
            s.week++;
            const c = s.clubs![open.f.club]!, had = c.titles.length, answer = found % 2 === 0; if (answer) { const r = act(s, { type: "answerShow", pick: 0 }); expect(r.warnings).toEqual([]); Object.assign(s, r.state); }
            finishNight(s); const x = (s.shows!.open as typeof open).f, won = x.end!.pens ?? x.end!.us > x.end!.them, over = decided(x); runClubs(s, quiet);
            // After a match that decides nothing yet, the rest of the series goes on without you.
            if (over) expect(s.clubs![c.id]!.titles.length > had, `${seed}:${x.comp}`).toBe(won); expect(s.clubs![c.id]!.tonight).toBeUndefined(); delete s.shows!.open; found++; break;
          }
        }
        s.week++;
      }
    }
    expect(found).toBe(3);
  }, 30_000);

  /** The seasons of all clubs, week by week, with what `look` does before the matches are played. */
  const seasons = (seed: number, weeks: number, look: (s: GameState) => void): GameState => {
    const s = structuredClone(sporty); s.seed = seed; delete s.party; s.stats = []; s.shows = { last: s.week - 30, seen: {}, call: s.week + 999, calls: [], covers: [] };
    for (let i = 0; i < weeks; i++) { look(s); runClubs(s, quiet); s.week++; }
    return s;
  };
  it("comes in every sport, also where the final is a series, and nobody has to wait for the next one", () => {
    const seen = new Set<string>(); let two = 0;
    for (let seed = 1; seed <= 24 && seen.size < 7; seed++) seasons(seed, 100, (s) => { const all = finalsOf(s); if (all.length > 1) two++; for (const n of all) { seen.add(n.c.sport); if (n.x.series) { expect(Math.max(...n.x.series.won)).toBe(n.x.series.need - 1); expect(n.x.series.no).toBe(n.x.series.won[0] + n.x.series.won[1] + 1); } } });
    expect([...seen].sort()).toEqual(["aussie", "baseball", "basketball", "cricket", "football", "gridiron", "rugby"]); expect(two).toBeGreaterThan(0);
  }, 30_000);

  it("a series goes on until somebody has the cup, and the season writes down what you saw", () => {
    let done = 0, long = 0;
    for (let seed = 1; seed <= 30 && (done < 6 || !long); seed++) {
      let club = "", won = false, last: [number, number] = [0, 0], had = 0;
      const s = seasons(seed, 60, (s) => {
        if (club) return; const n = finalsOf(s).find((y) => y.x.series); if (!n) return;
        club = n.c.id; had = n.c.titles.length; s.shows!.night = 0; s.week--; stageShows(s, quiet); s.week++;
        for (let k = 0; k < 9; k++) {
          const next = finalsOf(s).find((y) => y.c.id === club); if (!next) break; if (k) long++;
          const r = act(s, { type: "goFinal", clubId: club }, { type: "answerShow", pick: 0 }); expect(r.warnings).toEqual([]); Object.assign(s, r.state);
          const o = s.shows!.open!; if (o.kind !== "final") throw new Error(o.kind); last = [o.f.end!.us, o.f.end!.them]; won = last[0] > last[1];
          expect(o.done!.good).toBe(decided(o.f) ? won : null); expect(`${o.done!.head}${o.done!.text}`).not.toMatch(/undefined|NaN/);
          if (decided(o.f)) { expect(act(s, { type: "goFinal", clubId: club }).warnings.length).toBe(1); break; }
        }
      });
      if (!club) continue;
      const c = s.clubs![club]!, tie = c.past!.playOffs!.rounds.at(-1)![0]!, me = tie.a === c.name ? 0 : 1, g = tie.games!.at(-1)!;
      expect([g[me], g[1 - me]], `${seed}`).toEqual(last); expect(c.titles.length > had).toBe(won); expect(c.tonight).toBeUndefined(); expect(c.past!.watched).toContain("playoffs"); done++;
    }
    expect(done).toBeGreaterThan(3); expect(long).toBeGreaterThan(0);
  }, 30_000);

  it("a night you skip is played as always, and a call before it does not take its place", () => {
    const plain = seasons(5, 60, () => undefined), looked = seasons(5, 60, (s) => { finalsOf(s); finalAhead(s, 0); });
    expect(Object.values(looked.clubs!).map((c) => c.titles)).toEqual(Object.values(plain.clubs!).map((c) => c.titles));
    let late = 0;
    for (let seed = 1; seed <= 12 && !late; seed++) seasons(seed, 60, (s) => {
      if (late || !finalsOf(s).length) return;
      const t = structuredClone(s); t.shows!.open = { week: t.week, kind: "cover", c: { id: "ai", head: "x", sub: "x", lines: [], issue: 1 } };
      const r = act(t, { type: "closeShow" }); expect(r.warnings).toEqual([]); expect(r.state.shows!.open?.kind).toBe("final"); late++;
      expect(act(r.state, { type: "answerShow", pick: 0 }, { type: "closeShow" }).state.shows!.open).toBeUndefined();
    });
    expect(late).toBe(1);
  }, 30_000);
});

describe("a new model on the stage", () => {
  const withLab = () => { const s = structuredClone(sporty); s.ai = { moods: [], models: [], datacenters: [] } as never; s.entities.lab = { ...structuredClone(s.entities[s.mainCompanyId]!), id: "lab", name: "Test AI" }; (s.ai as { companyId: string }).companyId = "lab"; return s; };
  it("is safe with a film, and a risk with a demo", () => {
    const l = { id: "m1", lab: "Test AI", name: "T-1", score: 60, rank: 2, of: 7, demo: 0.8, ask: 0.6 };
    for (let pick = 0; pick < 3; pick++) {
      let good = 0; for (let seed = 1; seed <= 60; seed++) { const s = withLab(); s.seed = seed; s.shows = { last: s.week, seen: {}, call: s.week + 9, calls: [], covers: [], open: { kind: "launch", week: s.week, l } }; const r = act(s, { type: "answerShow", pick }); expect(r.warnings).toEqual([]); const m = r.state.ai!.moods!.at(-1)!, way = LAUNCHES[pick]!; expect([way.good[0], way.bad[0]]).toContain(m.x); if (m.x > 0) good++; }
      expect(good / 60).toBeGreaterThan([0.99, 0.65, 0.4][pick]!); expect(good / 60).toBeLessThanOrEqual([1, 0.95, 0.8][pick]!);
    }
  });
  it("shows the film when you say nothing", () => {
    const s = withLab(); s.shows = { last: s.week - 1, seen: {}, call: s.week + 9, calls: [], covers: [], open: { kind: "launch", week: s.week - 1, l: { id: "m1", lab: "Test AI", name: "T-1", score: 60, rank: 2, of: 7, demo: 0.8, ask: 0.6 } } };
    tickShows(s, { say: quiet, pnlFor: () => ({}) } as never); expect(s.shows.open).toBeUndefined(); expect(s.ai!.moods!.at(-1)!.x).toBe(LAUNCHES[0]!.good[0]); void launchModel;
  });
});

describe("cutting a ribbon", () => {
  const ready = () => { const s = structuredClone(sporty); delete s.party; s.shows = { last: s.week - 40, seen: {}, call: s.week + 999, calls: [], covers: [] }; const c = of(s, "rugby"); return { s, o: { what: "stadium" as const, id: c.id, name: "Test Park", city: c.city, size: 40_000, line: "40,000 seats", cost: 90_000_000_00, best: 30_000, companyId: s.sportGroup!.companyId } }; };
  it("is only for the biggest", () => {
    for (const [change, yes] of [[{}, true], [{ size: 20_000 }, false], [{ cost: 1_000_000_00 }, false]] as const) { const { s, o } = ready(); cutRibbon(s, { ...o, ...change }); expect(s.shows!.open?.kind === "ribbon").toBe(yes); }
    const { s, o } = ready(); s.shows!.seen.ribbon = s.week - 10; cutRibbon(s, o); expect(s.shows!.open).toBeUndefined();
  });
  it("does something else for each of the three, and only the star costs money", () => {
    for (let pick = 0; pick < 3; pick++) {
      const { s, o } = ready(); s.brand[o.city] = 0.4; cutRibbon(s, o); const x = s.shows!.open; if (x?.kind !== "ribbon") throw new Error("no ribbon"); expect(x.r.record).toBe(true);
      const before = groupMoney(s), fans = s.clubs![o.id]!.fans, r = act(s, { type: "answerShow", pick }); expect(r.warnings).toEqual([]);
      expect(before - groupMoney(r.state)).toBe(pick === 2 ? x.r.star : 0); expect(sum(r.state)).toBe(sum(s));
      if (pick === 0) expect(r.state.brand[o.city]).toBeGreaterThan(0.4); if (pick === 1) expect(r.state.clubs![o.id]!.fans).toBeGreaterThan(fans);
      expect(trophies(r.state).some((t) => t.kind === "ribbon")).toBe(true);
    }
  });
});

describe("your year", () => {
  const { state } = play(60), s0 = noRivals(state);
  it("comes once, at the end of the year, with three different wishes", () => {
    const s = structuredClone(s0); while ((s.week + 1) % 52 !== 0) s.week++;
    s.stats = Array.from({ length: s.week }, (_, i) => ({ ...s0.stats!.at(-1)!, week: i + 1, profit: 1000_00 * (i + 1), netWorth: 100_000_00 + 1000_00 * i }));
    expect(yearDue(s)).toBe(true); const y = writeYear(s); expect(yearDue(s)).toBe(false);
    expect(y.year).toBe(START_YEAR + Math.floor((s.week + 1) / 52) - 1); expect(y.goals.length).toBe(3); expect(new Set(y.goals.map((g) => g.label)).size).toBe(3); expect(y.head.length).toBeGreaterThan(5); expect(y.path.length).toBeLessThanOrEqual(28);
    // Money is per week, and compared with a normal week of the year before.
    expect(y.profit).toBeLessThan(1000_00 * (s.week + 2)); expect(y.before!).toBeLessThan(y.profit); expect(JSON.stringify(y)).not.toMatch(/NaN|undefined|a year"/);
  });
  it("remembers what you wanted, and says a year later whether it worked", () => {
    for (const kept of [true, false]) {
      const s = structuredClone(s0); while ((s.week + 1) % 52 !== 0) s.week++;
      s.stats = Array.from({ length: s.week }, (_, i) => ({ ...s0.stats!.at(-1)!, week: i + 1 }));
      const y = writeYear(s); expect(promise(s, y.year, 7)).toBeTypeOf("string"); y.goals[0] = { kind: "worth", label: "Be rich", sub: "x", target: kept ? 1 : 1e15, from: 0 }; promise(s, y.year, 0);
      expect(wishNow(s)).toMatchObject({ year: y.year + 1, done: kept }); s.week += 52; s.stats.push(...Array.from({ length: 52 }, (_, i) => ({ ...s0.stats!.at(-1)!, week: s.week - 51 + i })));
      const brand = Object.values(s.brand).reduce((a, x) => a + x, 0), next = writeYear(s); expect(next.kept).toEqual({ label: "Be rich", done: kept });
      expect(Object.values(s.brand).reduce((a, x) => a + x, 0) > brand).toBe(kept); expect(trophies(s).some((t) => t.kind === "year")).toBe(kept);
    }
  });
});

describe("the trophy room", () => {
  it("knows the cups from before there was a room, and counts nothing twice", () => {
    const s = structuredClone(sporty), c = of(s, "football"); c.since = 0; c.titles = [{ week: 1, name: "Old Cup" }] as Club["titles"];
    expect(trophies(s).filter((t) => t.kind === "cup").length).toBe(1);
    s.shelf = [{ kind: "cup", week: 1, head: "Old Cup", sub: c.name, club: c.name }]; expect(trophies(s).filter((t) => t.kind === "cup").length).toBe(1);
    for (let i = 0; i < 400; i++) remember(s, { kind: "bell", head: `B${i}`, sub: "" }); expect(s.shelf!.length).toBeLessThanOrEqual(160);
  });
});

describe("your own face", () => {
  const look: Avatar = { skin: 3, hair: 4, tone: 2, beard: 1, glasses: 2, clothes: 5, color: 6, back: 7 };
  it("can be chosen at the start and later, and nothing else changes", () => {
    const s = newGame({ seed: 1, startCity: "paris", playerName: "T", companyName: "Bean", avatar: look }); expect(s.avatar).toEqual(look);
    const next = { ...look, hair: AVATAR_PARTS.hair - 1 }, r = act(s, { type: "setAvatar", look: next }); expect(r.warnings).toEqual([]); expect(r.state.avatar).toEqual(next); expect(migrateState(structuredClone(r.state)).avatar).toEqual(next); expect({ ...r.state, avatar: look, money: s.money }).toEqual({ ...s, money: s.money });
    for (const bad of [{ ...look, hair: 99 }, { ...look, skin: -1 }, { ...look, back: 1.5 }]) { expect(okAvatar(bad)).toBe(false); expect(act(s, { type: "setAvatar", look: bad }).state.avatar).toEqual(look); }
    expect(okAvatar(undefined)).toBe(false);
  });
});

describe("the week report", () => {
  it("says for every company what it sold, what it cost and what is left, and it adds up", () => {
    let s = structuredClone(sporty); let r = resolveWeek(s, []); r = resolveWeek(r.state, []); s = r.state; const g = r.report.group!;
    for (const p of g.parts) expect(p.pnl!.reduce((a, l) => a + l.amount, 0) - p.netProfit, p.name).toBeCloseTo(0);
    expect(g.parts.reduce((a, p) => a + p.netProfit, 0)).toBe(g.netProfit); expect(g.parts.reduce((a, p) => a + p.revenue, 0) - (g.between ?? 0)).toBe(g.revenue);
    // What changed is told per company, by its sign.
    for (const x of r.report.digest!.result.reasons) { expect(g.parts.some((p) => p.icon === x.icon)).toBe(true); expect(x.sub ?? "").not.toMatch(/undefined/); }
    expect(s.money!.weeks.at(-1)!.parts!.length).toBe(g.parts.length); void bigNight; void seasonWeek;
  });
});
