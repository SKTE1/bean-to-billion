import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, MIN_CONTROL, SEATS, agendaOptions, groupParts, post, worthSplit, applyInstant, directorsOf, netWorth, openMeeting, tally, yourSeats, distributable, investorsLocked, resolveWeek, stakeOf, tickInvestors, valuation, type GameState,
} from "../src";
import { play } from "./helpers";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);

function chain(): GameState {
  const s = structuredClone(play(40).state) as GameState;
  const base = Object.values(s.shops)[0]!;
  for (let i = 1; i < 3; i++) s.shops[`x${i}`] = { ...structuredClone(base), id: `x${i}` };
  // Steady growth in the bank's eyes so investors and the board have numbers to look at.
  s.entities.co1!.credit!.weekly = Array.from({ length: 30 }, (_, i) => ({ week: i, revenue: 1_500_000 + i * 30_000, ebitda: 300_000, interest: 0, negCash: false, profit: 200_000 }));
  return s;
}
const offerFrom = (s: GameState, kind: "angel" | "family_office" | "vc" = "family_office") => {
  for (let w = 0; w < 200 && !s.ownership.offers.some((o) => o.kind === kind); w++) { s.week += 1; s.ownership.nextOfferWeek = 0; s.ownership.offers = []; tickInvestors(s, () => {}); }
  return s.ownership.offers.find((o) => o.kind === kind)!;
};

describe("valuation and investors", () => {
  it("values the company on EBITDA and only lets investors in from 3 cafés with history", () => {
    expect(investorsLocked(play(10).state)).toMatch(/3 cafés/);
    const s = chain();
    expect(investorsLocked(s)).toBeNull();
    const v = valuation(s);
    expect(v.multiple).toBeGreaterThan(6);
    expect(v.equity).toBeGreaterThan(0);
  });

  it("an investment brings cash, dilutes the holding but never below control", () => {
    let s = chain();
    const o = offerFrom(s);
    // A private company has no board: investors take shares, not seats.
    expect(o.boardSeat).toBe(false);
    const cash = s.entities.co1!.ledger.cash;
    s = applyInstant(s, [{ type: "acceptInvestment", offerId: o.id }]).state;
    const co = s.entities.co1!;
    expect(co.ledger.cash - cash).toBe(o.amount);
    expect(stakeOf(co, "holding")).toBeCloseTo(1 - o.stake, 2);
    expect(stakeOf(co, "holding")).toBeGreaterThanOrEqual(MIN_CONTROL);
    expect(directorsOf(s, "co1")).toHaveLength(0);
    expect(sum(s)).toBe(0);
    // Buy them back out at a premium.
    co.ledger.cash += 100_000_000; co.ledger.equity_capital -= 100_000_000;
    s = applyInstant(s, [{ type: "buyOutInvestor", investorId: s.ownership.investors[0]!.id }]).state;
    expect(s.ownership.investors).toHaveLength(0);
    expect(stakeOf(s.entities.co1!, "holding")).toBe(1);
    expect(sum(s)).toBe(0);
  });
});

const nextMeeting = (s: GameState) => {
  for (let i = 0; i < 20 && !s.boards.co1!.meeting; i++) s = resolveWeek(s, []).state;
  return s;
};

/** The board only exists once the company is listed. */
const listed = (s: GameState): GameState => { s.ownListing = { ticker: "TEST", listedWeek: s.week, price: 1000, history: [1000], sentiment: 0, expectedQ: 1, lastQ: 0, reportsAt: 5, raised: 0 }; return s; };

describe("board of your own company (once listed)", () => {
  it("meets every quarter with 1-3 decisions; you hold every seat at 100%", () => {
    let s = listed(chain());
    s.boards.co1!.nextMeetingWeek = s.week;
    s = nextMeeting(s);
    const m = s.boards.co1!.meeting!;
    expect(m.decisions.length).toBeGreaterThanOrEqual(1);
    expect(m.decisions.length).toBeLessThanOrEqual(3);
    expect(yourSeats(s, "co1")).toBe(SEATS);
    for (const d of m.decisions) expect(d.options.length).toBe(3);
    expect(s.news.some((n) => n.text.includes("wait"))).toBe(true);
  });

  it("a dividend only happens through the board, and pays the holding", () => {
    let s = listed(chain());
    s.boards.co1!.meeting = null;
    const opt = agendaOptions(s).find((o) => o.kind === "dividend")!;
    expect(opt.blocked).toBeNull();
    s = applyInstant(s, [{ type: "requestBoardItem", companyId: "co1", kind: "dividend" }]).state;
    expect(s.boards.co1!.requested).toBe("dividend");
    s.boards.co1!.nextMeetingWeek = s.week;
    s = nextMeeting(s);
    const m = s.boards.co1!.meeting!;
    const idx = m.decisions.findIndex((d) => d.kind === "dividend");
    expect(m.decisions[idx]!.yours).toBe(true);
    const choices = m.decisions.map((d, i) => (i === idx ? 0 : d.pick));
    const before = s.entities.holding!.ledger.cash;
    const r = applyInstant(s, [{ type: "boardVote", companyId: "co1", choices }]);
    s = r.state;
    expect(s.entities.holding!.ledger.cash).toBeGreaterThan(before);
    expect(s.boards.co1!.meeting).toBeNull();
    expect(sum(s)).toBe(0);
  });

  it("directors can outvote a minority owner; unanswered meetings decide without you", () => {
    let s = listed(chain());
    // Give 60% away so you hold 2 of 5 seats.
    const co = s.entities.co1!;
    co.shareholders.other = Math.round(co.sharesOutstanding * 1.5);
    co.sharesOutstanding += co.shareholders.other;
    expect(yourSeats(s, "co1")).toBe(2);
    const m = openMeeting(s, s.boards.co1!);
    const d = m.decisions[0]!;
    const results = d.options.map((_, i) => tally(s, "co1", d, i));
    expect(results[d.pick]!.passed).toBe(true);
    s.boards.co1!.meeting!.weeksLeft = 1;
    s = resolveWeek(s, []).state;
    expect(s.boards.co1!.meeting).toBeNull();
    expect(s.boards.co1!.log[0]!.text).toMatch(/Board meeting/);
  });

  it("splits your wealth into every company of the group, and it always adds up", () => {
    let s = chain(); post(s.entities.co1!, [["cash", 900_000_000_00], ["equity_capital", -900_000_000_00]]);
    const r = applyInstant(s, [{ type: "foundHotels", name: "H" }, { type: "foundProperty", name: "P" }, { type: "foundStores", name: "S" }, { type: "buyChain", chainId: `${s.startCity}-beauty` }]); expect(r.warnings).toEqual([]); s = r.state;
    const adds = (x: GameState) => { const { group, outside } = worthSplit(x); expect(groupParts(x).reduce((a, p) => a + p.value, 0)).toBe(valuation(x).equity); expect([...group, ...outside].reduce((a, p) => a + p.value, 0)).toBe(netWorth(x)); return group; };
    const g = adds(s); expect(g.map((p) => p.id)).toEqual(["coffee", "hotels", "property", "stores", "cash"]); expect(g.find((p) => p.id === "stores")!.value).toBeGreaterThan(0); expect(g.find((p) => p.id === "cash")!.value).toBeGreaterThan(0);
    // With a part of the shares sold, every piece shrinks along; with more debt than worth nothing goes below zero.
    const co = s.entities.co1!, all = co.sharesOutstanding; co.shareholders[s.holdingId] = Math.round(all * 0.6); co.shareholders.x = all - Math.round(all * 0.6);
    const less = adds(s); expect(less.find((p) => p.id === "stores")!.value / g.find((p) => p.id === "stores")!.value).toBeCloseTo(0.6, 3);
    s.boards.co1!.mood = -0.2; expect(adds(s).every((p) => p.value >= 0)).toBe(true); expect(adds(resolveWeek(s, []).state).length).toBe(5);
  });
  it("tracks net worth weekly", () => {
    const s = resolveWeek(chain(), []).state;
    expect(s.netWorthHistory.length).toBeGreaterThan(0);
    expect(s.netWorthHistory.at(-1)!.total).toBe(s.netWorthHistory.at(-1)!.parts.co1! + s.netWorthHistory.at(-1)!.parts.wallet!);
    expect(netWorth(s)).toBeGreaterThan(0);
  });
});
