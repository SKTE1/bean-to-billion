import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, LISTED_SEATS, applyInstant, listedSeats, listedStakes, marketCap, netWorthParts, openMeeting, post, resolveWeek, tally, yourStake,
  type GameState, type ListedCo,
} from "../src";
import { play } from "./helpers";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const fund = (s: GameState, dollars: number) => post(s.entities[s.mainCompanyId]!, [["cash", dollars * 100], ["equity_capital", -dollars * 100]]);
const smallest = (s: GameState): ListedCo => Object.values(s.exchange!.companies).sort((a, b) => marketCap(a) - marketCap(b))[0]!;

describe("stock exchange", () => {
  it("has about 30 companies with a year of prices", () => {
    const s = play(2).state;
    const list = Object.values(s.exchange!.companies);
    expect(list.length).toBe(30);
    for (const c of list) {
      expect(c.history.length).toBeGreaterThanOrEqual(52);
      expect(c.price).toBeGreaterThan(0);
      expect(marketCap(c)).toBeGreaterThan(1e10);
    }
  });

  it("buying and selling books through the wallet and keeps the ledger balanced", () => {
    let s = structuredClone(play(2).state) as GameState;
    const c = smallest(s);
    expect(applyInstant(s, [{ type: "tradeShares", companyId: c.id, trade: { side: "buy", amount: 100_000_00 } }]).warnings[0]).toMatch(/in cash/);
    fund(s, 1_000_000);
    const before = s.entities[s.mainCompanyId]!.ledger.cash;
    s = applyInstant(s, [{ type: "tradeShares", companyId: c.id, trade: { side: "buy", amount: 500_000_00 } }]).state;
    const after = s.entities[s.mainCompanyId]!.ledger.cash;
    expect(before - after).toBeGreaterThan(490_000_00);
    expect(before - after).toBeLessThanOrEqual(500_000_00);
    expect(listedStakes(s)[0]!.shares).toBeGreaterThan(0);
    expect(netWorthParts(s).some((p) => p.kind === "shares")).toBe(true);
    const shares = listedStakes(s)[0]!.shares;
    s = applyInstant(s, [{ type: "tradeShares", companyId: c.id, trade: { side: "sell", shares } }]).state;
    expect(listedStakes(s).length).toBe(0);
    expect(s.entities[s.mainCompanyId]!.ledger.investments).toBe(0);
    expect(sum(s)).toBe(0);
  });

  it("no more than 15% without a seat; the seat comes at the next meeting, then control is possible", () => {
    let s = structuredClone(play(2).state) as GameState;
    const c = smallest(s);
    fund(s, 50_000_000_000);
    s = applyInstant(s, [{ type: "tradeShares", companyId: c.id, trade: { side: "buy", amount: marketCap(c) } }]).state;
    let lc = s.exchange!.companies[c.id]!;
    expect(yourStake(s, lc)).toBeLessThanOrEqual(0.15 + 1e-9);
    expect(yourStake(s, lc)).toBeGreaterThan(0.14);
    expect(listedSeats(s, lc)).toBe(0);
    expect(applyInstant(s, [{ type: "tradeShares", companyId: c.id, trade: { side: "buy", amount: 1_000_00 } }]).warnings[0]).toMatch(/seat/);
    openMeeting(s, lc.board);
    expect(listedSeats(s, lc)).toBe(1);
    s = applyInstant(s, [{ type: "tradeShares", companyId: c.id, trade: { side: "buy", amount: marketCap(lc) * 2 } }]).state;
    lc = s.exchange!.companies[c.id]!;
    expect(yourStake(s, lc)).toBeGreaterThan(0.5);
    expect(listedSeats(s, lc)).toBeGreaterThanOrEqual(4);
    const d = lc.board.meeting!.decisions[0]!;
    const other = (d.pick + 1) % d.options.length;
    expect(tally(s, c.id, d, other).passed).toBe(true);
    expect(LISTED_SEATS).toBe(7);
    expect(sum(s)).toBe(0);
  });

  it("a year of trading: prices move, results and dividends arrive, the ledger holds", () => {
    let s = structuredClone(play(2).state) as GameState;
    fund(s, 5_000_000);
    const ids = Object.keys(s.exchange!.companies).slice(0, 5);
    s = applyInstant(s, ids.map((id) => ({ type: "tradeShares" as const, companyId: id, trade: { side: "buy" as const, amount: 500_000_00 } }))).state;
    const start = Object.fromEntries(ids.map((id) => [id, s.exchange!.companies[id]!.price]));
    let papers = 0;
    for (let w = 0; w < 52; w++) {
      const r = resolveWeek(s, []);
      s = r.state;
      papers += r.report.news.filter((n) => n.story?.section === "markets").length;
    }
    expect(ids.some((id) => s.exchange!.companies[id]!.price !== start[id])).toBe(true);
    expect(ids.reduce((a, id) => a + s.exchange!.companies[id]!.yourDividends, 0)).toBeGreaterThan(0);
    expect(papers).toBeGreaterThan(5);
    expect(s.exchange!.index.length).toBeGreaterThan(50);
    expect(sum(s)).toBe(0);
    // No runaway prices.
    for (const c of Object.values(s.exchange!.companies)) {
      const first = c.history[0]!;
      expect(c.price / first).toBeLessThan(5);
      expect(c.price / first).toBeGreaterThan(0.15);
    }
  });
});

describe("no free money", () => {
  it("a big buy shows no paper gain, and buying then selling at once loses a little", () => {
    let s = structuredClone(play(2).state) as GameState;
    fund(s, 2_000_000_000);
    const c = smallest(s);
    const amount = Math.round(marketCap(c) * 0.12);
    s = applyInstant(s, [{ type: "tradeShares", companyId: c.id, trade: { side: "buy", amount } }]).state;
    const st = listedStakes(s)[0]!;
    expect(st.gain).toBeLessThanOrEqual(0);
    const wallet = s.entities[s.mainCompanyId]!.ledger.cash;
    s = applyInstant(s, [{ type: "tradeShares", companyId: c.id, trade: { side: "sell", shares: st.shares } }]).state;
    const back = s.entities[s.mainCompanyId]!.ledger.cash - wallet;
    expect(back).toBeLessThan(st.cost);
    expect(back).toBeGreaterThan(st.cost * 0.8);
  });
});

describe("listed boards", () => {
  it("a vote's effect reaches the paper 1–2 weeks later", () => {
    let s = structuredClone(play(2).state) as GameState;
    fund(s, 50_000_000_000);
    const c = smallest(s);
    s = applyInstant(s, [{ type: "tradeShares", companyId: c.id, trade: { side: "buy", amount: Math.round(marketCap(c) * 0.1) } }]).state;
    const lc = s.exchange!.companies[c.id]!;
    lc.board.meeting = null;
    openMeeting(s, lc.board);
    const m = lc.board.meeting!;
    s = applyInstant(s, [{ type: "boardVote", companyId: c.id, choices: m.decisions.map((d) => d.pick) }]).state;
    const weeks: number[] = [];
    for (let w = 1; w <= 3; w++) {
      const r = resolveWeek(s, []);
      s = r.state;
      if (r.report.news.some((n) => n.story?.listedId === c.id && n.story.badge === "vote")) weeks.push(w);
    }
    expect(weeks.length).toBeGreaterThan(0);
    // Report 1 is the week of the vote; the news comes 1–2 weeks after that.
    expect(weeks[0]).toBeGreaterThanOrEqual(2);
    expect(weeks[0]).toBeLessThanOrEqual(3);
    expect(new Set(lc.directors.map((d) => d.name)).size).toBe(lc.directors.length);
  });
});
