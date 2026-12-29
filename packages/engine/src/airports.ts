import type { Cents } from "./money";
import { Rng } from "./rng";
import { expense, post } from "./ledger";
import { plainDemand } from "./economy";
import { payTaxNow } from "./finance";
import { groupMoney } from "./groupCash";
import { AIRPORTS, money } from "./airdata";
import { clamp, fmtM } from "./sisters";
import { CITIES } from "./data/cities";
import { airStory, type AirState } from "./air";
import type { Say } from "./features";
import type { Account, CityId, Entity, GameState } from "./types";

/**
 * Airports. A city sells one only now and then, to who bids the most, and nobody knows how far the others go. An airport
 * earns slowly but surely: what airlines and passengers pay, the shops, and room for your own planes.
 */
export type AirportFee = "low" | "fair" | "high";
export const AIRPORT_FEES: Record<AirportFee, { label: string; x: number; crowd: number; text: string }> = {
  low: { label: "Low", x: 0.82, crowd: 1.07, text: "More airlines come" }, fair: { label: "Normal", x: 1, crowd: 1, text: "As everywhere" }, high: { label: "High", x: 1.24, crowd: 0.86, text: "Airlines move elsewhere" },
};
export interface Airport { since: number; paid: Cents; worn: Cents; /** Terminals you added. */ level: number; fee: AirportFee; /** Your own cafés and stores in the hall. */ shops?: true; works?: { what: "terminal" | "shops"; weeksLeft: number }; history: { week: number; pax: number; profit: Cents }[] }
export interface Bidder { name: string; /** One of your rivals. */ mogul?: string; /** Nobody knows this but them. */ limit: Cents; out?: true }
export interface Auction { city: CityId; /** Bidding starts, and is over after `until`. */ opens: number; until: number; /** Between these, say the experts. */ low: Cents; high: Cents; start: Cents; bid: Cents; /** Who bid last: a place in `others`, or -1 for you. */ by?: number; others: Bidder[]; log: { by: number; bid: Cents }[] }
export type AirportDecision =
  | { type: "bidAirport"; /** 0 = a little more, 1 = a lot more. */ step: 0 | 1 } | { type: "leaveAuction" }
  | { type: "setAirport"; city: CityId; fee: AirportFee } | { type: "buildTerminal"; city: CityId } | { type: "openAirShops"; city: CityId } | { type: "sellAirport"; city: CityId };

export const AIRPORT_TAX = 0.01, MAX_TERMINALS = 4, TERMINAL_WEEKS = 78, SHOP_WEEKS = 20;
export const BID_STEPS = [0.03, 0.1] as const;
const YEARS = 13, LAST = 40;
const FUNDS = ["Crown Pension Fund", "Harborline Infra", "Northgate Capital", "Longview Trust", "Granite Roads", "The Teachers' Fund", "Blue Pier Holdings"];

export const ownAirport = (s: Pick<GameState, "air">, city: CityId): boolean => !!s.air?.airports[city];
export const airportName = (city: CityId): string => `${CITIES[city].name} Airport`;

/** A year at an airport, in millions of passengers and dollars. */
export function airportYear(s: GameState, city: CityId, t: Partial<Pick<Airport, "level" | "fee">> & { shops?: boolean } = {}) {
  const p = s.air?.airports[city], base = AIRPORTS[city].pax, level = t.level ?? p?.level ?? 0, fee = AIRPORT_FEES[t.fee ?? p?.fee ?? "fair"], shops = t.shops ?? !!p?.shops;
  const years = Math.min(40, Math.max(0, (s.week - (s.air?.founded ?? s.week)) / 52)), eco = (plainDemand(s, city, "tourists") + plainDemand(s, city, "office")) / 2;
  const want = base * 1.1 * (1 + 0.013 * years) * eco * fee.crowd * (1 + 0.02 * level), room = base * (1.03 + 0.2 * level), pax = Math.min(want, room);
  const sales = pax * (15 * fee.x + 9 + (shops ? 2.2 : 0)), costs = base * (9.4 + 0.75 * level) + pax * 2.3;
  return { pax, want, room, sales, costs, profit: sales - costs };
}
export const airportWeek = (s: GameState, city: CityId, t: Parameters<typeof airportYear>[2] = {}): Cents => Math.round(money(airportYear(s, city, t).profit * 1e6) / 52);
/** What a buyer pays for it. */
export const airportWorth = (s: GameState, city: CityId): Cents => Math.round(money(Math.max(0, airportYear(s, city).profit) * 1e6 * YEARS) / 10_000_000_00) * 10_000_000_00;
export const terminalCost = (city: CityId, level: number): Cents => Math.round(money(AIRPORTS[city].pax * 21e6 * (1 + 0.12 * level) * Math.sqrt(CITIES[city].constructionIndex)) / 10_000_000_00) * 10_000_000_00;
export const shopsCost = (city: CityId): Cents => Math.round(money(AIRPORTS[city].pax * 15e6) / 10_000_000_00) * 10_000_000_00;

// ───────────────────────── The auction ─────────────────────────

/** What you bid with this step. */
export const nextBid = (x: Auction, step: 0 | 1): Cents => (x.log.length ? Math.ceil((x.bid * (1 + BID_STEPS[step])) / 10_000_000_00) * 10_000_000_00 : step ? Math.round((x.start * 1.15) / 10_000_000_00) * 10_000_000_00 : x.start);
export const auctionOpen = (s: GameState): Auction | undefined => { const x = s.air?.auction; return x && x.opens <= s.week ? x : undefined; };
export const stillIn = (x: Auction): Bidder[] => x.others.filter((o) => !o.out);

function announce(s: GameState, a: AirState, say: Say): void {
  const rng = Rng.fromSeed(s.seed, `airsale:${s.week}`), mine = Object.keys(a.airports).length;
  const can = (Object.keys(AIRPORTS) as CityId[]).filter((c) => s.cities.includes(c) && !a.airports[c] && (!a.taken[c] || s.week - a.taken[c]!.week > 156));
  if (!can.length) { a.nextSale = s.week + 26; return; }
  // The first one is a small one: you have to start somewhere.
  const small = can.filter((c) => AIRPORTS[c].pax < 45), city = rng.pick(!mine && small.length ? small : can), worth = airportWorth(s, city), mid = worth * rng.range(0.93, 1.07), round = (x: number) => Math.round(x / 10_000_000_00) * 10_000_000_00, opens = s.week + rng.int(8, 13);
  const one = rng.pick(FUNDS), names = [one, rng.pick(FUNDS.filter((x) => x !== one))], rich = s.moguls?.list ?? [], m = rich.length ? rng.pick(rich) : undefined;
  const others: Bidder[] = [...names.map((name) => ({ name })), m ? { name: m.name, mogul: m.id } : { name: rng.pick(FUNDS.filter((x) => !names.includes(x))) }].map((o) => ({ ...o, limit: round(worth * clamp(rng.normal("mogul" in o ? 1.06 : 1, 0.16), 0.74, 1.45)) }));
  a.auction = { city, opens, until: opens + 3, low: round(mid * 0.84), high: round(mid * 1.18), start: round(mid * 0.72), bid: 0, others, log: [] };
  a.nextSale = opens + rng.int(34, 70);
  say(`🏛️ ${CITIES[city].name} sells its airport: the bidding starts in ${opens - s.week} weeks.`, "neutral", airStory(s, `${CITIES[city].name} sells its airport`, `The city needs the money for trams. In ${opens - s.week} weeks the airport goes to who bids the most. Experts say it is worth ${fmtM(a.auction.low)} to ${fmtM(a.auction.high)}.`, 88));
}
/** You are out, or never came: the others settle it. */
function sold(s: GameState, a: AirState, say: Say, left?: boolean): void {
  const x = a.auction!, all = x.others.filter((o) => o.limit >= x.bid * 0.999).sort((p, q) => q.limit - p.limit), w = all[0] ?? x.others[x.by ?? 0]!, price = Math.max(x.bid, x.start, Math.min(w.limit, all[1]?.limit ?? 0));
  a.taken[x.city] = { by: w.name, week: s.week }; delete a.auction;
  say(`🏛️ ${airportName(x.city)} goes to ${w.name} for ${fmtM(price)}.`, "neutral", airStory(s, `${w.name} buys ${airportName(x.city)}`, `${left ? "You stopped bidding" : "The hammer fell"} and ${w.name} paid ${fmtM(price)}.`, 74));
}
function bid(s: GameState, a: AirState, e: Entity, step: 0 | 1, say: Say): string | null {
  const x = auctionOpen(s);
  if (!x) return "Nothing is being sold now.";
  if (step !== 0 && step !== 1) return "How much do you bid?";
  const sum = nextBid(x, step), total = Math.round(sum * (1 + AIRPORT_TAX));
  if (e.ledger.cash < total) return `With costs you need ${fmtM(total)}.`;
  const rng = Rng.fromSeed(s.seed, `airbid:${x.city}:${s.week}:${x.log.length}`);
  x.bid = sum; x.by = -1; x.log.push({ by: -1, bid: sum });
  for (const o of x.others) if (!o.out && (o.limit < sum * 1.02 || (step === 1 && sum > o.limit * 0.78 && rng.chance(0.3)))) o.out = true;
  const left = stillIn(x);
  if (left.length) {
    const o = rng.pick(left), up = Math.min(o.limit, Math.ceil((sum * (1 + rng.range(0.02, 0.06))) / 10_000_000_00) * 10_000_000_00);
    x.bid = up; x.by = x.others.indexOf(o); x.log.push({ by: x.by, bid: up });
    return null;
  }
  post(e, [["fixed_assets", total], ["cash", -total]]);
  a.airports[x.city] = { since: s.week, paid: total, worn: 0, level: 0, fee: "fair", history: [] }; delete a.taken[x.city]; delete a.auction;
  a.free[x.city] = (a.free[x.city] ?? 0) + AIRPORTS[x.city].frees * 8;
  say(`🏆 ${airportName(x.city)} is yours for ${fmtM(sum)}.`, "good", airStory(s, `${e.name} buys ${airportName(x.city)}`, `The hammer fell at ${fmtM(sum)}. ${x.others.find((o) => o.mogul)?.name ?? x.others[0]!.name} left the room without a word.`, 97));
  return null;
}

// ───────────────────────── An airport of your own ─────────────────────────

export function terminalPlan(s: GameState, city: CityId): { cost: Cents; gain: Cents; years: number } {
  const p = s.air!.airports[city]!, cost = terminalCost(city, p.level), gain = airportWeek(s, city, { level: p.level + 1 }) - airportWeek(s, city);
  return { cost, gain, years: gain > 0 ? cost / (gain * 52) : Infinity };
}
export function applyAirport(s: GameState, a: AirState, e: Entity, d: AirportDecision, say: Say): string | null {
  if (d.type === "bidAirport") return bid(s, a, e, d.step, say);
  if (d.type === "leaveAuction") { if (!auctionOpen(s)) return "Nothing is being sold now."; sold(s, a, say, true); return null; }
  const p = a.airports[d.city];
  if (!p) return "This airport is not yours.";
  switch (d.type) {
    case "setAirport": if (AIRPORT_FEES[d.fee]) p.fee = d.fee; return null;
    case "buildTerminal": case "openAirShops": {
      if (p.works) return "The builders are already at work.";
      const big = d.type === "buildTerminal", cost = big ? terminalCost(d.city, p.level) : shopsCost(d.city);
      if (big && p.level >= MAX_TERMINALS) return "There is no land left around this airport.";
      if (!big && p.shops) return "Your cafés and stores are there already.";
      if (e.ledger.cash < cost) return `This costs ${fmtM(cost)}.`;
      post(e, [["fixed_assets", cost], ["cash", -cost]]); p.paid += cost; p.works = { what: big ? "terminal" : "shops", weeksLeft: big ? TERMINAL_WEEKS : SHOP_WEEKS };
      say(`🏗️ ${airportName(d.city)} gets ${big ? "a new terminal" : "your own cafés and stores"}.`, "good");
      return null;
    }
    case "sellAirport": {
      const price = Math.round(airportWorth(s, d.city) * 0.95), book = Math.max(0, p.paid - p.worn);
      post(e, [["cash", price], ["fixed_assets", -p.paid], ["accum_depreciation", p.worn], ["other_income", book - price]]);
      const tax = payTaxNow(e), by = Rng.fromSeed(s.seed, `airbuyer:${s.week}`).pick(FUNDS);
      delete a.airports[d.city]; a.taken[d.city] = { by, week: s.week };
      say(`💰 ${by} buys ${airportName(d.city)} for ${fmtM(price)}${tax ? `, with ${fmtM(tax)} of tax on the profit` : ""}.`, "neutral", airStory(s, `${airportName(d.city)} sold`, `${by} pays ${fmtM(price)}.`, 80));
      return null;
    }
  }
}

export function runAirports(s: GameState, a: AirState, e: Entity, pnl: Partial<Record<Account, Cents>>, say: Say): { sales: Cents; profit: Cents } {
  let sales = 0, profit = 0;
  for (const [city, p] of Object.entries(a.airports) as [CityId, Airport][]) {
    if (p.works && (p.works.weeksLeft -= 1) <= 0) { if (p.works.what === "terminal") { p.level += 1; a.free[city] = (a.free[city] ?? 0) + AIRPORTS[city].frees * 12; } else p.shops = true; say(p.works.what === "terminal" ? `🎉 The new terminal of ${airportName(city)} is open.` : `☕ Your own cafés and stores are open at ${airportName(city)}.`, "good"); delete p.works; }
    const y = airportYear(s, city), rng = Rng.fromSeed(s.seed, `airport:${city}:${s.week}`), x = 1 + 0.14 * Math.cos((((s.week % 52) - 29) / 52) * 2 * Math.PI) + rng.normal(0, 0.02), week = (v: number) => Math.round(money(v * 1e6) / 52);
    const got = week(y.sales * x), cost = week(y.costs), wear = Math.min(p.paid - p.worn, Math.round(p.paid / (LAST * 52)));
    post(e, [["cash", got], ["other_income", -got]], pnl);
    const wages = Math.round(cost * 0.42), power = Math.round(cost * 0.36); expense(e, "wages", wages, pnl); expense(e, "utilities", power, pnl); expense(e, "maintenance", cost - wages - power, pnl);
    if (wear > 0) { post(e, [["depreciation", wear], ["accum_depreciation", -wear]], pnl); p.worn += wear; }
    p.history = [...p.history, { week: s.week, pax: Math.round((y.pax * x * 1e6) / 52), profit: got - cost }].slice(-104); sales += got; profit += got - cost;
  }
  if (a.auction && s.week >= a.auction.until) sold(s, a, say, a.auction.log.length > 0);
  else if (!a.auction && s.week >= a.nextSale) announce(s, a, say);
  return { sales, profit };
}
export const canPay = (s: GameState, sum: Cents): boolean => groupMoney(s) >= Math.round(sum * (1 + AIRPORT_TAX));
