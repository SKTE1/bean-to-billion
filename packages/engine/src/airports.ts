import { feel, flyersX, powerBill } from "./links";
import { hard } from "./crisisdata";
import { AIRFIELDS } from "@b2b/plan";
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
  low: { label: "Low", x: 0.84, crowd: 1.2, text: "Fills empty halls" }, fair: { label: "Normal", x: 1, crowd: 1, text: "As everywhere" }, high: { label: "High", x: 1.2, crowd: 0.74, text: "Airlines move elsewhere" },
};
export interface Airport { since: number; paid: Cents; worn: Cents; /** All halls and runways that stand there. */ halls: number; runways: number; fee: AirportFee; /** A tall new tower. */ tower?: true; /** Your own cafés and stores in the hall. */ shops?: true; /** A train to the city. */ train?: true; works?: { what: AirWork; weeksLeft: number }; history: { week: number; pax: number; profit: Cents }[] }
export interface Bidder { name: string; /** One of your rivals. */ mogul?: string; /** Nobody knows this but them. */ limit: Cents; out?: true }
export interface Auction { city: CityId; /** Bidding starts, and is over after `until`. */ opens: number; until: number; /** Between these, say the experts. */ low: Cents; high: Cents; start: Cents; bid: Cents; /** Who bid last: a place in `others`, or -1 for you. */ by?: number; others: Bidder[]; log: { by: number; bid: Cents }[] }
export type AirportDecision =
  | { type: "bidAirport"; /** 0 = a little more, 1 = a lot more. */ step: 0 | 1 } | { type: "leaveAuction" }
  | { type: "setAirport"; city: CityId; fee: AirportFee } | { type: "growAirport"; city: CityId; what: AirWork } | { type: "sellAirport"; city: CityId };

/** What you can add to an airport. Each has a place of its own on the map, and every city has its own field: the big ones of the world are far on already, a small one you make big yourself. */
export type AirWork = "hall" | "runway" | "tower" | "shops" | "train";
export const AIR_WORKS: Record<AirWork, { name: string; text: string; weeks: number; /** Dollars for every passenger who comes in a year now. */ cost: number }> = {
  hall: { name: "A new hall", text: "Room for more passengers", weeks: 60, cost: 24 },
  runway: { name: "A new runway", text: "Room for more planes, yours too", weeks: 70, cost: 24 },
  tower: { name: "A new tower", text: "Planes land closer behind each other", weeks: 26, cost: 8 },
  shops: { name: "Your own cafés and stores", text: "Every passenger walks past them", weeks: 20, cost: 17 },
  train: { name: "A train to the city", text: "More people come, also from far away", weeks: 48, cost: 15 },
};
export const AIR_WORK_IDS = Object.keys(AIR_WORKS) as AirWork[];
export const AIRPORT_TAX = 0.01;
export const BID_STEPS = [0.03, 0.1] as const;
const LAST = 40;
const FUNDS = ["Crown Pension Fund", "Harborline Infra", "Northgate Capital", "Longview Trust", "Granite Roads", "The Teachers' Fund", "Blue Pier Holdings"];

export const ownAirport = (s: Pick<GameState, "air">, city: CityId): boolean => !!s.air?.airports[city];
export const airportName = (city: CityId): string => `${CITIES[city].name} airport`;

/** How sharply the smallest counts. */
const QUEUE = 9;
type Built = Pick<Airport, "halls" | "runways"> & { tower: boolean; shops: boolean; train: boolean; fee: AirportFee };
const builtNow = (p: Pick<Airport, "halls" | "runways" | "fee"> & Partial<Airport>): Built => ({ halls: p.halls, runways: p.runways, tower: !!p.tower, shops: !!p.shops, train: !!p.train, fee: p.fee });
/** An airport on the day the city sells it. */
export const firstDay = (city: CityId): Pick<Airport, "halls" | "runways" | "tower" | "train" | "fee"> => { const f = AIRFIELDS[city].start; return { halls: f.halls, runways: f.strips, fee: "fair", ...(f.tower ? { tower: true as const } : {}), ...(f.train ? { train: true as const } : {}) }; };
/** How many of it fit there. */
export const airMax = (city: CityId, k: AirWork): number => (k === "hall" ? AIRFIELDS[city].halls.length : k === "runway" ? AIRFIELDS[city].strips.length : 1);
/** What one more adds to the room: the more there is already, the less. */
const STEP = { hall: [0.27, 0.27, 0.23, 0.19, 0.17], runway: [0.36, 0.36, 0.27, 0.21, 0.18] } as const;
const step = (city: CityId, k: AirWork): number => { const f = AIRFIELDS[city].start; return k === "hall" ? STEP.hall[f.halls]! : k === "runway" ? STEP.runway[f.strips]! : 0; };
/** What one passenger brings there against an ordinary airport, after what they cost. */
const dear = (city: CityId): number => (24 * AIRPORTS[city].rich - 2.3) / 21.7;
/** How many of something there are. */
export const airHas = (p: Airport, k: AirWork): number => (k === "hall" ? p.halls : k === "runway" ? p.runways : p[k] ? 1 : 0);

/** A year at an airport, in millions of passengers and dollars. Who wants to come needs a place in the halls and on the runway: what is the smallest of the three decides nearly everything, and the closer the others are, the longer the queues. */
export function airportYear(s: GameState, city: CityId, t: Partial<Built> = {}, /** The week as it really is: bad times in the world count. */ now = false) {
  const base = AIRPORTS[city].pax, b = { ...builtNow(s.air?.airports[city] ?? firstDay(city)), ...t }, F = AIRFIELDS[city].start, more = b.halls - F.halls, strips = b.runways - F.strips, first = { tower: !!F.tower, train: !!F.train }, rich = AIRPORTS[city].rich, H = step(city, "hall"), R = step(city, "runway"), fee = AIRPORT_FEES[b.fee];
  const years = Math.min(40, Math.max(0, (s.week - (s.air?.founded ?? s.week)) / 52)), eco = (plainDemand(s, city, "tourists") + plainDemand(s, city, "office")) / 2;
  const want = base * 1.24 * (1 + 0.02 * years) * eco * (now ? hard(s, "air") * flyersX(s) : 1) * fee.crowd * (1 + 0.03 * more) * (b.train && !first.train ? 1.12 : 1);
  const halls = base * (1.13 + H * more), runways = base * (1.2 + R * strips) * (b.tower && !first.tower ? 1.13 : 1), room = Math.min(halls, runways), pax = (want ** -QUEUE + halls ** -QUEUE + runways ** -QUEUE) ** (-1 / QUEUE);
  const sales = rich * pax * (15 * fee.x + 9 + (b.shops ? 2.2 : 0)), costs = base * (9.4 * (0.5 + 0.5 * rich) + 1.8 * H * more + 1.25 * R * strips + (b.tower && !first.tower ? 0.1 : 0) + (b.train && !first.train ? 0.2 : 0)) + pax * 2.3;
  return { pax, want, halls, runways, room, sales, costs, profit: sales - costs };
}
export const airportWeek = (s: GameState, city: CityId, t: Parameters<typeof airportYear>[2] = {}): Cents => Math.round(money(airportYear(s, city, t).profit * 1e6) / 52);
/** What one of yours really brought last week, bad times and all; an ordinary week as long as there was none. */
export const airportLast = (s: GameState, city: CityId): Cents => s.air?.airports[city]?.history.at(-1)?.profit ?? airportWeek(s, city);
/** What a buyer pays for it: so many times the profit of a year. Everybody wants the famous ones. */
const times = (city: CityId): number => 12 + (AIRPORTS[city].rich - 1) * 11;
export const airportWorth = (s: GameState, city: CityId): Cents => Math.round(money(Math.max(0, airportYear(s, city).profit) * 1e6 * times(city)) / 10_000_000_00) * 10_000_000_00;
/** What it costs; `had` = how many there are of it. */
export const workCost = (city: CityId, k: AirWork, had: number): Cents => Math.round(money(AIRPORTS[city].pax * 1e6 * AIR_WORKS[k].cost * dear(city) * (k === "hall" ? (step(city, k) / 0.27) * (1 + 0.12 * (had - AIRFIELDS[city].start.halls)) : k === "runway" ? (step(city, k) / 0.36) * (1 + 0.12 * (had - AIRFIELDS[city].start.strips)) : 1) * (k === "shops" ? 1 : Math.sqrt(CITIES[city].constructionIndex))) / 10_000_000_00) * 10_000_000_00;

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
  const small = can.filter((c) => AIRPORTS[c].pax < 45), city = a.nextCity && can.includes(a.nextCity) ? a.nextCity : rng.pick(!mine && small.length ? small : can), worth = airportWorth(s, city), mid = worth * rng.range(0.93, 1.07), round = (x: number) => Math.round(x / 10_000_000_00) * 10_000_000_00, opens = s.week + rng.int(8, 13);
  const one = rng.pick(FUNDS), names = [one, rng.pick(FUNDS.filter((x) => x !== one))], rich = s.moguls?.list ?? [], m = rich.length ? rng.pick(rich) : undefined;
  const others: Bidder[] = [...names.map((name) => ({ name })), m ? { name: m.name, mogul: m.id } : { name: rng.pick(FUNDS.filter((x) => !names.includes(x))) }].map((o) => ({ ...o, limit: round(worth * clamp(rng.normal("mogul" in o ? 1.06 : 1, 0.16), 0.74, 1.45)) }));
  a.auction = { city, opens, until: opens + 3, low: round(mid * 0.84), high: round(mid * 1.18), start: round(mid * 0.72), bid: 0, others, log: [] };
  delete a.nextCity; a.nextSale = opens + rng.int(34, 70);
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
  a.airports[x.city] = { since: s.week, paid: total, worn: 0, ...firstDay(x.city), history: [] }; delete a.taken[x.city]; delete a.auction;
  a.free[x.city] = (a.free[x.city] ?? 0) + AIRPORTS[x.city].frees * 8;
  say(`🏆 ${airportName(x.city)} is yours for ${fmtM(sum)}.`, "good", airStory(s, `${e.name} buys ${airportName(x.city)}`, `The hammer fell at ${fmtM(sum)}. ${x.others.find((o) => o.mogul)?.name ?? x.others[0]!.name} left the room without a word.`, 97));
  return null;
}

// ───────────────────────── An airport of your own ─────────────────────────

const lower = (x: string) => x[0]!.toLowerCase() + x.slice(1);
const DONE: Record<AirWork, (name: string) => string> = {
  hall: (n) => `🎉 The new hall of ${n} is open.`, runway: (n) => `🛬 The first plane lands on the new runway of ${n}.`, tower: (n) => `🗼 The new tower of ${n} takes over.`,
  shops: (n) => `☕ Your own cafés and stores are open at ${n}.`, train: (n) => `🚆 The first train leaves ${n} for the city.`,
};

export interface WorkPlan { what: AirWork; had: number; cost: Cents; /** More profit a week when it stands, with the airport as it is now. */ gain: Cents; years: number; /** It only pays after something else is built first. */ after?: AirWork }
/** What each thing would bring: the best first, what does not help yet last. What is being built now counts as if it stands. */
export function airWorks(s: GameState, city: CityId): WorkPlan[] {
  const own = s.air?.airports[city];
  if (!own) return [];
  const one = (k: AirWork, on: Built): Built => (k === "hall" ? { ...on, halls: on.halls + 1 } : k === "runway" ? { ...on, runways: on.runways + 1 } : { ...on, [k]: true });
  const b = own.works ? one(own.works.what, builtNow(own)) : builtNow(own), p = { ...own, ...b } as Airport, now = airportWeek(s, city, b);
  return AIR_WORK_IDS.filter((k) => airHas(p, k) < airMax(city, k)).map((what): WorkPlan => {
    const had = airHas(p, what), cost = workCost(city, what, had), gain = airportWeek(s, city, one(what, b)) - now;
    // Room in the halls is no use while the runway is full, and the other way around.
    const first = gain * 52 >= cost * 0.05 ? undefined : (["tower", "runway", "hall"] as const).find((k) => k !== what && airHas(p, k) < airMax(city, k) && !(k === "tower" && what === "runway") && (airportWeek(s, city, one(what, one(k, b))) - airportWeek(s, city, one(k, b))) * 52 >= cost * 0.05);
    return { what, had, cost, gain, years: gain > 0 ? cost / (gain * 52) : Infinity, ...(first ? { after: first } : {}) };
  }).sort((x, y) => x.years - y.years || x.cost - y.cost);
}
export function applyAirport(s: GameState, a: AirState, e: Entity, d: AirportDecision, say: Say): string | null {
  if (d.type === "bidAirport") return bid(s, a, e, d.step, say);
  if (d.type === "leaveAuction") { if (!auctionOpen(s)) return "Nothing is being sold now."; sold(s, a, say, true); return null; }
  const p = a.airports[d.city];
  if (!p) return "This airport is not yours.";
  switch (d.type) {
    case "setAirport": if (AIRPORT_FEES[d.fee]) p.fee = d.fee; return null;
    case "growAirport": {
      const W = AIR_WORKS[d.what], had = W ? airHas(p, d.what) : 0;
      if (!W) return "What do you want to build?";
      if (p.works) return "The builders are already at work.";
      if (had >= airMax(d.city, d.what)) return d.what === "hall" || d.what === "runway" ? "There is no land left around this airport." : "That is there already.";
      const cost = workCost(d.city, d.what, had);
      if (e.ledger.cash < cost) return `This costs ${fmtM(cost)}.`;
      post(e, [["fixed_assets", cost], ["cash", -cost]]); p.paid += cost; p.works = { what: d.what, weeksLeft: W.weeks };
      say(`🏗️ ${airportName(d.city)} gets ${lower(W.name)}.`, "good");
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
    if (p.works && (p.works.weeksLeft -= 1) <= 0) {
      const k = p.works.what; delete p.works;
      if (k === "hall") p.halls += 1; else if (k === "runway") p.runways += 1; else p[k] = true;
      // A runway makes room for planes, and some of that is for you.
      if (k !== "shops" && k !== "train") a.free[city] = (a.free[city] ?? 0) + AIRPORTS[city].frees * (k === "runway" ? 14 : 5);
      say(DONE[k](airportName(city)), "good", k === "runway" || k === "hall" ? airStory(s, `${airportName(city)} grows`, `${k === "runway" ? "The first plane landed on the new runway" : "The doors of the new hall are open"}, ${AIR_WORKS[k].weeks} weeks after the first shovel.`, 60) : undefined);
    }
    const y = airportYear(s, city, {}, true), rng = Rng.fromSeed(s.seed, `airport:${city}:${s.week}`), x = 1 + 0.14 * Math.cos((((s.week % 52) - 29) / 52) * 2 * Math.PI) + rng.normal(0, 0.02), week = (v: number) => Math.round(money(v * 1e6) / 52);
    const got = week(y.sales * x), cost = week(y.costs), wear = Math.min(p.paid - p.worn, Math.round(p.paid / (LAST * 52)));
    post(e, [["cash", got], ["other_income", -got]], pnl);
    const wages = Math.round(cost * 0.42), light = Math.round(cost * 0.36), power = powerBill(s, "airports", city, light), full = airportYear({ ...s, oil: undefined }, city, {}, true); feel(s, "oil", "airports", got - week(full.sales * x) - (cost - week(full.costs)));
    expense(e, "wages", wages, pnl); expense(e, "utilities", power, pnl); expense(e, "maintenance", cost - wages - light, pnl);
    if (wear > 0) { post(e, [["depreciation", wear], ["accum_depreciation", -wear]], pnl); p.worn += wear; }
    p.history = [...p.history, { week: s.week, pax: Math.round((y.pax * x * 1e6) / 52), profit: got - cost - power + light }].slice(-104); sales += got; profit += got - cost - power + light;
  }
  if (a.auction && s.week >= a.auction.until) sold(s, a, say, a.auction.log.length > 0);
  else if (!a.auction && s.week >= a.nextSale) announce(s, a, say);
  return { sales, profit };
}
export const canPay = (s: GameState, sum: Cents): boolean => groupMoney(s) >= Math.round(sum * (1 + AIRPORT_TAX));
