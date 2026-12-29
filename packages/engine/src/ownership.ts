import { noteMoney } from "./moneyNotes";
import { cents, type Cents } from "./money";
import { diningValue } from "./restaurant";
import { propertyValue } from "./property";
import { hotelsValue } from "./hotel";
import { storesValue } from "./stores";
import { sportsValue } from "./clubs";
import { airValue } from "./air";
import { energyValue } from "./energy";
import { industryValue } from "./industry";
import { megaValue } from "./mega";
import { aiValue } from "./ai";
import { Rng } from "./rng";
import { post } from "./ledger";
import { trailing } from "./credit";
import { PNL_ACCOUNTS, type Entity, type GameState, type Investor, type InvestorKind, type InvestorOffer, type NewsItem } from "./types";

type Say = (t: string, tone: NewsItem["tone"]) => void;

// ───────────────────────── Valuation ─────────────────────────

export const debtOf = (e: Entity): Cents => e.loans.reduce((a, l) => a + l.balance, 0) + (e.creditLine?.drawn ?? 0);

/** Growth of revenue over the last 13 weeks vs the 13 before (null without half a year of history). */
export function quarterGrowth(e: Entity): number | null {
  const w = e.credit?.weekly ?? [];
  if (w.length < 26) return null;
  const sum = (a: typeof w) => a.reduce((x, y) => x + y.revenue, 0);
  const prev = sum(w.slice(-26, -13)), cur = sum(w.slice(-13));
  return prev > 0 ? cur / prev - 1 : null;
}

/**
 * What the company is worth to an investor: a multiple of a year's EBITDA (higher when growing),
 * never below what its assets are worth, minus debt plus cash.
 */
export function valuation(s: GameState) {
  const co = s.entities[s.mainCompanyId]!;
  const t = trailing(co);
  const l = co.ledger;
  const assets = l.fixed_assets + l.accum_depreciation + l.inventory + l.deposits;
  const g = quarterGrowth(co) ?? 0;
  const multiple = t.weeks >= 13 ? Math.round(Math.min(11, Math.max(4, 6 + g * 25)) * 10) / 10 : 0;
  const ev = Math.max(assets, t.ebitda * multiple);
  const debt = debtOf(co);
  const mood = s.boards?.[s.mainCompanyId]?.mood ?? 0;
  // The restaurant company it owns counts at its own value.
  const equity = Math.max(0, Math.round((ev - debt + Math.max(0, l.cash)) * (1 + mood))) + diningValue(s) + propertyValue(s) + hotelsValue(s) + aiValue(s) + storesValue(s) + sportsValue(s) + airValue(s) + energyValue(s) + megaValue(s) + industryValue(s);
  return { ebitda: t.ebitda, multiple, assets, ev, debt, cash: l.cash, equity, growth: g };
}

export const stakeOf = (e: Entity, holder: string) => (e.shareholders[holder] ?? 0) / e.sharesOutstanding;

// ───────────────────────── Investors ─────────────────────────

const KINDS: Record<InvestorKind, { label: string; icon: string; stake: [number, number]; price: [number, number]; board: boolean; target: number; min: Cents; max: Cents; names: string[]; pitch: string }> = {
  angel: { label: "Angel investor", icon: "😇", stake: [0.05, 0.12], price: [0.85, 1.05], board: false, target: 0, min: cents(40_000), max: cents(300_000),
    names: ["Margot Lefèvre", "Tom Ashby", "Rui Monteiro", "Yuki Sato", "Elena Petrova"], pitch: "A former café owner who likes what you're doing. Money, advice now and then, no seat at the table." },
  family_office: { label: "Family office", icon: "🏛️", stake: [0.1, 0.2], price: [0.95, 1.1], board: false, target: 0.03, min: cents(75_000), max: cents(3_000_000),
    names: ["Van Aerde Family Office", "Casa Albuquerque Capital", "Hartwell Trust", "Nakagawa Holdings"], pitch: "Patient money from an old family fortune. Wants steady growth (+3% a quarter) and dividends. No board seat: you run a private company alone." },
  vc: { label: "Venture capital", icon: "🚀", stake: [0.15, 0.3], price: [1.05, 1.35], board: false, target: 0.1, min: cents(250_000), max: cents(20_000_000),
    names: ["Northbeam Ventures", "Copperline Partners", "Redfern Growth", "Atlas Peak Capital"], pitch: "Pays the best price and wants fast growth (+10% revenue a quarter). Not interested in dividends." },
};
export const INVESTOR_KINDS = KINDS;
/** You keep control: the holding never goes below this. */
export const MIN_CONTROL = 0.51;

const openCafes = (s: GameState) => Object.values(s.shops).filter((x) => x.status === "open" && x.ownerId === s.mainCompanyId).length;

export function investorsLocked(s: GameState): string | null {
  if (s.ownListing) return "You are on the exchange: whoever wants shares buys them there.";
  const co = s.entities[s.mainCompanyId]!;
  if (openCafes(s) < 3) return "Investors start calling once you run 3 cafés.";
  if ((co.credit?.weekly.length ?? 0) < 26) return "Investors want to see half a year of results first.";
  return null;
}

/** Every couple of months, an investor or two makes an offer (while you keep control). */
export function tickInvestors(s: GameState, say: Say): void {
  const o = s.ownership;
  o.offers = s.ownListing ? [] : o.offers.filter((x) => (x.weeksLeft -= 1) > 0);
  if (investorsLocked(s) || s.week < o.nextOfferWeek || o.offers.length >= 2) return;
  const rng = Rng.fromSeed(s.seed, `inv:${s.week}`);
  o.nextOfferWeek = s.week + rng.int(8, 14);
  const co = s.entities[s.mainCompanyId]!;
  const v = valuation(s);
  if (v.equity <= 0) return;
  const free = stakeOf(co, s.holdingId) - MIN_CONTROL;
  const kinds: InvestorKind[] = ["angel", "family_office"];
  if (v.growth > 0.05) kinds.push("vc", "vc");
  const kind = rng.pick(kinds);
  const k = KINDS[kind];
  const pre = Math.round(v.equity * rng.range(...k.price));
  let stake = Math.min(rng.range(...k.stake), free * 0.95);
  let amount = Math.round((pre * stake) / (1 - stake));
  amount = Math.min(k.max, amount);
  if (amount < k.min || stake < 0.02) return;
  stake = amount / (pre + amount);
  const offer: InvestorOffer = {
    id: `offer${s.nextId++}`, kind, name: rng.pick(k.names), amount, stake, preMoney: pre,
    boardSeat: k.board, targetGrowthQ: k.target, weeksLeft: 4,
  };
  o.offers.push(offer);
  say(`${k.icon} ${offer.name} offers ${fmt(amount)} for ${pct(stake)} of ${co.name} (valuing it at ${fmt(pre)} before the money).`, "good");
}

export function acceptInvestment(s: GameState, offerId: string, say: Say): string | null {
  const o = s.ownership;
  const offer = o.offers.find((x) => x.id === offerId);
  if (!offer) return "That offer has expired.";
  if (s.ownListing) return investorsLocked(s);
  const co = s.entities[s.mainCompanyId]!;
  const newShares = Math.round((co.sharesOutstanding * offer.stake) / (1 - offer.stake));
  if ((co.shareholders[s.holdingId] ?? 0) / (co.sharesOutstanding + newShares) < MIN_CONTROL - 1e-9) return "You would lose control of the company.";
  const id = `inv${s.nextId++}`;
  co.shareholders[id] = newShares;
  co.sharesOutstanding += newShares;
  post(co, [["cash", offer.amount], ["equity_capital", -offer.amount]]);
  const inv: Investor = { id, kind: offer.kind, name: offer.name, invested: offer.amount, boardSeat: offer.boardSeat, targetGrowthQ: offer.targetGrowthQ, joinedWeek: s.week, dividends: 0 };
  o.investors.push(inv);
  o.offers = o.offers.filter((x) => x !== offer);
  if (inv.boardSeat) say(`🏛️ ${inv.name} takes a seat on your board.`, "neutral");
  return null;
}

/** Buy an investor out at today's value plus a 20% premium. */
export function buyoutPrice(s: GameState, investorId: string): Cents {
  const co = s.entities[s.mainCompanyId]!;
  return Math.round(valuation(s).equity * stakeOf(co, investorId) * 1.2);
}

export function buyOutInvestor(s: GameState, investorId: string): string | null {
  const o = s.ownership;
  const inv = o.investors.find((x) => x.id === investorId);
  if (!inv) return "Investor not found.";
  const co = s.entities[s.mainCompanyId]!;
  const price = buyoutPrice(s, investorId);
  if (co.ledger.cash < price) return "Not enough cash in the company.";
  post(co, [["cash", -price], ["equity_capital", price]]);
  co.sharesOutstanding -= co.shareholders[investorId] ?? 0;
  delete co.shareholders[investorId];
  o.investors = o.investors.filter((x) => x !== inv);
  return null;
}

// ───────────────────────── Dividends ─────────────────────────

/** Profit you may pay out: retained earnings plus this year's result so far. */
export function distributable(e: Entity): Cents {
  const pnl = PNL_ACCOUNTS.reduce((a, k) => a + e.ledger[k], 0);
  return Math.max(0, -(e.ledger.retained_earnings + pnl));
}

export function payDividend(s: GameState, amount: Cents, say: Say): string | null {
  const co = s.entities[s.mainCompanyId]!;
  const holding = s.entities[s.holdingId]!;
  if (amount <= 0) return "Pick an amount.";
  if (amount > distributable(co)) return `You can only pay out profits: at most ${fmt(distributable(co))}.`;
  if (amount > co.ledger.cash) return "Not enough cash.";
  post(co, [["retained_earnings", amount], ["cash", -amount]]);
  noteMoney(s, "Dividend to your shareholders", -amount);
  const toHolding = Math.round(amount * stakeOf(co, s.holdingId));
  post(holding, [["cash", toHolding], ["other_income", -toHolding]]);
  for (const inv of s.ownership.investors) inv.dividends += Math.round(amount * stakeOf(co, inv.id));
  s.ownership.dividendsPaid += amount;
  say(`💸 ${co.name} paid a ${fmt(amount)} dividend: ${fmt(toHolding)} to your holding${amount > toHolding ? `, ${fmt(amount - toHolding)} to investors` : ""}.`, "good");
  return null;
}

export function newOwnership(): GameState["ownership"] {
  return { investors: [], offers: [], nextOfferWeek: 0, dividendsPaid: 0 };
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
const fmt = (c: Cents) => (c / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
