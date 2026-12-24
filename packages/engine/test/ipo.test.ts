import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, applyInstant, buyBackQuote, buyRestQuote, groupMoney, investorsLocked, maxBuyBack, migrateState, publicShares, ipoBlocked, ipoQuote, marketCap, netWorthParts, post, resolveWeek, valuation, yourSeats, type GameState, type ListedCo,
} from "../src";
import { play } from "./helpers";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const fund = (s: GameState, dollars: number) => post(s.entities[s.mainCompanyId]!, [["cash", dollars * 100], ["equity_capital", -dollars * 100]]);

/** A company that meets the listing rules: 8 cafés, a profitable year, worth enough. */
function ready(): GameState {
  const s = structuredClone(play(20).state) as GameState;
  const first = Object.values(s.shops)[0]!;
  for (let i = 0; i < 8; i++) s.shops[`x${i}`] = { ...structuredClone(first), id: `x${i}`, status: "open" };
  const co = s.entities[s.mainCompanyId]!;
  co.credit!.weekly = Array.from({ length: 52 }, (_, i) => ({ ...(co.credit!.weekly[0] ?? {}), week: i, revenue: 50_000_00, profit: 400_000_00 } as never));
  fund(s, 20_000_000);
  return s;
}

describe("a private company has no board", () => {
  it("no meetings come up, and what you put on the agenda you decide alone", () => {
    let s = structuredClone(play(40).state) as GameState;
    expect(s.boards[s.mainCompanyId]!.meeting).toBeNull();
    expect(yourSeats(s, s.mainCompanyId)).toBe(5);
    fund(s, 1_000_000);
    s = applyInstant(s, [{ type: "requestBoardItem", companyId: s.mainCompanyId, kind: "campaign" }]).state;
    const m = s.boards[s.mainCompanyId]!.meeting!;
    expect(m.title).toBe("Your decision");
    s = applyInstant(s, [{ type: "boardVote", companyId: s.mainCompanyId, choices: [0] }]).state;
    expect(s.boardResults.at(-1)!.votes).toMatch(/owner/);
    // Once a quarter per item.
    expect(applyInstant(s, [{ type: "requestBoardItem", companyId: s.mainCompanyId, kind: "campaign" }]).warnings[0]).toMatch(/again in/);
  });
});

describe("listing your company", () => {
  it("is locked early on", () => {
    expect(ipoBlocked(play(10).state)).toMatch(/cafés/);
  });

  it("raises money, keeps control, then a board meets and the share trades", () => {
    let s = ready();
    expect(ipoBlocked(s)).toBeNull();
    const co = () => s.entities[s.mainCompanyId]!;
    const cashBefore = co().ledger.cash;
    const q = ipoQuote(s, 0.25);
    s = applyInstant(s, [{ type: "goPublic", float: 0.25 }]).state;
    expect(s.ownListing).toBeTruthy();
    expect(co().ledger.cash - cashBefore).toBe(q.net);
    expect(co().shareholders[s.holdingId]! / co().sharesOutstanding).toBeGreaterThan(0.51);
    expect(sum(s)).toBe(0);
    expect(yourSeats(s, s.mainCompanyId)).toBeLessThan(5);
    let met = false;
    for (let w = 0; w < 8; w++) { s = resolveWeek(s, []).state; if (s.boards[s.mainCompanyId]!.meeting) met = true; }
    expect(met).toBe(true);
    expect(s.ownListing!.history.length).toBeGreaterThan(5);
    expect(netWorthParts(s).find((p) => p.kind === "company")!.value).toBeGreaterThan(0);
    void valuation;
  });
});

describe("buying your own shares back", () => {
  const listed = () => applyInstant(ready(), [{ type: "goPublic", float: 0.25 }]).state;
  const main = (s: GameState) => s.entities[s.mainCompanyId]!;
  const mine = (s: GameState) => main(s).shareholders[s.holdingId]! / main(s).sharesOutstanding;

  it("on the exchange nobody makes a private offer any more; back in private hands they return", () => {
    let s = ready();
    const o = { id: "o1", kind: "angel" as const, name: "Ann", amount: 500_000_00, stake: 0.05, preMoney: 9_500_000_00, boardSeat: false, targetGrowthQ: 0, weeksLeft: 4 };
    s.ownership.offers = [o];
    s = applyInstant(s, [{ type: "goPublic", float: 0.25 }]).state;
    expect(s.ownership.offers).toEqual([]);
    for (let w = 0; w < 8; w++) { s.ownership.nextOfferWeek = 0; s = resolveWeek(s, []).state; expect(s.ownership.offers).toEqual([]); }
    // An offer left over from an older version is refused too.
    s.ownership.offers = [o];
    const no = applyInstant(s, [{ type: "acceptInvestment", offerId: "o1" }]);
    expect(no.warnings[0]).toMatch(/exchange/);
    expect(migrateState(structuredClone(s)).ownership.offers).toEqual([]);
    s.ownership.offers = [];
    fund(s, 50_000_000);
    s = applyInstant(s, [{ type: "buyBackOwn", shares: publicShares(s) }]).state;
    expect(investorsLocked(s)).toBeNull();
  });

  it("the board can talk about a loan, but management never proposes one", () => {
    let t = listed();
    for (let w = 0; w < 30 && !t.boards[t.mainCompanyId]!.meeting?.decisions.some((d) => d.kind === "raise_money"); w++) { t.boards[t.mainCompanyId]!.requested = "raise_money"; t = resolveWeek(t, []).state; }
    const d = t.boards[t.mainCompanyId]!.meeting!.decisions.find((x) => x.kind === "raise_money")!;
    expect(d.options).toHaveLength(2);
    expect(d.options[d.pick]!.label).toBe("Not now");
  });

  it("cancels them: your part grows, the money is gone, the books balance", () => {
    let s = listed();
    const q = buyBackQuote(s, Math.floor(publicShares(s) / 2)), cash = main(s).ledger.cash, was = mine(s), count = main(s).sharesOutstanding, price = s.ownListing!.price;
    s = applyInstant(s, [{ type: "buyBackOwn", shares: q.shares }]).state;
    expect(cash - main(s).ledger.cash).toBe(q.cost);
    expect(count - main(s).sharesOutstanding).toBe(q.shares);
    expect(mine(s)).toBeCloseTo(q.yoursAfter, 10);
    expect(mine(s)).toBeGreaterThan(was + 0.08);
    expect(s.ownListing!.price).toBeGreaterThan(price);
    expect(sum(s)).toBe(0);
    s = resolveWeek(s, []).state;
    expect(sum(s)).toBe(0);
  });

  it("never sells you more than your balance pays for", () => {
    let s = listed();
    post(main(s), [["cash", 1_000_000_00 - main(s).ledger.cash], ["equity_capital", main(s).ledger.cash - 1_000_000_00]]);
    const max = maxBuyBack(s, groupMoney(s));
    expect(max).toBeGreaterThan(0);
    expect(max).toBeLessThan(publicShares(s));
    expect(buyBackQuote(s, max).cost).toBeLessThanOrEqual(groupMoney(s));
    expect(buyBackQuote(s, max + 1).cost).toBeGreaterThan(groupMoney(s));
    const no = applyInstant(s, [{ type: "buyBackOwn", shares: publicShares(s) }]);
    expect(no.warnings[0]).toMatch(/you have|only/i);
    expect(main(no.state).ledger.cash).toBe(main(s).ledger.cash);
    s = applyInstant(s, [{ type: "buyBackOwn", shares: max }]).state;
    expect(main(s).ledger.cash).toBeGreaterThanOrEqual(0);
  });

  it("with the last share the company is private again, and can list again later", () => {
    let s = listed();
    s = applyInstant(s, [{ type: "buyBackOwn", shares: publicShares(s) }]).state;
    expect(s.ownListing).toBeUndefined();
    expect(mine(s)).toBe(1);
    expect(yourSeats(s, s.mainCompanyId)).toBe(5);
    expect(ipoBlocked(s)).toBeNull();
    for (let w = 0; w < 3; w++) s = resolveWeek(s, []).state;
    expect(sum(s)).toBe(0);
  });
});

describe("taking over a listed company", () => {
  it("needs 50% to offer for the rest, and 100% to add it to the group", () => {
    let s = structuredClone(play(2).state) as GameState;
    fund(s, 50_000_000_000);
    const c = Object.values(s.exchange!.companies).sort((a, b) => marketCap(a) - marketCap(b))[0]! as ListedCo;
    expect(applyInstant(s, [{ type: "buyRest", companyId: c.id }]).warnings[0]).toMatch(/50%/);
    expect(applyInstant(s, [{ type: "mergeCompany", companyId: c.id }]).warnings[0]).toMatch(/100%/);
    // Get to control: seat, then buy on.
    s = applyInstant(s, [{ type: "tradeShares", companyId: c.id, trade: { side: "buy", amount: Math.round(marketCap(c) * 0.15) } }]).state;
    s.exchange!.companies[c.id]!.seated = true;
    for (let i = 0; i < 6; i++) s = applyInstant(s, [{ type: "tradeShares", companyId: c.id, trade: { side: "buy", amount: Math.round(marketCap(s.exchange!.companies[c.id]!) * 0.2) } }]).state;
    const lc = s.exchange!.companies[c.id]!;
    expect((lc.holders[s.holdingId] ?? 0) / lc.shares).toBeGreaterThanOrEqual(0.5);
    const q = buyRestQuote(s, lc);
    const cash = s.entities[s.mainCompanyId]!.ledger.cash;
    s = applyInstant(s, [{ type: "buyRest", companyId: c.id }]).state;
    expect(cash - s.entities[s.mainCompanyId]!.ledger.cash).toBe(q.cost);
    s = applyInstant(s, [{ type: "mergeCompany", companyId: c.id }]).state;
    expect(s.exchange!.companies[c.id]).toBeUndefined();
    expect(s.group![c.id]).toBeTruthy();
    expect(sum(s)).toBe(0);
    // Its profit reaches your company within a quarter.
    const before = s.entities[s.mainCompanyId]!.ledger.other_income;
    for (let w = 0; w < 13; w++) s = resolveWeek(s, []).state;
    expect(s.entities[s.mainCompanyId]!.ledger.other_income).not.toBe(before);
    expect(netWorthParts(s).some((p) => p.kind === "group")).toBe(true);
  });
});
