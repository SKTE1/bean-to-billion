import { cents, type Cents } from "./money";
import { fundDividends, fundSharesIn } from "./funds";
import { Rng } from "./rng";
import { post } from "./ledger";
import { gapOf } from "./economy";
import type { BoardDecision, BoardFact, BoardOption, CompanyBoard, Director, Leaning, Tag } from "./boards";
import type { GameState, NewsItem, Story } from "./types";

type Say = (t: string, tone: NewsItem["tone"], story?: Story) => void;

// ───────────────────────── Types ─────────────────────────

export type ListedSector = "coffee" | "food" | "retail" | "hotels" | "tech" | "finance" | "energy" | "telecom" | "health" | "mobility";

export interface ListedCo {
  id: string;
  ticker: string;
  name: string;
  sector: ListedSector;
  logo: { icon: string; color: string };
  about: string;
  shares: number;
  /** Price per share. */
  price: Cents;
  /** Weekly closing prices, oldest first (last 52). */
  history: Cents[];
  /** Sales per quarter. */
  revenueQ: Cents;
  margin: number;
  /** Expected sales growth per year. */
  growth: number;
  /** Share of profit paid out as dividend. */
  payout: number;
  /** Hidden: how well it's run (0..1). Results drift with it. */
  quality: number;
  /** What the market expects per share this quarter, and what it got last time. */
  expectedEps: Cents;
  lastEps: Cents;
  lastDps: Cents;
  cash: Cents;
  /** Mood premium on the price (−0.35..+0.35), fades. */
  sentiment: number;
  /** Week within the quarter when it reports (0..12). */
  reportsAt: number;
  holders: Record<string, number>;
  /** What you paid for the shares you still hold. */
  yourCost: Cents;
  /** Dividends you received. */
  yourDividends: Cents;
  /** Your seat counts from the next meeting after you pass 5%. */
  seated: boolean;
  directors: Director[];
  board: CompanyBoard;
  results: { week: number; eps: Cents; expected: Cents; revenue: Cents }[];
}

export interface Exchange {
  companies: Record<string, ListedCo>;
  /** Market index, weekly (100 = start). */
  index: number[];
}

// ───────────────────────── Data ─────────────────────────

export const LISTED_SECTORS: Record<ListedSector, { label: string; pe: number; vol: number; margin: number; growth: number; payout: number; icon: string }> = {
  coffee: { label: "Coffee", pe: 18, vol: 0.028, margin: 0.08, growth: 0.06, payout: 0.45, icon: "☕" },
  food: { label: "Food", pe: 16, vol: 0.024, margin: 0.07, growth: 0.04, payout: 0.5, icon: "🥖" },
  retail: { label: "Retail", pe: 14, vol: 0.03, margin: 0.05, growth: 0.04, payout: 0.45, icon: "🛒" },
  hotels: { label: "Hotels", pe: 17, vol: 0.032, margin: 0.11, growth: 0.05, payout: 0.4, icon: "🏨" },
  tech: { label: "Tech", pe: 27, vol: 0.045, margin: 0.18, growth: 0.14, payout: 0.1, icon: "💻" },
  finance: { label: "Finance", pe: 11, vol: 0.028, margin: 0.22, growth: 0.04, payout: 0.55, icon: "🏦" },
  energy: { label: "Energy", pe: 10, vol: 0.035, margin: 0.12, growth: 0.03, payout: 0.6, icon: "⚡" },
  telecom: { label: "Telecom", pe: 13, vol: 0.02, margin: 0.12, growth: 0.02, payout: 0.65, icon: "📡" },
  health: { label: "Health", pe: 22, vol: 0.03, margin: 0.14, growth: 0.08, payout: 0.3, icon: "💊" },
  mobility: { label: "Mobility", pe: 15, vol: 0.038, margin: 0.07, growth: 0.07, payout: 0.3, icon: "🚆" },
};
const SECTOR_IDS = Object.keys(LISTED_SECTORS) as ListedSector[];

const COMPANIES: [ListedSector, string, string, string][] = [
  ["coffee", "CRMA", "Crema Holdings", "Coffee bars in train stations and airports."],
  ["coffee", "DAYB", "Daybreak Roasters", "Roasts beans for supermarkets and offices."],
  ["coffee", "KTTL", "Kettle & Co.", "A budget chain of coffee and bakery shops."],
  ["food", "HRVT", "Harvest Table", "Ready meals and soups."],
  ["food", "GRNF", "Greenfield Foods", "Dairy and plant-based drinks."],
  ["food", "SALT", "Saltline", "Snacks and crackers sold in 40 countries."],
  ["retail", "MKWY", "Marketway", "Discount supermarkets."],
  ["retail", "BRMB", "Bramble Stores", "Department stores in city centres."],
  ["retail", "NGTE", "Northgate Retail", "Home and garden stores."],
  ["hotels", "SBRT", "Seabright Hotels", "Beach resorts."],
  ["hotels", "LNTN", "Lantern Inns", "Budget hotels near motorways."],
  ["hotels", "GMRD", "Grand Meridian", "Luxury city hotels."],
  ["tech", "QUIL", "Quillsoft", "Accounting software for small firms."],
  ["tech", "ARCW", "Arcwave", "Chips for phones and cars."],
  ["tech", "HLXD", "Helix Data", "Cloud storage and data centres."],
  ["tech", "BRLM", "Brightloom", "Ordering apps for restaurants."],
  ["finance", "ASHB", "Ashford Bank", "A high-street bank."],
  ["finance", "KYST", "Keystone Capital", "Asset manager and pensions."],
  ["finance", "FAIR", "Fairmont Insurance", "Home and car insurance."],
  ["energy", "SOLN", "Solenne Power", "Solar parks and batteries."],
  ["energy", "NWND", "Northwind Energy", "Offshore wind farms."],
  ["energy", "BSLT", "Basalt Oil", "Oil and gas fields."],
  ["telecom", "RLAY", "Relay Telecom", "Fixed lines and fibre."],
  ["telecom", "SKYM", "Skyline Mobile", "Mobile networks."],
  ["health", "MEDO", "Medora Health", "Hospitals and clinics."],
  ["health", "CLVW", "Clearview Labs", "Lab tests and diagnostics."],
  ["health", "PINE", "Pinewood Care", "Care homes."],
  ["mobility", "TRML", "Tramline", "Trams and city buses."],
  ["mobility", "VLCT", "Velocity Motors", "Electric scooters and small cars."],
  ["mobility", "BAYL", "Bayline Logistics", "Ports and container ships."],
];
const COLORS = ["#e9a23b", "#d16ba5", "#8e6cd1", "#22b8cf", "#4cc38a", "#f06d4f", "#c99a3c", "#5b8def", "#b5c94a", "#e05d8c", "#3fb6a8", "#f2c14e"];
const DIRECTOR_POOL: { name: string; leaning: Leaning; note: string }[] = [
  { name: "Beatrix Kaur", leaning: "payout", note: "For a pension fund." },
  { name: "Ola Nordström", leaning: "numbers", note: "Former regulator." },
  { name: "Samuel Achebe", leaning: "growth", note: "For a growth fund." },
  { name: "Lucía Ferrer", leaning: "cash", note: "Chairs the audit committee." },
  { name: "Viktor Hale", leaning: "numbers", note: "Former chief executive." },
  { name: "Naomi Fujita", leaning: "people", note: "Ran a union." },
  { name: "Pieter Smit", leaning: "payout", note: "For a family trust." },
  { name: "Clara Weiss", leaning: "growth", note: "Tech investor." },
  { name: "Ahmed Rahimi", leaning: "cash", note: "Former banker." },
];

const CEOS = ["Marta Kowalski", "Jonas Berg", "Elif Demir", "Hugo Laurent", "Sanne Bakker", "Ravi Iyer", "Fiona Gallagher", "Kenta Ito", "Bianca Rossi", "Owen Price", "Lea Hoffmann", "Diego Morales"];

export const LISTED_SEATS = 7;
/** You can't own more than this without a seat on the board. */
export const NO_SEAT_CAP = 0.15;
/** A seat from 5%. */
export const LISTED_SEAT_FROM = 0.05;
export const FEE = 0.0025;

// ───────────────────────── Readings ─────────────────────────

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
export const listedOf = (s: GameState, id: string): ListedCo | undefined => s.exchange?.companies[id];
export const marketCap = (c: ListedCo): Cents => Math.round(c.price * c.shares);
export const yourShares = (s: GameState, c: ListedCo) => c.holders[s.holdingId] ?? 0;
export const yourStake = (s: GameState, c: ListedCo) => yourShares(s, c) / c.shares;
/** Profit per share per quarter at today's sales and margin. */
export const epsNow = (c: ListedCo): Cents => Math.round((c.revenueQ * c.margin) / c.shares);
export const peRatio = (c: ListedCo) => (c.lastEps > 0 ? c.price / (c.lastEps * 4) : 0);
export const dividendYield = (c: ListedCo) => (c.price > 0 ? (c.lastDps * 4) / c.price : 0);
export const range52 = (c: ListedCo): [Cents, Cents] => [Math.min(...c.history, c.price), Math.max(...c.history, c.price)];
export const weekChange = (c: ListedCo) => { const prev = c.history.at(-2) ?? c.price; return prev ? c.price / prev - 1 : 0; };

/** What the company is worth on its numbers: a year's profit at the sector multiple, more for growth. */
export function fairPrice(s: GameState, c: ListedCo): Cents {
  const sec = LISTED_SECTORS[c.sector];
  // The economy's output gap is about −2..+2: a boom lifts multiples ~6% per point.
  const pe = sec.pe * (1 + (c.growth - sec.growth) * 4) * (1 + clamp(marketGap(s), -2, 2) * 0.06);
  return Math.max(50, Math.round(epsNow(c) * 4 * Math.max(4, pe) + c.cash / c.shares * 0.3));
}
const marketGap = (s: GameState) => { try { return gapOf(s, "new_york"); } catch { return 0; } };

export function listedSeats(s: GameState, c: ListedCo): number {
  const k = (yourShares(s, c) + fundSharesIn(s, c.holders)) / c.shares;
  if (!c.seated || k < LISTED_SEAT_FROM) return 0;
  return clamp(Math.round(k * LISTED_SEATS), 1, LISTED_SEATS);
}
/** Most you can own right now. */
export const stakeCap = (s: GameState, c: ListedCo) => (c.seated ? 1 : NO_SEAT_CAP);

export function listedStakes(s: GameState) {
  return Object.values(s.exchange?.companies ?? {}).filter((c) => yourShares(s, c) > 0).map((c) => {
    const value = Math.round(yourShares(s, c) * c.price);
    return { c, stake: yourStake(s, c), shares: yourShares(s, c), cost: c.yourCost, value, gain: value - c.yourCost };
  });
}

// ───────────────────────── Creation ─────────────────────────

export function newExchange(s: GameState): Exchange {
  const companies: Record<string, ListedCo> = {};
  COMPANIES.forEach(([sector, ticker, name, about], i) => {
    const rng = Rng.fromSeed(s.seed, `listed:${ticker}`);
    const sec = LISTED_SECTORS[sector];
    const id = `lc${i + 1}`;
    const cap = Math.exp(rng.range(Math.log(3e8), Math.log(3e10))) * 100;
    const margin = clamp(sec.margin * rng.range(0.6, 1.4), 0.01, 0.4);
    const growth = clamp(sec.growth + rng.normal(0, 0.03), -0.04, 0.3);
    const revenueQ = Math.round(cap / (margin * 4 * sec.pe * (1 + (growth - sec.growth) * 4)));
    const price = cents(rng.range(12, 180));
    const shares = Math.round(cap / price);
    const c: ListedCo = {
      id, ticker, name, sector, about, logo: { icon: sec.icon, color: COLORS[i % COLORS.length]! },
      shares, price, history: [], revenueQ, margin, growth, payout: clamp(sec.payout + rng.normal(0, 0.1), 0, 0.9),
      quality: clamp(rng.normal(0.5, 0.15), 0.1, 0.9), expectedEps: 0, lastEps: 0, lastDps: 0,
      cash: Math.round(revenueQ * rng.range(0.2, 0.8)), sentiment: 0, reportsAt: rng.int(2, 10),
      holders: {}, yourCost: 0, yourDividends: 0, seated: false, directors: [],
      board: { companyId: id, nextMeetingWeek: s.week + rng.int(1, 13), meeting: null, requested: null, autoVote: false, votes: 0, passed: 0, log: [] },
      results: [],
    };
    c.expectedEps = epsNow(c);
    c.lastEps = c.expectedEps;
    c.lastDps = Math.max(0, Math.round(c.lastEps * c.payout));
    c.holders = { public: Math.round(shares * 0.7), funds: Math.round(shares * 0.2), founders: shares - Math.round(shares * 0.7) - Math.round(shares * 0.2) };
    const pool = DIRECTOR_POOL.slice();
    for (let k = pool.length - 1; k > 0; k--) { const j = rng.int(0, k); [pool[k], pool[j]] = [pool[j]!, pool[k]!]; }
    const ceo = CEOS[(i * 7 + rng.int(0, CEOS.length - 1)) % CEOS.length]!;
    c.directors = [{ id: `${id}:ceo`, name: ceo, leaning: "numbers", note: "Chief executive." }, ...pool.slice(0, LISTED_SEATS - 1).map((d, k) => ({ id: `${id}:d${k}`, ...d }))];
    // Start at what it's worth, with a year of history so the charts aren't empty.
    c.price = fairPrice(s, c);
    let p = c.price;
    const hist: Cents[] = [];
    for (let w = 0; w < 52; w++) { hist.unshift(p); p = Math.max(50, Math.round(p / (1 + rng.normal(0.002, sec.vol)))); }
    c.history = hist;
    companies[id] = c;
  });
  return { companies, index: [100] };
}

// ───────────────────────── Weekly ─────────────────────────

const fmt = (c: Cents) => {
  const d = Math.abs(c / 100);
  const t = d >= 1e9 ? `$${(d / 1e9).toFixed(1)}B` : d >= 1e6 ? `$${(d / 1e6).toFixed(1)}M` : d >= 1e4 ? `$${Math.round(d / 1e3)}K` : `$${d.toFixed(2)}`;
  return c < 0 ? `−${t}` : t;
};
const pctTxt = (x: number) => `${Math.abs(Math.round(x * 1000) / 10)}%`;
function storyOf(s: GameState, c: ListedCo, x: Omit<Story, "company" | "logo" | "tag" | "section"> & { section?: Story["section"] }): Story {
  return { company: c.name, logo: c.logo, tag: LISTED_SECTORS[c.sector].label, badge: yourShares(s, c) > 0 ? "hold" : undefined, section: "markets", listedId: c.id, kind: "market", ...x };
}

export function runExchange(s: GameState, say: Say): void {
  const ex = s.exchange;
  if (!ex) return;
  const mr = Rng.fromSeed(s.seed, `mkt:${s.week}`);
  const market = mr.normal(0.0012 + clamp(marketGap(s), -2, 2) * 0.0008, 0.012);
  const sectorMove = Object.fromEntries(SECTOR_IDS.map((k) => [k, mr.normal(0, 0.008)])) as Record<ListedSector, number>;
  let idx = 0;
  const movers: { c: ListedCo; ch: number }[] = [];
  for (const c of Object.values(ex.companies)) {
    const rng = Rng.fromSeed(s.seed, `lc:${c.id}:${s.week}`);
    const sec = LISTED_SECTORS[c.sector];
    const before = c.price;
    // Quarterly results.
    if (s.week % 13 === c.reportsAt) report(s, c, rng, say);
    const fair = fairPrice(s, c) * (1 + c.sentiment);
    const pull = (fair - c.price) / c.price * 0.08;
    c.price = Math.max(50, Math.round(c.price * (1 + market * (0.6 + sec.vol * 10) + sectorMove[c.sector] + pull + rng.normal(0, sec.vol * 0.7))));
    c.sentiment *= 0.93;
    c.growth = clamp(c.growth + (sec.growth + (c.quality - 0.5) * 0.08 - c.growth) * 0.01 + rng.normal(0, 0.002), -0.08, 0.35);
    c.history = [...c.history, c.price].slice(-52);
    const ch = c.price / before - 1;
    idx += ch;
    movers.push({ c, ch });
  }
  const n = Object.keys(ex.companies).length || 1;
  ex.index = [...ex.index, Math.round((ex.index.at(-1) ?? 100) * (1 + idx / n) * 100) / 100].slice(-104);
  // The paper: your shares that moved a lot, plus the week's biggest mover.
  for (const { c, ch } of movers) {
    if (yourShares(s, c) > 0 && Math.abs(ch) >= 0.08) say(`📈 ${c.name} ${ch > 0 ? "jumps" : "drops"} ${pctTxt(ch)} this week.`, ch > 0 ? "good" : "bad",
      storyOf(s, c, { headline: `${c.name} ${ch > 0 ? "jumps" : "drops"} ${pctTxt(ch)}`, body: `Shares now ${fmt(c.price)}. Your stake is worth ${fmt(yourShares(s, c) * c.price)}.`, importance: 40 + Math.min(30, Math.abs(ch) * 150) }));
  }
  // The week's biggest movers you don't own fill the paper when your own news is thin.
  const others = movers.filter((m) => yourShares(s, m.c) === 0).sort((a, b) => Math.abs(b.ch) - Math.abs(a.ch)).slice(0, 3);
  others.forEach((top, k) => {
    say(`📈 ${top.c.name} ${top.ch > 0 ? "climbs" : "slides"} ${pctTxt(top.ch)}.`, "neutral",
      storyOf(s, top.c, { headline: `${top.c.name} ${top.ch > 0 ? "climbs" : "slides"} ${pctTxt(top.ch)}`, body: `${top.c.about} Shares now ${fmt(top.c.price)}.`, importance: 18 - k * 2 + Math.min(10, Math.abs(top.ch) * 100) }));
  });
  otherBoards(s, mr, say);
}

function report(s: GameState, c: ListedCo, rng: Rng, say: Say): void {
  const sec = LISTED_SECTORS[c.sector];
  c.revenueQ = Math.round(c.revenueQ * (1 + c.growth / 4 + rng.normal(0, 0.02) + clamp(marketGap(s), -2, 2) * 0.005));
  c.margin = clamp(c.margin + (sec.margin * (0.6 + c.quality * 0.8) - c.margin) * 0.1 + rng.normal(0, 0.006), -0.05, 0.45);
  const eps = epsNow(c);
  const expected = c.expectedEps;
  const surprise = expected > 0 ? eps / expected - 1 : 0;
  c.sentiment = clamp(c.sentiment + clamp(surprise, -0.3, 0.3) * 1.2, -0.35, 0.35);
  c.results = [...c.results, { week: s.week, eps, expected, revenue: c.revenueQ }].slice(-8);
  c.lastEps = eps;
  c.expectedEps = Math.round(Math.max(eps, 1) * (1 + c.growth / 4));
  const profit = Math.round(eps * c.shares);
  const dps = eps > 0 ? Math.round(eps * c.payout) : 0;
  c.lastDps = dps;
  c.cash += profit - dps * c.shares;
  const mine = yourShares(s, c);
  if (dps > 0 && mine > 0) {
    const paid = Math.round(dps * mine);
    post(s.entities[s.mainCompanyId]!, [["cash", paid], ["other_income", -paid]]);
    c.yourDividends += paid;
  }
  fundDividends(s, c, dps);
  if (mine > 0 || Math.abs(surprise) > 0.12) {
    const beat = surprise > 0.02, miss = surprise < -0.02;
    say(`📊 ${c.name} ${beat ? "beats" : miss ? "misses" : "meets"} expectations: profit ${fmt(profit)} on ${fmt(c.revenueQ)} of sales.${dps > 0 && mine > 0 ? ` Your dividend: ${fmt(dps * mine)}.` : ""}`, beat ? "good" : miss ? "bad" : "neutral",
      storyOf(s, c, {
        headline: beat ? `${c.name} beats its forecast` : miss ? `${c.name} falls short of the forecast` : `${c.name} delivers as expected`,
        body: `Profit ${surprise >= 0 ? "up" : "down"} ${pctTxt(surprise)} against what the market expected, at ${fmt(profit)} on ${fmt(c.revenueQ)} of sales.${dps > 0 && mine > 0 ? ` Your dividend: ${fmt(Math.round(dps * mine))}.` : ""}`,
        chip: dps > 0 && mine > 0 ? { label: "Dividend", amount: Math.round(dps * mine) } : undefined,
        importance: mine > 0 ? 50 + Math.min(25, Math.abs(surprise) * 100) : 20,
      }));
  }
}

// ───────────────────────── Trading ─────────────────────────

/** Price impact of trading `frac` of the company: the bigger the order, the more it moves the price. */
const impactOf = (frac: number) => frac * 1.5;

export function quoteBuy(s: GameState, c: ListedCo, amount: Cents) {
  const avg = c.price * (1 + FEE);
  let shares = Math.floor(amount / avg);
  const frac = shares / c.shares;
  const avgWithImpact = c.price * (1 + FEE + impactOf(frac) / 2);
  shares = Math.floor(amount / avgWithImpact);
  return { shares, cost: Math.round(shares * avgWithImpact), avg: Math.round(avgWithImpact) };
}
export function quoteSell(s: GameState, c: ListedCo, shares: number) {
  const frac = shares / c.shares;
  const avg = c.price * (1 - FEE - impactOf(frac) / 2);
  return { shares, proceeds: Math.round(shares * avg), avg: Math.round(avg) };
}
/** Most you can still buy (money aside): the stake cap and the shares other people sell. */
export function maxBuyShares(s: GameState, c: ListedCo): number {
  const cap = Math.floor(stakeCap(s, c) * c.shares) - yourShares(s, c);
  return Math.max(0, Math.min(cap, (c.holders.public ?? 0) + (c.holders.funds ?? 0)));
}

export type TradeKind = { side: "buy"; amount: Cents } | { side: "sell"; shares: number };

export function tradeShares(s: GameState, companyId: string, t: TradeKind, say: Say): string | null {
  const c = listedOf(s, companyId);
  if (!c) return "No such company.";
  // Your company pays and receives.
  const holding = s.entities[s.mainCompanyId]!;
  const before = yourStake(s, c);
  if (t.side === "buy") {
    if (t.amount <= 0) return "Pick an amount.";
    if (holding.ledger.cash < t.amount) return `Your company has ${fmt(holding.ledger.cash)} in cash.`;
    const q = quoteBuy(s, c, t.amount);
    const max = maxBuyShares(s, c);
    if (max <= 0) return c.seated ? "Nobody is selling right now." : `Without a board seat you can own at most ${Math.round(NO_SEAT_CAP * 100)}%. Your seat comes at the next board meeting once you hold 5%.`;
    const shares = Math.min(q.shares, max);
    if (shares <= 0) return "That doesn't buy a single share.";
    const cost = Math.round(shares * q.avg);
    const fromPublic = Math.min(shares, c.holders.public ?? 0);
    c.holders.public = (c.holders.public ?? 0) - fromPublic;
    c.holders.funds = (c.holders.funds ?? 0) - (shares - fromPublic);
    c.holders[s.holdingId] = yourShares(s, c) + shares;
    c.yourCost += cost;
    // The price ends where you paid on average (before fees): no paper gain from your own order.
    c.price = Math.round(c.price * (1 + impactOf(shares / c.shares) / 2));
    post(holding, [["investments", cost], ["cash", -cost]]);
    const after = yourStake(s, c);
    // Only the highest line you crossed makes the paper.
    const line = [0.5, 0.25, 0.15, 0.1, 0.05].find((x) => before < x && after >= x);
    if (line) {
      c.sentiment = clamp(c.sentiment + 0.03, -0.35, 0.35);
      const who = s.companyName ? `The owner of ${s.companyName}` : "A buyer";
      say(`📣 You now own ${(after * 100).toFixed(1)}% of ${c.name}.`, "neutral",
        storyOf(s, c, { headline: `${who} passes ${Math.round(line * 100)}% of ${c.name}`, body: line >= 0.5 ? `With ${(after * 100).toFixed(1)}% you now control ${c.name}.` : !c.seated ? `The stake is now ${(after * 100).toFixed(1)}%. A board seat follows at the next meeting.` : `The stake is now ${(after * 100).toFixed(1)}%. The market takes note.`, badge: "you", kind: "other", importance: line >= 0.5 ? 88 : 45 + line * 60 }));
    }
    say(`🧾 Bought ${shares.toLocaleString("en-US")} ${c.ticker} for ${fmt(cost)}. You own ${(after * 100).toFixed(2)}%.`, "neutral");
    return null;
  }
  const mine = yourShares(s, c);
  const shares = Math.min(Math.floor(t.shares), mine);
  if (shares <= 0) return "You have no shares to sell.";
  const q = quoteSell(s, c, shares);
  const costPart = Math.round(c.yourCost * (shares / mine));
  c.holders[s.holdingId] = mine - shares;
  if (c.holders[s.holdingId] === 0) delete c.holders[s.holdingId];
  c.holders.public = (c.holders.public ?? 0) + shares;
  c.yourCost -= costPart;
  c.price = Math.max(50, Math.round(c.price * (1 - impactOf(shares / c.shares) / 2)));
  post(holding, [["cash", q.proceeds], ["investments", -costPart], ["other_income", costPart - q.proceeds]]);
  if (yourStake(s, c) < LISTED_SEAT_FROM) c.seated = false;
  say(`🧾 Sold ${shares.toLocaleString("en-US")} ${c.ticker} for ${fmt(q.proceeds)} (${q.proceeds >= costPart ? "gain" : "loss"} ${fmt(Math.abs(q.proceeds - costPart))}).`, q.proceeds >= costPart ? "good" : "bad",
    storyOf(s, c, { headline: `Your company sells ${shares.toLocaleString("en-US")} shares of ${c.name}`, body: `${fmt(q.proceeds)} comes in: a ${q.proceeds >= costPart ? "gain" : "loss"} of ${fmt(Math.abs(q.proceeds - costPart))} on what you paid.`, badge: "you", kind: "sale", chip: { label: "Sale", amount: q.proceeds }, importance: 60 }));
  return null;
}

// ───────────────────────── Board decisions ─────────────────────────

export type ListedBump = { growth?: number; margin?: number; payout?: number; sentiment?: number; cashQ?: number; buyback?: number; issue?: number; quality?: number };

export function applyListedBump(c: ListedCo, b: ListedBump): void {
  if (b.growth) c.growth = clamp(c.growth + b.growth, -0.1, 0.4);
  if (b.margin) c.margin = clamp(c.margin + b.margin, -0.05, 0.45);
  if (b.payout) c.payout = clamp(c.payout + b.payout, 0, 0.95);
  if (b.quality) c.quality = clamp(c.quality + b.quality, 0.05, 0.95);
  if (b.cashQ) c.cash += Math.round(c.revenueQ * b.cashQ);
  if (b.buyback) {
    const n = Math.min(c.holders.public ?? 0, Math.round(c.shares * b.buyback));
    const cost = Math.round(n * c.price);
    if (n > 0 && c.cash > cost) { c.cash -= cost; c.holders.public = (c.holders.public ?? 0) - n; c.shares -= n; }
  }
  if (b.issue) {
    const n = Math.round(c.shares * b.issue);
    c.cash += Math.round(n * c.price * 0.95);
    c.holders.public = (c.holders.public ?? 0) + n;
    c.shares += n;
  }
  if (b.sentiment) c.sentiment = clamp(c.sentiment + b.sentiment, -0.35, 0.35);
}

interface ListedDef {
  title: string;
  blocked(c: ListedCo): string | null;
  weight(c: ListedCo): number;
  question(c: ListedCo): string;
  facts(c: ListedCo): BoardFact[];
  options: [string, string, Tag[], ListedBump][];
  pick(c: ListedCo): number;
}
const f$ = (label: string, value: string, tone?: BoardFact["tone"]): BoardFact => ({ label, value, ...(tone ? { tone } : {}) });
const cashFact = (c: ListedCo) => f$("Cash", `${(c.cash / Math.max(1, c.revenueQ)).toFixed(1)} quarters of sales`, c.cash < c.revenueQ * 0.25 ? "bad" : undefined);
const growthFact = (c: ListedCo) => f$("Growth", `${(c.growth * 100).toFixed(1)}% a year`, c.growth < 0 ? "bad" : c.growth > 0.1 ? "good" : undefined);
const marginFact = (c: ListedCo) => f$("Margin", `${(c.margin * 100).toFixed(1)}%`, c.margin < 0.03 ? "bad" : undefined);

export const LISTED_DECISIONS: Record<string, ListedDef> = {
  buyback: {
    title: "Share buyback", blocked: (c) => (c.cash < c.revenueQ * 0.3 ? "Not enough cash." : null), weight: (c) => (c.cash > c.revenueQ ? 1.2 : 0.4),
    question: (c) => `Should ${c.name} buy back its own shares?`, facts: (c) => [cashFact(c), f$("Price vs a year ago", `${pctSign(c.price / (c.history[0] ?? c.price) - 1)}`)],
    options: [["Buy back 5%", "Fewer shares, more profit per share; uses cash.", ["payout"], { buyback: 0.05, sentiment: 0.04 }], ["Buy back 2%", "A smaller step.", ["payout", "cash"], { buyback: 0.02, sentiment: 0.015 }], ["No", "Keep the cash.", ["cash"], {}]],
    pick: (c) => (c.cash > c.revenueQ * 1.2 ? 1 : 2),
  },
  new_shares: {
    title: "Raise money with new shares", blocked: () => null, weight: (c) => (c.cash < c.revenueQ * 0.3 ? 1.5 : 0.3),
    question: (c) => `Should ${c.name} sell new shares?`, facts: (c) => [cashFact(c), growthFact(c)],
    options: [["Sell 10% new shares", "Cash for growth; every owner is diluted.", ["growth"], { issue: 0.1, growth: 0.03, sentiment: -0.04 }], ["Sell 5%", "Smaller.", ["growth", "cash"], { issue: 0.05, growth: 0.012, sentiment: -0.015 }], ["No", "No dilution.", ["payout"], {}]],
    pick: (c) => (c.cash < c.revenueQ * 0.25 ? 1 : 2),
  },
  dividend_policy: {
    title: "Dividend policy", blocked: (c) => (c.lastEps <= 0 ? "No profit to share." : null), weight: () => 0.9,
    question: (c) => `What should ${c.name} do with its dividend?`, facts: (c) => [f$("Paid out", `${Math.round(c.payout * 100)}% of profit`), cashFact(c)],
    options: [["Raise it", "Owners get more; less left to grow.", ["payout"], { payout: 0.15, growth: -0.01, sentiment: 0.02 }], ["Keep it", "Nothing changes.", ["cash"], {}], ["Cut it", "Keep cash for growth.", ["growth"], { payout: -0.15, growth: 0.012, sentiment: -0.03 }]],
    pick: () => 1,
  },
  guidance: {
    title: "Guidance for next year", blocked: () => null, weight: () => 0.8,
    question: (c) => `What should ${c.name} promise the market for next year?`, facts: (c) => [growthFact(c), marginFact(c)],
    options: [["A bold forecast", "Shares up now; a miss later hurts.", ["growth"], { sentiment: 0.06, quality: -0.02 }], ["A careful forecast", "Easy to beat.", ["cash"], { sentiment: -0.01, quality: 0.02 }], ["No forecast", "Nothing changes.", [], {}]],
    pick: () => 1,
  },
  new_market: {
    title: "A new country", blocked: () => null, weight: (c) => (c.growth < 0.04 ? 1.2 : 0.6),
    question: (c) => `Should ${c.name} expand into a new country?`, facts: (c) => [growthFact(c), marginFact(c), cashFact(c)],
    options: [["Enter three countries", "Growth up; margin down for a while.", ["growth"], { growth: 0.05, margin: -0.02, cashQ: -0.15 }], ["Start with one country", "A smaller step.", ["growth", "cash"], { growth: 0.02, margin: -0.006, cashQ: -0.05 }], ["Stay at home", "Nothing changes.", ["cash"], {}]],
    pick: (c) => (c.cash > c.revenueQ * 0.6 ? 1 : 2),
  },
  cut_costs: {
    title: "Cut costs", blocked: () => null, weight: (c) => (c.margin < LISTED_SECTORS[c.sector].margin * 0.8 ? 1.4 : 0.4),
    question: (c) => `Should ${c.name} cut costs?`, facts: (c) => [marginFact(c), growthFact(c)],
    options: [["Deep cuts", "Margin up; growth and morale suffer.", ["cash"], { margin: 0.03, growth: -0.02, quality: -0.03 }], ["Trim", "A little better margin.", ["cash", "people"], { margin: 0.01, growth: -0.004 }], ["No", "Keep investing.", ["growth"], {}]],
    pick: (c) => (c.margin < LISTED_SECTORS[c.sector].margin * 0.7 ? 1 : 2),
  },
  acquisition: {
    title: "Buy a rival", blocked: (c) => (c.cash < c.revenueQ * 0.5 ? "Not enough cash." : null), weight: (c) => (c.cash > c.revenueQ ? 0.9 : 0.2),
    question: (c) => `Should ${c.name} buy a smaller rival?`, facts: (c) => [cashFact(c), growthFact(c)],
    options: [["Buy it", "More sales and growth; costs half a quarter of sales.", ["growth"], { growth: 0.035, margin: -0.01, cashQ: -0.5 }], ["Take a stake", "Smaller step.", ["growth", "cash"], { growth: 0.01, cashQ: -0.15 }], ["No", "Keep the cash.", ["cash"], {}]],
    pick: () => 2,
  },
  ceo: {
    title: "The chief executive", blocked: () => null, weight: (c) => (c.quality < 0.4 ? 1.3 : 0.3),
    question: (c) => `Should ${c.name} replace its chief executive?`, facts: (c) => [marginFact(c), growthFact(c), f$("Last results", c.results.at(-1) ? `${pctSign(c.results.at(-1)!.eps / Math.max(1, c.results.at(-1)!.expected) - 1)} vs forecast` : "—")],
    options: [["Hire a new one", "A fresh start; costs a quarter of turmoil.", ["growth"], { quality: 0.15, sentiment: -0.02, growth: -0.005 }], ["A coach and a deputy", "A smaller fix.", ["people"], { quality: 0.05 }], ["Keep the current one", "Nothing changes.", ["cash"], {}]],
    pick: () => 2,
  },
  spin_off: {
    title: "Split the company", blocked: () => null, weight: () => 0.4,
    question: (c) => `Should ${c.name} split off a business unit?`, facts: (c) => [marginFact(c), growthFact(c)],
    options: [["Spin it off", "Shares often rise; sales drop.", ["payout"], { sentiment: 0.05, growth: -0.01, margin: 0.01 }], ["Sell the unit", "Cash in; a bit less growth.", ["cash"], { cashQ: 0.4, growth: -0.015 }], ["Keep it", "Nothing changes.", ["growth"], {}]],
    pick: () => 2,
  },
  research: {
    title: "Research budget", blocked: () => null, weight: (c) => (["tech", "health", "energy"].includes(c.sector) ? 1 : 0.4),
    question: (c) => `How much should ${c.name} spend on research?`, facts: (c) => [growthFact(c), marginFact(c)],
    options: [["Double it", "Growth later; margin now.", ["growth"], { growth: 0.03, margin: -0.015 }], ["A bit more", "Small step.", ["growth", "cash"], { growth: 0.01, margin: -0.004 }], ["Keep it", "Nothing changes.", ["cash"], {}]],
    pick: () => 2,
  },
};
const pctSign = (x: number) => `${x >= 0 ? "+" : "−"}${Math.abs(Math.round(x * 100))}%`;

const opt = (label: string, hint: string, tags: Tag[]): BoardOption => ({ label, hint, tags });
export function buildListedDecision(s: GameState, c: ListedCo, kind: string, yours = false): BoardDecision {
  const d = LISTED_DECISIONS[kind]!;
  return {
    id: `bd${s.nextId++}`, kind, question: d.question(c), facts: d.facts(c),
    options: d.options.map(([l, h, t]) => opt(l, h, t)), pick: d.pick(c), data: {}, ...(yours ? { yours } : {}),
  };
}
/** The effect of a decision, scaled by how well it fits the moment (applied when the news is out). */
export function listedEffect(c: ListedCo, kind: string, option: number, fit: number): ListedBump | null {
  const e = LISTED_DECISIONS[kind]?.options[option]?.[3];
  if (!e) return null;
  const b: ListedBump = { ...e };
  for (const k of ["growth", "margin", "quality", "sentiment"] as const) {
    const v = b[k];
    if (v) b[k] = v > 0 ? v * (1 + fit * 0.7) : v * (1 - fit * 0.4);
  }
  b.sentiment = (b.sentiment ?? 0) + fit * 0.03;
  return b;
}
export function listedAgenda(_s: GameState, c: ListedCo) {
  return Object.entries(LISTED_DECISIONS).map(([kind, d]) => {
    const blocked = d.blocked(c);
    return { kind, title: d.title, reading: blocked ? `Not now: ${blocked}` : d.facts(c).map((x) => `${x.label}: ${x.value}`).join(" · "), blocked };
  }).sort((a, b) => Number(!!a.blocked) - Number(!!b.blocked));
}
export function listedMeetingKinds(_s: GameState, c: ListedCo, rng: Rng): string[] {
  const pool = Object.keys(LISTED_DECISIONS).filter((k) => !LISTED_DECISIONS[k]!.blocked(c) && k !== c.board.requested);
  const out: string[] = [];
  const n = rng.int(1, 2);
  for (let i = 0; i < n && pool.length; i++) {
    const w = pool.map((k) => LISTED_DECISIONS[k]!.weight(c));
    let r = rng.range(0, w.reduce((a, b) => a + b, 0)), idx = 0;
    while (r > w[idx]! && idx < pool.length - 1) { r -= w[idx]!; idx++; }
    out.push(pool.splice(idx, 1)[0]!);
  }
  return out;
}
/** Situation for the fit of a decision. */
export function listedSituation(c: ListedCo) {
  return { tight: c.cash < c.revenueQ * 0.3, room: c.cash > c.revenueQ, people: c.quality < 0.4, demand: c.growth > LISTED_SECTORS[c.sector].growth };
}
export const fmtListed = fmt;

/** Boards you don't sit on decide too; one makes the paper each week. */
function otherBoards(s: GameState, rng: Rng, say: Say): void {
  const pool = Object.values(s.exchange!.companies).filter((c) => yourShares(s, c) === 0);
  if (!pool.length || !rng.chance(0.8)) return;
  const c = rng.pick(pool);
  const kinds = Object.keys(LISTED_DECISIONS).filter((k) => !LISTED_DECISIONS[k]!.blocked(c));
  if (!kinds.length) return;
  const kind = rng.pick(kinds);
  const def = LISTED_DECISIONS[kind]!;
  const option = rng.chance(0.6) ? def.pick(c) : rng.int(0, def.options.length - 1);
  const fit = clamp(rng.normal(0, 0.45), -1, 1);
  const b = listedEffect(c, kind, option, fit);
  if (b) applyListedBump(c, b);
  const [label, desc] = def.options[option]!;
  say(`🗳️ ${c.name}'s board: "${label}".`, "neutral",
    storyOf(s, c, { headline: `${c.name}'s board votes "${label}"`, body: `${def.question(c)} ${desc} Analysts call it a ${fit > 0.25 ? "smart" : fit < -0.25 ? "risky" : "fair"} move.`, kind: "vote", importance: 15 }));
}
