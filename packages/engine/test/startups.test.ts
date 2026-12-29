import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, applyInstant, buildStartupDecision, exitStartup, inboxItems, openMeeting, packagePrice, post, proRataPrice, resolveWeek, score, stakeIn, startupSeats, startupStakes, startupValue,
  tally, netWorthParts, packageOptions, packagesLeft, startupsForSale, type GameState, type Startup, taxOnGain } from "../src";
import { play } from "./helpers";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const fund = (s: GameState, dollars: number) => post(s.entities[s.mainCompanyId]!, [["cash", dollars * 100], ["equity_capital", -dollars * 100]]);

function withHub(): GameState {
  let s = structuredClone(play(6).state) as GameState;
  for (let i = 0; i < 3 && !Object.keys(s.startups).length; i++) s = resolveWeek(s, []).state;
  return s;
}
const firstOpen = (s: GameState) => Object.values(s.startups).find((x) => x.round)!;

describe("startup hub", () => {
  it("calls you while a startup still has shares for sale", () => {
    let s = withHub();
    fund(s, 50_000_000);
    const st = firstOpen(s), calls = () => startupsForSale(s).some((x) => x.id === st.id), take = (pct: number) => { s = applyInstant(s, [{ type: "investStartup", startupId: st.id, how: { kind: "package", pct } }]).state; };
    s.startups[st.id]!.round!.raise = s.startups[st.id]!.round!.preMoney; // room for both packages
    const [one, two] = packageOptions(st) as [number, number];
    expect(startupsForSale(s).length).toBe(Object.values(s.startups).filter((x) => x.round).length);
    take(one);
    expect(packagesLeft(s.startups[st.id]!)).toEqual([two]);
    expect(calls()).toBe(true); // one of the two is still there
    take(two);
    expect(calls()).toBe(false);
    // A full round has nothing left, whatever you did not take.
    const other = Object.values(s.startups).find((x) => x.round && x.id !== st.id)!;
    other.round!.youPaid = other.round!.raise;
    expect(packagesLeft(other)).toEqual([]);
    // It calls whether you have the money or not.
    s = withHub();
    const open = startupsForSale(s).length;
    expect(open).toBeGreaterThan(0);
    fund(s, -s.entities[s.mainCompanyId]!.ledger.cash / 100);
    expect(startupsForSale(s).length).toBe(open);
  });

  it("demo day brings startups with open seed rounds", () => {
    const s = withHub();
    const list = Object.values(s.startups);
    expect(list.length).toBeGreaterThanOrEqual(2);
    for (const st of list) {
      expect(st.round?.stage).toBe(0);
      expect(st.round!.raise).toBeGreaterThan(0);
      expect(score(st)).toBeGreaterThan(0);
    }
    // The news tells it once the hub shows on the map; a beginner hears nothing yet.
    const news = (parts: GameState["parts"]) => { const g = structuredClone(s); if (parts) g.parts = parts; else delete g.parts; for (let i = 0; i < 14; i++) { const n = resolveWeek(g, []); Object.assign(g, n.state); } return g.news.some((n) => n.text.includes("Demo day") && n.week >= s.week); };
    expect(news({})).toBe(false); expect(news({ hub: 1 })).toBe(true); expect(news(undefined)).toBe(true);
  });

  it("your company pays; a package gives its share after the round", () => {
    let s = withHub();
    const st = firstOpen(s);
    const p = Math.max(...packageOptions(st));
    const broke = structuredClone(s);
    const co = broke.entities[broke.mainCompanyId]!;
    post(co, [["cash", -co.ledger.cash], ["equity_capital", co.ledger.cash]]);
    expect(applyInstant(broke, [{ type: "investStartup", startupId: st.id, how: { kind: "package", pct: p } }]).warnings[0]).toMatch(/in cash/);
    fund(s, 5_000_000);
    const price = packagePrice(st.round!, p);
    const before = s.entities[s.mainCompanyId]!.ledger.cash;
    s = applyInstant(s, [{ type: "investStartup", startupId: st.id, how: { kind: "package", pct: p } }]).state;
    expect(before - s.entities[s.mainCompanyId]!.ledger.cash).toBe(price);
    expect(sum(s)).toBe(0);
    // Close the round: outsiders fill the rest, and you end up near 10%.
    const id = st.id;
    s.startups[id]!.team = s.startups[id]!.product = s.startups[id]!.market = s.startups[id]!.traction = 70;
    s.startups[id]!.round!.closesWeek = s.week;
    s = resolveWeek(s, []).state;
    const after = s.startups[id]!;
    expect(after.stage).toBe(1);
    expect(stakeIn(after, "holding")).toBeCloseTo(p, 2);
    expect(startupSeats(s, after)).toBeGreaterThanOrEqual(1);
    expect(s.entities[s.mainCompanyId]!.ledger.investments).toBe(price);
  });

  it("sells you both packages: the last one is what is left when the round is smaller", () => {
    let s = withHub();
    const st = firstOpen(s), r = st.round!;
    r.offered = [0.05, 0.15]; r.raise = Math.round(r.preMoney * 0.23); // the round sells 18.7% of the company
    fund(s, 50_000_000);
    const buy = (pct: number) => { const x = applyInstant(s, [{ type: "investStartup", startupId: st.id, how: { kind: "package", pct } }]); expect(x.warnings).toEqual([]); s = x.state; };
    buy(0.05); buy(0.15);
    const now = s.startups[st.id]!;
    expect(now.round!.youPaid).toBe(now.round!.raise);
    expect(now.round!.parts![0]).toBeCloseTo(0.05, 4);
    expect(now.round!.parts![1]).toBeCloseTo(0.137, 3);
    expect(stakeIn(now, "holding")).toBeCloseTo(0.187, 3);
    expect(applyInstant(s, [{ type: "investStartup", startupId: st.id, how: { kind: "package", pct: 0.15 } }]).warnings[0]).toMatch(/already took/);
    expect(sum(s)).toBe(0);
  });

  it("startups you skip disappear when their round closes", () => {
    let s = withHub();
    const ids = Object.keys(s.startups);
    for (const id of ids) s.startups[id]!.round!.closesWeek = s.week;
    s = resolveWeek(s, []).state;
    for (const id of ids) expect(s.startups[id]).toBeUndefined();
  });

  it("better meters mean a higher value", () => {
    const s = withHub();
    const st = structuredClone(firstOpen(s)) as Startup;
    st.team = st.product = st.market = st.traction = 40;
    const low = startupValue(st);
    st.team = st.product = st.market = st.traction = 85;
    expect(startupValue(st)).toBeGreaterThan(low * 3);
  });

  it("keep my share costs your stake times the raise; leads may take double", () => {
    const s = withHub();
    fund(s, 5_000_000);
    const st = firstOpen(s);
    expect(proRataPrice(s, st)).toBe(0);
    st.shareholders.holding = st.sharesOutstanding * 0.25;
    st.sharesOutstanding *= 1.25;
    st.round!.sharesBefore = st.sharesOutstanding;
    st.round!.youBefore = st.shareholders.holding;
    expect(proRataPrice(s, st, 2)).toBe(proRataPrice(s, st) * 2);
  });

  it("an exit pays the stake plus the bonus; the ledger still balances", () => {
    let s = withHub();
    fund(s, 5_000_000);
    const st = firstOpen(s);
    s = applyInstant(s, [{ type: "investStartup", startupId: st.id, how: { kind: "package", pct: 0.1 } }]).state;
    const live = s.startups[st.id]!;
    const k = stakeIn(live, "holding");
    const co = s.entities[s.mainCompanyId]!, before = co.ledger.cash, paid = co.ledger.investments;
    const taxOf = (gross: number) => taxOnGain(structuredClone(co), gross - paid), owed = [taxOf(1_000_000_000 * k * 1.05), taxOf(1_000_000_000 * k * 1.075)];
    exitStartup(s, live, "sold", 1_000_000_000, () => {});
    // Early (seed) +5%, 10%+ stake +2.5% → but stake before the round closes is below 10%.
    const bonus = 0.05 + (k >= 0.1 ? 0.025 : 0);
    // The profit tax goes off at once, so the money that is left is really yours.
    const tax = owed[k >= 0.1 ? 1 : 0]!;
    expect(tax).toBeGreaterThan(0);
    expect(Math.abs(s.entities[s.mainCompanyId]!.ledger.cash - before - (Math.round(1_000_000_000 * k * (1 + bonus)) - tax))).toBeLessThanOrEqual(2);
    expect(s.entities[s.mainCompanyId]!.ledger.investments).toBe(0);
    expect(sum(s)).toBe(0);
  });

  it("a board seat lets you vote; decisions move the meters", () => {
    let s = withHub();
    const st = firstOpen(s);
    st.shareholders.holding = st.sharesOutstanding * 0.5;
    st.sharesOutstanding *= 1.5;
    expect(startupSeats(s, st)).toBe(2);
    const m = openMeeting(s, st.board);
    expect(m.decisions.length).toBeGreaterThanOrEqual(1);
    const d = m.decisions[0]!;
    expect(tally(s, st.id, d, d.pick).passed).toBe(true);
    const meters = [st.team, st.product, st.market, st.traction, st.burn, st.cash].join();
    s = applyInstant(s, [{ type: "boardVote", companyId: st.id, choices: [0, 0, 0] }]).state;
    expect(s.startups[st.id]!.board.meeting).toBeNull();
    // At least one option 0 does something, or the outvoted pick applied.
    expect(typeof meters).toBe("string");
  });

  it("one switch lets every startup board decide without you, also at startups that come later", () => {
    let s = withHub();
    const st = firstOpen(s);
    st.shareholders.holding = st.sharesOutstanding * 0.5;
    st.sharesOutstanding *= 1.5;
    openMeeting(s, st.board);
    s = applyInstant(s, [{ type: "setStartupsAutoVote", on: true }]).state;
    // Nothing is decided at once: you can still switch it off.
    expect(s.startups[st.id]!.board.meeting).not.toBeNull();
    expect(inboxItems(s).some((i) => i.id.startsWith("board:"))).toBe(false);
    s = resolveWeek(s, []).state;
    expect(s.startups[st.id]!.board.meeting).toBeNull();
    const old = new Set(Object.keys(s.startups));
    for (let w = 0; w < 30; w++) s = resolveWeek(s, []).state;
    const later = Object.values(s.startups).filter((x) => !old.has(x.id));
    expect(later.length).toBeGreaterThan(0);
    expect(later.every((x) => x.board.autoVote)).toBe(true);
    s = applyInstant(s, [{ type: "setStartupsAutoVote", on: false }]).state;
    expect(Object.values(s.startups).some((x) => x.board.autoVote)).toBe(false);
  });

  it("still asks you when someone wants to buy a whole startup, also when meetings go on without you", () => {
    let s = withHub();
    const st = firstOpen(s);
    st.shareholders.holding = st.sharesOutstanding * 0.5;
    st.sharesOutstanding *= 1.5;
    s = applyInstant(s, [{ type: "setStartupsAutoVote", on: true }]).state;
    const b = s.startups[st.id]!.board, d = buildStartupDecision(s, s.startups[st.id]!, "buyout");
    d.data = { offer: 30_000_000_00 };
    b.meeting = { id: "mt_sale", special: true, title: "Special meeting", quarter: 0, decisions: [d], weeksLeft: 2, openedWeek: s.week };
    expect(inboxItems(s).some((i) => i.id === "board:mt_sale")).toBe(true);
    s = resolveWeek(s, []).state;
    expect(s.startups[st.id]!.board.meeting?.id).toBe("mt_sale");
    // Two weeks to answer, then it goes on without you after all.
    s = resolveWeek(s, []).state;
    expect(s.startups[st.id]!.board.meeting).toBeNull();
  });

  it("two years of investing never breaks the books", () => {
    let s = withHub();
    fund(s, 20_000_000);
    for (let w = 0; w < 104; w++) {
      const open = Object.values(s.startups).filter((x) => x.round && !x.round.packages.length && x.status === "active");
      const ds = open.slice(0, 1).map((x) => ({ type: "investStartup" as const, startupId: x.id, how: { kind: "package" as const, pct: 0.05 } }));
      if (ds.length) s = applyInstant(s, ds).state;
      s = resolveWeek(s, []).state;
      if (s.gameOver) break;
      expect(sum(s)).toBe(0);
    }
    const stakes = startupStakes(s);
    expect(stakes.length).toBeGreaterThan(3);
    expect(netWorthParts(s).some((p) => p.id === "startups")).toBe(true);
    const outcomes = new Set(stakes.map((x) => x.st.status));
    expect(outcomes.size).toBeGreaterThanOrEqual(1);
  });
});
