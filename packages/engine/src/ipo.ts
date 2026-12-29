import { noteMoney } from "./moneyNotes";
import { type Cents } from "./money";
import { fundSellAll } from "./funds";
import { Rng } from "./rng";
import { expense, post } from "./ledger";
import { MIN_CONTROL, valuation } from "./ownership";
import { FEE, LISTED_SECTORS, fairPrice, impactOf, yourShares, type ListedCo } from "./exchange";
import { groupProfit } from "./bankView";
import type { GameState, NewsItem, Story } from "./types";
import { ownBell } from "./shows";

type Say = (t: string, tone: NewsItem["tone"], story?: Story) => void;

// ───────────────────────── Your own listing (IPO) ─────────────────────────

/** Your company on the exchange. Until this exists the company is private: no board, you decide. */
export interface OwnListing {
  ticker: string;
  listedWeek: number;
  /** Price per share, cents. */
  price: Cents;
  history: Cents[];
  /** Market mood after results and news, −0.35..0.35. */
  sentiment: number;
  /** Profit the market expects next quarter. */
  expectedQ: Cents;
  lastQ: Cents;
  /** How far the last quarter was from what the market expected (0.05 = 5% better), and when it came out. */
  surprise?: number; reported?: number;
  /** Week in the 13-week cycle when results come out. */
  reportsAt: number;
  raised: Cents;
  /** It looks at all your companies together. */
  whole?: true;
}

/** Share of the company you can sell to the public (you always keep control). */
export const IPO_FLOATS = [0.15, 0.25, 0.35];
/** Banks, lawyers and the exchange take this share of the money raised. */
export const IPO_FEE = 0.06;
/** New shares are priced a little under fair value so the first day goes well. */
export const IPO_DISCOUNT = 0.1;
export const IPO_MIN_CAFES = 8;
export const IPO_MIN_VALUE: Cents = 10_000_000_00;

const openCafes = (s: GameState) => Object.values(s.shops).filter((x) => x.status === "open" && x.ownerId === s.mainCompanyId).length;

/** What still stands between you and the exchange (null = you can list). */
export function ipoBlocked(s: GameState): string | null {
  if (s.ownListing) return "Your company is already listed.";
  const weeks = s.entities[s.mainCompanyId]!.credit?.weekly.length ?? 0;
  if (openCafes(s) < IPO_MIN_CAFES) return `The exchange wants at least ${IPO_MIN_CAFES} open cafés (you have ${openCafes(s)}).`;
  if (weeks < 52) return `Investors want a full year of results (${weeks} of 52 weeks).`;
  if (groupProfit(s, -13) <= 0 || groupProfit(s, -26, -13) <= 0) return "You need a profit in each of the last two quarters.";
  if (valuation(s).equity < IPO_MIN_VALUE) return `Your company must be worth at least ${fmt(IPO_MIN_VALUE)} (now ${fmt(valuation(s).equity)}).`;
  return null;
}

export function ipoQuote(s: GameState, float: number) {
  const co = s.entities[s.mainCompanyId]!;
  const perShare = Math.max(1, Math.round((valuation(s).equity / co.sharesOutstanding) * (1 - IPO_DISCOUNT)));
  const newShares = Math.round((co.sharesOutstanding * float) / (1 - float));
  const raise = newShares * perShare;
  const fees = Math.round(raise * IPO_FEE);
  const yoursAfter = (co.shareholders[s.holdingId] ?? 0) / (co.sharesOutstanding + newShares);
  return { perShare, newShares, raise, fees, net: raise - fees, yoursAfter };
}

const tickerOf = (name: string) => (name.replace(/[^A-Za-z]/g, "").toUpperCase() + "XXXX").slice(0, 4);

export function goPublic(s: GameState, float: number, say: Say): string | null {
  const why = ipoBlocked(s);
  if (why) return why;
  if (!IPO_FLOATS.includes(float)) return "Pick 15%, 25% or 35%.";
  const q = ipoQuote(s, float);
  if (q.yoursAfter < MIN_CONTROL - 1e-9) return "You would lose control of the company: sell a smaller part.";
  const co = s.entities[s.mainCompanyId]!;
  co.shareholders.public = (co.shareholders.public ?? 0) + q.newShares;
  co.sharesOutstanding += q.newShares;
  post(co, [["cash", q.raise], ["equity_capital", -q.raise]]);
  expense(co, "fees", q.fees);
  const rng = Rng.fromSeed(s.seed, `ipo:${s.week}`);
  // The first day: buyers usually pay a bit more than the offer price.
  const firstDay = Math.round(q.perShare * (1 + rng.range(0.02, 0.18)));
  s.ownListing = {
    ticker: tickerOf(co.name), listedWeek: s.week, price: firstDay, history: [q.perShare, firstDay], sentiment: 0.05,
    expectedQ: Math.max(1, groupProfit(s, -13)), lastQ: 0, whole: true, reportsAt: (s.week + 6) % 13, raised: q.raise,
  };
  ownBell(s, q.perShare, firstDay, q.net, q.yoursAfter);
  // Private offers end here: from now on shares are bought on the exchange.
  s.ownership.offers = [];
  // From now on there is a real board: the first meeting comes soon.
  const board = s.boards?.[s.mainCompanyId];
  if (board) { board.meeting = null; board.requested = null; board.nextMeetingWeek = s.week + 4; }
  say(`🔔 ${co.name} lists as ${s.ownListing.ticker}: ${fmt(q.raise)} raised for ${pct(float)}. First day: ${fmt(firstDay)} a share.`, "good", {
    headline: `${co.name} rings the bell`, body: `${pct(float)} of the company sold to the public at ${fmt(q.perShare)} a share: ${fmt(q.net)} for the company after ${fmt(q.fees)} in fees. The first trades went off at ${fmt(firstDay)}. A board now oversees the company.`,
    company: co.name, logo: { icon: "🔔", color: "#c8873a" }, tag: s.ownListing.ticker, badge: "you", kind: "market", section: "markets", importance: 96,
    chip: { label: "IPO", amount: q.raise },
  });
  return null;
}

export const ownMarketCap = (s: GameState): Cents => (s.ownListing ? s.ownListing.price * s.entities[s.mainCompanyId]!.sharesOutstanding : 0);

// ───────────────────────── Buying your own shares back ─────────────────────────

/** Shares of your company that trade on the exchange: these you can buy back. */
export const publicShares = (s: GameState): number => (s.ownListing ? s.entities[s.mainCompanyId]!.shareholders.public ?? 0 : 0);

/** What a number of your own shares costs now. A big order moves the price, as with any other company. */
export function buyBackQuote(s: GameState, shares: number) {
  const co = s.entities[s.mainCompanyId]!, price = s.ownListing?.price ?? 0, n = Math.max(0, Math.min(Math.floor(shares), publicShares(s)));
  const move = impactOf(n / co.sharesOutstanding) / 2, avg = price * (1 + FEE + move);
  // Bought shares are cancelled, so every share that is left is a bigger part of the company.
  return { shares: n, avg, cost: Math.round(n * avg), part: n / co.sharesOutstanding, priceAfter: Math.round(price * (1 + move)), yoursAfter: (co.shareholders[s.holdingId] ?? 0) / Math.max(1, co.sharesOutstanding - n) };
}

/** The most of your own shares this money buys back. */
export function maxBuyBack(s: GameState, money: Cents): number {
  const L = s.ownListing, max = publicShares(s);
  if (!L || money <= 0 || max <= 0) return 0;
  // cost(n) = price·n·(1 + fee) + price·impact(n)/2·n, solved for n.
  const a = (L.price * impactOf(1)) / 2 / s.entities[s.mainCompanyId]!.sharesOutstanding, b = L.price * (1 + FEE);
  let n = Math.min(max, Math.floor((-b + Math.sqrt(b * b + 4 * a * money)) / (2 * a)));
  while (n > 0 && buyBackQuote(s, n).cost > money) n--;
  return n;
}

/** Your company buys its own shares on the exchange and cancels them. With the last one it is private again. */
export function buyBackOwn(s: GameState, shares: number, say: Say): string | null {
  const L = s.ownListing, co = s.entities[s.mainCompanyId]!;
  if (!L) return "Your company is not on the exchange.";
  if (publicShares(s) <= 0) return "Nobody else has shares to sell.";
  const q = buyBackQuote(s, shares);
  if (q.shares <= 0) return "Pick how many shares to buy back.";
  if (co.ledger.cash < q.cost) return `That costs ${fmt(q.cost)}; you have ${fmt(co.ledger.cash)}.`;
  post(co, [["equity_capital", q.cost], ["cash", -q.cost]]);
  co.sharesOutstanding -= q.shares;
  co.shareholders.public = publicShares(s) - q.shares;
  // As long as a rival has shares, the company stays on the exchange.
  const rivals = (s.moguls?.list ?? []).filter((m) => (co.shareholders[m.id] ?? 0) > 0);
  L.price = Math.max(1, q.priceAfter);
  if (co.shareholders.public > 0 || rivals.length) {
    say(`🧾 Bought back ${pct(q.part)} of ${co.name} for ${fmt(q.cost)}. You now own ${pct(q.yoursAfter)}.`, "good");
    return null;
  }
  delete co.shareholders.public;
  delete s.ownListing;
  // No other owners on the exchange, so no board either: you decide alone again.
  const board = s.boards?.[s.mainCompanyId];
  if (board) { board.meeting = null; board.requested = null; }
  say(`🔔 ${co.name} bought its last shares back for ${fmt(q.cost)} and leaves the exchange.`, "good", {
    headline: `${co.name} leaves the exchange`, body: `The company bought its last ${pct(q.part)} back for ${fmt(q.cost)}. It is private again: no board, you decide alone.`,
    company: co.name, logo: { icon: "🔔", color: "#c8873a" }, tag: L.ticker, badge: "you", kind: "market", section: "markets", importance: 60,
  });
  return null;
}

/** Weekly: your share price follows what the company is worth, results and the market mood. */
export function runOwnListing(s: GameState, say: Say): void {
  const L = s.ownListing;
  if (!L) return;
  const co = s.entities[s.mainCompanyId]!;
  const rng = Rng.fromSeed(s.seed, `own:${s.week}`);
  const before = L.price;
  // Until 0.78 the exchange only saw the company of the cafés and the head office, and was disappointed by every quarter of a large group.
  if (!L.whole) {
    const ago = L.reported === undefined ? 0 : L.reported - s.week;
    L.whole = true; L.lastQ = groupProfit(s, ago - 13, ago); L.expectedQ = Math.max(1, Math.round(Math.max(L.lastQ, 0) * 1.02)); L.sentiment = Math.max(0, L.sentiment); L.surprise = 0;
  }
  if (s.week % 13 === L.reportsAt && s.week > L.listedWeek) {
    const q = groupProfit(s, -13);
    const expected = L.expectedQ, surprise = L.expectedQ > 0 ? q / L.expectedQ - 1 : q > 0 ? 0.2 : -0.2;
    L.sentiment = clamp(L.sentiment + clamp(surprise, -0.3, 0.3) * 0.8, -0.35, 0.35);
    L.lastQ = q; L.surprise = surprise; L.reported = s.week;
    L.expectedQ = Math.max(1, Math.round(Math.max(q, 0) * 1.02));
    const beat = surprise > 0.02, miss = surprise < -0.02;
    say(`📊 ${co.name} ${beat ? "beats" : miss ? "misses" : "meets"} expectations: ${fmt(q)} profit this quarter.`, beat ? "good" : miss ? "bad" : "neutral", {
      headline: beat ? `${co.name} beats the forecast` : miss ? `${co.name} falls short of the forecast` : `${co.name} delivers as expected`,
      body: `${Math.abs(surprise) > 1 ? `Profit this quarter: ${fmt(q)}. The market expected ${expected > 100_00 ? fmt(expected) : "nothing"}` : `Profit this quarter: ${fmt(q)}, ${surprise >= 0 ? "above" : "below"} what the market expected by ${pct(Math.abs(surprise))}`}. The share ${beat ? "should rise" : miss ? "will feel it" : "holds steady"}.`,
      company: co.name, logo: { icon: "☕", color: "#c8873a" }, tag: L.ticker, badge: "you", kind: "market", section: "markets", importance: 50,
    });
  }
  const fair = valuation(s).equity / co.sharesOutstanding;
  const target = fair * (1 + L.sentiment);
  const pull = target > 0 ? (target - L.price) / L.price * 0.1 : -0.05;
  L.price = Math.max(1, Math.round(L.price * (1 + pull + rng.normal(0.001, 0.025))));
  L.sentiment *= 0.93;
  L.history = [...L.history, L.price].slice(-104);
  const ch = L.price / before - 1;
  if (Math.abs(ch) >= 0.09) say(`📈 ${L.ticker} ${ch > 0 ? "jumps" : "drops"} ${pct(Math.abs(ch))}.`, ch > 0 ? "good" : "bad", {
    headline: `${co.name} shares ${ch > 0 ? "jump" : "drop"} ${pct(Math.abs(ch))}`, body: `Now ${fmt(L.price)} a share; the company is worth ${fmt(ownMarketCap(s))} on the exchange.`,
    company: co.name, logo: { icon: "☕", color: "#c8873a" }, tag: L.ticker, badge: "you", kind: "market", section: "markets", importance: 40, move: ch,
  });
}

// ───────────────────────── Taking over a listed company ─────────────────────────

/** To buy out the other shareholders you offer this much over today's price. */
export const TAKEOVER_PREMIUM = 0.25;
/** You need control before you can offer for the rest. */
export const TAKEOVER_FROM = 0.5;

export function buyRestQuote(s: GameState, c: ListedCo) {
  const rest = c.shares - yourShares(s, c);
  const price = Math.round(c.price * (1 + TAKEOVER_PREMIUM));
  const total = rest * price;
  const fee = Math.round(total * FEE);
  return { rest, price, total, fee, cost: total + fee };
}

/** Offer for every share you don't own yet; at your premium they all sell. */
export function buyRest(s: GameState, companyId: string, say: Say): string | null {
  const c = s.exchange?.companies[companyId];
  if (!c) return "Company not found.";
  if (yourShares(s, c) / c.shares < TAKEOVER_FROM) return "You need at least 50% (control) before you can offer for the rest.";
  const q = buyRestQuote(s, c);
  if (q.rest <= 0) return "You already own all of it.";
  const co = s.entities[s.mainCompanyId]!;
  if (co.ledger.cash < q.cost) return `Your company needs ${fmt(q.cost)} in cash; it has ${fmt(co.ledger.cash)}.`;
  post(co, [["investments", q.cost], ["cash", -q.cost]]);
  c.yourCost += q.cost;
  fundSellAll(s, c, q.price);
  c.holders = { [s.holdingId]: c.shares };
  c.seated = true;
  say(`🤝 You now own all of ${c.name}: ${fmt(q.cost)} for the last ${pct(q.rest / c.shares)}.`, "good", {
    headline: `${c.name} agrees to a full takeover`, body: `Every remaining shareholder sold at ${fmt(q.price)}, ${pct(TAKEOVER_PREMIUM)} over the market price. You own 100% and can add it to your group.`,
    company: c.name, logo: c.logo, tag: LISTED_SECTORS[c.sector].label, badge: "you", kind: "sale", section: "markets", listedId: c.id, importance: 92,
    chip: { label: "Takeover", amount: q.cost },
  });
  return null;
}

/** At 100% the company leaves the exchange and joins your group. */
export function mergeIntoGroup(s: GameState, companyId: string, say: Say): string | null {
  const c = s.exchange?.companies[companyId];
  if (!c) return "Company not found.";
  if (yourShares(s, c) < c.shares) return "You can only add a company to your group once you own 100% of it.";
  delete s.exchange!.companies[companyId];
  c.board.meeting = null;
  c.board.requested = null;
  (s.group ??= {})[companyId] = c;
  say(`🏢 ${c.name} joins your group and leaves the exchange.`, "good", {
    headline: `${c.name} becomes part of ${s.entities[s.mainCompanyId]!.name}`, body: `It leaves the exchange. It now sits with your companies under Net worth; its profit flows to your company every quarter.`,
    company: c.name, logo: c.logo, tag: LISTED_SECTORS[c.sector].label, badge: "you", kind: "sale", section: "markets", importance: 94,
  });
  return null;
}

/** Group companies report every quarter; their profit goes to your company. */
export function runGroup(s: GameState, say: Say): void {
  for (const c of Object.values(s.group ?? {})) {
    if (s.week % 13 !== c.reportsAt) continue;
    const rng = Rng.fromSeed(s.seed, `grp:${c.id}:${s.week}`);
    const sec = LISTED_SECTORS[c.sector];
    c.revenueQ = Math.round(c.revenueQ * (1 + c.growth / 4 + rng.normal(0, 0.02)));
    c.margin = clamp(c.margin + (sec.margin * (0.6 + c.quality * 0.8) - c.margin) * 0.1 + rng.normal(0, 0.006), -0.05, 0.45);
    const profit = Math.round(c.revenueQ * c.margin);
    c.price = Math.max(50, Math.round(fairPrice(s, c)));
    c.history = [...c.history, c.price].slice(-52);
    if (profit !== 0) post(s.entities[s.mainCompanyId]!, [["cash", profit], ["other_income", -profit]]);
    c.yourDividends += profit;
    noteMoney(s, `${c.name}: ${profit >= 0 ? "profit" : "loss"} of the quarter`, profit);
    say(`🏢 ${c.name} ${profit >= 0 ? "adds" : "costs"} ${fmt(Math.abs(profit))} this quarter.`, profit >= 0 ? "good" : "bad", {
      headline: `${c.name} ${profit >= 0 ? "adds" : "costs"} ${fmt(Math.abs(profit))} to the group`, body: `${fmt(c.revenueQ)} of sales at a ${pct(c.margin)} margin.`,
      company: c.name, logo: c.logo, tag: "Your group", badge: "you", kind: "market", section: "markets", importance: 55,
    });
  }
}

export const groupValue = (s: GameState): Cents => Object.values(s.group ?? {}).reduce((a, c) => a + Math.round(fairPrice(s, c) * c.shares), 0);
export const groupCompanies = (s: GameState) => Object.values(s.group ?? {}).map((c) => ({ c, value: Math.round(fairPrice(s, c) * c.shares), profitQ: Math.round(c.revenueQ * c.margin) }));

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;
const fmt = (c: Cents) => {
  const d = c / 100;
  const a = Math.abs(d);
  const t = a >= 1e9 ? `$${(a / 1e9).toFixed(1)}B` : a >= 1e6 ? `$${(a / 1e6).toFixed(1)}M` : a >= 1e4 ? `$${Math.round(a / 1000)}K` : `$${a.toFixed(a < 100 ? 2 : 0)}`;
  return d < 0 ? `−${t}` : t;
};
