import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, CITIES, CLUB_TAX, SPORTS, SPORTS_MIN_VALUE, applyInstant, backWeeks, budgetAhead, buildCost, chairChoices, clubAsk, clubFame, clubWorth, clubYear, clubs, groupMoney, leagueOf, leagueTable, mayReturn, myClubs, nextSeats, newGame, pointsNow, post, resolveWeek, sameLeague, seasonWeek, sportsValue, starValue, starsForSale, strength,
  valuation, type CityId, type Decision, type GameState,
} from "../src/index";

const start = () => newGame({ seed: 11, startCity: "madrid", playerName: "T", companyName: "Bean" });
const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const act = (s: GameState, ...d: Decision[]) => applyInstant(s, d);
/** A company with money, and a sports company. */
function started(money = 2_000_000_000_00): GameState {
  const s = resolveWeek(start(), []).state;
  post(s.entities[s.mainCompanyId]!, [["cash", money], ["equity_capital", -money]]);
  const r = act(s, { type: "foundSports", name: "Test Sports" }); expect(r.warnings).toEqual([]);
  return r.state;
}
const own = (s: GameState, id: string) => { const r = act(s, { type: "buyClub", clubId: id }); expect(r.warnings).toEqual([]); return r.state; };
const weeks = (s: GameState, n: number) => { for (let i = 0; i < n; i++) s = resolveWeek(s, []).state; return s; };

describe("sports clubs", () => {
  it("has three clubs in every city, in sports people love there", () => {
    const s = resolveWeek(start(), []).state;
    for (const city of Object.keys(CITIES) as CityId[]) expect(clubs(s).filter((c) => c.city === city).length).toBe(3);
    for (const city of ["lisbon", "madrid", "brussels", "paris", "london"]) expect(clubs(s).filter((c) => c.city === city && c.sport === "football").length).toBe(2);
    for (const city of ["new_york", "los_angeles"]) expect(clubs(s).filter((c) => c.city === city).map((c) => c.sport).sort()).toEqual(["baseball", "basketball", "gridiron"]);
    for (const c of clubs(s)) { const T = leagueTable(s, c); expect(T.length).toBe(12); expect(new Set(T.map((r) => r.name)).size).toBe(12); }
    expect(valuation(s).equity).toBeLessThan(SPORTS_MIN_VALUE);
    expect(act(s, { type: "foundSports", name: "x" }).warnings.length).toBe(1);
  });
  it("is paid once, and only one club in a competition", () => {
    let s = started(); const c = s.clubs!["madrid-club1"]!, ask = clubAsk(s, c), before = groupMoney(s);
    s = own(s, c.id);
    expect(before - groupMoney(s)).toBe(ask + Math.round(ask * CLUB_TAX)); expect(sum(s)).toBe(0);
    expect(sameLeague(s, s.clubs!["madrid-club2"]!)?.id).toBe(c.id);
    expect(act(s, { type: "buyClub", clubId: "madrid-club2" }).warnings[0]).toContain("two clubs");
    expect(act(s, { type: "buyClub", clubId: "london-club1" }).warnings.length).toBe(1);
    expect(act(s, { type: "buyClub", clubId: "madrid-club3" }).warnings).toEqual([]);
    expect(sportsValue(s)).toBeGreaterThanOrEqual(clubWorth(s, s.clubs![c.id]!));
  });
  it("plays a whole season: every match counts once, and the table adds up", () => {
    let s = own(started(), "madrid-club1"), seen = 0, c = s.clubs!["madrid-club1"]!;
    for (let i = 0; i < 110; i++) {
      const w = seasonWeek(c, s.week); s = resolveWeek(s, []).state; c = s.clubs!["madrid-club1"]!;
      if (w === null || w === SPORTS.football.weeks - 1) { expect(c.season).toBeUndefined(); continue; }
      const x = c.season!; seen++;
      expect(x.played).toBe(w + 1); expect(x.won + x.drawn + x.lost).toBe(x.played); expect(leagueTable(s, c).find((r) => r.you)!.points).toBe(pointsNow(x));
      const m = x.last.at(-1)!; expect(m.week).toBe(s.week - 1); expect(leagueTable(s, c).some((r) => r.name === m.vs)).toBe(true);
    }
    expect(seen).toBeGreaterThan(70); expect(sum(s)).toBe(0); expect(c.place).toBeGreaterThanOrEqual(1); expect(c.place).toBeLessThanOrEqual(12);
  });
  it("wins more with a stronger team", () => {
    const run = (budget: "low" | "top") => { let s = own(started(), "madrid-club1"); s = act(s, { type: "setClub", clubId: "madrid-club1", budget }).state; s = weeks(s, 156); const c = s.clubs!["madrid-club1"]!; return { place: c.place, fans: c.fans, level: c.level, players: clubYear(s, c).players }; };
    const low = run("low"), top = run("top");
    expect(top.level).toBeGreaterThan(low.level + 8); expect(top.place).toBeLessThan(low.place); expect(top.fans).toBeGreaterThan(low.fans); expect(top.players).toBeGreaterThan(low.players * 1.6);
  });
  it("buys and sells stars, and builds", () => {
    let s = own(started(), "madrid-club1"); const id = "madrid-club1", x = starsForSale(s, s.clubs![id]!)[1]!, before = strength(s, s.clubs![id]!), m = groupMoney(s);
    s = act(s, { type: "buyStar", clubId: id, starId: x.id }).state;
    expect(m - groupMoney(s)).toBe(x.price); expect(strength(s, s.clubs![id]!)).toBeCloseTo(before + x.plus);
    expect(starsForSale(s, s.clubs![id]!).some((y) => y.id === x.id)).toBe(false);
    const back = starValue(s.clubs![id]!, x), n = groupMoney(s); s = act(s, { type: "sellStar", clubId: id, starId: x.id }).state;
    expect(groupMoney(s) - n).toBe(back); expect(back).toBeLessThanOrEqual(x.price); expect(starsForSale(s, s.clubs![id]!).some((y) => y.id === x.id)).toBe(false);
    const seats = nextSeats(s.clubs![id]!), cost = buildCost(s.clubs![id]!, "seats"), k = groupMoney(s); s = act(s, { type: "buildClub", clubId: id, what: "seats" }).state; expect(k - groupMoney(s)).toBe(cost);
    s = weeks(s, 24); expect(s.clubs![id]!.seats).toBe(seats); expect(sum(s)).toBe(0);
  });
  it("lets the chair spend only what the club earned, and nothing when you say so", () => {
    for (const style of ["winner", "builder", "saver"] as const) {
      let s = own(started(), "madrid-club1"); const id = "madrid-club1", b = chairChoices(s, s.clubs![id]!).find((x) => x.style === style)!;
      s = act(s, { type: "hireChair", clubId: id, bossId: b.id }).state; expect(s.clubs![id]!.chair!.style).toBe(style);
      const paid = s.clubs![id]!.paid!; s = weeks(s, 104); const c = s.clubs![id]!, earned = c.history.reduce((a, h) => a + h.profit, 0);
      expect(earned).toBeGreaterThan(0); expect(c.paid! - paid).toBeLessThan(earned * 1.6); expect(sum(s)).toBe(0);
      s = act(s, { type: "setClub", clubId: id, purse: false }).state; const before = s.clubs![id]!.paid!, stars = s.clubs![id]!.stars.length; s = weeks(s, 26); expect(s.clubs![id]!.paid).toBeLessThanOrEqual(before); expect(s.clubs![id]!.stars.length).toBeLessThanOrEqual(stars);
    }
  });
  it("never sells a star you signed yourself, and one who left can come back for the same money", () => {
    const id = "madrid-club1", chair = (s: GameState, style: string) => { let i = 0; while (!chairChoices(s, s.clubs![id]!).some((x) => x.style === style) && i++ < 6) s = resolveWeek(s, []).state; return act(s, { type: "hireChair", clubId: id, bossId: chairChoices(s, s.clubs![id]!).find((x) => x.style === style)!.id }).state; };
    let s = own(started(), id); const [a, b] = starsForSale(s, s.clubs![id]!); s = act(s, { type: "buyStar", clubId: id, starId: a!.id }, { type: "buyStar", clubId: id, starId: b!.id }).state;
    // A new chair, in the same week and the months after, also when the star is at the age to sell.
    s = chair(act(chair(s, "saver"), { type: "fireChair", clubId: id }).state, "saver"); s.clubs![id]!.stars.forEach((x) => { x.age = 28; }); let t = weeks(s, 12); expect(t.clubs![id]!.stars.map((x) => x.id)).toEqual(expect.arrayContaining([a!.id, b!.id]));
    // One the chair signed may go, and what you spend yourself does not count for the chair.
    const c = structuredClone(s); c.clubs![id]!.stars[0]!.byChair = true; expect(weeks(c, 5).clubs![id]!.stars.some((x) => x.id === a!.id)).toBe(false); expect(s.clubs![id]!.spent!.every((x) => x.mine)).toBe(true);
    // Sold by mistake: back for what you got, for eight weeks.
    const m = groupMoney(s); t = act(s, { type: "sellStar", clubId: id, starId: b!.id }).state; expect(mayReturn(t, t.clubs![id]!).map((g) => g.star.id)).toEqual([b!.id]); const r = act(t, { type: "returnStar", clubId: id, starId: b!.id }); expect(r.warnings).toEqual([]); expect(groupMoney(r.state)).toBe(m); expect(sum(r.state)).toBe(0); expect(strength(r.state, r.state.clubs![id]!)).toBeCloseTo(strength(s, s.clubs![id]!)); expect(mayReturn(r.state, r.state.clubs![id]!)).toEqual([]);
    const late = weeks(t, 8); expect(mayReturn(late, late.clubs![id]!)).toEqual([]); expect(act(late, { type: "returnStar", clubId: id, starId: b!.id }).warnings.length).toBe(1);
    // A game from before: found in what the club bought and sold.
    let o = own(started(), id); const y = starsForSale(o, o.clubs![id]!)[0]!; o = act(o, { type: "buyStar", clubId: id, starId: y.id }).state; o = act(o, { type: "sellStar", clubId: id, starId: y.id }).state; delete o.clubs![id]!.gone; o.clubs![id]!.spent!.forEach((x) => delete x.mine); const g = mayReturn(o, o.clubs![id]!); expect(g.map((x) => x.star.name)).toEqual([y.name]); expect(backWeeks(o, o.clubs![id]!, g[0]!)).toBe(40);
  });
  it("lets you set the players' budget and the tickets yourself, also with a chair", () => {
    let s = own(started(), "madrid-club1"); const id = "madrid-club1", c = () => s.clubs![id]!; s = act(s, { type: "hireChair", clubId: id, bossId: chairChoices(s, c())[0]!.id }).state;
    s = weeks(s, 5); const theirs = c().budget; s = act(s, { type: "setClub", clubId: id, budget: "top", tickets: "low" }).state; s = weeks(s, 9); expect(c().budget).toBe("top"); expect(c().tickets).toBe("low");
    s = act(s, { type: "setClub", clubId: id, chairSets: "budget" }).state; expect(c().budget).toBe(theirs); expect(weeks(s, 5).clubs![id]!.tickets).toBe("low");
    // More money is a stronger team and a better place, but less profit.
    const [low, fair, big, top] = (["low", "fair", "big", "top"] as const).map((b) => budgetAhead(s, c(), b)); for (const [x, y] of [[low, fair], [fair, big], [big, top]] as const) { expect(y!.strength).toBeGreaterThan(x!.strength); expect(y!.place).toBeLessThanOrEqual(x!.place); expect(y!.week).toBeLessThan(x!.week); }
  });
  it("makes the city know you better, most with your name on the shirts, and can be sold", () => {
    let s = own(started(), "madrid-club1"); const f = clubFame(s, "madrid"); expect(f).toBeGreaterThan(0); expect(clubFame(s, "paris")).toBe(0);
    const y = clubYear(s, s.clubs!["madrid-club1"]!).sponsors; s = act(s, { type: "setClub", clubId: "madrid-club1", ownShirt: true }).state;
    expect(clubFame(s, "madrid")).toBeGreaterThan(f * 2); expect(clubYear(s, s.clubs!["madrid-club1"]!).sponsors).toBeLessThan(y);
    const m = groupMoney(s), worth = clubWorth(s, s.clubs!["madrid-club1"]!), r = act(s, { type: "sellClub", clubId: "madrid-club1" });
    expect(r.warnings).toEqual([]); expect(myClubs(r.state)).toEqual([]); expect(groupMoney(r.state) - m).toBeLessThanOrEqual(worth); expect(sum(r.state)).toBe(0); expect(leagueOf(r.state.clubs!["madrid-club1"]!).name).toBe("Liga Meseta");
  });
});
