import { lately } from "./scale";
import { ownDeal, takeOwn, type OwnDeal } from "./ownwork";
import { hard } from "./crisisdata";
import { cents, type Cents } from "./money";
import { Rng } from "./rng";
import { expense, post } from "./ledger";
import { plainDemand } from "./economy";
import { payTaxNow } from "./finance";
import { AIRLINES, AIRPORTS, AIR_STYLES, LIVERIES, PLANES, flightsFor, flyersBetween, hoursFor, kmBetween, money, usualFare, type AirStyle, type PlaneHow, type PlaneId } from "./airdata";
import { airportWeek, airportWorth, applyAirport, ownAirport, runAirports, type Airport, type AirportDecision, type Auction } from "./airports";
import { answerAir, moodPull, runAirAsks, type AirAsk, type AirMood } from "./airasks";
import { growAir, wishAir } from "./airplan";
import { knownAfter, noFlyers, setParts, sulk, WAIT_PAY } from "./airless";
import { FIND_WEEKS, grown, bossChoices, clamp, fmtM, foundSister, sisterUpstream, sisterValue, type Boss, type MakeEntity } from "./sisters";
import { USUAL_OIL, oilPrice, oilYear } from "./energydata";
import { faresX, feel, flyersX } from "./links";
import { planeStays } from "./megadata";
import type { Say } from "./features";
import type { Account, CityId, Entity, GameState } from "./types";
import { CITIES } from "./data/cities";

/**
 * Your airline. A route joins two cities: the kind of plane, how many and the price are yours, the rest is up to the people,
 * the others who fly there, the price of fuel and the crew. Planes cost a fortune and margins are thin, and the places at
 * the airports come free only now and then, so it can't be bought in one go. Airports themselves: `airports.ts`.
 */
export type AirPay = "low" | "fair" | "good";
export const AIR_PAY: Record<AirPay, { label: string; x: number; mood: number }> = { low: { label: "Low", x: 0.9, mood: 0.28 }, fair: { label: "Normal", x: 1, mood: 0.58 }, good: { label: "Good", x: 1.13, mood: 0.82 } };

export interface Plane { id: string; type: PlaneId; how: PlaneHow; /** What you paid, or what it is worth when you rent it. */ price: Cents; worn: Cents; /** The week it flies from: later than now while it is being built. */ since: number; route?: string; /** Your own factory makes it: the order it belongs to. */ due?: string }
export interface Route {
  id: string; a: CityId; b: CityId; plane: PlaneId; /** 1 = the usual ticket price. */ price: number; /** You set the price yourself. */ mine?: true;
  /** How many people know that you fly here, 0..1. */ known: number; since: number;
  /** The one you meet here most, and how strong. */ foe: string; foeX: number; /** They throw with prices until this week. */ war?: number; /** Your price from before you went lower. */ back?: { price: number; mine?: true };
  /** Only this part of the flights leaves, in bad times. */ part?: number;
  last?: RouteWeek; history: { week: number; profit: Cents; full: number }[];
}
export interface RouteWeek { flights: number; seats: number; pax: number; full: number; fare: number; sales: Cents; fuel: Cents; crew: Cents; upkeep: Cents; airports: Cents; care: Cents; selling: Cents; lease: Cents; wear: Cents; profit: Cents }
export interface AirWeek { week: number; pax: number; sales: Cents; profit: Cents; /** The airports in it. */ airports: Cents }
export interface AirAskPlanes { week: number; until: number; routes: number; n: number; cost: Cents; /** More profit a week. */ gain: Cents }
export interface AirState {
  companyId: string; founded: number; livery: string; style: AirStyle; planes: Plane[]; routes: Route[]; n: number;
  /** Take-offs a week you may make in a city, and how many are free to buy. */
  slots: Partial<Record<CityId, number>>; free: Partial<Record<CityId, number>>;
  /** What people think of you, 0..1. */ name: number; pay: AirPay; /** Of the crew, 0..1. */ mood: number;
  /** 1 = the usual price of fuel, with the last year. */ fuel: number; fuelPast: number[]; /** The oil of your own fields covers it. */ ownFuel?: true; /** Agreed for a year. */ fixed?: { price: number; until: number };
  boss: Boss | null; /** The boss buys planes from what the airline earns, and what is ready for that. */ grow?: true; kitty?: Cents; /** What the boss asked you for: more planes than they may buy alone. */ wish?: AirAskPlanes; nextWish?: number; /** A city that sells its airport because you asked for it. */ nextCity?: CityId; airports: Partial<Record<CityId, Airport>>; /** Airports of somebody else. */ taken: Partial<Record<CityId, { by: string; week: number }>>; auction?: Auction; nextSale: number;
  ask?: AirAsk; nextAsk: number; /** What came up before, the last one at the end. */ had?: AirAsk["kind"][]; moods?: AirMood[]; /** Nobody flies until this week. */ strike?: number; /** These stay on the ground for a check. */ checked?: { type: PlaneId; until: number };
  /** Since this week part of the planes waits on the ground, and what you said about it yourself. */ less?: number; fly?: "less" | "all";
  history: AirWeek[]; /** The best place in the world so far. */ top?: number;
}
export type AirDecision =
  | { type: "foundAir"; name: string; livery?: string }
  | { type: "setAir"; livery?: string; style?: AirStyle; pay?: AirPay; grow?: boolean; /** In bad times: all flights or fewer, null = whoever runs it decides. */ fly?: "less" | "all" | null }
  | { type: "openRoute"; a: CityId; b: CityId; plane: PlaneId; n: number; how: PlaneHow; price?: number }
  | { type: "setRoute"; routeId: string; n?: number; how?: PlaneHow; /** null = the boss sets it again. */ price?: number | null }
  | { type: "addPlanes"; /** New planes for several routes in one go. */ list: { routeId: string; n: number }[] }
  | { type: "bestTickets"; /** The price that brings the most, on these routes. */ routes: string[] }
  | { type: "closeRoute"; routeId: string }
  | { type: "sellPlanes"; plane: PlaneId; how: PlaneHow; n: number }
  | { type: "fixFuel" } | { type: "hireAirBoss"; bossId: string } | { type: "fireAirBoss" } | { type: "answerAir"; pick: number }
  | AirportDecision;

export const AIR_MIN_VALUE: Cents = cents(1_000_000_000);
/** Years a plane lasts, and what you pay a week for a rented one. */
export const PLANE_YEARS: Record<PlaneHow, number> = { new: 25, used: 13, lease: 25 };
export const LEASE = 0.00215, LEASE_OUT = 8, USED = 0.5, FUEL_FIX = 0.99, FUEL_WEEKS = 52, REFIT = 450_000_00;
/** An older plane drinks more and needs more care. */
const OLD = { fuel: 1.13, upkeep: 1.4 };
const LINE = 3;

export const airCo = (s: GameState): Entity | undefined => (s.air ? s.entities[s.air.companyId] : undefined);
export const liveryOf = (a: Pick<AirState, "livery">) => LIVERIES.find((l) => l.id === a.livery) ?? LIVERIES[0]!;
export const foeName = (id: string): string => AIRLINES.find((x) => x.id === id)?.name ?? "Others";
export const planesOn = (a: AirState, routeId: string | undefined): Plane[] => a.planes.filter((p) => p.route === routeId);
export const hangar = (a: AirState, type?: PlaneId): Plane[] => a.planes.filter((p) => !p.route && (!type || p.type === type));
export const flies = (s: GameState, p: Plane): boolean => p.since <= s.week;
export const planePrice = (type: PlaneId, how: PlaneHow): Cents => money(PLANES[type].price * (how === "used" ? USED : 1));
export const leaseWeek = (type: PlaneId): Cents => Math.round((planePrice(type, "new") * LEASE) / 100_00) * 100_00;
export const planeWorth = (p: Plane): Cents => (p.how === "lease" ? 0 : Math.round(Math.max(p.price * 0.05, p.price - p.worn) * 0.9));
/** What a seller asks to keep the price the same for a year. They look ahead too: very cheap or very dear fuel never stays that way. */
export const fuelFix = (s: GameState): number => Math.round(oilYear({ oil: { ...(s.oil ?? { past: [] }), price: s.air!.fuel } }) * FUEL_FIX * 100) / 100;
export const OWN_FUEL = 0.85;
export const fuelNow = (s: GameState, a: AirState = s.air!): number => (a.fixed && a.fixed.until > s.week ? a.fixed.price : a.fuel) * (a.ownFuel ? OWN_FUEL : 1);
export const routeName = (r: Pick<Route, "a" | "b">): string => `${CITIES[r.a].name} – ${CITIES[r.b].name}`;
export const bossSkill = (a: AirState): number => a.boss?.skill ?? 0.3;

// ───────────────────────── Places at the airports ─────────────────────────

/** Take-offs a week one plane needs at each end. */
const perPlane = (km: number) => flightsFor(km) / 2;
export const slotsUsed = (a: AirState, city: CityId): number => Math.ceil(a.routes.reduce((x, r) => x + (r.a === city || r.b === city ? planesOn(a, r.id).length * perPlane(kmBetween(r.a, r.b)) : 0), 0) - 1e-6);
export const slotPrice = (s: GameState, city: CityId): Cents => Math.round((money(AIRPORTS[city].slot) * (1 + (s.air?.slots[city] ?? 0) * 0.003) * (ownAirport(s, city) ? 0.4 : 1)) / 1000_00) * 1000_00;
/** What `n` planes more on a route need at both ends: how many places to buy, and for how much. */
export function slotsFor(s: GameState, a: CityId, b: CityId, n: number): { need: [CityId, number][]; cost: Cents; /** The city that is full, and how many are free there. */ full?: { city: CityId; free: number } } {
  const x = s.air!, km = kmBetween(a, b), need = [a, b].map((c) => [c, Math.max(0, Math.ceil(x.routes.reduce((t, r) => t + (r.a === c || r.b === c ? planesOn(x, r.id).length * perPlane(kmBetween(r.a, r.b)) : 0), 0) + n * perPlane(km) - (x.slots[c] ?? 0) - 1e-6))] as [CityId, number]);
  const full = need.find(([c, k]) => k > Math.floor(x.free[c] ?? 0));
  return { need: need.filter(([, k]) => k > 0), cost: need.reduce((t, [c, k]) => t + k * slotPrice(s, c), 0), ...(full ? { full: { city: full[0], free: Math.floor(x.free[full[0]] ?? 0) } } : {}) };
}
/** The airline as it is with `n` planes more on a route: for a plan about several routes at a time. */
export function withPlanes(s: GameState, r: Pick<Route, "id" | "a" | "b" | "plane">, n: number): GameState {
  const a = s.air!, slots = { ...a.slots }, free = { ...a.free }, there = hangar(a, r.plane).slice(0, n);
  for (const [c, k] of slotsFor(s, r.a, r.b, n).need) { slots[c] = (slots[c] ?? 0) + k; free[c] = Math.max(0, (free[c] ?? 0) - k); }
  const more = Array.from({ length: n - there.length }, (_, i): Plane => ({ id: `plan:${r.id}:${i}`, type: r.plane, how: "new", price: planePrice(r.plane, "new"), worn: 0, since: s.week, route: r.id }));
  return { ...s, air: { ...a, slots, free, planes: [...a.planes.map((p) => (there.includes(p) ? { ...p, route: r.id } : p)), ...more] } };
}
/** How many planes more fit in at both airports today. */
export function planesFit(s: GameState, a: CityId, b: CityId): number { let n = 0; while (n < 60 && !slotsFor(s, a, b, n + 1).full) n++; return n; }

// ───────────────────────── Where planes come from ─────────────────────────

/** Second-hand planes on the market: other ones every few weeks. */
export function usedLeft(s: GameState, type: PlaneId): number {
  const part = Math.floor(s.week / 5), all = Rng.fromSeed(s.seed, `usedplanes:${type}:${part}`).int(0, 6);
  return Math.max(0, all - s.air!.planes.filter((p) => p.type === type && p.how === "used" && Math.floor(p.since / 5) === part).length);
}
/** Weeks until the first and the last of `n` new ones are here. The factory makes three a week, for everybody who ordered before you too. */
export function buildWeeks(s: GameState, type: PlaneId, n: number): [number, number] {
  const line = s.air!.planes.filter((p) => p.type === type && p.how === "new" && p.since > s.week + PLANES[type].weeks).length;
  return [PLANES[type].weeks + Math.floor(line / LINE), PLANES[type].weeks + Math.floor((line + Math.max(0, n - 1)) / LINE)];
}
/** What it takes to put `n` planes more on a route: first those that stand still, then new, second-hand or rented ones. */
export function planesFor(s: GameState, type: PlaneId, n: number, how: PlaneHow): { have: number; get: number; cost: Cents; week: Cents; own?: OwnDeal } {
  const have = Math.min(n, hangar(s.air!, type).length), get = n - have;
  if (how === "new" && get > 0) { const own = ownDeal(s, get * planePrice(type, how), buildWeeks(s, type, get)[1], { planes: 1 }); return { have, get, cost: own.cost, week: 0, own }; }
  return { have, get, cost: how === "lease" ? 0 : get * planePrice(type, how), week: how === "lease" ? get * leaseWeek(type) : 0 };
}
function getPlanes(s: GameState, a: AirState, e: Entity, type: PlaneId, n: number, how: PlaneHow, route: string): void {
  const there = hangar(a, type).sort((x, y) => x.since - y.since || y.price - x.price).slice(0, n), more = n - there.length;
  for (const p of there) p.route = route;
  const { own } = planesFor(s, type, n, how), faster = own ? own.weeks / (own.weeks + own.sooner) : 1, due = own?.parts.length ? `planes:${s.week}:${a.n}` : undefined, price = own ? Math.round(own.cost / Math.max(1, more)) : planePrice(type, how);
  if (own && due) takeOwn(s, own, due, more === 1 ? `A new ${PLANES[type].name}` : `${more} new ${PLANES[type].name}s`);
  const [first] = buildWeeks(s, type, 1), line = a.planes.filter((p) => p.type === type && p.how === "new" && p.since > s.week + PLANES[type].weeks).length % LINE;
  for (let i = 0; i < more; i++) a.planes.push({ id: `p${a.n++}`, type, how, price, worn: 0, since: how === "new" ? s.week + Math.max(1, Math.round((first + Math.floor((line + i) / LINE)) * faster)) : s.week, route, ...(due ? { due } : {}) });
  const cost = how === "lease" ? 0 : more * price;
  if (cost > 0) post(e, [["fixed_assets", cost], ["cash", -cost]]);
}

// ───────────────────────── A week on a route ─────────────────────────

const season = (week: number) => 1 + 0.11 * Math.cos(((week % 52) - 29) / 52 * 2 * Math.PI);
/** More routes in the same city: people change planes there. */
export const linksOf = (a: AirState, r: Pick<Route, "a" | "b"> & { id?: string }): number => a.routes.filter((x) => x.id !== r.id && (x.a === r.a || x.b === r.a || x.a === r.b || x.b === r.b)).length;
const hub = (n: number) => 1 + Math.min(0.24, 0.035 * n);

export interface Flying { a: CityId; b: CityId; plane: PlaneId; price: number; known: number; foeX: number; war?: boolean; links: number; planes: Pick<Plane, "how" | "price" | "since">[] }
/** What these planes do in a week. Without `at` it is an ordinary week: no season, no luck. */
export function fly(s: GameState, f: Flying, at?: { week: number; luck: number; part: number }): RouteWeek {
  const a = s.air!, T = PLANES[f.plane], Y = AIR_STYLES[a.style], km = kmBetween(f.a, f.b), n = f.planes.length, old = n ? f.planes.filter((p) => p.how === "used").length / n : 0;
  const skill = bossSkill(a), flights = flightsFor(km) * n * (0.955 + 0.045 * skill) * (at?.part ?? 1), seats = flights * T.seats * Y.seats, far = clamp((km - 900) / 6_500, 0, 1);
  const eco = (["a", "b"] as const).reduce((x, k) => x + (plainDemand(s, f[k], "tourists") + plainDemand(s, f[k], "office")) / 4, 0), many = flyersBetween(f.a, f.b) * planeStays(s, f.a, f.b) * eco * flyersX(s) * (at ? hard(s, "air") : 1) * (1 + 0.012 * Math.min(40, Math.max(0, (s.week - a.founded) / 52))) * (at ? season(at.week) * at.luck : 1);
  const pull = seats * (Y.near + (Y.far - Y.near) * far) * (0.72 + 0.75 * a.name + Y.trust * (a.name - 0.8)) * f.known * hub(f.links) * (1 + moodPull(s)) * f.price ** -Y.feel, foe = many * 1.02 * f.foeX * (f.war ? 1.7 : 1);
  const pax = seats ? Math.min(seats * 0.97, many * (1 + (0.35 * seats) / (seats + many)) * (pull / (pull + foe))) : 0, fare = usualFare(km) * faresX(s) * Y.fare * f.price;
  const hours = flights * hoursFor(km), cost = 1.03 - 0.08 * skill, home = (["a", "b"] as const).reduce((x, k) => x + (ownAirport(s, f[k]) ? 0.4 : 1), 0);
  const w = {
    sales: money(pax * fare), fuel: money(flights * km * T.fuel * fuelNow(s) * (1 + (OLD.fuel - 1) * old)), crew: money(hours * T.crew * AIR_PAY[a.pay].x * Y.crew * cost), upkeep: money(hours * T.upkeep * (1 + (OLD.upkeep - 1) * old) * cost),
    airports: money(flights * (home * (650 + 7.2 * T.seats) + 0.7 * km) * cost), care: money(pax * (4 + 0.0045 * km) * Y.care), selling: Math.round(money(pax * fare) * 0.1),
    lease: f.planes.filter((p) => p.how === "lease").length * leaseWeek(f.plane), wear: Math.round(f.planes.reduce((x, p) => x + (p.how === "lease" ? 0 : p.price / (PLANE_YEARS[p.how] * 52)), 0)),
  };
  const { sales, ...costs } = w;
  return { flights, seats, pax: Math.round(pax), full: seats ? pax / seats : 0, fare, ...w, profit: sales - Object.values(costs).reduce((x, y) => x + y, 0) };
}
export const asFlying = (a: AirState, r: Route, planes: Flying["planes"]): Flying => ({ a: r.a, b: r.b, plane: r.plane, price: r.price, known: r.known, foeX: r.foeX, war: r.war !== undefined, links: linksOf(a, r), planes });
const same = (type: PlaneId, how: PlaneHow, n: number, week: number): Flying["planes"] => Array.from({ length: n }, () => ({ how, price: planePrice(type, how), since: week }));

/** An ordinary week of a route once people know it, with other planes or another price if you like. */
export function routeAhead(s: GameState, r: Route, t: { n?: number; how?: PlaneHow; price?: number } = {}): RouteWeek {
  const a = s.air!, on = planesOn(a, r.id), n = t.n ?? on.length;
  return fly(s, { ...asFlying(a, r, n <= on.length ? on.slice(0, n) : [...on, ...same(r.plane, t.how ?? "new", n - on.length, s.week)]), known: 1, war: false, price: t.price ?? r.price });
}
/** The same for a route you don't fly yet. */
export function newRouteAhead(s: GameState, t: { a: CityId; b: CityId; plane: PlaneId; n: number; how: PlaneHow; price?: number }): RouteWeek {
  const f = foeOn(s, t.a, t.b);
  return fly(s, { ...t, price: t.price ?? 1, known: 1, foeX: f.x, links: linksOf(s.air!, t), planes: same(t.plane, t.how, t.n, s.week) });
}
/** The price that brings the most, by trying them. */
export function bestPrice(run: (price: number) => RouteWeek): number { let best = 1, top = -Infinity; for (let p = 0.6; p < 1.71; p += 0.05) { const x = run(p).profit; if (x > top) { top = x; best = Math.round(p * 100) / 100; } } return best; }

/** How much people like your airline in the end, with this kind of seats, this crew and these planes. */
export function nameGoal(a: AirState, style: AirStyle = a.style): number {
  const old = a.planes.length ? a.planes.filter((p) => p.how === "used").length / a.planes.length : 0;
  return clamp(AIR_STYLES[style].name + 0.28 * (a.mood - 0.55) + 0.22 * (bossSkill(a) - 0.5) - 0.12 * old, 0.1, 0.95);
}
/** What all your routes bring in an ordinary week with this kind of seats, at the best prices and once people know you for it. */
export function styleAhead(s: GameState, style: AirStyle): Cents {
  const a = s.air!, t: GameState = { ...s, air: { ...a, style, name: nameGoal(a, style) } };
  return a.routes.reduce((x, r) => (planesOn(a, r.id).length ? x + routeAhead(t, r, { price: bestPrice((price) => routeAhead(t, r, { price })) }).profit : x), 0);
}
/** What other airlines ask between two cities now: a little more when fuel is dear. */
export const othersAsk = (s: GameState, r: Pick<Route, "a" | "b">): number => usualFare(kmBetween(r.a, r.b)) * faresX(s);
/** The average ticket of last week, and what other airlines ask for the same flights, in dollars. Null = nobody flew. */
export function ticketNow(s: GameState, a: AirState = s.air!): { mine: number; others: number } | null {
  let pax = 0, mine = 0, others = 0;
  for (const r of a.routes) if (r.last?.pax) { pax += r.last.pax; mine += r.last.pax * r.last.fare; others += r.last.pax * othersAsk(s, r); }
  return pax ? { mine: mine / pax, others: others / pax } : null;
}

/** Who you meet between two cities: an airline from one of them, or a big one that comes everywhere. */
export function foeOn(s: GameState, a: CityId, b: CityId): { id: string; x: number } {
  const [p, q] = [a, b].sort() as [CityId, CityId], rng = Rng.fromSeed(s.seed, `foe:${p}:${q}`), near = AIRLINES.filter((x) => x.home === a || x.home === b);
  return { id: (near.length && rng.chance(0.85) ? rng.pick(near) : rng.pick(AIRLINES.slice(0, 5))).id, x: Math.round(rng.range(0.82, 1.2) * 100) / 100 };
}
export const routeCampaign = (a: CityId, b: CityId): Cents => Math.round(money(900_000 + 45 * flyersBetween(a, b)) / 100_000_00) * 100_000_00;
export const isFlown = (s: GameState, a: CityId, b: CityId): Route | undefined => s.air?.routes.find((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a));
/** Everything a new route costs before the first plane leaves. */
export function routeCost(s: GameState, t: { a: CityId; b: CityId; plane: PlaneId; n: number; how: PlaneHow }) {
  const slots = slotsFor(s, t.a, t.b, t.n), planes = planesFor(s, t.plane, t.n, t.how), ads = routeCampaign(t.a, t.b);
  return { slots, planes, ads, total: slots.cost + planes.cost + ads };
}
const short = (c: CityId, free: number) => `There is room for only ${free} more take-offs a week in ${CITIES[c].name}. New places come free now and then.`;
function flyBlocked(s: GameState, a: CityId, b: CityId, plane: PlaneId, n: number, how: PlaneHow): string | null {
  const km = kmBetween(a, b), slots = slotsFor(s, a, b, n), p = planesFor(s, plane, n, how);
  if (km > PLANES[plane].range) return `A ${PLANES[plane].name} flies ${PLANES[plane].range.toLocaleString("en-US")} km at most, and this is ${km.toLocaleString("en-US")} km.`;
  if (slots.full) return short(slots.full.city, slots.full.free);
  if (how === "used" && p.get > usedLeft(s, plane)) return `Only ${usedLeft(s, plane)} second-hand ${PLANES[plane].name}s are for sale now.`;
  return null;
}
export function routeBlocked(s: GameState, t: { a: CityId; b: CityId; plane: PlaneId; n: number; how: PlaneHow }): string | null {
  if (!s.air) return "Start an airline first.";
  if (t.a === t.b) return "Choose two cities.";
  if (!s.cities.includes(t.a) && !s.cities.includes(t.b)) return "One of the two must be a city where you have a business.";
  if (isFlown(s, t.a, t.b)) return "You fly here already.";
  if (!(t.n >= 1)) return "You need at least one plane.";
  return flyBlocked(s, t.a, t.b, t.plane, t.n, t.how);
}

// ───────────────────────── What you decide ─────────────────────────

export function airBlocked(s: GameState, coValue: Cents): string | null {
  if (s.air) return "You already have an airline.";
  return coValue < AIR_MIN_VALUE ? `Your company must be worth ${fmtM(AIR_MIN_VALUE)} first.` : null;
}
export const airPay = (s: GameState) => (k: number): number => (12_000 + 60_000 * k * k) * grown(lately(s.entities[s.air?.companyId ?? ""]).sales, 15e6);
export const airBosses = (s: GameState): Boss[] => bossChoices(s, "air", airPay(s), s.air?.boss ? [s.air.boss.id] : []);
export const airStory = (s: GameState, headline: string, body: string, importance: number) => ({ headline, body, company: airCo(s)?.name ?? "", logo: { icon: "✈️", color: s.air ? liveryOf(s.air).a : "#1f6f8b" }, tag: "Airline", badge: "you" as const, section: "coffee" as const, importance, kind: "other" as const });

function takeSlots(s: GameState, a: AirState, e: Entity, x: ReturnType<typeof slotsFor>): void {
  for (const [c, k] of x.need) { a.slots[c] = (a.slots[c] ?? 0) + k; a.free[c] = Math.max(0, (a.free[c] ?? 0) - k); }
  if (x.cost > 0) post(e, [["fixed_assets", x.cost], ["cash", -x.cost]]);
}
export function applyAir(s: GameState, d: AirDecision, coValue: Cents, make: MakeEntity, say: Say): string | null {
  const co = s.entities[s.mainCompanyId]!;
  if (d.type === "foundAir") {
    const why = airBlocked(s, coValue);
    if (why) return why;
    const e = foundSister(s, "air", d.name || `${co.name.replace(/[.\s]+$/, "")} Air`, make), rng = Rng.fromSeed(s.seed, `airstart:${s.week}`), home = s.hqCity ?? s.startCity;
    s.air = { companyId: e.id, founded: s.week, livery: LIVERIES.some((l) => l.id === d.livery) ? d.livery! : LIVERIES[0]!.id, style: "normal", planes: [], routes: [], n: 1, slots: {}, free: Object.fromEntries((Object.keys(AIRPORTS) as CityId[]).map((c) => [c, Math.round(AIRPORTS[c].frees * rng.range(4, 7) + (c === home ? 30 : 0))])), name: 0.35, pay: "fair", mood: 0.6, fuel: oilPrice(s), fuelPast: s.oil?.past ?? [], boss: null, airports: {}, taken: {}, nextSale: s.week + rng.int(5, 9), nextAsk: s.week + rng.int(8, 13), history: [] };
    say(`✈️ ${co.name.replace(/\.$/, "")} starts ${e.name}.`, "good", airStory(s, `${co.name} takes off`, `${e.name} is looking for planes, crew and a first route. The others in the air are not amused.`, 92));
    return null;
  }
  const a = s.air, e = airCo(s);
  if (!a || !e) return "Start an airline first.";
  switch (d.type) {
    case "setAir": {
      if (d.livery && LIVERIES.some((l) => l.id === d.livery)) a.livery = d.livery;
      if (d.pay && AIR_PAY[d.pay]) a.pay = d.pay;
      if (d.fly !== undefined) {
        if (!noFlyers(s) && a.less === undefined) return "People fly as usual.";
        if (d.fly === null) delete a.fly; else if (d.fly === "less" || d.fly === "all") a.fly = d.fly;
      }
      if (d.grow !== undefined) { if (d.grow) a.grow = true; else { delete a.grow; delete a.kitty; } }
      if (d.style && AIR_STYLES[d.style] && d.style !== a.style) {
        const cost = REFIT * a.planes.length;
        if (e.ledger.cash < cost) return `New seats in every plane cost ${fmtM(cost)}.`;
        if (cost) { expense(e, "maintenance", cost); say(`💺 ${e.name} gets new seats in ${a.planes.length} planes: ${AIR_STYLES[d.style].label.toLowerCase()} from now on.`, "neutral"); }
        a.style = d.style;
        // Another airline asks another price: whoever runs it sets all tickets at once, your own prices move along with what is usual.
        if (a.boss) for (const r of a.routes) if (!r.mine) r.price = bossPrice(s, r);
      }
      return null;
    }
    case "openRoute": {
      const why = routeBlocked(s, d);
      if (why) return why;
      const c = routeCost(s, d);
      if (e.ledger.cash < c.total) return `This costs ${fmtM(c.total)}.`;
      const f = foeOn(s, d.a, d.b), id = `r${a.n++}`, there = linksOf(a, d) > 0;
      expense(e, "marketing", c.ads); takeSlots(s, a, e, c.slots);
      a.routes.push({ id, a: d.a, b: d.b, plane: d.plane, price: clamp(d.price ?? 1, 0.6, 1.7), ...(d.price !== undefined ? { mine: true as const } : {}), known: there ? 0.6 : 0.5, since: s.week, foe: f.id, foeX: f.x, history: [] });
      getPlanes(s, a, e, d.plane, d.n, d.how, id);
      const r = a.routes.at(-1)!, wait = Math.min(...planesOn(a, id).map((p) => p.since)) - s.week;
      say(`🛫 ${e.name} ${wait > 0 ? `will fly ${routeName(r)} in ${wait} weeks` : `flies ${routeName(r)}`}.`, "good", airStory(s, `${e.name} flies ${routeName(r)}`, `${foeName(r.foe)} had this route nearly to itself. ${wait > 0 ? `The first plane leaves in ${wait} weeks.` : "The first plane left this week."}`, 60));
      return null;
    }
    case "setRoute": {
      const r = a.routes.find((x) => x.id === d.routeId);
      if (!r) return "Route not found.";
      if (d.price !== undefined) delete r.back;
      if (d.price === null) { delete r.mine; if (a.boss) r.price = bossPrice(s, r); }
      else if (d.price !== undefined) { r.price = clamp(Math.round(d.price * 100) / 100, 0.6, 1.7); r.mine = true; }
      if (d.n !== undefined) {
        const on = planesOn(a, r.id), n = Math.max(1, Math.round(d.n)), more = n - on.length, how = d.how ?? "new";
        if (more > 0) {
          const why = flyBlocked(s, r.a, r.b, r.plane, more, how);
          if (why) return why;
          const slots = slotsFor(s, r.a, r.b, more), p = planesFor(s, r.plane, more, how);
          if (e.ledger.cash < slots.cost + p.cost) return `This costs ${fmtM(slots.cost + p.cost)}.`;
          takeSlots(s, a, e, slots); getPlanes(s, a, e, r.plane, more, how, r.id);
        }
        // The rented ones leave first, then the ones that wear out.
        else if (more < 0) for (const p of on.sort((x, y) => ["lease", "used", "new"].indexOf(x.how) - ["lease", "used", "new"].indexOf(y.how) || y.since - x.since).slice(0, -more)) delete p.route;
      }
      return null;
    }
    case "addPlanes": {
      const list = d.list.filter((x) => x.n >= 1);
      if (!list.length) return "Choose a route first.";
      // All of it or nothing: the same places and the same money can't be used twice.
      let then = s, total = 0, n = 0;
      for (const x of list) {
        const r = then.air!.routes.find((y) => y.id === x.routeId);
        if (!r) return "Route not found.";
        const why = flyBlocked(then, r.a, r.b, r.plane, x.n, "new");
        if (why) return `${routeName(r)}: ${why}`;
        total += slotsFor(then, r.a, r.b, x.n).cost + planesFor(then, r.plane, x.n, "new").cost; n += x.n; then = withPlanes(then, r, x.n);
      }
      if (e.ledger.cash < total) return `This costs ${fmtM(total)}.`;
      const had = e.ledger.cash;
      for (const x of list) { const why = applyAir(s, { type: "setRoute", routeId: x.routeId, n: planesOn(a, x.routeId).length + x.n, how: "new" }, coValue, make, say); if (why) return why; }
      delete a.wish;
      say(`🛫 ${e.name} puts ${n} more plane${n === 1 ? "" : "s"} on ${list.length} full route${list.length === 1 ? "" : "s"}, for ${fmtM(had - e.ledger.cash)}.`, "good");
      return null;
    }
    case "bestTickets": {
      const list = a.routes.filter((r) => d.routes.includes(r.id));
      if (!list.length) return "Route not found.";
      for (const r of list) { delete r.back; r.price = bestPrice((price) => routeAhead(s, r, { price })); }
      return null;
    }
    case "closeRoute": {
      const r = a.routes.find((x) => x.id === d.routeId);
      if (!r) return "Route not found.";
      for (const p of planesOn(a, r.id)) delete p.route;
      a.routes = a.routes.filter((x) => x !== r);
      say(`🛬 ${e.name} stops flying ${routeName(r)}.`, "neutral");
      return null;
    }
    case "sellPlanes": {
      const list = hangar(a, d.plane).filter((p) => p.how === d.how && (p.how === "lease" || flies(s, p))).slice(0, Math.max(0, d.n));
      if (!list.length) return "None of these stands still.";
      if (d.how === "lease") { const cost = list.length * leaseWeek(d.plane) * LEASE_OUT; expense(e, "rent", cost); say(`✈️ ${list.length} rented ${PLANES[d.plane].name}${list.length > 1 ? "s go" : " goes"} back, for ${fmtM(cost)}.`, "neutral"); }
      else {
        const got = list.reduce((x, p) => x + planeWorth(p), 0), paid = list.reduce((x, p) => x + p.price, 0), worn = list.reduce((x, p) => x + p.worn, 0);
        post(e, [["cash", got], ["fixed_assets", -paid], ["accum_depreciation", worn], ["other_income", paid - worn - got]]); payTaxNow(e);
        say(`✈️ ${list.length} ${PLANES[d.plane].name}${list.length > 1 ? "s" : ""} sold for ${fmtM(got)}.`, "neutral");
      }
      a.planes = a.planes.filter((p) => !list.includes(p));
      return null;
    }
    case "fixFuel":
      if (a.fixed && a.fixed.until > s.week) return `The price is agreed for ${a.fixed.until - s.week} more weeks.`;
      a.fixed = { price: fuelFix(s), until: s.week + FUEL_WEEKS };
      say(`⛽ ${e.name} pays the same for fuel all year, whatever happens.`, "neutral");
      return null;
    case "hireAirBoss": {
      const b = airBosses(s).find((x) => x.id === d.bossId);
      if (!b) return "This candidate took another job.";
      if (e.ledger.cash < b.salaryWeek * FIND_WEEKS) return "Not enough cash.";
      expense(e, "fees", b.salaryWeek * FIND_WEEKS); a.boss = { ...b, since: s.week };
      for (const r of a.routes) if (!r.mine) r.price = bossPrice(s, r);
      say(`🤝 ${b.name} runs ${e.name} from now on.`, "good");
      return null;
    }
    case "fireAirBoss":
      if (!a.boss) return "Nobody runs the airline.";
      expense(e, "wages", a.boss.salaryWeek * 8); say(`👋 ${a.boss.name} leaves ${e.name}.`, "neutral"); a.boss = null;
      return null;
    case "answerAir": return answerAir(s, a, e, d.pick, say);
    default: return applyAirport(s, a, e, d, say);
  }
}

/** What the boss asks for a ticket: close to the best price, closer the better they are. */
function bossPrice(s: GameState, r: Route): number {
  const n = planesOn(s.air!, r.id).length;
  if (!n) return r.price;
  const a = s.air!, best = bestPrice((price) => fly(s, { ...asFlying(a, r, planesOn(a, r.id)), known: Math.max(0.7, r.known), price })), off = Rng.fromSeed(s.seed, `airprice:${r.id}:${Math.floor(s.week / 4)}`).normal(0, 0.14 * (1 - bossSkill(a)));
  return Math.round(clamp(best + off, AIR_STYLES[a.style].least, 1.7) * 100) / 100;
}

// ───────────────────────── Every week ─────────────────────────

type Pnl = Partial<Record<Account, Cents>>;
/** The agreed price ends one day. What fuel costs in the world: `world.ts`. */
function tickFuel(s: GameState, a: AirState, say: Say): void {
  if (a.fixed && a.fixed.until <= s.week) { delete a.fixed; say("⛽ Your fixed fuel price has ended. From now on you pay the price of the day.", "neutral"); }
}
export const worldPax = (a: AirState): number => a.history.at(-1)?.pax ?? 0;
/** Your place among the airlines of the world, by passengers. */
export const worldRank = (a: AirState): number => AIRLINES.filter((x) => x.pax > worldPax(a)).length + 1;

export function runAir(s: GameState, say: Say): Pnl {
  const pnl: Pnl = {}, a = s.air, e = airCo(s);
  if (!a || !e || e.bankrupt) return pnl;
  const rng = Rng.fromSeed(s.seed, `air:${s.week}`);
  tickFuel(s, a, say);
  for (const c of Object.keys(AIRPORTS) as CityId[]) { const f = AIRPORTS[c].frees; if (rng.chance(0.5)) a.free[c] = Math.max(a.free[c] ?? 0, Math.min(f * 9, (a.free[c] ?? 0) + rng.range(0.4, 1.6) * f * (ownAirport(s, c) ? 0.9 + 0.6 * a.airports[c]!.runways + (a.airports[c]!.tower ? 0.3 : 0) : 1))); }
  const came = a.planes.filter((p) => p.since === s.week && p.how === "new");
  for (const type of new Set(came.map((p) => p.type))) { const n = came.filter((p) => p.type === type).length; say(`✈️ ${n === 1 ? `A new ${PLANES[type].name} lands` : `${n} new ${PLANES[type].name}s land`} at ${e.name}.`, "good"); }
  if (a.strike !== undefined && a.strike <= s.week) { delete a.strike; say(`🛫 The strike is over: ${e.name} flies again.`, "good"); }
  if (a.checked && a.checked.until <= s.week) delete a.checked;

  setParts(s, a, say);
  let sales = 0, pax = 0, profit = 0;
  const cost = (account: Account, x: Cents) => { if (x > 0) expense(e, account, x, pnl); profit -= x; };
  for (const r of a.routes) {
    if (r.war !== undefined && r.war <= s.week) { delete r.war; if (r.back) { r.price = r.back.price; if (!r.back.mine) delete r.mine; delete r.back; } say(`🏳️ ${foeName(r.foe)} stops the price war between ${CITIES[r.a].name} and ${CITIES[r.b].name}.`, "good"); }
    if (a.boss && !r.mine && (s.week - r.since) % 4 === 0) r.price = bossPrice(s, r);
    r.foeX = clamp(r.foeX + (1 + 0.12 * (s.industry?.fed.planes ?? 0) - r.foeX) * 0.01 + rng.normal(0, 0.012), 0.7, 1.45);
    const on = planesOn(a, r.id).filter((p) => flies(s, p)), still = a.checked?.type === r.plane;
    if (!on.length) continue;
    const luck = clamp(rng.normal(1, 0.035), 0.88, 1.12), part = a.strike !== undefined ? 0 : Math.min(still ? 0.35 : 1, r.part ?? 1), w = fly(s, asFlying(a, r, on), { week: s.week, luck, part });
    if (w.pax) { const calm = fly({ ...s, oil: undefined, air: { ...a, fuel: USUAL_OIL, fixed: undefined } }, asFlying(a, r, on), { week: s.week, luck: luck, part }); feel(s, "oil", "air", w.profit - calm.profit); }
    post(e, [["cash", w.sales], ["revenue", -w.sales]], pnl); sales += w.sales; pax += w.pax; profit += w.sales;
    // Who strikes gets half their pay, and so does who waits until people fly again.
    const crew = a.strike !== undefined ? Math.round(fly(s, asFlying(a, r, on)).crew / 2) : r.part !== undefined && !still ? Math.round(w.crew + (w.crew / r.part) * (1 - r.part) * WAIT_PAY) : w.crew;
    cost("cogs", w.fuel); cost("wages", crew); cost("maintenance", w.upkeep); cost("fees", w.airports + w.selling); cost("spoilage", w.care); cost("rent", w.lease);
    r.last = { ...w, crew, profit: w.profit + w.crew - crew }; r.history = [...r.history, { week: s.week, profit: r.last.profit, full: Math.round(w.full * 100) / 100 }].slice(-104);
    r.known = a.strike !== undefined ? r.known : knownAfter(r);
  }
  // The planes that stand still cost rent too, and everything you own wears out.
  cost("rent", hangar(a).filter((p) => p.how === "lease").reduce((x, p) => x + leaseWeek(p.type), 0));
  let wear = 0;
  for (const p of a.planes) if (p.how !== "lease" && flies(s, p)) { const x = Math.min(p.price - p.worn, Math.round(p.price / (PLANE_YEARS[p.how] * 52))); p.worn += x; wear += x; }
  if (wear > 0) { post(e, [["depreciation", wear], ["accum_depreciation", -wear]], pnl); profit -= wear; }
  cost("wages", a.planes.length || a.routes.length ? money(60_000 + 3_500 * a.planes.length + 9_000 * a.routes.length) + (a.boss?.salaryWeek ?? 0) : a.boss?.salaryWeek ?? 0);

  const ports = runAirports(s, a, e, pnl, say);
  a.mood = clamp(a.mood + (AIR_PAY[a.pay].mood - sulk(s) - a.mood) * 0.03 + rng.normal(0, 0.012), 0.02, 0.98);
  a.name = clamp(a.name + (nameGoal(a) - a.name) * 0.02, 0.05, 0.97);
  a.history = [...a.history, { week: s.week, pax, sales: sales + ports.sales, profit: profit + ports.profit, airports: ports.profit }].slice(-156);
  const rank = worldRank(a);
  if (pax > 0 && rank < (a.top ?? AIRLINES.length + 1)) {
    a.top = rank; const passed = AIRLINES[rank - 1]!;
    say(`🏆 ${e.name} carries more people than ${passed.name}: number ${rank} in the world.`, "good", airStory(s, rank === 1 ? `${e.name} is the biggest airline in the world` : `${e.name} flies past ${passed.name}`, rank === 1 ? `Nobody carries more people. ${passed.name} was number one for as long as anybody can remember.` : `Number ${rank} in the world now. ${AIRLINES[rank - 2]!.name} is the next one ahead.`, rank === 1 ? 99 : 78));
  }
  growAir(s, a, profit + ports.profit + wear, say);
  wishAir(s, a);
  runAirAsks(s, a, e, say, pnl);
  return pnl;
}

// ───────────────────────── What it is worth ─────────────────────────

/** What all planes and places would bring, or a few years of what the routes earn, with the airports on top. */
export function airValue(s: GameState): Cents {
  const a = s.air, e = airCo(s);
  if (!a || !e) return 0;
  const things = a.planes.reduce((x, p) => x + (flies(s, p) ? planeWorth(p) : p.how === "lease" ? 0 : p.price), 0) + (Object.entries(a.slots) as [CityId, number][]).reduce((x, [c, n]) => x + n * money(AIRPORTS[c].slot) * 0.8, 0);
  const lately = a.history.slice(-52), year = lately.length >= 26 ? (lately.reduce((x, w) => x + w.profit - w.airports, 0) / lately.length) * 52 : 0;
  return sisterValue(e, 0, 0, Math.round(Math.max(things, year * 8)) + (Object.keys(a.airports) as CityId[]).reduce((x, c) => x + airportWorth(s, c), 0));
}
export const airUpstream = (s: GameState): Cents => sisterUpstream(s, airCo(s), Math.max(5_000_000_00, (s.air?.history.at(-1)?.sales ?? 0) * 4));
export { airportWeek };
