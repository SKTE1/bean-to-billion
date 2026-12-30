import { noteMoney } from "./moneyNotes";
import { type Cents } from "./money";
import { Rng } from "./rng";
import { post } from "./ledger";
import { valuation } from "./ownership";
import { LISTED_SECTORS, NO_SEAT_CAP, numbersPrice, yourShares, type ListedCo } from "./exchange";
import { packagePrice, packagesLeft, roundBar, roundLeft, score, stakeIn, startupValue, type Startup } from "./startups";
import type { CityId, GameState, NewsItem, Story } from "./types";

type Say = (t: string, tone: NewsItem["tone"], story?: Story) => void;

// ───────────────────────── Types ─────────────────────────

export type FundTarget = "startups" | "listed" | "both";
export type FundRisk = "risky" | "balanced" | "safer";
export type FundSpeed = "slow" | "normal" | "fast";
export type LpKind = "patient" | "steady" | "partner";

export interface FundSettings {
  target: FundTarget;
  risk: FundRisk;
  /** Share of the fund to put to work (the rest stays in cash). */
  deploy: number;
  speed: FundSpeed;
  /** Buying on or paused. */
  on: boolean;
}

export interface Lp { name: string; kind: LpKind; commit: Cents; received: Cents }

export interface Fund {
  id: string;
  name: string;
  number: number;
  startedWeek: number;
  /** Buys until this week, then only sells and pays back. */
  investUntil: number;
  /** Everything left is sold by this week. */
  closeBy: number;
  phase: "investing" | "harvest" | "closed";
  /** All money the investors put in (called at the start). */
  size: Cents;
  /** Your company's part of it. */
  yourCommit: Cents;
  lps: Lp[];
  /** Money not invested right now. */
  cash: Cents;
  /** What the live stakes cost. */
  invested: Cents;
  /** Paid back to everyone so far (you included), before carry. */
  distributed: Cents;
  feesEarned: Cents;
  carryEarned: Cents;
  /** What your company got back of its own commitment so far. */
  yourBack: Cents;
  settings: FundSettings;
  /** Cost per stake, keyed "su:<id>" or "lc:<id>". */
  costs: Record<string, Cents>;
  record: { exits: number; busts: number; best: { name: string; mult: number } | null };
}

// ───────────────────────── Rules ─────────────────────────

export const FUND_MIN_VALUE: Cents = 20_000_000_00;
export const FUND_COMMITS = [0.05, 0.1, 0.2];
export const MGMT_FEE = 0.02;
export const CARRY = 0.2;
export const INVEST_WEEKS = 104;
export const HARVEST_WEEKS = 156;
const SPEED: Record<FundSpeed, number> = { slow: 1 / 26, normal: 1 / 13, fast: 1 / 6 };
/** The fund alone never holds more than this of a listed company. */
const FUND_LISTED_CAP = 0.1;
const FUND_ROUND_SHARE: Record<FundRisk, number> = { risky: 0.35, balanced: 0.25, safer: 0.15 };

const LP_NAMES: Record<LpKind, string[]> = {
  patient: ["Harbourview Pension Fund", "Nordlicht Teachers' Pension", "Calloway Endowment", "Saint-Clair University Trust"],
  steady: ["Brightwater Insurance", "Vasquez Family Trust", "Oakmere Savings Bank", "Ridgeline Mutual"],
  partner: ["Kestrel Capital Partners", "Amberline Fund of Funds", "Monteverde Holdings", "Silverfjord Investments"],
};
export const LP_TEXT: Record<LpKind, string> = {
  patient: "Patient: happy to wait for the big exits.",
  steady: "Steady: likes regular payouts.",
  partner: "Partner: comes back bigger if you do well.",
};

const companyValue = (s: GameState): Cents => (s.ownListing ? s.ownListing.price * s.entities[s.mainCompanyId]!.sharesOutstanding : valuation(s).equity);
export const activeFunds = (s: GameState) => Object.values(s.funds ?? {}).filter((f) => f.phase !== "closed");
export const investingFund = (s: GameState) => Object.values(s.funds ?? {}).find((f) => f.phase === "investing" && f.settings.on);

/** The size the next fund can raise: from your company's value, then from your record. */
export function nextFundSize(s: GameState): Cents {
  const funds = Object.values(s.funds ?? {}).sort((a, b) => b.number - a.number);
  const last = funds[0];
  const base = Math.min(200_000_000_00, Math.max(25_000_000_00, Math.round(companyValue(s) * 1.5)));
  if (!last) return roundTo(base);
  const m = multiple(last);
  const partner = last.lps.some((l) => l.kind === "partner") && m >= 1 ? 1.2 : 1;
  return roundTo(Math.max(base * 0.5, last.size * clamp(m, 0.5, 2.5) * partner));
}

export function fundBlocked(s: GameState): string | null {
  if (companyValue(s) < FUND_MIN_VALUE) return `Investors trust a fund once your company is worth ${fmt(FUND_MIN_VALUE)} (now ${fmt(companyValue(s))}).`;
  if (Object.values(s.funds ?? {}).some((f) => f.phase === "investing")) return "Your current fund is still investing. A new one can start once it begins to sell.";
  return null;
}

export function launchQuote(s: GameState, commitPct: number) {
  const size = nextFundSize(s);
  return { size, yourCommit: roundTo(size * commitPct), fromOthers: size - roundTo(size * commitPct), feePerYear: Math.round(size * MGMT_FEE) };
}

export function launchFund(s: GameState, commitPct: number, settings: FundSettings, say: Say, city?: CityId): string | null {
  const why = fundBlocked(s);
  if (why) return why;
  if (!FUND_COMMITS.includes(commitPct)) return "Pick 5%, 10% or 20%.";
  const q = launchQuote(s, commitPct);
  const co = s.entities[s.mainCompanyId]!;
  if (co.ledger.cash < q.yourCommit) return `Your company needs ${fmt(q.yourCommit)} in cash for its part; it has ${fmt(co.ledger.cash)}.`;
  const rng = Rng.fromSeed(s.seed, `fund:${s.week}`);
  const number = Object.keys(s.funds ?? {}).length + 1;
  const kinds: LpKind[] = ["patient", "steady", "partner"];
  const n = q.fromOthers > 60_000_000_00 ? 4 : 3;
  const shares = Array.from({ length: n }, () => rng.range(0.6, 1.4));
  const total = shares.reduce((a, b) => a + b, 0);
  let left = q.fromOthers;
  const asked = new Set<string>();
  const lps: Lp[] = shares.map((x, i) => {
    const kind = kinds[i % 3]!;
    const commit = i === n - 1 ? left : Math.round((q.fromOthers * x) / total);
    left -= commit;
    const name = rng.pick(LP_NAMES[kind].filter((k) => !asked.has(k)));
    asked.add(name);
    return { name, kind, commit, received: 0 };
  });
  post(co, [["investments", q.yourCommit], ["cash", -q.yourCommit]]);
  s.fundHouse ??= { city: city ?? s.hqCity ?? s.startCity, since: s.week };
  const id = `fund${number}`;
  const name = `${co.name.replace(/[.\s]+$/, "")} Capital ${["I", "II", "III", "IV", "V", "VI"][number - 1] ?? number}`;
  (s.funds ??= {})[id] = {
    id, name, number, startedWeek: s.week, investUntil: s.week + INVEST_WEEKS, closeBy: s.week + INVEST_WEEKS + HARVEST_WEEKS, phase: "investing",
    size: q.size, yourCommit: q.yourCommit, lps, cash: q.size, invested: 0, distributed: 0, feesEarned: 0, carryEarned: 0, yourBack: 0,
    settings: { ...settings }, costs: {}, record: { exits: 0, busts: 0, best: null },
  };
  say(`🏦 ${name} is raised: ${fmt(q.size)}, of which ${fmt(q.yourCommit)} from your company.`, "good", {
    headline: `${name} closes at ${fmt(q.size)}`, body: `${lps.map((l) => l.name).join(", ")} back the fund. It buys for two years, then sells and pays back. Your company earns 2% a year to run it and 20% of the gains.`,
    company: name, logo: { icon: "🏦", color: "#2f6fdf" }, tag: "Your fund", badge: "you", kind: "sale", section: "markets", importance: 90, chip: { label: "Fund", amount: q.size },
  });
  return null;
}

export function setFundSettings(s: GameState, fundId: string, settings: Partial<FundSettings>): string | null {
  const f = s.funds?.[fundId];
  if (!f || f.phase === "closed") return "Fund not found.";
  f.settings = { ...f.settings, ...settings };
  f.settings.deploy = clamp(f.settings.deploy, 0.5, 1);
  return null;
}

/** Stop buying for good: the fund starts selling now. */
export function endInvesting(s: GameState, fundId: string, say: Say): string | null {
  const f = s.funds?.[fundId];
  if (!f || f.phase !== "investing") return "This fund isn't investing.";
  f.phase = "harvest";
  f.investUntil = s.week;
  say(`🏦 ${f.name} stops buying and starts to sell its stakes.`, "neutral");
  return null;
}

// ───────────────────────── Holdings and value ─────────────────────────

export function fundHoldings(s: GameState, f: Fund) {
  const out: { key: string; kind: "startup" | "listed"; id: string; name: string; icon: string; stake: number; cost: Cents; value: Cents }[] = [];
  for (const st of Object.values(s.startups ?? {})) {
    const n = st.shareholders[f.id] ?? 0;
    if (!n || st.status !== "active") continue;
    const k = n / st.sharesOutstanding;
    out.push({ key: `su:${st.id}`, kind: "startup", id: st.id, name: st.name, icon: "🚀", stake: k, cost: f.costs[`su:${st.id}`] ?? 0, value: Math.round(startupValue(st) * k) });
  }
  for (const c of Object.values(s.exchange?.companies ?? {})) {
    const n = c.holders[f.id] ?? 0;
    if (!n) continue;
    out.push({ key: `lc:${c.id}`, kind: "listed", id: c.id, name: c.name, icon: LISTED_SECTORS[c.sector].icon, stake: n / c.shares, cost: f.costs[`lc:${c.id}`] ?? 0, value: n * c.price });
  }
  return out.sort((a, b) => b.value - a.value);
}

/** What the fund is worth today: cash plus its stakes. */
export const fundNav = (s: GameState, f: Fund): Cents => f.cash + fundHoldings(s, f).reduce((a, h) => a + h.value, 0);
/** Money back (paid and still in the fund) per dollar put in. */
export const multiple = (f: Fund, nav?: Cents) => (f.distributed + (nav ?? (f.phase === "closed" ? 0 : f.cash + f.invested))) / Math.max(1, f.size);
/** Your company's share of what the fund is worth now (net worth). */
export const yourFundValue = (s: GameState, f: Fund): Cents => (f.phase === "closed" ? 0 : Math.round(fundNav(s, f) * (f.yourCommit / f.size)));
export const fundsValue = (s: GameState): Cents => activeFunds(s).reduce((a, f) => a + yourFundValue(s, f), 0);

/** Shares your funds hold in a company: they count toward your seats. */
export const fundSharesIn = (s: GameState, holders: Record<string, number>) => activeFunds(s).reduce((a, f) => a + (holders[f.id] ?? 0), 0);

// ───────────────────────── Buying ─────────────────────────

/** Money this fund still wants to put to work. */
const room = (f: Fund) => Math.max(0, Math.min(f.cash, Math.round(f.size * f.settings.deploy) - f.invested));

/** A company you own a part of yourself: the fund looks there first, and asks a little less of it. */
const yoursToo = (s: GameState, holders: Record<string, number>) => (holders[s.holdingId] ?? 0) > 0;
const YOURS_MORE = 1.6;

/** What a fund may put in one round: a part of its money, more when it buys fast and at the startups you own too. */
const roundBudget = (f: Fund, mine: boolean): Cents => Math.round(room(f) * (f.settings.target === "both" ? 0.5 : 1) * SPEED[f.settings.speed] * 4 * (mine ? YOURS_MORE : 1));
/** How far under the score that investors want a fund still buys. From 5 under, a round fills at least half. */
const SCORE_SLACK: Record<FundRisk, number> = { risky: 12, balanced: 5, safer: 2 };
const LEAST_BUY: Cents = 50_000_00;

function refuses(s: GameState, f: Fund, st: Startup): "early" | "weak" | null {
  if (f.settings.risk === "safer" && st.stage < 1) return "early";
  return score(st) < roundBar(st.stage) - SCORE_SLACK[f.settings.risk] - (yoursToo(s, st.shareholders) ? 5 : 0) ? "weak" : null;
}

/** What your fund does with an open round: the package it takes, or why it passes. */
export type FundAnswer = { pct: number } | { pass: "early" | "weak" | "big" };
export function fundWants(s: GameState, f: Fund, st: Startup): FundAnswer {
  const r = st.round!, no = refuses(s, f, st), mine = yoursToo(s, st.shareholders);
  if (no) return { pass: no };
  const left = packagesLeft(st).filter((p) => packagePrice(r, p) <= Math.min(roundBudget(f, mine), roundLeft(r))).sort((a, b) => a - b), small = left[0], big = left.at(-1);
  if (small === undefined || big === undefined) return { pass: "big" };
  // The larger one at your own startups and where the score is strong, as long as the other package stays whole for you.
  const eager = f.settings.risk !== "safer" && (mine || f.settings.risk === "risky" || f.settings.target === "startups" || score(st) >= roundBar(st.stage) + 8);
  const whole = packagesLeft(st).reduce((a, p) => a + packagePrice(r, p), 0) <= roundLeft(r);
  return { pct: eager && whole ? big : small };
}

/** Does your fund buy at the startup hub, and if not, why? Null without a fund. */
export function fundAtHub(s: GameState): "buys" | "paused" | "listed" | "spent" | "sells" | null {
  const all = activeFunds(s), f = all.find((x) => x.phase === "investing");
  if (!f) return all.length ? "sells" : null;
  return !f.settings.on ? "paused" : f.settings.target === "listed" ? "listed" : room(f) < LEAST_BUY ? "spent" : "buys";
}

function putIn(f: Fund, st: Startup, amount: Cents, pricePerShare: number, say: Say): void {
  const sh = Math.round(amount / pricePerShare);
  st.shareholders[f.id] = (st.shareholders[f.id] ?? 0) + sh;
  st.sharesOutstanding += sh;
  st.cash += amount;
  f.cash -= amount;
  f.invested += amount;
  f.costs[`su:${st.id}`] = (f.costs[`su:${st.id}`] ?? 0) + amount;
  say(`🏦 ${f.name} puts ${fmt(amount)} into ${st.name}.`, "neutral");
}

/** Your fund goes first: it takes one of the two packages of an open round, and you choose from what is left. */
export function fundTakesPackage(s: GameState, st: Startup, say: Say): void {
  const f = investingFund(s), r = st.round;
  if (!f || !r || r.fundPaid || f.settings.target === "listed") return;
  const a = fundWants(s, f, st);
  if (!("pct" in a)) return;
  const amount = packagePrice(r, a.pct);
  putIn(f, st, amount, r.preMoney / r.sharesBefore, say);
  r.fundPaid = amount;
  r.fundPackage = a.pct;
}

/** When a round closes and the fund is not in yet: a slice of what is still `open`. Returns the amount it puts in. */
export function fundJoinRound(s: GameState, st: Startup, open: Cents, pricePerShare: number, say: Say): Cents {
  const f = investingFund(s);
  if (!f || f.settings.target === "listed" || open <= 0 || refuses(s, f, st)) return 0;
  const mine = yoursToo(s, st.shareholders), amount = Math.min(Math.round(open * FUND_ROUND_SHARE[f.settings.risk] * (mine ? YOURS_MORE : 1)), roundBudget(f, mine), open);
  if (amount < LEAST_BUY) return 0;
  putIn(f, st, amount, pricePerShare, say);
  return amount;
}

function buyListed(s: GameState, f: Fund, rng: Rng, say: Say): void {
  if (f.settings.target === "startups") return;
  let budget = Math.round(room(f) * (f.settings.target === "both" ? 0.5 : 1) * SPEED[f.settings.speed]);
  if (budget < 100_000_00) return;
  const minYield = f.settings.risk === "safer" ? 0.025 : 0;
  const cands = Object.values(s.exchange?.companies ?? {}).filter((c) => c.story?.kind !== "bid" && c.story?.kind !== "rescue")
    .map((c) => {
      const mine = yourShares(s, c), has = c.holders[f.id] ?? 0;
      const cap = Math.min(Math.floor(c.shares * FUND_LISTED_CAP) - has, Math.floor(c.shares * (c.seated ? 1 : NO_SEAT_CAP)) - mine - has, c.holders.public ?? 0);
      return { c, cap, yours: mine > 0, value: numbersPrice(s, c) / Math.max(1, c.price) };
    })
    .filter(({ c, cap, yours, value }) => cap > 0 && value > (f.settings.risk === "risky" ? 0.98 : 1.02) - (yours ? 0.06 : 0) && (c.lastDps * 4) / c.price >= minYield)
    .sort((a, b) => (f.settings.risk === "risky" ? b.c.growth - a.c.growth : b.value - a.value));
  // Up to two of the three are companies you own shares of; there is always room for one you do not.
  const picks = [...cands.filter((x) => x.yours).slice(0, 2), ...cands.filter((x) => !x.yours)].slice(0, 3);
  for (const { c, cap } of picks) {
    if (budget <= 0) break;
    const n = Math.min(cap, Math.floor(budget / 3 / c.price));
    if (n <= 0) continue;
    const cost = n * c.price;
    c.holders.public = (c.holders.public ?? 0) - n;
    c.holders[f.id] = (c.holders[f.id] ?? 0) + n;
    f.cash -= cost;
    f.invested += cost;
    f.costs[`lc:${c.id}`] = (f.costs[`lc:${c.id}`] ?? 0) + cost;
    budget -= cost;
    if (rng.chance(0.5)) say(`🏦 ${f.name} buys ${fmt(cost)} of ${c.name}.`, "neutral");
  }
}

function sellListed(s: GameState, f: Fund, c: ListedCo, part: number): Cents {
  const have = c.holders[f.id] ?? 0;
  const n = part >= 1 ? have : Math.ceil(have * part);
  if (n <= 0) return 0;
  const proceeds = n * c.price;
  const key = `lc:${c.id}`;
  const costPart = Math.round((f.costs[key] ?? 0) * (n / have));
  f.costs[key] = (f.costs[key] ?? 0) - costPart;
  if (n >= have) delete f.costs[key];
  c.holders[f.id] = have - n;
  if (!c.holders[f.id]) delete c.holders[f.id];
  c.holders.public = (c.holders.public ?? 0) + n;
  f.cash += proceeds;
  f.invested -= costPart;
  return proceeds;
}

// ───────────────────────── Money in from stakes ─────────────────────────

/** A startup the fund holds was sold or listed. */
export function fundExit(s: GameState, st: Startup, value: Cents, say: Say): void {
  for (const f of activeFunds(s)) {
    const k = stakeIn(st, f.id);
    if (!k) continue;
    const got = Math.round(value * k);
    const key = `su:${st.id}`;
    const cost = f.costs[key] ?? 0;
    delete f.costs[key];
    delete st.shareholders[f.id];
    f.cash += got;
    f.invested -= cost;
    f.record.exits += 1;
    const mult = cost > 0 ? got / cost : 0;
    if (!f.record.best || mult > f.record.best.mult) f.record.best = { name: st.name, mult };
    say(`🏦 ${f.name} gets ${fmt(got)} from ${st.name}: ${mult.toFixed(1)}× its money.`, mult >= 1 ? "good" : "bad", {
      headline: `${st.name} pays off for ${f.name}`, body: `${fmt(got)} back on ${fmt(cost)}: ${mult.toFixed(1)}× the money.`, company: f.name, logo: { icon: "🏦", color: "#2f6fdf" },
      tag: "Your fund", badge: "you", kind: "sale", section: "startups", importance: 70, chip: { label: "Exit", amount: got },
    });
  }
}

export function fundBust(s: GameState, st: Startup): void {
  for (const f of activeFunds(s)) {
    if (!st.shareholders[f.id]) continue;
    const key = `su:${st.id}`;
    f.invested -= f.costs[key] ?? 0;
    delete f.costs[key];
    delete st.shareholders[f.id];
    f.record.busts += 1;
  }
}

/** A full takeover pays the fund for its shares too. */
export function fundSellAll(s: GameState, c: ListedCo, price: Cents): void {
  for (const f of activeFunds(s)) {
    const n = c.holders[f.id] ?? 0;
    if (!n) continue;
    const key = `lc:${c.id}`;
    f.cash += n * price;
    f.invested -= f.costs[key] ?? 0;
    delete f.costs[key];
    delete c.holders[f.id];
  }
}

/** Dividends on the fund's listed shares. */
export function fundDividends(s: GameState, c: ListedCo, dps: Cents): void {
  for (const f of activeFunds(s)) {
    const n = c.holders[f.id] ?? 0;
    if (n && dps > 0) f.cash += Math.round(n * dps);
  }
}

// ───────────────────────── Paying back ─────────────────────────

/** Pay money out: first everyone gets their money back, above that 20% of the gain goes to you as carry. */
function distribute(s: GameState, f: Fund, amount: Cents, say: Say): void {
  if (amount <= 0) return;
  const co = s.entities[s.mainCompanyId]!;
  const overHurdle = Math.max(0, f.distributed + amount - Math.max(f.size, f.distributed));
  const carry = Math.round(overHurdle * CARRY);
  const toInvestors = amount - carry;
  const yours = Math.round(toInvestors * (f.yourCommit / f.size));
  f.cash -= amount;
  f.distributed += amount;
  f.carryEarned += carry;
  f.yourBack += yours;
  for (const lp of f.lps) lp.received += Math.round(toInvestors * (lp.commit / f.size));
  // Your company: first its own money back (investments), the rest is income; carry is income too.
  const costLeft = Math.min(yours, Math.max(0, f.yourCommit - (f.yourBack - yours)));
  const income = yours - costLeft + carry;
  post(co, [["cash", yours + carry], ["investments", -costLeft], ["other_income", -income]]);
  noteMoney(s, `${f.name} pays out`, yours + carry);
  if (amount >= f.size * 0.05) say(`🏦 ${f.name} pays out ${fmt(amount)}${carry ? `, incl. ${fmt(carry)} carry for your company` : ""}.`, "good", {
    headline: `${f.name} pays its investors ${fmt(amount)}`, body: `${fmt(f.distributed)} paid back so far on ${fmt(f.size)}.${carry ? ` Your company keeps ${fmt(carry)} as its share of the gains.` : ""}`,
    company: f.name, logo: { icon: "🏦", color: "#2f6fdf" }, tag: "Your fund", badge: "you", kind: "sale", section: "markets", importance: 62, chip: { label: "Payout", amount },
  });
}

// ───────────────────────── Weekly ─────────────────────────

export function runFunds(s: GameState, say: Say): void {
  const co = s.entities[s.mainCompanyId]!;
  for (const f of activeFunds(s)) {
    const rng = Rng.fromSeed(s.seed, `fundwk:${f.id}:${s.week}`);
    // The fee for running it: 2% a year of the fund while buying, of what's still invested after.
    const fee = Math.min(f.cash, Math.round(((f.phase === "investing" ? f.size : f.invested) * MGMT_FEE) / 52));
    if (fee > 0) {
      f.cash -= fee;
      f.feesEarned += fee;
      post(co, [["cash", fee], ["other_income", -fee]]);
      noteMoney(s, `Fee for running ${f.name}`, fee);
    }
    if (f.phase === "investing" && s.week >= f.investUntil) {
      f.phase = "harvest";
      say(`🏦 ${f.name} has finished buying. From now on it sells and pays back.`, "neutral");
    }
    if (f.phase === "investing") {
      if (f.settings.on) buyListed(s, f, rng, say);
      continue;
    }
    // Selling: listed shares spread over a year, startups wait for their exits.
    const left = Math.max(1, f.closeBy - s.week);
    for (const c of Object.values(s.exchange?.companies ?? {})) if (c.holders[f.id]) sellListed(s, f, c, Math.min(1, 1 / Math.min(52, left)));
    if (s.week >= f.closeBy) {
      // The last startups go to a secondary buyer at a discount.
      for (const st of Object.values(s.startups ?? {})) {
        const k = stakeIn(st, f.id);
        if (!k || st.status !== "active") continue;
        const got = Math.round(startupValue(st) * k * 0.7);
        f.cash += got;
        f.invested -= f.costs[`su:${st.id}`] ?? 0;
        delete f.costs[`su:${st.id}`];
        st.shareholders.secondary = (st.shareholders.secondary ?? 0) + (st.shareholders[f.id] ?? 0);
        delete st.shareholders[f.id];
      }
    }
    const reserve = s.week >= f.closeBy ? 0 : Math.round(f.size * 0.01);
    if (f.cash - reserve > f.size * 0.02 || (s.week >= f.closeBy && f.cash > 0)) distribute(s, f, f.cash - reserve, say);
    if (s.week >= f.closeBy && !fundHoldings(s, f).length) {
      f.phase = "closed";
      f.invested = 0;
      // Anything of your commitment not paid back is a loss.
      const unpaid = Math.max(0, f.yourCommit - f.yourBack);
      const writeOff = unpaid;
      if (writeOff > 0) post(co, [["other_income", writeOff], ["investments", -writeOff]]);
      const m = multiple(f, 0);
      say(`🏦 ${f.name} is closed: ${m.toFixed(2)}× the money back.`, m >= 1 ? "good" : "bad", {
        headline: `${f.name} closes at ${m.toFixed(2)}×`, body: `${fmt(f.distributed)} paid back on ${fmt(f.size)}. Your company earned ${fmt(f.feesEarned)} in fees and ${fmt(f.carryEarned)} in carry.`,
        company: f.name, logo: { icon: "🏦", color: "#2f6fdf" }, tag: "Your fund", badge: "you", kind: "sale", section: "markets", importance: 85,
      });
    }
  }
}

/** How investors see you, from the record. */
export function standing(f: Fund, nav: Cents): string {
  const m = multiple(f, nav);
  return m >= 2 ? "Star manager: investors queue for the next fund." : m >= 1.3 ? "Strong: investors will come back." : m >= 1 ? "Solid: the money is safe." : m >= 0.8 ? "Under water: investors are worried." : "Poor: the next fund will be small.";
}

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const roundTo = (c: Cents) => Math.round(c / 1_000_000_00) * 1_000_000_00;
const fmt = (c: Cents) => {
  const d = c / 100;
  const a = Math.abs(d);
  const t = a >= 1e9 ? `$${(a / 1e9).toFixed(1)}B` : a >= 1e6 ? `$${(a / 1e6).toFixed(1)}M` : a >= 1e4 ? `$${Math.round(a / 1000)}K` : `$${a.toFixed(0)}`;
  return d < 0 ? `−${t}` : t;
};
