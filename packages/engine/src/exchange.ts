import { nameFor, nameFrom } from "./data/names";
import { marketFear } from "./crisisdata";
import { noteMoney } from "./moneyNotes";
import { cents, type Cents } from "./money";
import { fundDividends, fundSharesIn } from "./funds";
import { payTaxNow } from "./finance";
import { Rng } from "./rng";
import { post } from "./ledger";
import { gapOf } from "./economy";
import { LISTED, LISTED_SECTORS, LISTED_SECTOR_IDS, type CoInfo, type CoTag, type ListedSector } from "./data/listed";
import { RESULT_HEADS } from "./data/marketNews";
import { marketWeek, tell } from "./marketNews";
import type { BoardDecision, BoardFact, BoardOption, CompanyBoard, Director, Leaning, Tag } from "./boards";
import type { EconomyPhase, GameState, NewsItem, RateArea, Story } from "./types";

export { LISTED_SECTORS, type ListedSector, type CoTag } from "./data/listed";
type Say = (t: string, tone: NewsItem["tone"], story?: Story) => void;

// ───────────────────────── Types ─────────────────────────

/** Something that was in the paper about a company. */
export interface CoNews { week: number; text: string; /** What the news did to the price: 0.05 = up 5%. */ move: number }
/** A story that is not over yet: everyone knows when it ends, nobody knows how. */
export interface CoStory {
  /** A kind from `ARCS`, or "talks", "bid" (someone buys the company) or "rescue" (it may go under). */
  kind: string;
  week: number;
  due: number;
  label: string;
  /** Names and numbers that have to stay the same until the end. */
  data: Record<string, string>;
  /** Paid for every share if the bid goes through. */
  offer?: Cents;
  buyerId?: string;
  raised?: boolean;
}

export interface ListedCo {
  /** The last week you bought shares yourself, or chose to keep them: the representative leaves those alone for a while. */
  bought?: number;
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
  tags: CoTag[];
  /** What investors think of it, on top of its numbers (a logarithm: 0.1 = about 10% more). News moves it. */
  lift: number;
  /** The last ten times it was in the paper, newest first. */
  news: CoNews[];
  story: CoStory | null;
  /** Came to the exchange during the game. */
  listedWeek?: number;
  /** One share became this many (0.1 = ten became one). */
  split?: { week: number; k: number };
}

export interface Headline { week: number; head: string; body: string; move?: number; listedId?: string; sector?: ListedSector; logo?: { icon: string; color: string } }
export interface Exchange {
  companies: Record<string, ListedCo>;
  /** Market index, weekly (100 = start). */
  index: number[];
  /** How dear or cheap all shares are, and each sector on top of that (logarithms). */
  mult: number;
  sectors: Partial<Record<ListedSector, number>>;
  /** 0 = calm, 1 = panic. Prices swing more when it is high. */
  fear: number;
  /** The economy as investors last saw it. */
  seen: { phase: EconomyPhase; rates: Record<RateArea, number> } | null;
  /** Votes and meetings that move whole sectors. */
  dates: { id: string; due: number; label: string }[];
  /** Companies that will list. */
  coming: { info: CoInfo; due: number; cap: Cents }[];
  headlines: Headline[];
  /** When each kind of news was last used, so it does not come back too soon. */
  last: Record<string, number>;
  /** Names that have been on the exchange, for good. */
  used: string[];
  nextNo: number;
}

// ───────────────────────── Data ─────────────────────────

const COLORS = ["#e9a23b", "#d16ba5", "#8e6cd1", "#22b8cf", "#4cc38a", "#f06d4f", "#c99a3c", "#5b8def", "#b5c94a", "#e05d8c", "#3fb6a8", "#f2c14e"];
/** Who sits on a board of seven, next to the chief executive. */
const DIRECTOR_POOL: Leaning[] = ["payout", "numbers", "growth", "cash", "numbers", "people", "payout", "growth", "cash"];
const DIRECTOR_NOTES: Record<Leaning, string[]> = {
  payout: ["For a pension fund.", "For a family trust.", "For the widows' fund of the navy.", "Lives from dividends, and says so."],
  numbers: ["Former regulator.", "Former chief executive.", "Professor of finance.", "Wrote the book about bad mergers."],
  growth: ["For a growth fund.", "Tech investor.", "Founded two companies, sold three.", "Never saw a map without wanting the rest of it."],
  cash: ["Chairs the audit committee.", "Former banker.", "Was there in the last crash.", "Asks what it costs. Always."],
  people: ["Ran a union.", "Started on the factory floor.", "Ran a hospital with 9,000 people.", "Knows the porter by name."],
  loyal: ["Friend of the house."],
};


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

/** Sales a year from which a company starts to run out of new customers, and how many times that is as big as anybody gets. Both grow with prices. */
const GIANT = { from: cents(400e9), span: 4, world: 0.025 };
/** How much its size holds a company back, 0..1. Nobody keeps doubling: at some point everybody is a customer already. */
export const tooBig = (s: Pick<GameState, "week">, c: Pick<ListedCo, "revenueQ">): number => clamp(Math.log((c.revenueQ * 4) / (GIANT.from * Math.pow(1.03, s.week / 52))) / Math.log(GIANT.span), 0, 1);
/** The growth a company leans towards: that of its sector, more when it is run well, and that of the world when it is a giant. */
const usualGrowth = (s: GameState, c: ListedCo): number => { const g = LISTED_SECTORS[c.sector].growth + (c.quality - 0.5) * 0.08; return g - Math.max(0, g - GIANT.world) * tooBig(s, c); };

/** What the company is worth on its numbers alone: a year's profit at the normal price of its sector, more for growth. */
export function numbersPrice(s: GameState, c: ListedCo): Cents {
  const sec = LISTED_SECTORS[c.sector];
  // Fast growth fades in a few years, so a point more of it is worth about two points in the price.
  const pe = sec.pe * clamp(1 + (c.growth - sec.growth) * 2, 0.4, 2.5);
  // A bad year does not make a company worthless: it still has its shops, brands and clients.
  const eps = (c.revenueQ * Math.max(c.margin, sec.margin * 0.3)) / c.shares;
  return Math.max(50, Math.round((eps * 4 * pe + (Math.max(0, c.cash) / c.shares) * 0.3) * Math.exp(climate(s, c))));
}
/** What the mood of the whole market and of its sector does to a share. */
const climate = (s: GameState, c: ListedCo) => LISTED_SECTORS[c.sector].beta * (s.exchange?.mult ?? marketTarget(s)) + (s.exchange?.sectors?.[c.sector] ?? 0);
/** The same with what investors think of the company. Without news the price stays close to this. */
export const fairPrice = (s: GameState, c: ListedCo): Cents => Math.max(50, Math.round(numbersPrice(s, c) * Math.exp(c.lift ?? 0)));
const marketGap = (s: GameState) => { try { return gapOf(s, "new_york"); } catch { return 0; } };
/** Shares are dearer in good times: a boom adds about a tenth, a recession takes a quarter. */
export const marketTarget = (s: GameState) => clamp(marketGap(s), -1.3, 1.3) * 0.26 + marketFear(s);

/** How the exchange feels, for people. */
export function marketMood(ex: Exchange): { label: string; tone: "good" | "bad" | "neutral"; note: string } {
  const before = ex.index.at(-14) ?? ex.index[0] ?? 100, run = (ex.index.at(-1) ?? 100) / before - 1;
  if (ex.fear > 0.62) return { label: "Panic", tone: "bad", note: "Prices swing wildly. Good companies get cheap too." };
  if (ex.fear > 0.36) return { label: "Nervous", tone: "bad", note: "Bad news hits harder than usual." };
  if (run > 0.08) return { label: "Cheerful", tone: "good", note: "Almost everything goes up. That never lasts for ever." };
  if (run < -0.08) return { label: "Gloomy", tone: "bad", note: "Shares have been falling for months." };
  return { label: "Calm", tone: "neutral", note: "Prices follow the news of each company." };
}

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

export interface NewCo { id: string; cap?: Cents; /** Listed during the game: no past prices. */ fresh?: boolean; color?: string }
/** A company as it comes on the exchange, worth what its numbers say. */
export function makeListed(s: GameState, info: CoInfo, o: NewCo): ListedCo {
  const [sector, ticker, name, about, tags] = info, rng = Rng.fromSeed(s.seed, `listed:${ticker}`), sec = LISTED_SECTORS[sector];
  const size = Math.exp(rng.range(Math.log(3e8), Math.log(3e10))) * 100, cap = o.cap ?? size;
  const quality = clamp(rng.normal(0.5, 0.15), 0.1, 0.9), margin = clamp(sec.margin * (0.6 + quality * 0.8) * rng.range(0.85, 1.15), 0.01, 0.45);
  const growth = clamp(sec.growth + (quality - 0.5) * 0.08 + rng.normal(0, 0.025), -0.04, 0.3), shares = Math.max(1000, Math.round(cap / cents(rng.range(12, 160))));
  const revenueQ = Math.round(cap / (margin * 4 * sec.pe * (1 + (growth - sec.growth) * 2))), k = [...ticker].reduce((a, x) => a * 31 + x.charCodeAt(0), 7);
  const c: ListedCo = {
    id: o.id, ticker, name, sector, about, logo: { icon: sec.icon, color: o.color ?? COLORS[k % COLORS.length]! }, tags: [...tags],
    shares, price: 100, history: [], revenueQ, margin, growth, payout: clamp(sec.payout + rng.normal(0, 0.1), 0, 0.9), quality,
    expectedEps: 0, lastEps: 0, lastDps: 0, cash: Math.round(revenueQ * rng.range(0.2, 0.8)), sentiment: 0, reportsAt: o.fresh ? (s.week + rng.int(5, 12)) % 13 : rng.int(0, 12),
    holders: { public: Math.round(shares * 0.7), funds: Math.round(shares * 0.2), founders: shares - Math.round(shares * 0.7) - Math.round(shares * 0.2) },
    yourCost: 0, yourDividends: 0, seated: false, directors: [],
    board: { companyId: o.id, nextMeetingWeek: s.week + rng.int(1, 13), meeting: null, requested: null, autoVote: false, votes: 0, passed: 0, log: [] },
    results: [], lift: 0, news: [], story: null, ...(o.fresh ? { listedWeek: s.week } : {}),
  };
  c.lastEps = epsNow(c);
  c.expectedEps = nextEps(c);
  c.lastDps = Math.max(0, Math.round(c.lastEps * c.payout));
  const pool = DIRECTOR_POOL.slice();
  for (let i = pool.length - 1; i > 0; i--) { const j = rng.int(0, i); [pool[i], pool[j]] = [pool[j]!, pool[i]!]; }
  c.directors = [{ id: `${o.id}:ceo`, name: nameFrom(rng.next(), s.startCity, [], { away: 1 }), leaning: "numbers", note: "Chief executive." }];
  for (const [i, leaning] of pool.slice(0, LISTED_SEATS - 1).entries()) {
    const key = `${s.seed}:${o.id}:${i}`, notes = DIRECTOR_NOTES[leaning].filter((x) => !c.directors.some((d) => d.note === x));
    c.directors.push({ id: `${o.id}:d${i}`, name: nameFor(key, s.startCity, [], { away: 1, apart: c.directors.map((d) => d.name) }), leaning, note: notes[(k + i * 3) % notes.length]! });
  }
  // Not every share costs what the numbers say: some are loved, some forgotten.
  c.lift = o.fresh ? 0 : clamp(rng.normal(0, 0.16), -0.4, 0.4);
  c.price = fairPrice(s, c);
  if (o.fresh) { c.history = [c.price]; return c; }
  // A year of the past, so the charts aren't empty: the market, its own ups and downs, and a few big days.
  let p = c.price;
  for (let w = 0; w < 52; w++) {
    c.history.unshift(p);
    const all = Rng.fromSeed(s.seed, `past:${w}`).normal(0.001, 0.013) * sec.beta;
    p = Math.max(50, Math.round(p / Math.exp(all + rng.normal(0.0005, sec.vol * 0.6) + (rng.chance(0.07) ? rng.range(-0.11, 0.11) : 0))));
  }
  return c;
}

export function newExchange(s: GameState): Exchange {
  const companies: Record<string, ListedCo> = {};
  LISTED.forEach((info, i) => { const id = `lc${i + 1}`; companies[id] = makeListed(s, info, { id }); });
  return { companies, index: [100], ...freshMarket(s), used: LISTED.map((x) => x[1]), nextNo: LISTED.length + 1 };
}
const freshMarket = (s: GameState): Omit<Exchange, "companies" | "index" | "used" | "nextNo"> => ({ mult: marketTarget(s), sectors: {}, fear: 0.12, seen: null, dates: [], coming: [], headlines: [], last: {} });

/** Older saves had thirty companies and no news to speak of. Prices and your shares stay as they are; the new companies join. */
export function growExchange(s: GameState): void {
  const ex = s.exchange;
  if (!ex || ex.sectors) return;
  Object.assign(ex, freshMarket(s), { used: LISTED.map((x) => x[1]), nextNo: LISTED.length + 1 });
  for (const c of [...Object.values(ex.companies), ...Object.values(s.group ?? {})]) {
    const info = LISTED.find((x) => x[1] === c.ticker);
    c.tags = [...(info?.[4] ?? [])]; c.news = []; c.story = null; c.lift = 0; c.logo = { ...c.logo, icon: LISTED_SECTORS[c.sector].icon };
    c.lift = clamp(Math.log(c.price / (numbersPrice(s, c) * (1 + c.sentiment))), -1.2, 1.2);
    c.expectedEps = nextEps(c);
  }
  LISTED.forEach((info, i) => { if (i >= 30) { const id = `lc${i + 1}`; ex.companies[id] = makeListed(s, info, { id }); } });
}

// ───────────────────────── Weekly ─────────────────────────

const fmt = (c: Cents) => {
  const d = Math.abs(c / 100);
  const t = d >= 1e9 ? `$${(d / 1e9).toFixed(1)}B` : d >= 1e6 ? `$${(d / 1e6).toFixed(1)}M` : d >= 1e4 ? `$${Math.round(d / 1e3)}K` : `$${d.toFixed(2)}`;
  return c < 0 ? `−${t}` : t;
};
const pctTxt = (x: number) => `${Math.abs(Math.round(x * 1000) / 10)}%`;
export function storyOf(s: GameState, c: ListedCo, x: Omit<Story, "company" | "logo" | "tag" | "section"> & { section?: Story["section"] }): Story {
  return { company: c.name, logo: c.logo, tag: LISTED_SECTORS[c.sector].label, badge: yourShares(s, c) > 0 ? "hold" : undefined, section: "markets", listedId: c.id, kind: "market", ...x };
}

/**
 * News is in the price at once. What it changes about the company comes back in the results; what
 * the numbers can't explain is what investors now think of it. So there is no slow climb after
 * good news that anyone could simply ride along with. Only hype (`fades`) sinks back.
 */
export function shock(s: GameState, c: ListedCo, jump: number, bump?: ListedBump, fades = false): void {
  const before = fairPrice(s, c) * (1 + c.sentiment);
  if (bump) applyListedBump(c, bump);
  const rest = Math.log(1 + jump) - Math.log((fairPrice(s, c) * (1 + c.sentiment)) / before);
  if (fades) c.sentiment = clamp((1 + c.sentiment) * Math.exp(rest) - 1, -0.5, 0.6);
  else c.lift = clamp(c.lift + rest, -1.8, 1.8);
  c.price = Math.max(50, Math.round(c.price * (1 + jump)));
}

/** What a decision of the board does: the market sees through it at once. Returns the move of the price. */
export function priceIn(s: GameState, c: ListedCo, { sentiment = 0, ...b }: ListedBump): number {
  const before = fairPrice(s, c);
  applyListedBump(c, b);
  const real = Math.log(fairPrice(s, c) / before);
  const jump = clamp(Math.exp(real * 0.7) * (1 + sentiment) - 1, -0.22, 0.25);
  c.lift = clamp(c.lift + Math.log(1 + jump) - real, -1.8, 1.8);
  c.price = Math.max(50, Math.round(c.price * (1 + jump)));
  return jump;
}

export function runExchange(s: GameState, say: Say): void {
  const ex = s.exchange;
  if (!ex) return;
  const mr = Rng.fromSeed(s.seed, `mkt:${s.week}`), start = new Map(Object.values(ex.companies).map((c) => [c.id, c.price]));
  // The market and its sectors: they wander, and lean towards what the economy justifies.
  const swing = 0.7 + ex.fear * 2.2, mult0 = ex.mult, sectors0 = { ...ex.sectors };
  ex.mult = clamp(ex.mult + (marketTarget(s) - ex.mult) * 0.025 + mr.normal(0, 0.0115 * swing), -0.8, 0.5);
  for (const k of LISTED_SECTOR_IDS) ex.sectors[k] = clamp((ex.sectors[k] ?? 0) * 0.985 + mr.normal(0, 0.008 * swing), -0.5, 0.5);
  ex.fear = clamp(0.1 + (ex.fear - 0.1) * 0.86 + (marketGap(s) < -0.5 ? 0.025 : 0), 0, 1);
  for (const c of Object.values(ex.companies)) c.news = c.news.filter((x) => x.week > s.week - 60).slice(0, 10);
  marketWeek(s, say, (c, rng) => report(s, c, rng, say));
  otherBoards(s, mr, say);
  for (const c of Object.values(ex.companies)) {
    const rng = Rng.fromSeed(s.seed, `lc:${c.id}:${s.week}`), sec = LISTED_SECTORS[c.sector], left = c.story?.kind === "bid" ? c.story.due - s.week : -1;
    const all = sec.beta * (ex.mult - mult0) + (ex.sectors[c.sector] ?? 0) - (sectors0[c.sector] ?? 0), own = rng.normal(0, sec.vol * 0.5 * (0.75 + ex.fear));
    if (left >= 0 && c.story?.offer) {
      // Someone will pay a fixed price: the share waits just below it.
      const p = Math.max(50, Math.round(c.story.offer * (1 - 0.007 * left - 0.008) * (1 + rng.normal(0, 0.005))));
      c.lift = clamp(c.lift + Math.log(p / c.price) - all, -1.8, 1.8);
      c.price = p;
    } else {
      // Growth everyone expects is in the price week by week; the results then only bring the surprise.
      const drift = c.growth / 52, gap = Math.log((fairPrice(s, c) * (1 + c.sentiment)) / (c.price * Math.exp(all)));
      c.lift = clamp((c.lift + drift + own) * 0.997, -1.8, 1.8);
      c.price = Math.max(50, Math.round(c.price * Math.exp(all + drift + own + clamp(gap, -0.5, 0.5) * 0.06)));
    }
    c.sentiment *= 0.93;
    c.growth = clamp(c.growth + (usualGrowth(s, c) - c.growth) * (0.01 + 0.015 * tooBig(s, c)) + rng.normal(0, 0.0015), -0.08, 0.35);
    c.history = [...c.history, c.price].slice(-52);
    splitShare(s, c, say);
  }
  const moves = Object.values(ex.companies).filter((c) => start.has(c.id)).map((c) => ({ c, ch: (c.price * (c.split?.week === s.week ? c.split.k : 1)) / start.get(c.id)! - 1 }));
  const idx = moves.reduce((a, x) => a + x.ch, 0) / (moves.length || 1);
  ex.index = [...ex.index, Math.round((ex.index.at(-1) ?? 100) * (1 + idx) * 100) / 100].slice(-104);
  marketStory(s, idx, moves, say);
  ex.headlines = ex.headlines.filter((h) => h.week > s.week - 5).slice(0, 80);
}

/** How the week went for everybody, and shares that moved without any news. */
function marketStory(s: GameState, idx: number, moves: { c: ListedCo; ch: number }[], say: Say): void {
  const ex = s.exchange!, up = idx >= 0, rows = LISTED_SECTOR_IDS.map((k) => { const m = moves.filter((x) => x.c.sector === k); return { k, ch: m.reduce((a, x) => a + x.ch, 0) / (m.length || 1) }; }).sort((a, b) => b.ch - a.ch);
  const best = rows[0]!, worst = rows.at(-1)!, big = Math.abs(idx), since = [...ex.index.slice(0, -1)].reverse(), changes = since.slice(0, -1).map((v, i) => v / since[i + 1]! - 1);
  const n = changes.findIndex((x) => (up ? x >= idx : x <= idx)), rare = big >= 0.02 && (n < 0 ? changes.length : n) >= 12;
  const head = big < 0.004 ? "The market takes a breath" : big >= 0.05 ? `Shares ${up ? "soar" : "crash"} ${pctTxt(idx)}` : `${rare ? (up ? "Best" : "Worst") + " week in months: shares" : "Shares"} ${up ? "gain" : "lose"} ${pctTxt(idx)}`;
  const line = (r: typeof best) => `${LISTED_SECTORS[r.k].label} (${r.ch >= 0 ? "+" : "−"}${pctTxt(r.ch)})`;
  say(`📈 ${head}.`, "neutral", { headline: head, body: `${line(best)} did best, ${line(worst)} worst.${ex.fear > 0.36 ? " Investors are nervous." : ""}`, section: "markets", kind: "market", tag: "The market", market: true, move: idx, sides: { best: { label: LISTED_SECTORS[best.k].label, change: best.ch }, worst: { label: LISTED_SECTORS[worst.k].label, change: worst.ch } }, importance: Math.min(80, 10 + big * 1100) });
  // Told already, or too small to mention.
  const quiet = moves.filter(({ c }) => c.news[0]?.week !== s.week && c.story?.kind !== "bid");
  for (const { c, ch } of quiet) if (yourShares(s, c) > 0 && Math.abs(ch) >= 0.07) tell(s, say, c, `${c.name} ${ch > 0 ? "jumps" : "drops"} ${pctTxt(ch)} without news`, `Your shares are now worth ${fmt(yourShares(s, c) * c.price)}.`, ch, 0, false);
  for (const { c, ch } of quiet.filter((m) => yourShares(s, m.c) === 0 && Math.abs(m.ch) >= 0.08).sort((a, b) => Math.abs(b.ch) - Math.abs(a.ch)).slice(0, 1))
    tell(s, say, c, `${c.name} ${ch > 0 ? "climbs" : "slides"} ${pctTxt(ch)}, and nobody knows why`, `${c.about} There was no news this week.`, ch, -14, false);
}

/** Profit per share the market counts on for the next results. */
const nextEps = (c: ListedCo): Cents => {
  const goal = LISTED_SECTORS[c.sector].margin * (0.6 + c.quality * 0.8);
  return Math.round((c.revenueQ * (1 + c.growth / 4) * (c.margin + (goal - c.margin) * 0.1)) / c.shares);
};

function report(s: GameState, c: ListedCo, rng: Rng, say: Say): void {
  const sec = LISTED_SECTORS[c.sector], before = fairPrice(s, c), expected = c.expectedEps;
  c.revenueQ = Math.max(1000, Math.round(c.revenueQ * (1 + c.growth / 4 + rng.normal(0, 0.02) + clamp(marketGap(s), -2, 2) * 0.005)));
  c.margin = clamp(c.margin + (sec.margin * (0.6 + c.quality * 0.8) - c.margin) * 0.1 + rng.normal(0, 0.006 + sec.margin * 0.035), -0.05, 0.45);
  const eps = epsNow(c), surprise = clamp((eps - expected) / Math.max(Math.abs(expected), (c.revenueQ * sec.margin * 0.3) / c.shares, 1), -0.6, 0.6);
  c.results = [...c.results, { week: s.week, eps, expected, revenue: c.revenueQ }].slice(-8);
  c.lastEps = eps;
  c.expectedEps = nextEps(c);
  const profit = Math.round(eps * c.shares), dps = eps > 0 ? Math.round(eps * c.payout) : 0, mine = yourShares(s, c);
  c.lastDps = dps;
  c.cash += profit - dps * c.shares;
  // Half of a surprise is luck, and investors know that.
  const jump = clamp(surprise * 0.45 + rng.normal(0, 0.008), -0.22, 0.2);
  c.lift = clamp(c.lift + Math.log(before / fairPrice(s, c)), -1.8, 1.8);
  if (c.story?.kind !== "bid") shock(s, c, jump);
  if (dps > 0 && mine > 0) {
    const paid = Math.round(dps * mine);
    post(s.entities[s.mainCompanyId]!, [["cash", paid], ["other_income", -paid]]);
    c.yourDividends += paid;
    noteMoney(s, "Dividends from your shares", paid);
  }
  fundDividends(s, c, dps);
  const kind = surprise > 0.02 ? "beat" : surprise < -0.02 ? "miss" : "even";
  if (mine > 0 || Math.abs(surprise) > 0.09) {
    const heads = RESULT_HEADS[kind], head = heads[rng.int(0, heads.length - 1)]!.replace("{co}", c.name), got = dps > 0 && mine > 0 ? Math.round(dps * mine) : 0;
    tell(s, say, c, head, `${eps >= 0 ? `Profit ${fmt(profit)}` : `A loss of ${fmt(-profit)}`} on ${fmt(c.revenueQ)} of sales${kind === "even" ? ", as expected" : `: ${pctTxt(surprise)} ${surprise > 0 ? "above" : "below"} the forecast`}.${got ? ` You get ${fmt(got)} of dividend.` : ""}`, jump, -4, true,
      { icon: "📊", ...(got ? { chip: { label: "Dividend", amount: got } } : {}) });
  }
}

/** A very dear share is cut in pieces, a very cheap one glued together. Nobody gets richer or poorer. */
function splitShare(s: GameState, c: ListedCo, say: Say): void {
  const k = c.price > 90_000 ? 10 : c.price > 40_000 ? 4 : c.price < 200 && c.story?.kind !== "rescue" ? 0.1 : 1;
  if (k === 1 || c.story?.kind === "bid") return;
  const cut = (x: Cents) => Math.round(x / k), others = Object.entries(c.holders).filter(([h]) => h !== "public");
  c.price = Math.max(50, cut(c.price)); c.history = c.history.map(cut);
  c.expectedEps = cut(c.expectedEps); c.lastEps = cut(c.lastEps); c.lastDps = cut(c.lastDps);
  c.results = c.results.map((r) => ({ ...r, eps: cut(r.eps), expected: cut(r.expected) }));
  c.shares = Math.round(c.shares * k);
  for (const [h, n] of others) { c.holders[h] = Math.round(n * k); if (!c.holders[h]) delete c.holders[h]; }
  c.holders.public = c.shares - others.reduce((a, [h]) => a + (c.holders[h] ?? 0), 0);
  c.split = { week: s.week, k };
  tell(s, say, c, k > 1 ? `${c.name} cuts each share into ${k}` : `${c.name} turns ten shares into one`, k > 1 ? "One share had become too dear for small investors. Whoever had one now has more of them, together worth the same." : "The price looked too much like small change. Whoever had ten shares now has one, worth the same.", 0, 0, true, { icon: "✂️" });
}

// ───────────────────────── Trading ─────────────────────────

/** Price impact of trading `frac` of the company: the bigger the order, the more it moves the price. */
export const impactOf = (frac: number) => frac * 1.5;

export function quoteBuy(s: GameState, c: ListedCo, amount: Cents) {
  const avg = c.price * (1 + FEE);
  let shares = Math.floor(amount / avg);
  const frac = shares / c.shares;
  const avgWithImpact = c.price * (1 + FEE + impactOf(frac) / 2);
  shares = Math.floor(amount / avgWithImpact);
  return { shares, cost: Math.round(shares * avgWithImpact), avg: avgWithImpact };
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
    c.bought = s.week;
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
  const tax = payTaxNow(holding);
  if (yourStake(s, c) < LISTED_SEAT_FROM) c.seated = false;
  say(`🧾 Sold ${shares.toLocaleString("en-US")} ${c.ticker} for ${fmt(q.proceeds)} (${q.proceeds >= costPart ? "gain" : "loss"} ${fmt(Math.abs(q.proceeds - costPart))}).${tax ? ` Tax on your gain: ${fmt(tax)}.` : ""}`, q.proceeds >= costPart ? "good" : "bad",
    storyOf(s, c, { headline: `Your company sells ${shares.toLocaleString("en-US")} shares of ${c.name}`, body: `${fmt(q.proceeds)} comes in: a ${q.proceeds >= costPart ? "gain" : "loss"} of ${fmt(Math.abs(q.proceeds - costPart))} on what you paid.`, badge: "you", kind: "sale", chip: { label: "Sale", amount: q.proceeds }, importance: 60 }));
  return null;
}

// ───────────────────────── Board decisions ─────────────────────────

export type ListedBump = { growth?: number; margin?: number; payout?: number; sentiment?: number; cashQ?: number; buyback?: number; issue?: number; quality?: number; /** Sales at once: 0.03 = 3% more. */ sales?: number };

export function applyListedBump(c: ListedCo, b: ListedBump): void {
  if (b.growth) c.growth = clamp(c.growth + b.growth, -0.1, 0.4);
  if (b.sales) c.revenueQ = Math.round(c.revenueQ * (1 + b.sales));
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
  prices: {
    title: "Prices", blocked: () => null, weight: (c) => (c.margin < LISTED_SECTORS[c.sector].margin ? 1 : 0.6),
    question: (c) => `Should ${c.name} ask more for what it sells?`, facts: (c) => [marginFact(c), growthFact(c)],
    options: [["Ask 8% more", "More on every sale; some customers walk away.", ["cash"], { margin: 0.018, growth: -0.018 }], ["Ask 3% more", "Hardly anybody notices.", ["cash", "growth"], { margin: 0.006, growth: -0.005 }], ["Go 5% lower", "More customers, less on each.", ["growth"], { margin: -0.015, growth: 0.022 }]],
    pick: () => 1,
  },
  big_pay: {
    title: "The pay of the boss", blocked: () => null, weight: () => 0.6,
    question: (c) => `The boss of ${c.name} asks for twice the pay. What now?`, facts: (c) => [marginFact(c), f$("Price vs a year ago", `${pctSign(c.price / (c.history[0] ?? c.price) - 1)}`)],
    options: [["Yes, but only for good results", "Works harder; owners like the rule.", ["growth", "payout"], { quality: 0.05, sentiment: 0.012 }], ["Yes", "A happy boss, and angry owners.", ["people"], { quality: 0.07, sentiment: -0.04 }], ["No", "The boss looks around a bit more.", ["cash"], { quality: -0.04, sentiment: 0.008 }]],
    pick: () => 0,
  },
  staff_shares: {
    title: "Shares for the people", blocked: () => null, weight: (c) => (c.quality < 0.5 ? 0.9 : 0.4),
    question: (c) => `Should everybody who works at ${c.name} get shares?`, facts: (c) => [growthFact(c), cashFact(c)],
    options: [["For everybody", "They care more; every owner gets a bit less.", ["people"], { issue: 0.03, quality: 0.09, sentiment: -0.01 }], ["Only for the best", "A smaller step.", ["people", "cash"], { issue: 0.01, quality: 0.035 }], ["A cake", "It is a good cake.", ["cash"], {}]],
    pick: () => 1,
  },
  campaign: {
    title: "Be seen", blocked: (c) => (c.cash < c.revenueQ * 0.15 ? "Not enough cash." : null), weight: (c) => (["food", "retail", "luxury", "media"].includes(c.sector) ? 1 : 0.5),
    question: (c) => `${c.name} can be on every screen for a year. Do it?`, facts: (c) => [cashFact(c), growthFact(c)],
    options: [["Every screen", "Everybody hears the name; it costs a lot.", ["growth"], { growth: 0.03, cashQ: -0.25, sentiment: 0.015 }], ["Only the big match", "Half a minute, very well made.", ["growth", "cash"], { growth: 0.011, cashQ: -0.07 }], ["Good things sell themselves", "Nothing changes.", ["cash"], {}]],
    pick: (c) => (c.cash > c.revenueQ * 0.8 ? 1 : 2),
  },
  headquarters: {
    title: "A new head office", blocked: () => null, weight: () => 0.45,
    question: (c) => `Should ${c.name} build a tower with its name on it?`, facts: (c) => [cashFact(c), marginFact(c)],
    options: [["Sixty floors", "The best people want to work there; the market rolls its eyes.", ["people"], { quality: 0.08, cashQ: -0.35, sentiment: -0.025 }], ["Sell the old one, and rent", "Cash in; a bit less every quarter.", ["cash"], { cashQ: 0.3, margin: -0.004 }], ["Paint the old one", "Nothing changes.", ["cash"], {}]],
    pick: () => 2,
  },
  clean: {
    title: "Clean by the end of next year", blocked: () => null, weight: (c) => (["energy", "industry", "travel", "mobility"].includes(c.sector) ? 1.1 : 0.4),
    question: (c) => `Should ${c.name} stop burning oil and gas?`, facts: (c) => [marginFact(c), cashFact(c)],
    options: [["All of it", "Dear now, cheaper later; people like the shares more.", ["growth", "people"], { margin: -0.012, growth: 0.012, sentiment: 0.035, cashQ: -0.12 }], ["Half of it", "A smaller step.", ["people", "cash"], { margin: -0.004, sentiment: 0.014 }], ["Buy a small forest", "It is really very small.", ["cash"], { sentiment: -0.008 }]],
    pick: () => 1,
  },
  apology: {
    title: "A promise that was not kept", blocked: (c) => ((c.results.at(-1)?.eps ?? 0) >= (c.results.at(-1)?.expected ?? 0) ? "The last results were fine." : null), weight: () => 1.1,
    question: (c) => `${c.name} earned less than it said. What does it tell its owners?`, facts: (c) => [marginFact(c), growthFact(c)],
    options: [["Exactly what went wrong", "It hurts today; people trust the numbers again.", ["people"], { sentiment: -0.02, quality: 0.08 }], ["\"The weather\"", "Nobody believes it, but nobody can prove it.", ["cash"], { sentiment: 0.008, quality: -0.05 }], ["A plan for next year", "With arrows that go up.", ["growth"], { sentiment: 0.012, growth: 0.006, margin: -0.004 }]],
    pick: () => 2,
  },
  four_days: {
    title: "Friday off", blocked: () => null, weight: () => 0.4,
    question: (c) => `Everybody at ${c.name} asks for a week of four days, for the same pay. Yes?`, facts: (c) => [marginFact(c), growthFact(c)],
    options: [["Yes", "Better people, and a quiet Friday.", ["people"], { quality: 0.1, margin: -0.01 }], ["Try it for half a year", "In two offices.", ["people", "cash"], { quality: 0.035, margin: -0.002 }], ["No", "They already knew.", ["cash"], { quality: -0.02 }]],
    pick: () => 1,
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
    // Its own numbers: the exchange must not shift the luck of the rest of the game.
    id: `bd-${c.id}-${s.week}-${kind}`, kind, question: d.question(c), facts: d.facts(c),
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
  const pool = Object.values(s.exchange!.companies).filter((c) => yourShares(s, c) === 0 && !c.story && c.news[0]?.week !== s.week);
  if (!pool.length || !rng.chance(0.6)) return;
  const c = rng.pick(pool);
  const kinds = Object.keys(LISTED_DECISIONS).filter((k) => !LISTED_DECISIONS[k]!.blocked(c));
  if (!kinds.length) return;
  const kind = rng.pick(kinds);
  const def = LISTED_DECISIONS[kind]!;
  const option = rng.chance(0.6) ? def.pick(c) : rng.int(0, def.options.length - 1);
  const fit = clamp(rng.normal(0, 0.45), -1, 1);
  const { sentiment, ...b } = listedEffect(c, kind, option, fit) ?? {};
  const jump = clamp((sentiment ?? 0) + rng.normal(0, 0.01), -0.12, 0.12);
  shock(s, c, jump, b);
  const [label, desc] = def.options[option]!;
  tell(s, say, c, `${c.name}'s board votes "${label}"`, `${def.question(c)} ${desc} Analysts call it a ${fit > 0.25 ? "smart" : fit < -0.25 ? "risky" : "fair"} move.`, jump, -6, true, { icon: "🗳️", kind: "vote" });
}
