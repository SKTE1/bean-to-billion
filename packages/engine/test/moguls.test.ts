import { describe, expect, it } from "vitest";
import {
  migrateState,
  ACCOUNTS, CLUB_TAX, DUEL, RIVALS_FROM, applyInstant, battleOf, challenger, chest, clubAsk, clubs, groupMoney, inboxItems, movesFor, netWorth, newGame, post, publicShares, resolveWeek, richList, rivals, sameLeague, chiefs, signingFee, theirPart,
  type Battle, type Club, type Decision, type ExecRole, type Executive, type GameState, type Mogul,
} from "../src";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const weeks = (s: GameState, n: number) => { for (let i = 0; i < n; i++) s = resolveWeek(s, []).state; return s; };
const act = (s: GameState, ...d: Decision[]) => { const r = applyInstant(s, d); expect(r.warnings).toEqual([]); return r.state; };
const chief = (role: ExecRole): Executive => ({ id: `x-${role}`, role, name: `Robin ${role}`, skill: 0.8, salaryWeek: 500_000, hiredWeek: -60, bio: "" });

/** A rich company with a club, chiefs and a price on the exchange, and one rival who does nothing by themselves. */
function rich(money = 5_000_000_000_00): GameState {
  let s = resolveWeek(newGame({ seed: 11, startCity: "madrid", playerName: "T", companyName: "Bean" }), []).state;
  post(s.entities[s.mainCompanyId]!, [["cash", money], ["equity_capital", -money]]);
  s = act(s, { type: "foundSports", name: "Test Sports" }, { type: "buyClub", clubId: "madrid-club2" });
  for (const r of ["cfo", "gc", "cmo", "chro"] as ExecRole[]) s.executives[r] = chief(r);
  s = weeks(s, 2);
  s.moguls!.next = s.moguls!.arrive = 9999;
  return s;
}
/** Everybody can buy a third of you. */
function listed(s: GameState): GameState {
  const co = s.entities[s.mainCompanyId]!, n = Math.round(co.sharesOutstanding * 0.3);
  co.shareholders[s.holdingId]! -= n; co.shareholders.public = n;
  s.ownListing = { price: Math.round(5_000_000_000_00 / co.sharesOutstanding), sentiment: 0, ticker: "BEAN", history: [], reportsAt: 5, listedWeek: 0, expectedQ: 0, lastQ: 0 } as never;
  return s;
}
const myClub = (s: GameState): Club => clubs(s).find((c) => c.since !== undefined)!;
const free = (s: GameState): Club => clubs(s).find((c) => c.since === undefined && c.city === "madrid" && !sameLeague(s, c))!;
const fight = (s: GameState, b: Partial<Battle> & Pick<Battle, "kind">): Mogul => { const m = rivals(s)[0]!; m.battle = { week: s.week, until: s.week + 4, round: 0, amount: 10_000_000_00, ...b }; m.purse = m.worth; return m; };
const answer = (s: GameState, pick: number) => act(s, { type: "answerRival", rivalId: rivals(s)[0]!.id, pick });

describe("your rivals", () => {
  it("only come for someone with something to take, and first look around for a few weeks", () => {
    let s = resolveWeek(newGame({ seed: 11, startCity: "madrid", playerName: "T", companyName: "Bean" }), []).state;
    expect(netWorth(s)).toBeLessThan(RIVALS_FROM[0]!); expect(s.moguls).toBeUndefined();
    post(s.entities[s.mainCompanyId]!, [["cash", 60_000_000_00], ["equity_capital", -60_000_000_00]]);
    s = weeks(s, 3);
    expect(rivals(s).length).toBe(1); expect(challenger(s)).toBeUndefined();
    expect(s.news.some((n) => n.text.includes(rivals(s)[0]!.name))).toBe(true);
    // Later one more, and never two questions at once.
    post(s.entities[s.mainCompanyId]!, [["cash", 3_000_000_000_00], ["equity_capital", -3_000_000_000_00]]);
    const styles = new Set<string>(); let most = 0, asked = 0;
    for (let i = 0; i < 40; i++) { s = weeks(s, 1); const busy = rivals(s).filter((m) => m.battle); most = Math.max(most, busy.length); if (busy.length) { asked++; expect(inboxItems(s).some((x) => x.link?.kind === "rivals")).toBe(true); } }
    for (const m of rivals(s)) styles.add(m.style);
    // They are on the rich list, with what they have.
    expect(richList(s).filter((p) => p.rival).map((p) => p.worth).sort()).toEqual(rivals(s).map((m) => m.worth).sort());
    expect(rivals(s).length).toBe(3); expect(styles.size).toBe(3); expect(most).toBe(1); expect(asked).toBeGreaterThan(3); expect(sum(s)).toBe(0);
  });

  it("every answer costs what it says, ends the fight, and nobody answers for you", () => {
    const base = listed(rich()), club = Object.values(base.clubs!).find((c) => c.since !== undefined)!, star = [...club.squad!].sort((a, b) => b.lvl - a.lvl)[0]!;
    const kinds: (Partial<Battle> & Pick<Battle, "kind">)[] = [
      { kind: "poach", who: "x-gc" }, { kind: "player", who: star.id, clubId: club.id }, { kind: "stake", part: 0.1 }, { kind: "war", city: "madrid" }, { kind: "story", topic: 1 }, { kind: "bet", goal: netWorth(base) },
    ];
    for (const b of kinds) for (let i = 0; i < 3; i++) {
      const s = structuredClone(base), m = fight(s, b), o = battleOf(s, m)!.options[i]!, before = groupMoney(s), t = answer(s, i), now = rivals(t)[0]!;
      expect(now.battle, `${b.kind} ${o.label}`).toBeUndefined(); expect(now.you + now.them, b.kind).toBeLessThanOrEqual(1); expect(sum(t)).toBe(0);
      if (o.cost && !/court/.test(o.label)) expect(before - groupMoney(t), `${b.kind} ${o.label}`).toBe(o.cost);
      if (!o.cost && !/Sell/.test(o.label)) expect(groupMoney(t)).toBe(before);
      expect(t.moguls!.next).toBeGreaterThan(t.week);
    }
    // No answer: the last one that costs nothing, and only when the time is up.
    const s = structuredClone(base); fight(s, { kind: "poach", who: "x-gc" });
    let t = weeks(s, 3); expect(rivals(t)[0]!.battle).toBeDefined(); expect(t.executives.gc).toBeDefined();
    t = weeks(t, 2); expect(rivals(t)[0]!.battle).toBeUndefined(); expect(t.executives.gc?.id).not.toBe("x-gc"); expect(rivals(t)[0]!.them).toBe(1);
    // The desk reminds you of the empty chair until somebody sits in it.
    const chair = (x: GameState) => inboxItems(x).some((i) => i.id === "chair:gc");
    delete t.executives.gc; expect(chair(t)).toBe(true); t.executives.gc = chief("gc"); expect(chair(t)).toBe(false);
  });

  it("bid against you: until one of you stops, and the winner gets it for that price", () => {
    const s = rich(), c = free(s), ask = clubAsk(s, c), thing = { what: "club" as const, id: c.id };
    fight(s, { kind: "auction", thing, amount: ask, price: Math.round(ask * 0.95), limit: Math.round(ask * 1.1) });
    expect(applyInstant(s, [{ type: "buyClub", clubId: c.id }]).warnings[0]).toContain("bids on this too");
    // Your bids go up until theirs stop.
    let t = s, bids = 0, last = 0;
    while (rivals(t)[0]!.battle && bids++ < 6) { last = battleOf(t, rivals(t)[0]!)!.options[0]!.cost!; t = answer(t, 0); }
    expect(t.clubs![c.id]!.since).toBe(t.week); expect(rivals(t)[0]!.you).toBe(1); expect(groupMoney(s) - groupMoney(t)).toBe(last);
    // It says that you bought it, from whom and for how much.
    expect(rivals(t)[0]!.last[0]).toMatchObject({ who: "you", got: { ...thing, name: c.name, paid: last } }); expect(rivals(t)[0]!.last[0]!.text).toMatch(/and bought .* for \$/); expect(t.clubs![c.id]!.from).toBe(rivals(t)[0]!.name); expect(battleOf(s, rivals(s)[0]!)!.options[0]!.sub).toMatch(/you buy it for \$/);
    expect(last).toBeGreaterThan(ask); expect(last).toBeLessThan(ask * 1.1 * 1.07 * (1 + CLUB_TAX) * 1.02); expect(sum(t)).toBe(0);
    // Left to them it is theirs, and dear to buy back; that counts for you too.
    let u = answer(s, 2); expect(u.clubs![c.id]!.mogul).toBe(rivals(u)[0]!.id); expect(rivals(u)[0]!.them).toBe(1); expect(clubAsk(u, u.clubs![c.id]!)).toBeGreaterThan(ask * 1.2);
    u = act(u, { type: "buyClub", clubId: c.id }); expect(u.clubs![c.id]!.mogul).toBeUndefined(); expect(rivals(u)[0]!).toMatchObject({ you: 1, them: 1, owns: [] });
    // Who pays far too much did not win anything.
    const dear = structuredClone(s); rivals(dear)[0]!.battle!.price = Math.round(ask * 1.4); expect(rivals(answer(dear, 2))[0]!).toMatchObject({ you: 1, them: 0 });
  });

  it("bid against you for your people too, and whoever pays far too much loses the point", () => {
    const N = 10_000_000_00, base = rich(), start = (price: number, limit: number) => { const s = structuredClone(base); fight(s, { kind: "poach", who: "x-gc", amount: N, price: N * price, limit: N * limit }); return s; };
    const ask = (s: GameState) => battleOf(s, rivals(s)[0]!)!.options;
    // One bid is enough: the person stays, and only what you bid is paid.
    let s = start(0.9, 1), t = answer(s, 0); expect(rivals(t)[0]!).toMatchObject({ you: 1, them: 0 }); expect(t.executives.gc?.id).toBe("x-gc"); expect(groupMoney(s) - groupMoney(t)).toBe(ask(s)[0]!.cost); expect(ask(s)[0]!.warn).toBeUndefined(); expect(t.moguls!.loyal["x-gc"]).toBe(t.week + 104);
    // They go higher: nothing is paid yet, and it is your turn again.
    s = start(0.9, 1.6); t = answer(s, 0); expect(groupMoney(t)).toBe(groupMoney(s)); expect(rivals(t)[0]!.battle).toMatchObject({ round: 1, kind: "poach" }); expect(rivals(t)[0]!.battle!.price!).toBeGreaterThan(N * 0.99); expect(battleOf(t, rivals(t)[0]!)!.title).toContain("offers");
    // Above the line it says so before you do it: you keep them, and lose the point.
    s = start(1.25, 1.3); expect(ask(s)[0]!.warn).toContain("the point goes to"); t = answer(s, 0); expect(rivals(t)[0]!).toMatchObject({ you: 0, them: 1 }); expect(t.executives.gc?.id).toBe("x-gc"); expect(rivals(t)[0]!.last[0]!.text).toContain("far too much");
    // And the same for them: they have the person, you have the point.
    s = start(1.35, 1.6); t = answer(s, 2); expect(rivals(t)[0]!).toMatchObject({ you: 1, them: 0 }); expect(t.executives.gc?.id).not.toBe("x-gc"); expect(sum(t)).toBe(0);
    s = start(1.2, 1.6); expect(rivals(answer(s, 2))[0]!).toMatchObject({ you: 0, them: 1 });
    // Something you both want to buy works the same way.
    s = rich(); const c = free(s), worth = clubAsk(s, c); fight(s, { kind: "auction", thing: { what: "club", id: c.id }, amount: worth, price: Math.round(worth * 1.28), limit: Math.round(worth * 1.3) });
    expect(ask(s)[0]!.warn).toContain("the point goes to"); t = answer(s, 0); expect(t.clubs![c.id]!.since).toBe(t.week); expect(rivals(t)[0]!).toMatchObject({ you: 0, them: 1 }); expect(rivals(t)[0]!.last[0]!.got).toBeDefined();
    // A question from before there was a bidding becomes one, for less.
    s = structuredClone(base); fight(s, { kind: "poach", who: "x-gc", amount: N }); const old = migrateState(structuredClone(s)), b = rivals(old)[0]!.battle!; expect(b.amount).toBe(N * 0.65); expect(b.price!).toBeLessThan(b.amount!); expect(b.limit!).toBeGreaterThan(b.price!);
  });

  it("with shares of yours they judge every quarter, and you can buy them back", () => {
    const s = listed(rich()), all = (x: GameState) => Object.values(x.entities[x.mainCompanyId]!.shareholders).reduce((a, b) => a + (b ?? 0), 0);
    fight(s, { kind: "stake", part: 0.1 });
    const t = answer(s, 2), m = rivals(t)[0]!, co = t.entities[t.mainCompanyId]!;
    expect(theirPart(t, m)).toBeCloseTo(0.1, 2); expect(all(t)).toBe(co.sharesOutstanding); expect(publicShares(t)).toBe(publicShares(s) - co.shareholders[m.id]!); expect(m.judged).toBeDefined();
    const back = act(t, { type: "rivalMove", rivalId: m.id, move: "buyout" }), co2 = back.entities[back.mainCompanyId]!;
    expect(theirPart(back, rivals(back)[0]!)).toBe(0); expect(all(back)).toBe(co2.sharesOutstanding); expect(sum(back)).toBe(0); expect(back.ownListing).toBeDefined();
    // Every share on the exchange bought back: with a rival in it, the company is still listed.
    const none = act(t, { type: "buyBackOwn", shares: publicShares(t) }); expect(publicShares(none)).toBe(0); expect(none.ownListing).toBeDefined();
    const u = weeks(t, 60), told = u.moguls!.list[0]!; expect(told.last.some((l) => l.text.includes("quarter"))).toBe(true); expect(theirPart(u, told)).toBe(0); expect(all(u)).toBe(u.entities[u.mainCompanyId]!.sharesOutstanding); expect(sum(u)).toBe(0);
  });

  it("bids for a chief in step with what they run, not with what you own", () => {
    const s = rich(), M = 1_000_000_00, chair = { id: "ch", style: "winner", name: "Alex Chair", skill: 0.8, salaryWeek: 30_000_00, since: 0 }; myClub(s).chair = chair as never;
    const of = (t: GameState, id: string) => chiefs(t).find((c) => c.id === id)!, worth = netWorth(s);
    const cfo = signingFee(s, of(s, "x-cfo")), small = signingFee(s, of(s, "ch")); expect(cfo).toBeGreaterThan(5 * M); expect(cfo).toBeLessThan(worth * 0.0025); expect(small).toBeLessThan(cfo * 0.35);
    // Forty times as rich: a chief costs a few times as much, not forty times, and the chair of the same small club nothing more.
    const big = structuredClone(s); post(big.entities[big.mainCompanyId]!, [["cash", worth * 39], ["equity_capital", -worth * 39]]);
    expect(signingFee(big, of(big, "x-cfo"))).toBeLessThan(cfo * 7); expect(signingFee(big, of(big, "x-cfo"))).toBeLessThan(150 * M); expect(signingFee(big, of(big, "ch"))).toBeLessThan(small * 1.5);
    // A bid from before is brought back to what is fair.
    const old = structuredClone(big); fight(old, { kind: "poach", who: "ch", amount: 600 * M, price: 540 * M, limit: 900 * M }); const b = rivals(migrateState(old))[0]!.battle!;
    expect(b.amount!).toBeLessThan(20 * M); expect(b.price!).toBeLessThan(b.amount!); expect(b.limit!).toBeGreaterThan(b.amount!);
  });

  it("five wins: you choose a prize and they go; five for them: it starts again, and it hurts", () => {
    const s = rich(); fight(s, { kind: "player", who: "nobody" }); delete rivals(s)[0]!.battle;
    const m = rivals(s)[0]!; m.you = DUEL - 1; fight(s, { kind: "war", city: "madrid" });
    let t = answer(s, 0); expect(rivals(t)[0]!.battle?.kind).toBe("prize");
    const before = groupMoney(t), won = act(t, { type: "answerRival", rivalId: m.id, pick: 0 });
    expect(rivals(won).length).toBe(0); expect(groupMoney(won)).toBeGreaterThan(before); expect(won.moguls!.beaten[0]!.name).toBe(m.name); expect(sum(won)).toBe(0);
    // Somebody new, but not at once.
    won.moguls!.arrive = Math.min(won.moguls!.arrive, won.week + 30);
    t = weeks(won, 5); expect(rivals(t).length).toBe(0);
    const l = listed(structuredClone(s)); Object.assign(rivals(l)[0]!, { you: 2, them: DUEL - 1 }); l.moguls!.list[0]!.battle = { kind: "war", city: "madrid", week: l.week, until: l.week + 4, round: 0, amount: 10_000_000_00 };
    const price = l.ownListing!.price, lost = answer(l, 2);
    expect(rivals(lost)[0]!).toMatchObject({ you: 0, them: 0 }); expect(lost.ownListing!.price).toBeLessThan(price); expect(rivals(lost)[0]!.truce).toBeGreaterThan(lost.week + 20);
  });

  it("you can strike first: with a chance, one move at a time, and not twice the same trick", () => {
    const s = rich(), m = rivals(s)[0]!, full = movesFor(s, m).find((o) => o.id === "strike")!; m.purse = 0;
    expect(chest(m)).toBe(0); const strike = movesFor(s, m).find((o) => o.id === "strike")!;
    expect(strike.chance!).toBeGreaterThan(full.chance!); expect(strike.chance!).toBeLessThanOrEqual(0.75);
    let t = act(s, { type: "rivalMove", rivalId: m.id, move: "strike" }); const now = rivals(t)[0]!;
    expect(now.you + now.them).toBe(1); expect(groupMoney(s) - groupMoney(t)).toBe(strike.cost);
    expect(movesFor(t, now).filter((o) => o.id !== "peace").every((o) => o.off)).toBe(true);
    t = weeks(t, 10); const later = movesFor(t, rivals(t)[0]!); expect(later.find((o) => o.id === "strike")!.off).toContain("expect"); expect(later.find((o) => o.id === "hunt")!.off).toBeUndefined();
    // Peace: nothing happens until it ends.
    const p = structuredClone(t); rivals(p)[0]!.style = "cold"; p.moguls!.next = p.week; let q = act(p, { type: "rivalMove", rivalId: m.id, move: "peace" });
    for (let i = 0; i < 20; i++) { q = weeks(q, 1); expect(challenger(q)).toBeUndefined(); }
  });

  it("never brings you below zero, and leaves you alone when the money is gone", () => {
    const s = rich(), m = rivals(s)[0]!;
    m.bet = { goal: netWorth(s) * 100, until: s.week + 1, stake: 900_000_000_000_00 };
    const t = weeks(s, 2); expect(groupMoney(t)).toBeGreaterThan(0); expect(rivals(t)[0]!.them).toBe(1); expect(sum(t)).toBe(0);
  });
});
