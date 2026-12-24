import { describe, expect, it } from "vitest";
import {
  ACCOUNTS, LISTED_SEATS, Rng, applyInstant, comingUp, listedSeats, listedStakes, marketCap, migrateState, netWorthParts, newGame, openMeeting, post, resolveWeek, runExchange, tally, tickEconomy, tradeShares, yourStake,
  type GameState, type ListedCo, type Story,
} from "../src";
import { play } from "./helpers";

const sum = (s: GameState) => Object.values(s.entities).reduce((a, e) => a + ACCOUNTS.reduce((b, k) => b + e.ledger[k], 0), 0);
const fund = (s: GameState, dollars: number) => post(s.entities[s.mainCompanyId]!, [["cash", dollars * 100], ["equity_capital", -dollars * 100]]);
const smallest = (s: GameState): ListedCo => Object.values(s.exchange!.companies).sort((a, b) => marketCap(a) - marketCap(b))[0]!;

describe("stock exchange", () => {
  it("has more than sixty companies in fifteen sectors, with a year of prices", () => {
    const s = play(2).state;
    const list = Object.values(s.exchange!.companies);
    expect(list.length).toBe(63);
    expect(new Set(list.map((c) => c.sector)).size).toBe(15);
    expect(new Set(list.map((c) => c.ticker)).size).toBe(63);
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

describe("news on the exchange", () => {
  const FIVE = [1, 2, 3, 4, 5];
  /** Only the exchange and the economy: years go by in a moment. */
  const market = (seed: number) => {
    const s = newGame({ seed, startCity: "lisbon", playerName: "T", companyName: "T" }) as GameState, eco = Rng.fromSeed(seed, "eco"), said: Story[][] = [];
    const run = (weeks: number, before: () => void = () => {}) => {
      for (let w = 0; w < weeks; w++) { before(); const week: Story[] = []; runExchange(s, (_, __, x) => { if (x) week.push(x); }); said.push(week); tickEconomy(s, eco); s.news = []; s.week++; }
    };
    return { s, ex: s.exchange!, said, run };
  };
  const listed = (s: GameState, id: string) => s.exchange!.companies[id]!;

  it("every week brings news about several companies, never much of the same", () => {
    const m = market(3);
    m.run(104);
    const about = m.said.map((w) => new Set(w.map((x) => x.listedId).filter(Boolean)).size);
    expect(Math.min(...about)).toBeGreaterThanOrEqual(1);
    expect(about.reduce((a, b) => a + b, 0) / about.length).toBeGreaterThan(5);
    expect(Math.max(...m.said.map((w) => w.length))).toBeLessThan(30);
    const heads = m.said.flat().map((x) => x.headline);
    expect(new Set(heads).size / heads.length).toBeGreaterThan(0.8);
    // Every text is filled in.
    for (const x of m.said.flat()) { expect(`${x.headline} ${x.body}`).not.toMatch(/[{}]|undefined|NaN/); }
  });

  it("news is in the price the same week, and says how much", () => {
    const m = market(5);
    let big = 0, right = 0;
    for (let i = 0; i < 60; i++) {
      const was = new Map(Object.values(m.ex.companies).map((c) => [c.id, c.price]));
      m.run(1);
      for (const x of m.said.at(-1)!) {
        const c = x.listedId && m.ex.companies[x.listedId], p = c && was.get(c.id);
        if (!c || !p || !x.move || Math.abs(x.move) < 0.12 || c.split?.week === m.s.week - 1) continue;
        big++;
        if (Math.sign(c.price / p - 1) === Math.sign(x.move)) right++;
      }
    }
    expect(big).toBeGreaterThan(15);
    expect(right / big).toBeGreaterThan(0.9);
  });

  it("over the years the market rises, with real falls on the way; the number of companies stays about the same", () => {
    let grown = 0, deepest = 0;
    for (const seed of FIVE) {
      const m = market(seed);
      let peak = 100;
      m.run(52 * 8, () => { const now = m.ex.index.at(-1)!; peak = Math.max(peak, now); deepest = Math.min(deepest, now / peak - 1); });
      grown += Math.log(m.ex.index.at(-1)! / 100) / 8 / FIVE.length;
      const n = Object.keys(m.ex.companies).length;
      expect(n).toBeGreaterThan(54);
      expect(n).toBeLessThan(70);
      expect(new Set(m.ex.used).size).toBe(m.ex.used.length);
      for (const c of Object.values(m.ex.companies)) {
        expect(c.price).toBeGreaterThanOrEqual(50);
        expect(Object.values(c.holders).reduce((a, b) => a + b, 0)).toBe(c.shares);
      }
    }
    expect(grown).toBeGreaterThan(0.02);
    expect(grown).toBeLessThan(0.14);
    expect(deepest).toBeLessThan(-0.18);
  });

  it("when a company you have shares of is bought, you get the bid for them, minus tax", () => {
    let tried = 0;
    for (let seed = 1; seed < 40 && tried < 3; seed++) {
      const m = market(seed), c = Object.values(m.ex.companies)[7]!, co = m.s.entities[m.s.mainCompanyId]!;
      fund(m.s, 20_000_000);
      tradeShares(m.s, c.id, { side: "buy", amount: 5_000_000_00 }, () => {});
      const cost = c.yourCost, n = c.holders[m.s.holdingId]!, offer = c.price * 2;
      c.story = { kind: "bid", week: m.s.week, due: m.s.week, label: "", data: { buyer: "X" }, offer, raised: true };
      const before = co.ledger.cash;
      m.run(1);
      if (m.ex.companies[c.id]) continue; // the bid failed
      tried++;
      const tax = Math.round((offer * n - cost) * 0.21);
      expect(Math.abs(co.ledger.cash - before - (offer * n - tax)) / tax).toBeLessThan(0.02);
      expect(co.ledger.investments).toBe(0);
      expect(m.said[0]!.some((x) => x.kind === "sale" && x.badge === "hold" && x.body!.includes("You get"))).toBe(true);
      expect(sum(m.s)).toBe(0);
    }
    expect(tried).toBe(3);
  });

  it("a company that goes under takes your money with it, and nobody bids for or loses what you control", () => {
    let gone = 0;
    for (let seed = 1; seed < 60 && !gone; seed++) {
      const m = market(seed), [a, b] = Object.values(m.ex.companies).slice(8, 10) as [ListedCo, ListedCo];
      fund(m.s, 20_000_000);
      tradeShares(m.s, a.id, { side: "buy", amount: 1_000_000_00 }, () => {});
      b.holders = { [m.s.holdingId]: Math.round(b.shares * 0.3), public: b.shares - Math.round(b.shares * 0.3) };
      for (const c of [a, b]) c.story = { kind: "rescue", week: m.s.week, due: m.s.week, label: "", data: {} };
      m.run(1);
      expect(m.ex.companies[b.id]).toBeDefined();
      if (m.ex.companies[a.id]) continue;
      gone++;
      expect(m.s.entities[m.s.mainCompanyId]!.ledger.investments).toBe(0);
      expect(sum(m.s)).toBe(0);
    }
    expect(gone).toBe(1);
  });

  it("a split changes the number of shares, not what they are worth", () => {
    const m = market(2), c = Object.values(m.ex.companies)[3]!;
    fund(m.s, 10_000_000);
    tradeShares(m.s, c.id, { side: "buy", amount: 2_000_000_00 }, () => {});
    // As dear as a share can get.
    const k = 60_000 / c.price;
    c.shares = Math.round(c.shares / k); for (const h of Object.keys(c.holders)) c.holders[h] = Math.round(c.holders[h]! / k);
    c.holders.public! += c.shares - Object.values(c.holders).reduce((a, b) => a + b, 0);
    c.price = 60_000; c.expectedEps = Math.round(c.expectedEps * k); c.reportsAt = (m.s.week + 5) % 13;
    const stake = yourStake(m.s, c), cap = marketCap(c);
    m.run(1);
    expect(c.split).toEqual({ week: m.s.week - 1, k: 4 });
    expect(yourStake(m.s, c)).toBeCloseTo(stake, 5);
    expect(marketCap(c) / cap).toBeGreaterThan(0.75);
    expect(marketCap(c) / cap).toBeLessThan(1.3);
  });

  it("the page knows what is coming: stories, votes, new companies, and your results", () => {
    const m = market(4);
    m.run(20);
    const list = comingUp(m.s);
    expect(list.length).toBeGreaterThan(3);
    for (const x of list) expect(x.week).toBeGreaterThanOrEqual(m.s.week);
    expect(list.map((x) => x.week)).toEqual([...list.map((x) => x.week)].sort((a, b) => a - b));
    const c = Object.values(m.ex.companies)[0]!;
    expect(comingUp(m.s, c.id).every((x) => x.listedId === c.id)).toBe(true);
  });

  it("an older save keeps its thirty companies and prices, and gets the new ones", () => {
    const s = structuredClone(play(6).state) as unknown as Record<string, any>;
    const old = Object.fromEntries(Object.entries(s.exchange.companies).filter(([id]) => +id.slice(2) <= 30)) as Record<string, any>;
    for (const c of Object.values(old)) { for (const k of ["tags", "lift", "news", "story", "split", "listedWeek"]) delete c[k]; }
    s.exchange = { companies: old, index: s.exchange.index };
    s.schemaVersion = 34;
    if (s.growthOfficer) s.growthOfficer.nextProposalWeek = s.week + 8;
    const prices = Object.fromEntries(Object.values(old).map((c) => [c.id, c.price]));
    let g = migrateState(s as never) as GameState;
    expect(Object.keys(g.exchange!.companies).length).toBe(63);
    for (const [id, p] of Object.entries(prices)) expect(listed(g, id).price).toBe(p);
    const before = structuredClone(g);
    g = resolveWeek(g, []).state;
    // No jolt in the first week: only what the news of that week explains.
    const calm = Object.keys(prices).filter((id) => g.exchange!.companies[id] && listed(g, id).news.length === 0);
    expect(calm.length).toBeGreaterThan(10);
    for (const id of calm) expect(Math.abs(listed(g, id).price / listed(before, id).price - 1)).toBeLessThan(0.16);
  });
});
