import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, CITIES, CLUBS, CLUB_TAX, LEAGUES, MAX_SQUAD, SPORTS, SPORTS_MIN_VALUE, STADIUM_YEARS, STAR, WAGE_OVER, seatsPlan, wantsSeats, addsNow, trained, applyInstant, budgetAhead, buildCost, chairChoices, chairRuns, clubAsk, clubBooks, clubResult, clubsAhead, clubFame, clubWorth, clubYear, clubs, divisions, downFrom, euroFor, firstTeam, groupMoney, leagueOf, leagueTable,
  mayReturn, migrateState, myClubs, needs, newGame, nextSeats, others, placeNow, playedOf, playersForSale, pointsOf, post, resolveWeek, roundsIn, runClubs, sameLeague, seasonWeek, sellPrice, settling, sportsValue, starsOf, strength, teamsIn, teamsOf, upFrom, valuation, wageRoom, wagesYear, yourRow,
  BONUS, CUP_MONEY, OLD_MONEY, prizeFor, toWin, wonLately,
  type CityId, type Club, type Decision, type GameState,
} from "../src/index";

const ID = "madrid-club2";
const start = () => newGame({ seed: 11, startCity: "madrid", playerName: "T", companyName: "Bean" });
const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const act = (s: GameState, ...d: Decision[]) => applyInstant(s, d);
/** A company with money, and a sports company. */
function started(money = 5_000_000_000_00): GameState {
  const s = resolveWeek(start(), []).state;
  post(s.entities[s.mainCompanyId]!, [["cash", money], ["equity_capital", -money]]);
  const r = act(s, { type: "foundSports", name: "Test Sports" }); expect(r.warnings).toEqual([]);
  return r.state;
}
const own = (s: GameState, id: string) => { const r = act(s, { type: "buyClub", clubId: id }); expect(r.warnings).toEqual([]); return r.state; };
const weeks = (s: GameState, n: number) => { for (let i = 0; i < n; i++) s = resolveWeek(s, []).state; return s; };
/** Only the clubs' weeks: for whole seasons. */
const only = (s: GameState, n: number) => { s = structuredClone(s); for (let i = 0; i < n; i++) { runClubs(s, () => {}); s.week++; } return s; };
const chair = (s: GameState, style: string, id = ID) => { let i = 0; while (!chairChoices(s, s.clubs![id]!).some((x) => x.style === style) && i++ < 8) s = weeks(s, 1); return act(s, { type: "hireChair", clubId: id, bossId: chairChoices(s, s.clubs![id]!).find((x) => x.style === style)!.id }).state; };

describe("sports clubs", () => {
  it("has three clubs in every city, in whole competitions", () => {
    const s = resolveWeek(start(), []).state;
    for (const city of Object.keys(CITIES) as CityId[]) { const here = clubs(s).filter((c) => c.city === city); expect(here.length).toBe(CLUBS[city].length); expect(here.filter((c) => (leagueOf(c).div ?? 1) === 1).length).toBe(3); }
    for (const city of ["lisbon", "madrid", "brussels", "paris", "london"]) expect(clubs(s).filter((c) => c.city === city && c.sport === "football").map((c) => leagueOf(c).div)).toEqual([1, 1, 2, 3]);
    for (const c of clubs(s)) { const T = leagueTable(s, c), n = teamsIn(c); expect(T.length).toBe(n); expect(n % 2).toBe(0); expect(new Set(T.map((r) => r.name)).size).toBe(n); expect(c.place).toBeLessThanOrEqual(n); }
    expect(valuation(s).equity).toBeLessThan(SPORTS_MIN_VALUE);
    expect(act(s, { type: "foundSports", name: "x" }).warnings.length).toBe(1);
  });
  it("is paid once, comes with a whole squad, and only one club in a competition", () => {
    let s = started(); const ask = clubAsk(s, s.clubs![ID]!), before = groupMoney(s), level = s.clubs![ID]!.level, worth = clubWorth(s, s.clubs![ID]!);
    s = own(s, ID); const c = s.clubs![ID]!;
    expect(before - groupMoney(s)).toBe(ask + Math.round(ask * CLUB_TAX)); expect(sum(s)).toBe(0);
    expect(c.squad!.length).toBeLessThanOrEqual(MAX_SQUAD.football); firstTeam(s, c).forEach((l, i) => { expect(l.length).toBe(needs(c)[i]); expect(l.every(Boolean)).toBe(true); });
    // As strong as it was, and worth the same: the players are in the price.
    expect(strength(s, c)).toBeCloseTo(level, 0); expect(Math.abs(clubWorth(s, c) - worth)).toBeLessThan(worth * 0.03);
    expect(sameLeague(s, s.clubs!["madrid-club1"]!)?.id).toBe(c.id);
    expect(act(s, { type: "buyClub", clubId: "madrid-club1" }).warnings[0]).toContain("two clubs");
    expect(act(s, { type: "buyClub", clubId: "london-club1" }).warnings.length).toBe(1);
    expect(sportsValue(s)).toBeGreaterThanOrEqual(clubWorth(s, c));
    // Everybody sold: no richer than before.
    let t = s; for (const p of c.squad!) t = act(t, { type: "sellPlayer", clubId: ID, playerId: p.id }).state;
    expect(groupMoney(t) + clubWorth(t, t.clubs![ID]!)).toBeLessThanOrEqual(groupMoney(s) + clubWorth(s, c)); expect(strength(t, t.clubs![ID]!)).toBeLessThan(level - 8); expect(sum(t)).toBe(0);
  });
  it("plays a whole season: every match counts once, and the table adds up", () => {
    let s = own(started(), ID), full = 0, c = s.clubs![ID]!, seen = 0;
    for (let i = 0; i < 110; i++) {
      const w = seasonWeek(c, s.week); s = resolveWeek(s, []).state; c = s.clubs![ID]!;
      if (w === null || w === SPORTS.football.weeks - 1) { expect(c.season).toBeUndefined(); continue; }
      const T = leagueTable(s, c), me = yourRow(c)!, games = T.reduce((a, r) => a + playedOf(r), 0); seen++;
      // Everybody has played as often, and every win is a loss of somebody else.
      expect(games).toBe(playedOf(me) * T.length); expect(T.reduce((a, r) => a + r.won - r.lost, 0)).toBe(0); expect(T.reduce((a, r) => a + r.for - r.against, 0)).toBe(0);
      for (let k = 1; k < T.length; k++) expect(pointsOf(T[k - 1]!)).toBeGreaterThanOrEqual(pointsOf(T[k]!));
      // What the page says is what the table says, from the first match on.
      if (playedOf(me)) expect(placeNow(s, c)).toBe(T.findIndex((r) => r.you) + 1);
      if (playedOf(me) === roundsIn(c)) full++;
      const m = c.season!.last.filter((x) => !x.comp).at(-1); if (m) expect(T.some((r) => r.name === m.vs)).toBe(true);
    }
    expect(seen).toBeGreaterThan(70); expect(full).toBeGreaterThanOrEqual(2); expect(sum(s)).toBe(0); expect(c.place).toBeGreaterThanOrEqual(1);
    // Every other sport too.
    for (const id of ["new_york-club1", "new_york-club2", "new_york-club3", "sydney-club1", "sydney-club2", "osaka-club3"]) { const g = started(); g.cities.push(g.clubs![id]!.city); const x = own(g, id), d = x.clubs![id]!, last = only(x, 60).clubs![id]!; expect(last.history.length).toBe(60); expect(d.squad!.length).toBeGreaterThan(8); }
  });
  it("plays in the national cup every year, and in Europe only after a good season", () => {
    let s = own(started(), ID), cups = 0, euro = 0; const no = { ...s.clubs![ID]! };
    for (let i = 0; i < 52 * 6; i++) { const c = s.clubs![ID]!, w = seasonWeek(c, s.week), may = !!c.euro; s = only(s, 1); const x = s.clubs![ID]!.season; if (w === 0) { expect(x!.cup).toBeDefined(); expect(!!x!.euro).toBe(may); if (x!.euro) expect(x!.euro.tier).toBe(s.clubs![ID]!.euro); cups++; if (x!.euro) { euro++; expect(x!.euro.group.length).toBe(4); } } }
    expect(cups).toBeGreaterThanOrEqual(5); expect(no.league).toBe("football:madrid"); expect(euro).toBeGreaterThan(0);
  });
  it("wins more with a stronger team", () => {
    const run = (off: number) => { let s = own(started(), ID); s = act(s, { type: "setClub", clubId: ID, purse: false }).state; let pts = 0, n = 0; for (let y = 0; y < 5; y++) { for (const p of s.clubs![ID]!.squad!) { p.age = 26; p.lvl = 66 + off; p.pot = p.lvl; } for (let i = 0; i < 52; i++) { s = only(s, 1); const r = yourRow(s.clubs![ID]!); if (r && playedOf(r) === roundsIn(s.clubs![ID]!)) { pts += pointsOf(r); n++; break; } } s = only(s, 12); } return pts / n; };
    const low = run(-6), high = run(6); expect(high).toBeGreaterThan(low + 15);
  });
  it("signs and sells players: they pay in strength, wages and time to settle", () => {
    let s = own(started(), ID); const c = () => s.clubs![ID]!, x = playersForSale(s, c()).filter((p) => !p.no && addsNow(c(), p) > 0.1).sort((a, b) => addsNow(c(), b) - addsNow(c(), a))[0]!, m = groupMoney(s), before = strength(s, c()), wages = wagesYear(c()), up = addsNow(c(), x);
    const r = act(s, { type: "signPlayer", clubId: ID, playerId: x.id }); expect(r.warnings).toEqual([]); s = r.state;
    expect(m - groupMoney(s)).toBe(x.price); expect(wagesYear(c())).toBeCloseTo(wages + (x.wage / 100) * 52, 2); expect(playersForSale(s, c()).some((y) => y.id === x.id)).toBe(false);
    expect(settling(s, c().squad!.find((p) => p.id === x.id)!)).toBe(12); expect(strength(s, c())).toBeLessThan(before + up); s.week += 12; expect(strength(s, c())).toBeCloseTo(before + up, 1); s.week -= 12;
    const p = c().squad!.find((y) => y.id === x.id)!, back = sellPrice(c(), p), n = groupMoney(s); s = act(s, { type: "sellPlayer", clubId: ID, playerId: x.id }).state;
    expect(groupMoney(s) - n).toBe(back); expect(back).toBeLessThan(x.price); expect(sum(s)).toBe(0);
    const seats = nextSeats(c()), cost = buildCost(c(), "seats"), k = groupMoney(s); s = act(s, { type: "buildClub", clubId: ID, what: "seats" }).state; expect(k - groupMoney(s)).toBe(cost);
    s = weeks(s, 24); expect(c().works).toBeUndefined(); expect(c().seats).toBeGreaterThanOrEqual(seats - 500); expect(sum(s)).toBe(0);
  });
  it("builds a training ground step by step: the young learn faster, the old last longer", () => {
    let s = own(started(), ID); const c = () => s.clubs![ID]!; s = act(s, { type: "setClub", clubId: ID, purse: false }).state;
    for (let i = 1; i <= 3; i++) {
      const cost = buildCost(c(), "ground"), k = groupMoney(s); s = act(s, { type: "buildClub", clubId: ID, what: "ground" }).state; expect(k - groupMoney(s)).toBe(cost);
      expect(act(s, { type: "buildClub", clubId: ID, what: "academy" }).warnings.length).toBe(1);
      s = only(s, 10); expect(c().ground).toBe(i); expect(c().works).toBeUndefined();
    }
    expect(act(s, { type: "buildClub", clubId: ID, what: "ground" }).warnings.length).toBe(1); expect(sum(s)).toBe(0);
    expect(trained(4, 3)).toBeGreaterThan(4); expect(trained(-2, 3)).toBeGreaterThan(-2); expect(trained(-2, 3)).toBeLessThan(0);
  });
  it("money alone does not buy a team of stars", () => {
    let s = own(started(50_000_000_000_00), ID); const c = () => s.clubs![ID]!; s = act(s, { type: "setClub", clubId: ID, purse: false }).state;
    // The very best say no to a middling club, whatever you pay.
    const all = Array.from({ length: 20 }, (_, i) => playersForSale({ ...s, week: s.week + i * 4 }, c())).flat(); expect(all.some((p) => p.no)).toBe(true); expect(all.filter((p) => p.no).every((p) => p.lvl > 66)).toBe(true);
    const never = playersForSale(s, c()).find((p) => p.no); if (never) expect(act(s, { type: "signPlayer", clubId: ID, playerId: never.id }).warnings.length).toBe(1);
    // Somebody who signs everyone who makes the team better runs into the wage limit, and pays a fine above it.
    for (let i = 0; i < 26; i++) {
      for (const p of playersForSale(s, c()).filter((x) => !x.no).sort((a, b) => b.lvl - a.lvl)) { if (addsNow(c(), p) < 0.2) continue; if (c().squad!.length >= 25) s = act(s, { type: "sellPlayer", clubId: ID, playerId: [...c().squad!].sort((a, b) => a.lvl - b.lvl)[0]!.id }).state; s = act(s, { type: "signPlayer", clubId: ID, playerId: p.id }).state; }
      s = only(s, 4); const w = wageRoom(s, c()); expect(w.now).toBeLessThan(w.cap * (WAGE_OVER + 0.35));
    }
    const w = wageRoom(s, c()); expect(w.now).toBeGreaterThan(w.cap); expect(clubYear(s, c()).fine).toBeGreaterThan(0); expect(starsOf(c()).length).toBeLessThan(9); expect(sum(s)).toBe(0);
  });
  it("leaves the whole team to you, or to the chair: one switch", () => {
    let s = own(started(), ID); const c = (t = s) => t.clubs![ID]!, ids = (t = s) => c(t).squad!.filter((p) => !p.own).map((p) => p.id).sort();
    expect(act(s, { type: "setClub", clubId: ID, runs: true }).warnings.length).toBe(1);
    // You signed players here: a new chair keeps their hands off until you say so, whatever the wages.
    const x = playersForSale(s, c()).filter((p) => !p.no).sort((a, b) => a.wage - b.wage)[0]!; s = act(s, { type: "signPlayer", clubId: ID, playerId: x.id }).state; s = chair(s, "winner"); expect(chairRuns(c())).toBe(false);
    for (const p of c().squad!) { p.age = 26; p.wage *= 3; } const mine = ids(); let t = only(s, 24); expect(ids(t)).toEqual(mine); expect(c(t).moves).toBeUndefined();
    // Now the chair runs it: wages come down, every line keeps enough players, and who you keep stays.
    const keep = [...c().squad!].sort((a, b) => b.wage - a.wage)[0]!.id; s = act(s, { type: "setClub", clubId: ID, runs: true }, { type: "setClub", clubId: ID, keep: { id: keep, on: true } }).state; const w = wageRoom(s, c()).now;
    t = only(s, 40); expect(wageRoom(t, c(t)).now).toBeLessThan(w * 0.8); expect(ids(t)).toContain(keep); expect(c(t).moves!.length).toBeGreaterThan(2); expect(sum(t)).toBe(0);
    needs(c(t)).forEach((n, i) => expect(c(t).squad!.filter((p) => p.line === i).length).toBeGreaterThanOrEqual(n));
    // Somebody you sign now stays too, until you say they may go.
    for (const p of c(t).squad!) p.wage = Math.round(p.wage / 4);
    const y = playersForSale(t, c(t)).filter((p) => !p.no).sort((a, b) => a.wage - b.wage)[0]!; t = act(t, { type: "signPlayer", clubId: ID, playerId: y.id }).state; expect(c(t).squad!.find((p) => p.id === y.id)!.keep).toBe(true);
    t = act(t, { type: "setClub", clubId: ID, runs: false }).state; const now = ids(t); expect(ids(only(t, 12)).filter((i) => !now.includes(i))).toEqual([]);
    // A game from before: only a club where you signed nobody goes to the chair.
    const old = structuredClone(s); old.schemaVersion = 46; delete c(old).runs; c(old).purse = true; expect(c(migrateState(old)).runs).toBeUndefined(); const o2 = structuredClone(old); o2.schemaVersion = 46; for (const p of c(o2).squad!) delete p.mine; expect(c(migrateState(o2)).runs).toBe(true);
  });
  it("gets under the limit with a small and dear squad too: the chair swaps stars for cheaper players", () => {
    let s = chair(own(started(), ID), "winner"); const c = (t = s) => t.clubs![ID]!, n = needs(c()); s = act(s, { type: "setClub", clubId: ID, runs: true }).state;
    // Just enough players on every line, all of them signed by you and good, on wages far above what the club can pay.
    c().squad = n.flatMap((k, line) => c().squad!.filter((p) => p.line === line).slice(0, k)); for (const p of c().squad!) { p.age = 25; p.mine = true; p.own = undefined; } const w0 = wageRoom(s, c()), up = (w0.cap * 1.24) / w0.now; for (const p of c().squad!) p.wage = Math.round(p.wage * up);
    c().free = 0; expect(wageRoom(s, c()).fine).toBeGreaterThan(0); const size = c().squad!.length, t = only(s, 26), w = wageRoom(t, c(t));
    expect(w.now).toBeLessThan(w.cap * 1.03); expect(c(t).squad!.length).toBeGreaterThanOrEqual(size); needs(c(t)).forEach((k, i) => expect(c(t).squad!.filter((p) => p.line === i).length).toBeGreaterThanOrEqual(k)); expect(sum(t)).toBe(0);
  });
  it("remembers the prize money of the past year, and says what there is to win", () => {
    let s = own(started(), ID); const c = (t = s) => t.clubs![ID]!, e = (t = s) => t.entities[t.sportGroup!.companyId]!, w = toWin(c()); expect(w.league[0]).toBeGreaterThan(w.league[1]!); expect(w.cup).toBeGreaterThan(0); expect(wonLately(s, c())).toBe(0);
    for (const p of c().squad!) { p.lvl += 12; p.pot += 12; } const before = e().ledger.other_income; s = only(s, 52);
    // Only prizes: nobody bought or sold a player.
    expect(wonLately(s, c())).toBeGreaterThan(0); expect(wonLately(s, c())).toBe((["league", "cup", "euro"] as const).reduce((a, k) => a + wonLately(s, c(), k), 0)); expect(before - e().ledger.other_income).toBe(wonLately(s, c()));
    const later = only(s, 60); expect(c(later).prizes!.every((x) => x.week >= later.week - 53)).toBe(true);
  });
  it("lets the chair spend only what the club earned, and nothing when you say so", () => {
    for (const style of ["winner", "builder", "saver"] as const) {
      let s = chair(own(started(), ID), style); expect(s.clubs![ID]!.chair!.style).toBe(style);
      const paid = s.clubs![ID]!.paid!; s = only(s, 208); const c = s.clubs![ID]!, earned = c.history.reduce((a, h) => a + h.profit, 0);
      expect(earned).toBeGreaterThan(0); expect(c.paid! - paid).toBeLessThan(Math.max(earned * 2, 40_000_000_00)); expect(sum(s)).toBe(0); expect(c.squad!.length).toBeGreaterThanOrEqual(11); expect(c.place).toBeLessThan(18);
      s = act(s, { type: "setClub", clubId: ID, purse: false, runs: false }).state; const ids = s.clubs![ID]!.squad!.map((p) => p.id); s = only(s, 8); expect(s.clubs![ID]!.squad!.filter((p) => !p.own).every((p) => ids.includes(p.id))).toBe(true);
    }
  });
  it("brings a player back with money of your other companies", () => {
    let s = own(started(), ID); const c = (t = s) => t.clubs![ID]!, p = c().squad!.find((x) => !x.own)!; s = act(s, { type: "sellPlayer", clubId: ID, playerId: p.id }).state;
    // All money of the group stands in the main company.
    const e = s.entities[s.sportGroup!.companyId]!, m = s.entities[s.mainCompanyId]!, all = e.ledger.cash; post(e, [["cash", -all], ["equity_capital", all]]); post(m, [["cash", all], ["equity_capital", -all]]); const before = groupMoney(s);
    const r = act(s, { type: "returnPlayer", clubId: ID, playerId: p.id }); expect(r.warnings).toEqual([]); expect(c(r.state).squad!.some((x) => x.id === p.id)).toBe(true); expect(groupMoney(r.state)).toBeLessThan(before); expect(sum(r.state)).toBe(0);
  });
  it("never sells a player you signed yourself, and one who left can come back for the same money", () => {
    let s = own(started(), ID); const c = (t = s) => t.clubs![ID]!; c().squad = c().squad!.filter((_, i) => i % 5); const two = playersForSale(s, c()).filter((p) => !p.no).sort((a, b) => a.wage - b.wage).slice(0, 2), ids = two.map((p) => p.id);
    s = act(s, ...two.map((p) => ({ type: "signPlayer" as const, clubId: ID, playerId: p.id }))).state; expect(c().squad!.filter((p) => p.mine).map((p) => p.id)).toEqual(ids);
    s = chair(act(chair(s, "saver"), { type: "fireChair", clubId: ID }).state, "saver"); for (const p of c().squad!.filter((x) => x.mine)) p.age = 27; let t = only(s, 40); expect(c(t).squad!.map((p) => p.id)).toEqual(expect.arrayContaining(ids)); expect(c().spent!.filter((x) => x.mine).length).toBe(2);
    // Sold by mistake: back for what you got, for eight weeks.
    const m = groupMoney(s); t = act(s, { type: "sellPlayer", clubId: ID, playerId: ids[1]! }).state; expect(mayReturn(t, c(t)).map((g) => g.player.id)).toEqual([ids[1]]); const r = act(t, { type: "returnPlayer", clubId: ID, playerId: ids[1]! }); expect(r.warnings).toEqual([]); expect(groupMoney(r.state)).toBe(m); expect(sum(r.state)).toBe(0); expect(strength(r.state, c(r.state))).toBeCloseTo(strength(s, c())); expect(mayReturn(r.state, c(r.state))).toEqual([]);
    const late = only(t, 8); expect(mayReturn(late, c(late))).toEqual([]); expect(act(late, { type: "returnPlayer", clubId: ID, playerId: ids[1]! }).warnings.length).toBe(1);
  });
  it("lets you set the budget, the tickets and the shape yourself, also with a chair", () => {
    let s = chair(own(started(), ID), "winner"); const c = () => s.clubs![ID]!;
    s = weeks(s, 5); const theirs = c().budget; s = act(s, { type: "setClub", clubId: ID, budget: "top", tickets: "low", shape: "3-5-2" }).state; s = weeks(s, 9); expect(c().budget).toBe("top"); expect(c().tickets).toBe("low"); expect(c().shape).toBe("3-5-2");
    s = act(s, { type: "setClub", clubId: ID, chairSets: "budget" }).state; expect(c().budget).toBe(theirs); expect(weeks(s, 5).clubs![ID]!.tickets).toBe("low");
    // More money is a stronger team and a better place, but less profit.
    const [low, fair, big, top] = (["low", "fair", "big", "top"] as const).map((b) => budgetAhead(s, c(), b)); for (const [x, y] of [[low, fair], [fair, big], [big, top]] as const) { expect(y!.strength).toBeGreaterThan(x!.strength); expect(y!.place).toBeLessThanOrEqual(x!.place); expect(y!.week).toBeLessThan(x!.week); }
  });
  it("makes the others spend more after titles of yours", () => {
    const s = own(started(), ID), c = s.clubs![ID]!, best = () => Math.max(...others(s, c, null).map((t) => t.level)), before = best(); c.titles = [0, 1, 2].map(() => ({ week: s.week, name: leagueOf(c).name })); expect(best()).toBeGreaterThan(before + 1);
  });
  it("makes the city know you better, most with your name on the shirts, and can be sold", () => {
    let s = own(started(), ID); const f = clubFame(s, "madrid"); expect(f).toBeGreaterThan(0); expect(clubFame(s, "paris")).toBe(0);
    const y = clubYear(s, s.clubs![ID]!).sponsors; s = act(s, { type: "setClub", clubId: ID, ownShirt: true }).state;
    expect(clubFame(s, "madrid")).toBeGreaterThan(f * 2); expect(clubYear(s, s.clubs![ID]!).sponsors).toBeLessThan(y);
    const m = groupMoney(s), worth = clubWorth(s, s.clubs![ID]!), r = act(s, { type: "sellClub", clubId: ID });
    expect(r.warnings).toEqual([]); expect(myClubs(r.state)).toEqual([]); expect(groupMoney(r.state) - m).toBeLessThanOrEqual(worth); expect(sum(r.state)).toBe(0); expect(r.state.clubs![ID]!.squad).toBeUndefined();
  });
  it("turns a club with three stars of an older version into a club with a squad", () => {
    let s = own(started(), ID); s = weeks(s, 40 - 8); const old = structuredClone(s) as GameState & { schemaVersion: number }, c = old.clubs![ID]! as Club & { stars?: unknown };
    c.stars = [0, 1, 2].map((i) => ({ id: `st${i}`, name: `Star ${i}`, age: 24 + i, plus: 5, paid: 10_000_000_00, since: 1, ...(i ? {} : { byChair: true }) }));
    for (const x of Object.values(old.clubs!)) { delete x.squad; delete x.base; x.name = "Old"; } c.level = 64; c.size = 0.8; c.season = { played: 3, won: 1, drawn: 1, lost: 1, table: [], last: [] } as never; old.schemaVersion = 44; c.history.at(-1)!.place = 4;
    const up = migrateState(old), n = up.clubs![ID]!; expect(n.name).toBe(CLUBS.madrid[1]!.name); expect(n.squad!.filter((p) => p.name.startsWith("Star")).length).toBe(3); expect(n.squad!.filter((p) => p.mine).length).toBe(2); expect(starsOf(n).length).toBeGreaterThanOrEqual(3); expect(n.squad!.every((p) => p.lvl < 90 && p.wage > 0)).toBe(true);
    expect(n.squad!.filter((p) => p.name.startsWith("Star")).every((p) => p.lvl >= STAR)).toBe(true); if (n.season && playedOf(yourRow(n)!)) expect(placeNow(up, n)).toBe(4); expect((n as { stars?: unknown }).stars).toBeUndefined(); const w = weeks(up, 3); expect(sum(w)).toBe(sum(up));
  });
  it("goes up and down: every division keeps its number of teams, and nobody plays twice", () => {
    const id = "london-club5"; let s = started(100_000_000_000_00); s.cities.push("london"); s = own(s, id); const c = () => s.clubs![id]!, seen = new Set<number>(); let ups = 0, downs = 0;
    expect(leagueOf(c()).div).toBe(3); expect(act(s, { type: "buyClub", clubId: "london-club1" }).warnings[0]).toContain("two clubs");
    s = act(s, { type: "setClub", clubId: id, purse: false }).state;
    for (let y = 0; y < 9; y++) {
      // Two very good years, then a few very bad ones.
      const lvl = y < 4 ? 78 : 40; for (const p of c().squad!) { p.age = 25; p.lvl = lvl; p.pot = lvl; }
      const div = leagueOf(c()).div!, wages = wagesYear(c()), worth = clubWorth(s, c()); let place = 0;
      for (let i = 0; i < 52; i++) { const w = seasonWeek(c(), s.week); if (w === SPORTS.football.weeks - 2) place = placeNow(s, c()); s = only(s, 1); }
      const now = leagueOf(c()).div!; seen.add(now);
      if (now < div) { ups++; expect(place).toBeLessThanOrEqual(LEAGUES[`football:london${now === 1 ? "" : `:${now}`}`]!.down! + 2); expect(wagesYear(c())).toBeGreaterThan(wages * 0.9); expect(clubWorth(s, c())).toBeGreaterThan(worth * 0.7); }
      if (now > div) { downs++; expect(place).toBeGreaterThan(teamsIn({ league: `football:london${div === 1 ? "" : `:${div}`}` }) - 5); }
      for (const L of divisions("football:london")) { const all = [...teamsOf(s, L), ...clubs(s).filter((x) => x.league === L.id)].map((t) => t.name); expect(all.length).toBe(L.n); expect(new Set(all).size).toBe(L.n); }
      if (c().season) expect(leagueTable(s, c()).length).toBe(teamsIn(c()));
    }
    expect(ups).toBeGreaterThanOrEqual(2); expect(downs).toBeGreaterThanOrEqual(1); expect(seen).toContain(1); expect(sum(s)).toBe(0);
  });
  it("gives strong countries more places abroad", () => {
    const at = (city: string, place: number) => euroFor({ league: `football:${city}` }, place);
    expect([1, 4, 5, 6, 7].map((p) => at("madrid", p))).toEqual([1, 1, 2, 2, undefined]); expect([1, 2, 3, 4].map((p) => at("brussels", p))).toEqual([1, 2, 2, undefined]); expect([2, 3, 4, 5].map((p) => at("lisbon", p))).toEqual([1, 2, 2, undefined]);
    expect(euroFor({ league: "football:madrid:2" }, 1)).toBeUndefined(); expect(euroFor({ league: "basketball:us" }, 1)).toBeUndefined(); expect(upFrom({ league: "football:madrid:2" })).toBe(3); expect(upFrom({ league: "football:madrid" })).toBe(0); expect(downFrom({ league: "football:brussels" })).toBe(2);
  });
  it("has the money of the real world: prizes do not depend on how big a club is", () => {
    const all = clubs(resolveWeek(start(), []).state), at = (league: string) => all.filter((c) => c.league === league), top = (league: string) => at(league).sort((a, b) => b.size - a.size)[0]!, M = 1_000_000_00;
    for (const L of Object.values(LEAGUES)) { expect(L.pay.from.reduce((a, x) => a + x, 0)).toBeCloseTo(1, 5); expect(L.pay.first).toBeGreaterThan(0); expect(OLD_MONEY[L.id]).toBeGreaterThan(0); }
    // In a table every place pays, and a better place never pays less. In the play-offs only who gets there.
    for (const id of ["football:london", "football:lisbon", "football:brussels:2"]) { const L = { league: id }, x = Array.from({ length: teamsIn(L) }, (_, i) => prizeFor(L, i + 1)); for (let i = 1; i < x.length; i++) expect(x[i]!).toBeLessThan(x[i - 1]!); expect(x.at(-1)!).toBeGreaterThan(0); }
    expect(prizeFor({ league: "gridiron:us" }, 1)).toBeGreaterThan(prizeFor({ league: "gridiron:us" }, 2)); expect(prizeFor({ league: "gridiron:us" }, 20)).toBe(0);
    const [big, small] = [at("football:london")[0]!, at("football:london")[1]!]; expect(big.size).not.toBe(small.size); expect(toWin(big).league).toEqual(toWin(small).league);
    // England pays its champion tens of millions, Portugal a few: there the Champions Cup is what makes a club rich.
    expect(toWin(top("football:london")).league[0]!).toBeGreaterThan(50 * M);
    const lisbon = { ...top("football:lisbon"), euro: 1 as const, season: undefined } as Club, w = toWin(lisbon); expect(w.league[0]!).toBeLessThan(5 * M); expect(w.cup).toBeLessThan(w.league[0]!); expect(w.euro!.start).toBeGreaterThan(w.league[0]! * 5); expect(w.euro!.most).toBeGreaterThan(100 * M);
    expect(toWin({ ...lisbon, euro: 2 } as Club).euro!.most).toBeLessThan(w.euro!.most * 0.4); expect(CUP_MONEY.asia[0].start).toBeLessThan(CUP_MONEY.europe[1].start);
    // Television in England, sponsors in Osaka.
    const s = resolveWeek(start(), []).state, y = (league: string) => clubYear(s, { ...clubs(s).find((c) => c.league === league)!, size: 1 }); expect(y("football:london").tv).toBeGreaterThan(y("football:london").sponsors); expect(y("football:osaka").sponsors).toBeGreaterThan(y("football:osaka").tv * 2);
  });
  it("gives the players a part of the prize money", () => {
    const run = () => { let s = own(started(), ID); const c = s.clubs![ID]!; c.euro = 1; delete c.season; for (const p of c.squad!) p.lvl = p.pot = 92; s = only(s, 52); return s.clubs![ID]!; }, c = run();
    const euro = (c.prizes ?? []).filter((x) => x.what === "euro").reduce((a, x) => a + x.sum, 0); expect(euro).toBeGreaterThan(40_000_000_00); expect(BONUS).toBeLessThan(0.5);
    // What a year brings counts it: with a cup between countries the limit for wages is higher, and so are the costs.
    const s = own(started(), ID), club = s.clubs![ID]!, plain = clubYear(s, { ...club, euro: undefined }), rich = clubYear(s, { ...club, euro: 1 }); expect(rich.cap).toBeGreaterThan(plain.cap); expect(rich.bonus - plain.bonus).toBeCloseTo(BONUS * (rich.prizes - plain.prizes), 0);
  });
  it("brings a club of an older version to the new money: as strong, wages as heavy, and time to get under the limit", () => {
    const s = own(started(), ID), old = structuredClone(s) as GameState & { schemaVersion: number }, c = old.clubs![ID]!, x = (LEAGUES[c.league]!.money * c.size ** (LEAGUES[c.league]!.pay.gap - 1)) / OLD_MONEY[c.league]!;
    // The wages of before the change, and a team that costs far too much.
    for (const p of c.squad!) p.wage = Math.round((p.wage * 1.6) / x); c.base = Math.round(c.base! / x); c.free = 0; old.schemaVersion = 48;
    const up = migrateState(old), n = up.clubs![ID]!; expect(strength(up, n)).toBeCloseTo(strength(s, s.clubs![ID]!), 5); expect(n.base! / s.clubs![ID]!.base!).toBeCloseTo(1, 2);
    expect(wagesYear(n) / wagesYear(s.clubs![ID]!)).toBeCloseTo(1.6, 1); expect(wageRoom(up, n).now).toBeGreaterThan(wageRoom(up, n).cap); expect(n.free!).toBeGreaterThan(up.week + 20); expect(up.news.at(-1)!.text).toContain("real world"); expect(sum(up)).toBe(0);
  });
  it("saves wages without ruining the team: a little a month", () => {
    let s = chair(own(started(), ID), "winner"); s = act(s, { type: "setClub", clubId: ID, runs: true, purse: true, budget: "big" }).state; const c = () => s.clubs![ID]!; expect(chairRuns(c())).toBe(true);
    const w = wageRoom(s, c()), k = (w.cap * 1.3) / w.now; for (const p of c().squad!) p.wage = Math.round(p.wage * k); c().free = 0;
    const first = strength(s, c()); let last = first;
    for (let m = 0; m < 8; m++) { s = only(s, 4); const now = strength(s, c()); expect(last - now).toBeLessThan(2.5); last = now; }
    expect(wageRoom(s, c()).now / wageRoom(s, c()).cap).toBeLessThan(1.06); expect(last).toBeGreaterThan(first - 4);
  });
  it("has names of its own: every team once, and a kit for each", () => {
    const names = new Set<string>();
    for (const l of Object.values(LEAGUES)) { expect(l.teams.length).toBeGreaterThan(8); expect(l.n % 2).toBe(0); for (const t of l.teams) { expect(t.kit).toBeDefined(); expect(names.has(t.name)).toBe(false); names.add(t.name); } }
  });
  it("builds a bigger stadium when it is full and pays off: from what it saved, or with money of the group", () => {
    let s = chair(own(started(), ID), "winner"); const c = () => s.clubs![ID]!, e = () => s.entities[s.sportGroup!.companyId]!;
    // Loved, winning, and far too small: it is always full.
    const small = () => { Object.assign(c(), { seats: Math.round(c().seats * 0.6), fans: 0.9 }); delete c().works; };
    small();
    const p = seatsPlan(s, c());
    expect(p.gain).toBeGreaterThan(0); expect(p.worth).toBeGreaterThan(0); expect(p.years).toBeLessThan(STADIUM_YEARS); expect(wantsSeats(s, c())).toBe(true);
    expect(wantsSeats(s, { ...c(), purse: false })).toBe(false); expect(wantsSeats(s, { ...c(), chair: null })).toBe(false);
    // A club that lost money has nothing to build with, however rich the group is.
    c().history = Array.from({ length: 60 }, (_, i) => ({ week: s.week - 60 + i, sales: 1, profit: -1_000_000_00, fans: 0.9, place: 1 }));
    const seats = c().seats, poor = only(s, 5);
    expect(poor.clubs![ID]!.works).toBeUndefined();
    // What it saved in three years counts, and the money may come from another account of the group.
    const saved = structuredClone(s); saved.clubs![ID]!.history = Array.from({ length: 150 }, (_, i) => ({ week: s.week - 150 + i, sales: 1, profit: Math.round(p.cost / 100), fans: 0.9, place: 1 }));
    expect(e().ledger.cash).toBeLessThan(p.cost);
    expect(only(saved, 5).clubs![ID]!.works?.what).toBe("seats");
    // One switch: the group pays.
    const r = act(s, { type: "setSports", helps: true }); expect(r.warnings).toEqual([]); s = only(r.state, 5);
    expect(c().works?.what).toBe("seats"); expect(sum(s)).toBe(0);
    s = only(s, 25); expect(c().seats).toBeGreaterThan(seats);
    expect(act(s, { type: "setSports", helps: false }).state.sportGroup!.helps).toBeUndefined();
  });
  it("counts the prize money in what a club brings, over a whole year", () => {
    let s = chair(own(started(), ID), "winner"); const c = () => s.clubs![ID]!;
    // In the first year: what to expect.
    const y = clubYear(s, c()), hope = clubBooks(s, [c()]); expect(hope.real).toBe(false); expect(y.prizes).toBeGreaterThan(0);
    expect(hope.left / 100).toBeCloseTo(y.sales + y.prizes - y.costs - (c().chair!.salaryWeek * 52) / 100, -2);
    // After that: what really came in and went out, to the cent.
    s = only(s, 60); const k = clubBooks(s, [c()]), h = c().history.slice(-52); expect(k.real).toBe(true); expect(k.prizes).toBe(c().prizes!.filter((x) => x.week >= s.week - 52).reduce((a, x) => a + x.sum, 0)); expect(k.prizes).toBeGreaterThan(0);
    expect(k.left).toBe(h.reduce((a, x) => a + x.profit, 0)); expect(k.players + k.staff + k.stadium + k.left).toBe(k.income); expect(k.income).toBe(h.reduce((a, x) => a + x.sales, 0) + k.prizes);
    expect(clubResult(s, c())).toBe(Math.round(k.left / 52)); expect(k.players).toBeGreaterThan(k.staff);
    const r = resolveWeek(s, []); expect(r.report.group!.parts.find((p) => p.icon === "🏟️")!.usual).toBe(clubResult(r.state, r.state.clubs![ID]!));
  });
  it("gives all clubs one aim at once, and back to the chairs", () => {
    let s = chair(own(started(20_000_000_000_00), ID), "winner"); const other = clubs(s).find((c) => c.city === "madrid" && c.sport !== "football" && c.since === undefined)!.id; s = chair(own(s, other), "winner", other);
    const mine = () => myClubs(s);
    const [low, fair, big] = (["low", "fair", "big"] as const).map((b) => clubsAhead(s, b)); expect(low!.of).toBe(2); expect(low!.week).toBeGreaterThan(fair!.week); expect(fair!.week).toBeGreaterThan(big!.week); expect(low!.first).toBeLessThanOrEqual(big!.first);
    const r = act(s, { type: "setSports", budget: "low" }); expect(r.warnings).toEqual([]); s = r.state; expect(mine().map((c) => [c.budget, c.myBudget])).toEqual([["low", true], ["low", true]]); expect(clubsAhead(s, "now")).toEqual(low);
    // The chairs keep to it, and the other switch of the company stays as it was.
    s = only(act(s, { type: "setSports", helps: true }).state, 9); s = act(s, { type: "setSports", budget: "low" }).state; expect(mine().every((c) => c.budget === "low")).toBe(true); expect(s.sportGroup!.helps).toBe(true);
    s = act(s, { type: "setSports", budget: "chairs" }).state; expect(mine().every((c) => !c.myBudget)).toBe(true); expect(mine().every((c) => c.budget !== "low")).toBe(true);
    // Who runs the team without a chair is left alone.
    s = act(s, { type: "setClub", clubId: other, runs: false }).state; const b = s.clubs![other]!.budget; s = act(s, { type: "setSports", budget: "top" }).state; expect(s.clubs![ID]!.budget).toBe("top"); expect(s.clubs![other]!.budget).toBe(b);
  });
});
