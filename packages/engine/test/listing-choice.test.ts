import { describe, expect, it } from "vitest";
import {
  LISTING_WEEKS, applyInstant, exitBonus, groupMoney, inboxItems, listingChoices, listingSells, listingWaits, listedSeats, moneyRows, netWorth, newGame, post, resolveWeek, runStartups, stakeIn, startupStakes, yourShares, yourStake,
  type GameState, type Startup,
} from "../src";

const PART = 0.4, PAID = 2_000_000_00;
/** A game with one startup of yours that is ready for the exchange. */
function ready(rule?: number): { s: GameState; id: string } {
  let s = newGame({ seed: 11, startCity: "paris", playerName: "Kim", companyName: "Bean" });
  while (!Object.keys(s.startups).length) s = resolveWeek(s, []).state;
  const me = s.entities[s.mainCompanyId]!;
  post(me, [["cash", 8_000_000_00], ["equity_capital", -8_000_000_00]]);
  post(me, [["investments", PAID], ["cash", -PAID]]);
  const st = Object.values(s.startups)[0]!, n = Math.round((st.sharesOutstanding * PART) / (1 - PART));
  st.shareholders[s.holdingId] = n;
  st.sharesOutstanding += n;
  Object.assign(st, { stage: 4, yourCost: PAID, team: 90, product: 90, market: 90, traction: 90, potential: 90, cash: 5e9, early: true, round: null });
  if (rule !== undefined) s.hub.onListing = rule;
  return { s, id: st.id };
}
/** Plays until the startup says it goes to the exchange. */
function announced(rule?: number) {
  let { s, id } = ready(rule);
  for (let i = 0; i < 260 && !s.startups[id]?.listing; i++) {
    const st = s.startups[id]!;
    Object.assign(st, { team: 90, product: 90, market: 90, traction: 90, cash: 5e9 });
    st.board.meeting = null;
    s = structuredClone(s);
    runStartups(s, () => {});
    s.week++;
  }
  expect(s.startups[id]!.listing).toBeTruthy();
  // A bell rang not long ago, so this one goes without the big moment (see shows.test.ts) and nobody calls.
  s.shows = { last: s.week, other: s.week, call: s.week + 99, seen: { bell: s.week }, calls: [], covers: [] };
  return { s, id };
}
const until = (s: GameState, id: string) => { for (let i = 0; i < LISTING_WEEKS; i++) s = resolveWeek(s, []).state; expect(s.startups[id]!.status).toBe("listed"); return s; };
const co = (s: GameState, st: Startup) => s.exchange!.companies[st.exit!.listedId!]!;

describe("a startup of yours goes to the exchange", () => {
  it("tells you in time, asks what you do, and nothing else happens to it until then", () => {
    const { s, id } = announced(), st = s.startups[id]!;
    expect(listingWaits(s, st)).toBe(true);
    expect(st.round).toBeNull();
    expect(st.board.meeting).toBeNull();
    expect(inboxItems(s).find((x) => x.id === `list:${id}`)).toMatchObject({ priority: "urgent", link: { kind: "startup", startupId: id } });
    const [all, half, none] = listingChoices(s, st);
    expect(all!.part).toBe(0);
    expect(none!.cash).toBe(0);
    expect(half!.worth).toBeCloseTo(st.listing!.value * PART * 0.5, -3);
    // Shares you keep get no bonus: that is only for what you sell.
    expect(all!.cash).toBeGreaterThan(none!.worth * 0.8);
    const chosen = applyInstant(s, [{ type: "setListing", startupId: id, sell: 0.5 }]);
    expect(chosen.warnings).toEqual([]);
    expect(listingWaits(chosen.state, chosen.state.startups[id]!)).toBe(false);
    expect(inboxItems(chosen.state).some((x) => x.id === `list:${id}`)).toBe(false);
    expect(applyInstant(s, [{ type: "setListing", startupId: id, sell: 0.3 }]).warnings.length).toBe(1);
  });

  it("sells everything when you say nothing", () => {
    const { s, id } = announced(), before = s.startups[id]!, want = listingChoices(s, before)[0]!, after = until(s, id), st = after.startups[id]!;
    expect(st.exit!.kept).toBeUndefined();
    expect(st.exit!.yours).toBe(Math.round(before.listing!.value * stakeIn(before, s.holdingId) * (1 + exitBonus(s, before))));
    expect(exitBonus(s, before)).toBeCloseTo(0.1, 5);
    const row = after.money!.weeks.flatMap((w) => moneyRows(w)).find((r) => r.text.includes("your shares were sold"))!;
    expect(Math.abs(row.amount - want.cash)).toBeLessThan(want.cash * 0.02);
    for (const c of Object.values(after.exchange!.companies)) expect(yourShares(after, c)).toBe(0);
  });

  it("keeps half: half the money, and the other half as shares with your seat and what you paid", () => {
    const { s, id } = announced(), k = stakeIn(s.startups[id]!, s.holdingId), chosen = applyInstant(s, [{ type: "setListing", startupId: id, sell: 0.5 }]).state, want = listingChoices(s, s.startups[id]!)[1]!, after = until(chosen, id), st = after.startups[id]!, c = co(after, st);
    expect(st.exit!.kept).toBeCloseTo(k / 2, 5);
    expect(yourStake(after, c)).toBeCloseTo(k / 2, 3);
    expect(Object.values(c.holders).reduce((a, x) => a + x, 0)).toBe(c.shares);
    expect(c.yourCost + st.yourCost).toBe(PAID);
    expect(c.seated).toBe(true);
    expect(listedSeats(after, c)).toBeGreaterThan(0);
    // What you paid stays in the books until you sell the shares.
    expect(after.entities[after.mainCompanyId]!.ledger.investments).toBe(c.yourCost);
    const row = after.money!.weeks.flatMap((w) => moneyRows(w)).find((r) => r.text.includes("you sold half your shares"))!;
    expect(Math.abs(row.amount - want.cash)).toBeLessThan(want.cash * 0.02);
    // Those shares can be sold like any other.
    const had = groupMoney(after), sold = applyInstant(after, [{ type: "tradeShares", companyId: c.id, trade: { side: "sell", shares: yourShares(after, c) } }]);
    expect(sold.warnings).toEqual([]);
    expect(groupMoney(sold.state)).toBeGreaterThan(had);
    expect(sold.state.entities[after.mainCompanyId]!.ledger.investments).toBe(0);
  });

  it("keeps all: no money moves and you are not poorer", () => {
    const { s, id } = announced(), chosen = applyInstant(s, [{ type: "setListing", startupId: id, sell: 0 }]).state, worth = netWorth(chosen), after = until(chosen, id), st = after.startups[id]!, c = co(after, st);
    expect(st.exit!.yours).toBe(0);
    expect(c.yourCost).toBe(PAID);
    expect(after.money!.weeks.flatMap((w) => moneyRows(w)).some((r) => r.text.includes("went to the exchange"))).toBe(false);
    expect(netWorth(after)).toBeGreaterThan(worth * 0.7);
    expect(startupStakes(after).some((x) => x.st.id === id)).toBe(true);
    // One company, not two: the exchange does not list it again a week later.
    const later = resolveWeek(after, []).state;
    expect(Object.values(later.exchange!.companies).filter((x) => x.name === st.name).length).toBe(1);
  });

  it("does the same every time when you say so, and asks again when you take that back", () => {
    const { s, id } = announced(), on = applyInstant(s, [{ type: "setListing", startupId: id, sell: 0, always: true }]).state;
    expect(on.hub.onListing).toBe(0);
    expect(applyInstant(on, [{ type: "setListing", startupId: id, sell: 0, always: false }]).state.hub.onListing).toBeUndefined();
    const next = announced(0.5);
    expect(listingWaits(next.s, next.s.startups[next.id]!)).toBe(false);
    expect(listingSells(next.s, next.s.startups[next.id]!)).toBe(0.5);
    expect(until(next.s, next.id).startups[next.id]!.exit!.kept).toBeCloseTo(PART / 2, 1);
  });
});
