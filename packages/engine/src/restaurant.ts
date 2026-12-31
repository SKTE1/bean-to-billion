import { powerBill } from "./links";
import { nameFor, personName } from "./data/names";
import { PLACE_WEEKS } from "./calendar";
import { hard } from "./crisisdata";
import { START_NEED, groupMoney, managersPay, mayManagersSpend } from "./groupCash";
import { cents, mulRate, type Cents } from "./money";
import { Rng } from "./rng";
import { emptyLedger, expense, post } from "./ledger";
import { CITIES } from "./data/cities";
import { DISTRICT_TEMPLATES } from "./data/districts";
import { SEGMENT_IDS } from "./data/segments";
import { passersPerDay, seasonFactor } from "./shop";
import { crowdMix } from "./monuments";
import { economyDemand } from "./economy";
import { nearOf, type Placed } from "./lots";
import { energyGuests } from "./energydata";
import { trailing } from "./credit";
import { debtOf } from "./ownership";
import type { Account, CityId, Entity, GameState, Listing, NewsItem, SegmentId, Story } from "./types";

type Say = (t: string, tone: NewsItem["tone"], story?: Story) => void;
type Pnl = Partial<Record<Account, Cents>>;

// ───────────────────────── Types ─────────────────────────

export type Concept = "bistro" | "brasserie" | "fine";
export type Cuisine = "local" | "italian" | "asian" | "steak" | "plant";
export type MenuSize = "short" | "medium" | "long";
export type Produce = "standard" | "fresh" | "premium";
export type Tier = 1 | 2 | 3;

export interface Chef { id: string; name: string; skill: number; style: Cuisine; salaryWeek: Cents; fame: number }
export interface GeneralManager { id?: string; name: string; skill: number; salaryWeek: Cents; star?: boolean; weeks?: number }

export interface RestaurantKpis {
  week: number; covers: number; lostCovers: number; revenueNet: Cents; profit: Cents; avgTicket: Cents;
  occupancy: number; quality: number; satisfaction: number; stars: number; foodCostPct: number;
}

export interface Restaurant {
  id: string;
  ownerId: string;
  name: string;
  city: CityId;
  districtId: string;
  /** Lot on the city plan. */
  lot?: string;
  address: string;
  sizeM2: number;
  visibility: number;
  rentPerWeek: Cents;
  deposit: Cents;
  status: "fitting_out" | "open" | "closed";
  weeksUntilOpen: number;
  openedWeek: number | null;
  concept: Concept;
  cuisine: Cuisine;
  seats: number;
  kitchen: Tier;
  decor: Tier;
  /** 1 = the going rate for this concept in this city. */
  priceLevel: number;
  menuSize: MenuSize;
  produce: Produce;
  lunch: boolean;
  dinner: boolean;
  daysOpen: 5 | 6 | 7;
  chef: Chef | null;
  cooks: number;
  waiters: number;
  gm: GeneralManager | null;
  marketingPerWeek: Cents;
  capex: Cents;
  depreciated: Cents;
  awareness: number;
  rating: number;
  reviewCount: number;
  /** Guide stars, fine dining only (0–3). */
  guideStars: number;
  history: RestaurantKpis[];
  /** Skill of the head chef who just left: their replacement must be at least as good. */
  chefLeftSkill?: number;
}

export interface DiningState {
  companyId: string;
  founded: number;
  /** Head chefs looking for work, per city; refreshed every 4 weeks. */
  chefs: Partial<Record<CityId, Chef[]>>;
  chefsWeek: number;
  /** Restaurant managers looking for work, per city (same refresh as chefs). */
  gms?: Partial<Record<CityId, GeneralManager[]>>;
}

// ───────────────────────── Data ─────────────────────────

/** Prices in dollars at a $3.50-cappuccino city; scaled per city. */
export const CONCEPTS: Record<Concept, {
  label: string; icon: string; text: string; lunch: number; dinner: number; foodCost: number; turnsLunch: number; turnsDinner: number;
  m2PerSeat: number; fitoutM2: number; coversPerCook: number; coversPerWaiter: number; appeal: Record<SegmentId, number>; priceSens: number;
}> = {
  bistro: { label: "Bistro", icon: "🥘", text: "Casual, quick lunches, a full room at a fair price.", lunch: 20, dinner: 30, foodCost: 0.3, turnsLunch: 1.4, turnsDinner: 1.1,
    m2PerSeat: 1.6, fitoutM2: 900, coversPerCook: 26, coversPerWaiter: 28, appeal: { students: 0.9, office: 1.25, tourists: 1, snobs: 0.6, families: 1.2 }, priceSens: 1.3 },
  brasserie: { label: "Brasserie", icon: "🍷", text: "A proper sit-down meal: business lunches and nights out.", lunch: 32, dinner: 50, foodCost: 0.31, turnsLunch: 1.0, turnsDinner: 1.0,
    m2PerSeat: 1.9, fitoutM2: 1_400, coversPerCook: 16, coversPerWaiter: 16, appeal: { students: 0.35, office: 1.1, tourists: 1.2, snobs: 0.95, families: 1 }, priceSens: 1 },
  fine: { label: "Fine dining", icon: "⭐", text: "Tasting menus and a wine list. Lives on its chef and the guides.", lunch: 80, dinner: 160, foodCost: 0.33, turnsLunch: 0.5, turnsDinner: 0.85,
    m2PerSeat: 2.6, fitoutM2: 2_600, coversPerCook: 6, coversPerWaiter: 7, appeal: { students: 0.03, office: 0.55, tourists: 0.9, snobs: 1.7, families: 0.35 }, priceSens: 0.55 },
};
export const CONCEPT_IDS = Object.keys(CONCEPTS) as Concept[];
export const CUISINES: Record<Cuisine, { label: string; icon: string; fit: Partial<Record<CityId, number>> }> = {
  local: { label: "Local", icon: "🏠", fit: { lisbon: 1.15, madrid: 1.15, paris: 1.15, brussels: 1.1 } },
  italian: { label: "Italian", icon: "🍝", fit: { london: 1.1, new_york: 1.1, sydney: 1.05 } as never },
  asian: { label: "Asian", icon: "🍜", fit: { osaka: 1.25, sydney: 1.15, los_angeles: 1.1 } as never },
  steak: { label: "Steakhouse", icon: "🥩", fit: { new_york: 1.15, dubai: 1.1, los_angeles: 1.05, madrid: 1.05 } as never },
  plant: { label: "Plant-based", icon: "🥗", fit: { london: 1.15, los_angeles: 1.2, sydney: 1.1, brussels: 1.05 } as never },
};
export const CUISINE_IDS = Object.keys(CUISINES) as Cuisine[];
export const KITCHENS: Record<Tier, { label: string; dollars: number; capacity: number; quality: number; upkeep: number }> = {
  1: { label: "Basic kitchen", dollars: 60_000, capacity: 0.85, quality: 0, upkeep: 120 },
  2: { label: "Pro kitchen", dollars: 140_000, capacity: 1, quality: 0.08, upkeep: 220 },
  3: { label: "Chef's kitchen", dollars: 300_000, capacity: 1.15, quality: 0.16, upkeep: 380 },
};
export const DECORS: Record<Tier, { label: string; mult: number; ambiance: number }> = {
  1: { label: "Simple", mult: 0.7, ambiance: 0.45 },
  2: { label: "Stylish", mult: 1, ambiance: 0.65 },
  3: { label: "Stunning", mult: 1.5, ambiance: 0.85 },
};
/** `ask` = what guests pay for a dish with it, per kind of restaurant: the finest fish is wasted in a bistro, and a fine restaurant cannot do without. */
export const PRODUCE: Record<Produce, { label: string; cost: number; quality: number; ask: Record<Concept, number> }> = {
  standard: { label: "Standard", cost: 0.9, quality: 0, ask: { bistro: 0.985, brasserie: 0.96, fine: 0.93 } },
  fresh: { label: "Fresh & local", cost: 1, quality: 0.08, ask: { bistro: 1, brasserie: 1, fine: 1 } },
  premium: { label: "Premium", cost: 1.25, quality: 0.16, ask: { bistro: 1.03, brasserie: 1.09, fine: 1.15 } },
};
/** `ask` = what one guest orders: starters, wine and dessert. `pace` = how many plates a cook gets out. */
export const MENU_SIZES: Record<MenuSize, { label: string; waste: number; quality: number; appeal: number; ask: number; pace: number }> = {
  short: { label: "Short", waste: 0.95, quality: 0.05, appeal: 0.95, ask: 0.96, pace: 1.12 },
  medium: { label: "Medium", waste: 1, quality: 0, appeal: 1, ask: 1, pace: 1 },
  long: { label: "Long", waste: 1.08, quality: -0.05, appeal: 1.04, ask: 1.055, pace: 0.9 },
};

export const DINING_MIN_CAFES = 5;
export const DINING_MIN_VALUE: Cents = 1_000_000_00;
export const RESTAURANT_MIN_M2 = 60;
export const RESTAURANT_FIT_WEEKS = 8;
/** How many restaurants you run in this district. */
export const restaurantsNear = (s: GameState, districtId: string, except?: string): number =>
  Object.values(s.restaurants ?? {}).filter((x) => x.id !== except && x.districtId === districtId && x.status !== "closed").length;
/** Yours are better known than the average rival, so they pull harder. */
const OWN_PULL = 1.5;
const LUNCH_RATE = 0.05;
const DINNER_RATE = 0.045;
/** How many comparable restaurants a district's diners weigh you against. */
const RIVALS = 8;
/** Your own restaurants in the same district fish in the same pond: one of the same kind counts fully, another kind for half, and one far away for less. */
export const ownNearby = (s: GameState, r: Placed & Pick<Restaurant, "concept">): number =>
  nearIn(Object.values(s.restaurants ?? {}).filter((x) => x.status === "open" && x.districtId === r.districtId), r);
/** The same count for any list of restaurants of one district. */
export const nearIn = (street: (Placed & Pick<Restaurant, "concept">)[], r: Placed & Pick<Restaurant, "concept">): number =>
  nearOf(street, r, (x) => (x.concept === r.concept ? 1 : 0.5));
const HOURS = { lunch: 4, dinner: 5, prep: 3 };
const STAFF_WEEK_HOURS = 40;
const DEPRECIATION_WEEKS = 520;
export const OPEX = 0.06;

export const level = (city: CityId) => CITIES[city].cappuccinoPrice / 3.5;
export const restaurants = (s: GameState) => Object.values(s.restaurants ?? {});
export const diningCo = (s: GameState): Entity | undefined => (s.dining ? s.entities[s.dining.companyId] : undefined);

// ───────────────────────── Company ─────────────────────────

const openCafes = (s: GameState) => Object.values(s.shops).filter((x) => x.status === "open" && x.ownerId === s.mainCompanyId).length;

export function diningBlocked(s: GameState, coValue: Cents): string | null {
  if (s.dining) return "You already run a restaurant group.";
  if (openCafes(s) < DINING_MIN_CAFES) return `Run ${DINING_MIN_CAFES} cafés first (now ${openCafes(s)}).`;
  if (coValue < DINING_MIN_VALUE) return `Your coffee company needs to be worth ${fmt(DINING_MIN_VALUE)} (now ${fmt(coValue)}).`;
  return null;
}

/** Your coffee company founds a restaurant company and owns all of it. */
export function foundDining(s: GameState, name: string, capital: Cents, coValue: Cents, makeEntity: (id: string, name: string, owner: string) => Entity, say: Say): string | null {
  const why = diningBlocked(s, coValue);
  if (why) return why;
  const co = s.entities[s.mainCompanyId]!;
  if (groupMoney(s) < START_NEED.dining) return `You need ${fmt(START_NEED.dining)} on your balance to start; you have ${fmt(groupMoney(s))}.`;
  if (co.ledger.cash < capital) return `You have ${fmt(co.ledger.cash)}.`;
  const id = "dining";
  const e = makeEntity(id, name.trim() || `${co.name.replace(/[.\s]+$/, "")} Dining`, s.mainCompanyId);
  s.entities[id] = e;
  post(co, [["investments", capital], ["cash", -capital]]);
  post(e, [["cash", capital], ["equity_capital", -capital]]);
  s.dining = { companyId: id, founded: s.week, chefs: {}, chefsWeek: -99 };
  s.restaurants ??= {};
  say(`🍽️ ${co.name.replace(/\.$/, "")} starts ${e.name}.`, "good", {
    headline: `${co.name} starts a restaurant group`, body: `${e.name} looks for its first restaurant.`, company: e.name,
    logo: { icon: "🍽️", color: "#b5533c" }, tag: "Dining", badge: "you", section: "coffee", importance: 88, kind: "other",
  });
  return null;
}

/** Move more money from the coffee company into the restaurants (or back). */
export function fundDining(s: GameState, amount: Cents): string | null {
  const d = diningCo(s);
  if (!d) return "Found a restaurant group first.";
  const co = s.entities[s.mainCompanyId]!;
  if (amount > 0) {
    if (co.ledger.cash < amount) return `Your coffee company has ${fmt(co.ledger.cash)} in cash.`;
    post(co, [["investments", amount], ["cash", -amount]]);
    post(d, [["cash", amount], ["equity_capital", -amount]]);
  } else if (amount < 0) {
    const back = -amount;
    if (d.ledger.cash < back) return `${d.name} has ${fmt(d.ledger.cash)} in cash.`;
    const capital = Math.max(0, -d.ledger.equity_capital);
    const fromCapital = Math.min(back, capital);
    // Money back first returns capital; anything above is a dividend.
    post(d, [["equity_capital", fromCapital], ["retained_earnings", back - fromCapital], ["cash", -back]]);
    const atCost = Math.min(fromCapital, Math.max(0, co.ledger.investments));
    post(co, [["cash", back], ["investments", -atCost], ["retained_earnings", -(back - atCost)]]); // profit from your own company: already taxed there
  }
  return null;
}

// ───────────────────────── Opening ─────────────────────────

export const maxRestaurantSeats = (m2: number, c: Concept) => Math.floor(m2 / CONCEPTS[c].m2PerSeat);

export function restaurantCost(l: Pick<Listing, "city" | "sizeM2" | "rentPerWeek">, concept: Concept, kitchen: Tier, decor: Tier) {
  const ci = CITIES[l.city].constructionIndex;
  const fitout = cents(l.sizeM2 * CONCEPTS[concept].fitoutM2 * DECORS[decor].mult * ci);
  const kit = cents(KITCHENS[kitchen].dollars * ci);
  const deposit = l.rentPerWeek * 13;
  return { fitout, kitchen: kit, deposit, total: fitout + kit, grandTotal: fitout + kit + deposit };
}

/** The four seasons, to look past a busy or a quiet one. */
const SEASONS = [0, 13, 26, 39];
/** No luck, good or bad. */
const CALM = { normal: (mean = 0) => mean } as Rng;

/**
 * What a restaurant of yours earns in an ordinary week with `near` of your own around it: over the four
 * seasons, staffed to the advice, and known in its area if it is still new. Nothing in the game changes.
 */
export function ordinaryProfit(s: GameState, r: Restaurant, near: number): Cents {
  const young = r.history.length < 52, who = r.chef ?? { id: "c", name: "", skill: 0.55, style: r.cuisine, salaryWeek: chefSalary(r.city, 0.55), fame: 0 };
  let sum = 0;
  for (const w of SEASONS) {
    const at = { ...s, week: s.week + w }, x: Restaurant = { ...r, chef: { ...who }, ...(young ? { awareness: Math.max(0.7, r.awareness) } : {}), ...(r.reviewCount > 10 ? {} : { rating: 4.1, reviewCount: 60 }) };
    const need = recommendedStaff(x, expectedCovers(x, at, near));
    x.cooks = need.cooks; x.waiters = need.waiters;
    sum += simulateRestaurantWeek(at, x, { ledger: emptyLedger(), quarterPnl: {} } as unknown as Entity, CALM, {}, near).profit;
  }
  return Math.round(sum / SEASONS.length);
}

/**
 * What a restaurant would earn a week once established (known to 70% of the area, a decent
 * head chef, staffed to the advice), for planning. Runs one quiet week on a scratch copy.
 * With a CMO or a CHRO it is run the way they run your other places: their prices, their marketing.
 * Your own places nearby count too, also the ones still being built, and `takes` is what those
 * places would earn less because of the new one.
 */
export function restaurantEstimate(s: GameState, l: Listing, x: Omit<RestaurantSetup, "listingId" | "name">, /** Leave out what others lose when it would take longer than this to earn back: then it is no plan anyway. */ within = Infinity): { weeklyProfit: Cents; covers: number; upfront: Cents; takes: Cents } {
  const cost = restaurantCost(l, x.concept, x.kitchen, x.decor), chefSkill = x.concept === "fine" || s.executives?.chro ? 0.65 : 0.55;
  const r: Restaurant = {
    id: "estimate", ownerId: "estimate", name: "", city: l.city, districtId: l.districtId, lot: l.lot, address: l.address, sizeM2: l.sizeM2, visibility: l.visibility,
    rentPerWeek: l.rentPerWeek, deposit: cost.deposit, status: "open", weeksUntilOpen: 0, openedWeek: s.week - 52, concept: x.concept, cuisine: x.cuisine,
    seats: x.seats, kitchen: x.kitchen, decor: x.decor, priceLevel: 1, menuSize: "medium", produce: "fresh", lunch: x.concept !== "fine", dinner: true, daysOpen: 6,
    chef: { id: "c", name: "", skill: chefSkill, style: x.cuisine, salaryWeek: chefSalary(l.city, chefSkill), fame: 0 }, gm: null, cooks: 1, waiters: 1,
    marketingPerWeek: 0, capex: cost.total, depreciated: 0, awareness: 0.7, rating: 4.1, reviewCount: 60, guideStars: 0, history: [],
  };
  const street = Object.values(s.restaurants ?? {}).filter((y) => y.districtId === l.districtId && y.status !== "closed"), near = nearIn(street, r);
  const scratch = { ledger: emptyLedger(), quarterPnl: {} } as unknown as Entity;
  const staff = () => { const need = recommendedStaff(r, expectedCovers(r, s, near)); r.cooks = need.cooks; r.waiters = need.waiters; };
  staff();
  settle(s, r, near, staff);
  const k = simulateRestaurantWeek(s, r, scratch, Rng.fromSeed(s.seed, `rest-est:${l.id}`), {}, near);
  const takes = within < Infinity && k.profit * within < cost.grandTotal ? 0 : street.reduce((a, y) => a + Math.max(0, ordinaryProfit(s, y, nearIn(street, y)) - ordinaryProfit(s, y, nearIn([...street, r], y))), 0);
  return { weeklyProfit: k.profit, covers: Math.round(k.covers / 7), upfront: cost.grandTotal, takes };
}

/** What your people make of a new place in its first year: they find its price and its hours, and tell the city about it. Without a CMO or a CHRO (who hires the managers) it stays as it opened. */
function settle(s: GameState, r: Restaurant, near: number, staff: () => void): void {
  const cmo = s.executives?.cmo;
  if (!cmo && !s.executives?.chro) return;
  for (let i = 0; i < SETTLE_ROUNDS; i++) {
    const x: Restaurant = { ...r, chef: { ...r.chef! } }, k = simulateRestaurantWeek(s, x, { ledger: emptyLedger(), quarterPnl: {} } as unknown as Entity, CALM, {}, near);
    r.priceLevel = cmo ? round05(cmoPrice(r, k)) : round05(clamp(r.priceLevel + gmNudge(r, k), 0.8, 1.5));
    r.marketingPerWeek = Math.round((k.revenueNet * (cmo ? CMO_MARKETING : 0.01)) / 1000) * 1000;
    r.awareness = mostKnown(r);
    if (s.executives?.chro) { r.lunch = wantsLunch(s, r, near); if (k.occupancy > 0.8) r.daysOpen = 7; }
    staff();
  }
}
const SETTLE_ROUNDS = 4;

export interface RestaurantSetup { listingId: string; name: string; concept: Concept; cuisine: Cuisine; kitchen: Tier; decor: Tier; seats: number }

/** What a restaurant is called when you do not choose a name: by its street, and with the number from the second one there on. */
export function restaurantName(concept: Concept, address: string, taken: ReadonlySet<string>): string {
  const word = concept === "fine" ? "Restaurant" : CONCEPTS[concept].label, name = `${word} ${address.replace(/^\d+\s*/, "")}`;
  return taken.has(name) ? `${word} ${address}` : name;
}
export const restaurantNames = (s: GameState): Set<string> => new Set(Object.values(s.restaurants ?? {}).map((r) => r.name));
/** They all used to be "Local Brasserie": the ones you never named yourself get the name of their street. */
export function nameRestaurants(s: GameState): void {
  const old = new Set(Object.values(CUISINES).flatMap((c) => Object.values(CONCEPTS).map((k) => `${c.label} ${k.label}`)));
  const taken = restaurantNames(s);
  for (const r of Object.values(s.restaurants ?? {})) if (old.has(r.name)) { r.name = restaurantName(r.concept, r.address, taken); taken.add(r.name); }
}

export function openRestaurant(s: GameState, x: RestaurantSetup, say: Say): string | null {
  const d = diningCo(s);
  if (!d) return "Found a restaurant group first.";
  const l = s.listings.find((y) => y.id === x.listingId);
  if (!l) return "That property is no longer available.";
  if (l.sizeM2 < RESTAURANT_MIN_M2) return `A restaurant needs at least ${RESTAURANT_MIN_M2} m².`;
  const max = maxRestaurantSeats(l.sizeM2, x.concept);
  if (x.seats < 10 || x.seats > max) return `Seats must be between 10 and ${max}.`;
  const cost = restaurantCost(l, x.concept, x.kitchen, x.decor);
  if (d.ledger.cash < cost.grandTotal) return `${d.name} needs ${fmt(cost.grandTotal)}; you have ${fmt(d.ledger.cash)}.`;
  post(d, [["fixed_assets", cost.total], ["deposits", cost.deposit], ["cash", -cost.grandTotal]]);
  const id = `rst${s.nextId++}`;
  const base: Omit<Restaurant, "cooks" | "waiters"> = {
    id, ownerId: d.id, name: x.name.trim() || restaurantName(x.concept, l.address, restaurantNames(s)), city: l.city, districtId: l.districtId, lot: l.lot, address: l.address,
    sizeM2: l.sizeM2, visibility: l.visibility, rentPerWeek: l.rentPerWeek, deposit: cost.deposit, status: "fitting_out", weeksUntilOpen: RESTAURANT_FIT_WEEKS, openedWeek: null,
    concept: x.concept, cuisine: x.cuisine, seats: x.seats, kitchen: x.kitchen, decor: x.decor, priceLevel: 1, menuSize: "medium", produce: "fresh",
    lunch: x.concept !== "fine", dinner: true, daysOpen: 6, chef: null, gm: null, marketingPerWeek: 0, capex: cost.total, depreciated: 0,
    awareness: 0, rating: 3.8, reviewCount: 0, guideStars: 0, history: [],
  };
  const r: Restaurant = { ...base, cooks: 0, waiters: 0 };
  const need = recommendedStaff(r, expectedCovers(r));
  r.cooks = need.cooks;
  r.waiters = need.waiters;
  (s.restaurants ??= {})[id] = r;
  s.listings = s.listings.filter((y) => y !== l);
  say(`🍽️ Lease signed for ${r.name} at ${l.address}. The fit-out takes ${RESTAURANT_FIT_WEEKS} weeks.`, "good");
  return null;
}

export function closeRestaurant(s: GameState, id: string, say: Say): string | null {
  const r = s.restaurants?.[id];
  const d = diningCo(s);
  if (!r || !d || r.status === "closed") return "Restaurant not found.";
  const left = r.capex - r.depreciated;
  // What's left of the fit-out is written off; the landlord keeps the deposit as the break fee.
  post(d, [["depreciation", left], ["accum_depreciation", -left]]);
  post(d, [["fees", r.deposit], ["deposits", -r.deposit]]);
  r.status = "closed";
  r.chef = null;
  r.gm = null;
  say(`🔒 ${r.name} has closed. ${fmt(left)} of fit-out written off; the deposit pays the landlord.`, "bad");
  return null;
}

// ───────────────────────── Settings & people ─────────────────────────

export type RestaurantPatch = Partial<Pick<Restaurant, "priceLevel" | "menuSize" | "produce" | "lunch" | "dinner" | "daysOpen" | "cooks" | "waiters" | "marketingPerWeek" | "cuisine" | "name">>;

export function setRestaurant(s: GameState, id: string, p: RestaurantPatch): string | null {
  const r = s.restaurants?.[id];
  if (!r || r.status === "closed") return "Restaurant not found.";
  Object.assign(r, p);
  r.priceLevel = Math.round(clamp(r.priceLevel, 0.7, 1.6) * 100) / 100;
  r.cooks = Math.round(clamp(r.cooks, 1, 40));
  r.waiters = Math.round(clamp(r.waiters, 1, 40));
  r.marketingPerWeek = Math.max(0, Math.round(r.marketingPerWeek));
  if (!r.lunch && !r.dinner) r.dinner = true;
  return null;
}

const weekWage = (city: CityId) => cents(CITIES[city].baristaWageHourly * STAFF_WEEK_HOURS);

/** Head chefs on the market in a city (refreshed every 4 weeks). */
export function chefsFor(s: GameState, city: CityId): Chef[] {
  const D = s.dining;
  if (!D) return [];
  if (s.week - D.chefsWeek >= 4) { D.chefs = {}; D.gms = {}; D.chefsWeek = s.week; }
  if (!D.chefs[city]) {
    const rng = Rng.fromSeed(s.seed, `chefs:${city}:${D.chefsWeek}`);
    const apart: string[] = [];
    D.chefs[city] = Array.from({ length: 4 }, (_, i) => {
      const skill = Math.round(clamp(rng.normal(0.55, 0.18), 0.25, 0.97) * 100) / 100;
      return {
        id: `chef${city}${D.chefsWeek}${i}`, name: (apart[i] = personName(rng, city, [], { apart, away: 0.35 })), skill, style: rng.pick(CUISINE_IDS),
        salaryWeek: Math.round(chefSalary(city, skill) * rng.range(0.9, 1.1)), fame: skill > 0.85 ? Math.round(rng.range(0.05, 0.25) * 100) / 100 : 0,
      };
    });
  }
  return D.chefs[city]!;
}

export function hireChef(s: GameState, id: string, chefId: string | "promote", say: Say): string | null {
  const r = s.restaurants?.[id];
  if (!r || r.status === "closed") return "Restaurant not found.";
  if (chefId === "promote") {
    r.chef = { id: `chef${s.nextId++}`, name: nameFor(`${r.id}:${s.week}`, r.city), skill: 0.35, style: r.cuisine, salaryWeek: Math.round(weekWage(r.city) * 1.3), fame: 0 };
    say(`👩‍🍳 A cook at ${r.name} becomes head chef.`, "neutral");
    delete r.chefLeftSkill;
    return null;
  }
  const pool = chefsFor(s, r.city);
  const c = pool.find((x) => x.id === chefId);
  if (!c) return "That chef has taken another job.";
  r.chef = c;
  s.dining!.chefs[r.city] = pool.filter((x) => x !== c);
  delete r.chefLeftSkill;
  say(`👩‍🍳 ${c.name} is the new head chef at ${r.name}.`, "good");
  return null;
}

/** Restaurant managers on the market in a city (refreshed with the chefs, every 4 weeks). */
export function gmsFor(s: GameState, city: CityId): GeneralManager[] {
  const D = s.dining;
  if (!D) return [];
  chefsFor(s, city); // keeps the refresh clock in one place
  D.gms ??= {};
  if (!D.gms[city]) {
    const rng = Rng.fromSeed(s.seed, `gms:${city}:${D.chefsWeek}`);
    const apart = D.chefs[city]!.map((x) => x.name);
    D.gms[city] = Array.from({ length: 3 }, (_, i) => {
      const star = rng.chance(0.08);
      const skill = Math.round((star ? rng.range(0.85, 0.96) : clamp(rng.normal(0.55, 0.15), 0.25, 0.9)) * 100) / 100;
      return { id: `gm${city}${D.chefsWeek}${i}`, name: (apart[apart.length] = personName(rng, city, [], { apart })), skill, star: star || undefined,
        salaryWeek: Math.round(weekWage(city) * (1.5 + 1.4 * skill + (star ? 0.5 : 0)) * rng.range(0.93, 1.07)) };
    });
  }
  return D.gms[city]!;
}

/** Hire a manager from the market (candidateId), or let the current one go (null). */
export function hireGm(s: GameState, id: string, candidateId: string | null): string | null {
  const r = s.restaurants?.[id];
  if (!r || r.status === "closed") return "Restaurant not found.";
  if (candidateId === null) { r.gm = null; return null; }
  const pool = gmsFor(s, r.city);
  const c = pool.find((x) => x.id === candidateId);
  if (!c) return "That manager has taken another job.";
  r.gm = { ...c, weeks: 0 };
  s.dining!.gms![r.city] = pool.filter((x) => x !== c);
  return null;
}

// ───────────────────────── Simulation ─────────────────────────

export function restaurantQuality(r: Restaurant): number {
  const chef = r.chef ? r.chef.skill : 0.2;
  const match = r.chef ? (r.chef.style === r.cuisine ? 0.05 : -0.03) : 0;
  return clamp(0.15 + 0.45 * chef + KITCHENS[r.kitchen].quality + PRODUCE[r.produce].quality + MENU_SIZES[r.menuSize].quality + match + (r.gm ? 0.03 : 0), 0, 1);
}

const services = (r: Restaurant) => (r.lunch ? 1 : 0) + (r.dinner ? 1 : 0);
/** Heads on duty per service from the weekly staff count. */
function onDuty(r: Restaurant, heads: number, kitchen: boolean): number {
  const hours = r.daysOpen * ((r.lunch ? HOURS.lunch : 0) + (r.dinner ? HOURS.dinner : 0) + (kitchen ? HOURS.prep : 0));
  return hours > 0 ? (heads * STAFF_WEEK_HOURS) / hours : 0;
}
/** Covers each service can take: seats × turns, unless the kitchen or the floor is short. */
export function serviceCapacity(r: Restaurant, service: "lunch" | "dinner"): number {
  const c = CONCEPTS[r.concept];
  const seats = r.seats * (service === "lunch" ? c.turnsLunch : c.turnsDinner);
  const kitchen = (onDuty(r, r.cooks, true) + (r.chef ? 1 : 0)) * c.coversPerCook * MENU_SIZES[r.menuSize].pace * KITCHENS[r.kitchen].capacity * (0.75 + 0.5 * (r.chef?.skill ?? 0.3));
  const floor = onDuty(r, r.waiters, false) * c.coversPerWaiter;
  return Math.max(0, Math.min(seats, kitchen, floor));
}

/** Diners per day who would come at full awareness (no noise). */
function demandPerService(s: GameState, r: Restaurant, service: "lunch" | "dinner", near = ownNearby(s, r)): number {
  const city = CITIES[r.city];
  const d = s.districts[r.districtId]!;
  const tmpl = DISTRICT_TEMPLATES[d.kind];
  const c = CONCEPTS[r.concept];
  const q = restaurantQuality(r);
  const amb = DECORS[r.decor].ambiance;
  const fit = CUISINES[r.cuisine].fit[r.city] ?? 1;
  const passers = passersPerDay(s, r), mix = crowdMix(s, r, tmpl.segmentMix);
  const wealth = r.concept === "fine" ? 0.4 + city.purchasingPower : r.concept === "brasserie" ? 0.7 + 0.4 * city.purchasingPower : 1;
  const rivals = RIVALS + near * OWN_PULL;
  let total = 0;
  for (const seg of SEGMENT_IDS) {
    const occ = passers * mix[seg] * (service === "lunch" ? LUNCH_RATE * (seg === "office" ? 1.6 : 0.8) : DINNER_RATE * (seg === "office" ? 0.5 : 1.1));
    const u = 2.4 * (q - 0.55) + 1.2 * (amb - 0.55) - c.priceSens * (seg === "snobs" ? 0.5 : seg === "students" ? 1.6 : 1) * 2 * Math.log(r.priceLevel)
      + (r.reviewCount > 10 ? 0.6 * (r.rating - 3.8) : 0) + 0.35 * r.guideStars + (r.chef?.fame ?? 0);
    const share = Math.exp(u) / (Math.exp(u) + rivals);
    total += occ * c.appeal[seg] * share * seasonFactor(city, s.week, seg) * economyDemand(s, r.city, seg);
  }
  return total * energyGuests(s) * hard(s, "dining") * fit * wealth * MENU_SIZES[r.menuSize].appeal * (service === "dinner" ? tmpl.weekendFactor * 0.25 + 0.75 : 1);
}

/** Covers a week at full awareness and capacity, for planning. */
export function expectedCovers(r: Restaurant, s?: GameState, near?: number): { lunch: number; dinner: number } {
  if (!s) {
    const c = CONCEPTS[r.concept];
    return { lunch: r.lunch ? r.seats * c.turnsLunch * 0.7 : 0, dinner: r.dinner ? r.seats * c.turnsDinner * 0.75 : 0 };
  }
  return { lunch: r.lunch ? demandPerService(s, r, "lunch", near) * Math.max(0.3, r.awareness) : 0, dinner: r.dinner ? demandPerService(s, r, "dinner", near) * Math.max(0.3, r.awareness) : 0 };
}

/** The staff that serves the busiest service without queues. */
export function recommendedStaff(r: Restaurant, per: { lunch: number; dinner: number }) {
  const c = CONCEPTS[r.concept];
  const peak = Math.min(Math.max(per.lunch / c.turnsLunch, per.dinner / c.turnsDinner, 1), r.seats) * Math.max(c.turnsLunch, c.turnsDinner);
  const hoursK = r.daysOpen * ((r.lunch ? HOURS.lunch : 0) + (r.dinner ? HOURS.dinner : 0) + HOURS.prep);
  const hoursF = r.daysOpen * ((r.lunch ? HOURS.lunch : 0) + (r.dinner ? HOURS.dinner : 0));
  const cooksOnDuty = Math.max(1, peak / (c.coversPerCook * MENU_SIZES[r.menuSize].pace * KITCHENS[r.kitchen].capacity * (0.75 + 0.5 * (r.chef?.skill ?? 0.3))) - (r.chef ? 1 : 0));
  const waitersOnDuty = Math.max(1, peak / c.coversPerWaiter);
  return { cooks: Math.max(1, Math.ceil((cooksOnDuty * hoursK) / STAFF_WEEK_HOURS)), waiters: Math.max(1, Math.ceil((waitersOnDuty * hoursF) / STAFF_WEEK_HOURS)) };
}

export const avgTicket = (r: Pick<Restaurant, "concept" | "city" | "priceLevel" | "produce" | "menuSize">, service: "lunch" | "dinner"): Cents =>
  cents(CONCEPTS[r.concept][service] * Math.pow(level(r.city), 0.8) * r.priceLevel * PRODUCE[r.produce].ask[r.concept] * MENU_SIZES[r.menuSize].ask);

export function weeklyStaffCost(r: Restaurant): Cents {
  const city = CITIES[r.city];
  const w = weekWage(r.city);
  const fine = r.concept === "fine" ? 1.25 : 1;
  return mulRate(Math.round((r.cooks * w * 1.3 + r.waiters * w * 1.05) * fine), 1 + city.employerPayrollTax) + (r.chef?.salaryWeek ?? 0) + (r.gm?.salaryWeek ?? 0);
}

const marketingPower = (r: Restaurant) => r.marketingPerWeek / 100 / (150 * level(r.city));
/** How known a place can get: by its spot, its marketing and its stars. */
const mostKnown = (r: Restaurant) => Math.min(0.95, 0.5 + 0.3 * r.visibility + 0.12 * Math.min(1, Math.log1p(marketingPower(r))) + 0.05 * r.guideStars);

export function simulateRestaurantWeek(s: GameState, r: Restaurant, e: Entity, rng: Rng, pnl: Pnl, near?: number): RestaurantKpis {
  const city = CITIES[r.city];
  const c = CONCEPTS[r.concept];
  const noise = Math.max(0.8, rng.normal(1, 0.06));
  let covers = 0, lost = 0, gross = 0, cap = 0, demandAll = 0;
  for (const sv of ["lunch", "dinner"] as const) {
    if (!r[sv]) continue;
    const want = demandPerService(s, r, sv, near) * r.awareness * noise;
    const can = serviceCapacity(r, sv);
    const served = Math.min(want, can);
    covers += served * r.daysOpen;
    lost += Math.max(0, want - can) * r.daysOpen;
    demandAll += want * r.daysOpen;
    cap += r.seats * (sv === "lunch" ? c.turnsLunch : c.turnsDinner) * r.daysOpen;
    gross += served * r.daysOpen * avgTicket(r, sv);
  }
  const grossC = Math.round(gross);
  const netC = Math.round(grossC / (1 + city.salesTaxFoodService));
  if (grossC > 0) post(e, [["cash", grossC], ["revenue", -netC], ["vat_payable", -(grossC - netC)]], pnl);
  // Food: a share of what you charge (before tax), at city ingredient prices.
  const foodPct = c.foodCost * PRODUCE[r.produce].cost * MENU_SIZES[r.menuSize].waste * Math.pow(city.ingredientIndex / Math.max(0.5, level(r.city)), 0.35) * (0.55 + 0.45 / r.priceLevel);
  const food = Math.round(netC * clamp(foodPct, 0.12, 0.7));
  if (food > 0) expense(e, "cogs", food, pnl);
  expense(e, "wages", weeklyStaffCost(r), pnl);
  // Card fees, linen, cleaning, music and the till system.
  if (netC > 0) expense(e, "fees", Math.round(netC * OPEX), pnl);
  expense(e, "rent", r.rentPerWeek, pnl);
  expense(e, "utilities", powerBill(s, "dining", r.city, cents((180 + 14 * r.sizeM2) * city.constructionIndex), 0.8), pnl);
  expense(e, "maintenance", cents(KITCHENS[r.kitchen].upkeep * city.constructionIndex), pnl);
  if (r.marketingPerWeek > 0) expense(e, "marketing", r.marketingPerWeek, pnl);
  const dep = Math.min(r.capex - r.depreciated, Math.round(r.capex / DEPRECIATION_WEEKS));
  if (dep > 0) { post(e, [["depreciation", dep], ["accum_depreciation", -dep]], pnl); r.depreciated += dep; }

  // Guests: food, room, value and waiting.
  const q = restaurantQuality(r);
  const value = clamp((1.05 - (r.priceLevel - 1) * 1.3) * (0.6 + 0.4 * q / 0.6), 0, 1);
  const full = demandAll > 0 ? covers / demandAll : 1;
  const satisfaction = clamp(0.5 * q + 0.2 * DECORS[r.decor].ambiance + 0.3 * value - (1 - full) * 0.25, 0, 1);
  const weekStars = Math.min(5, Math.max(1, 1 + 4.4 * Math.pow(satisfaction, 0.85)));
  const newReviews = covers * 0.02;
  const eff = Math.min(r.reviewCount, 300);
  if (newReviews > 0) { r.rating = (r.rating * eff + weekStars * newReviews) / (eff + newReviews); r.reviewCount += newReviews; }
  const mkt = marketingPower(r), ceiling = mostKnown(r);
  const k = 0.03 + 0.05 * r.visibility + 0.06 * Math.log1p(mkt) + (r.reviewCount > 10 ? (r.rating - 3.6) * 0.04 : 0);
  r.awareness = clamp(r.awareness + (ceiling - r.awareness) * Math.max(-0.05, k), 0, 1);
  // Chefs learn a little.
  if (r.chef) r.chef.skill = Math.min(0.99, r.chef.skill + 0.0015 * (1 - r.chef.skill));

  const profit = -Object.values(pnl).reduce((a, v) => a + (v ?? 0), 0);
  const k2: RestaurantKpis = {
    week: s.week, covers: Math.round(covers), lostCovers: Math.round(lost), revenueNet: netC, profit, avgTicket: covers > 0 ? Math.round(grossC / covers) : 0,
    occupancy: cap > 0 ? Math.round((covers / cap) * 100) / 100 : 0, quality: Math.round(q * 100) / 100, satisfaction: Math.round(satisfaction * 100) / 100,
    stars: Math.round(weekStars * 100) / 100, foodCostPct: netC > 0 ? Math.round((food / netC) * 100) / 100 : 0,
  };
  r.history = [...r.history, k2].slice(-PLACE_WEEKS);
  return k2;
}

/** Twice a year the guide's inspectors visit fine-dining rooms. */
function guideVisit(s: GameState, r: Restaurant, say: Say): void {
  if (r.concept !== "fine" || !r.openedWeek || (s.week - r.openedWeek) % 26 !== 25) return;
  const q = restaurantQuality(r);
  const target = q >= 0.92 && r.rating >= 4.6 ? 3 : q >= 0.8 && r.rating >= 4.4 ? 2 : q >= 0.68 && r.rating >= 4.2 ? 1 : 0;
  const next = target > r.guideStars ? r.guideStars + 1 : target < r.guideStars ? r.guideStars - 1 : r.guideStars;
  if (next === r.guideStars) return;
  const up = next > r.guideStars;
  r.guideStars = next;
  if (r.chef && up) r.chef.fame = Math.min(0.6, r.chef.fame + 0.1);
  say(`${up ? "⭐" : "💔"} ${r.name} ${up ? "earns" : "loses"} a guide star: now ${next}.`, up ? "good" : "bad", {
    headline: `${r.name} ${up ? "wins" : "loses"} a star`, body: `The guide's inspectors ${up ? "praise" : "were let down by"} the kitchen${r.chef ? ` of ${r.chef.name}` : ""}. ${next} star${next === 1 ? "" : "s"} now.`,
    company: diningCo(s)?.name, logo: { icon: "⭐", color: "#c9a227" }, tag: "Dining", badge: "you", section: "coffee", importance: up ? 86 : 70, kind: "other",
  });
}

/** Weekly: fit-outs, service, and the restaurant company's own bank record. Its P&L stays in its own books. */
export function runRestaurants(s: GameState, rng: Rng, say: Say): Pnl {
  const e = diningCo(s);
  const pnl: Pnl = {};
  if (!e) return pnl;
  runDiningExecs(s, e, pnl, say);
  for (const r of restaurants(s)) {
    if (r.status === "open" || (r.status === "fitting_out" && r.weeksUntilOpen <= 1)) manageRestaurant(s, r, say);
    if (r.status === "fitting_out") {
      if (r.weeksUntilOpen <= 0) {
        r.status = "open";
        r.openedWeek = s.week;
        r.awareness = 0.15 + 0.2 * r.visibility;
        say(`🎉 ${r.name} opens in ${s.districts[r.districtId]?.name}!`, "good");
      } else {
        expense(e, "rent", r.rentPerWeek, pnl);
        r.weeksUntilOpen -= 1;
        continue;
      }
    }
    if (r.status !== "open") continue;
    const p: Pnl = {};
    simulateRestaurantWeek(s, r, e, rng, p);
    for (const [k, v] of Object.entries(p)) pnl[k as Account] = (pnl[k as Account] ?? 0) + (v ?? 0);
    guideVisit(s, r, say);
    chefMayLeave(s, r, say);
  }
  if (e.bankrupt) for (const r of restaurants(s)) if (r.status !== "closed") { r.status = "closed"; say(`🔒 ${r.name} closes: ${e.name} went bankrupt.`, "bad"); }
  return pnl;
}

/** What the restaurant company is worth: a year's EBITDA × 6, at least its assets, minus debt, plus cash. */
export function diningValue(s: GameState): Cents {
  const e = diningCo(s);
  if (!e) return 0;
  const t = trailing(e);
  const l = e.ledger;
  const assets = l.fixed_assets + l.accum_depreciation + l.deposits + l.inventory;
  const ev = Math.max(assets, t.weeks >= 13 ? t.ebitda * 6 : 0);
  return Math.max(0, ev - debtOf(e) + Math.max(0, l.cash));
}

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const fmt = (c: Cents) => {
  const d = c / 100;
  const a = Math.abs(d);
  const t = a >= 1e9 ? `$${(a / 1e9).toFixed(1)}B` : a >= 1e6 ? `$${(a / 1e6).toFixed(1)}M` : a >= 1e4 ? `$${Math.round(a / 1000)}K` : `$${Math.round(a).toLocaleString("en-US")}`;
  return d < 0 ? `−${t}` : t;
};

// ───────────────────────── Management ─────────────────────────

/** Who runs what in a restaurant: like the cafés — you, its manager, or your C-suite. */
export function diningWhoDoes(s: GameState, r: Restaurant, duty: "staff" | "prices" | "marketing" | "chef" | "hours"): "you" | "manager" | "cmo" | "chro" {
  if (duty === "prices" || duty === "marketing") return s.executives?.cmo ? "cmo" : r.gm ? "manager" : "you";
  // The manager picks the head chef (and replaces one who leaves); without one, the CHRO does.
  if (duty === "chef") return r.gm ? "manager" : s.executives?.chro ? "chro" : "you";
  return r.gm ? "manager" : "you";
}

/** Salary a head chef of this skill asks in this city. */
const chefSalary = (city: CityId, skill: number) => Math.round(weekWage(city) * (1.6 + 5 * skill * skill));

/**
 * The best head chef on the market for this restaurant who is at least `floor` good,
 * or (when `headhunt`) one found through an agency at exactly that level.
 */
function findChef(s: GameState, r: Restaurant, floor: number, headhunt: boolean, tag: string): Chef | null {
  const pool = chefsFor(s, r.city);
  const pick = pool.filter((c) => c.skill >= floor)
    .sort((a, b) => b.skill + (b.style === r.cuisine ? 0.1 : 0) - a.skill - (a.style === r.cuisine ? 0.1 : 0))[0];
  if (pick) { s.dining!.chefs[r.city] = pool.filter((x) => x !== pick); return pick; }
  if (!headhunt) return null;
  const rng = Rng.fromSeed(s.seed, `${tag}:${r.id}:${s.week}`);
  const skill = Math.round(Math.min(0.97, floor + rng.range(0, 0.04)) * 100) / 100;
  return { id: `chef${s.nextId++}`, name: personName(rng, r.city), skill, style: r.cuisine, salaryWeek: chefSalary(r.city, skill), fame: 0 };
}

/** The level of head chef a restaurant aims for: fine dining needs more, a better manager aims higher. */
const chefTarget = (r: Restaurant) => (r.concept === "fine" ? 0.65 : 0.45) + (r.gm ? 0.1 * r.gm.skill : 0);

/**
 * The manager keeps a head chef in the kitchen. When one leaves, the replacement is at least as good
 * (headhunted if nobody on the market is); a weak chef is swapped when a clearly better one is free.
 */
function gmKeepsChef(s: GameState, r: Restaurant, say: Say): void {
  const m = r.gm!;
  const left = r.chefLeftSkill;
  if (!r.chef) {
    const floor = Math.max(left ?? 0, Math.min(chefTarget(r), 0.5));
    const c = findChef(s, r, floor, left !== undefined || r.status === "open", "gmchef");
    if (c) {
      r.chef = c;
      delete r.chefLeftSkill;
      say(`👩‍🍳 ${m.name}, Restaurant Manager of ${r.name}, hired ${c.name} (skill ${Math.round(c.skill * 100)}) as head chef${left !== undefined ? `, replacing a chef of skill ${Math.round(left * 100)}` : ""}.`, "good");
    }
    return;
  }
  if (r.chef.skill < chefTarget(r) && s.week % 4 === 0) {
    const better = findChef(s, r, Math.max(chefTarget(r), r.chef.skill + 0.15), false, "gmchef");
    if (better) {
      say(`👩‍🍳 ${m.name} brought in ${better.name} (skill ${Math.round(better.skill * 100)}) as head chef at ${r.name}; ${r.chef.name} moves on.`, "good");
      r.chef = better;
    }
  }
}

/** Lunch is worth it when enough seats fill, and stays a little longer than it takes to begin. */
function wantsLunch(s: GameState, r: Restaurant, near?: number): boolean {
  const seats = r.seats * CONCEPTS[r.concept].turnsLunch, fill = seats > 0 ? (demandPerService(s, r, "lunch", near) * Math.max(0.3, r.awareness)) / seats : 0;
  return r.lunch ? fill >= 0.22 : fill > 0.38;
}

/**
 * Every four weeks the manager sets the opening: lunch only where enough guests come for it,
 * and five to seven days on how full the dinner room is.
 */
function gmSetsHours(s: GameState, r: Restaurant): void {
  if (s.week % 4 !== 0) return;
  r.lunch = wantsLunch(s, r);
  r.dinner = true;
  const last = r.history.slice(-4);
  if (last.length < 2) return;
  const occ = last.reduce((a, k) => a + k.occupancy, 0) / last.length;
  const profit = last.reduce((a, k) => a + k.profit, 0) / last.length;
  if ((occ > 0.8 || last.some((k) => k.lostCovers > k.covers * 0.08)) && r.daysOpen < 7) r.daysOpen = (r.daysOpen + 1) as 6 | 7;
  else if (occ < 0.42 && profit < 0 && r.daysOpen > 5) r.daysOpen = (r.daysOpen - 1) as 5 | 6;
}

/** Head chefs sometimes leave: tempted by a rival, or ready to open their own place. Famous ones more often. */
function chefMayLeave(s: GameState, r: Restaurant, say: Say): void {
  if (!r.chef || r.status !== "open") return;
  const rng = Rng.fromSeed(s.seed, `chefquit:${r.id}:${s.week}`);
  if (!rng.chance(0.004 + 0.02 * r.chef.fame)) return;
  const c = r.chef;
  r.chefLeftSkill = c.skill;
  r.chef = null;
  const who = r.gm ? `${r.gm.name} (Restaurant Manager) is looking for a replacement at least as good.` : s.executives?.chro ? `${s.executives.chro.name} (CHRO) is looking for a replacement.` : "Hire a new head chef on the restaurant's page.";
  say(`👋 ${c.name}, head chef at ${r.name}, ${c.fame > 0 ? "was poached by a rival" : "left to open their own place"}. ${who}`, r.gm || s.executives?.chro ? "neutral" : "bad");
}

const lastRev = (r: Restaurant) => r.history.at(-1)?.revenueNet ?? avgTicket(r, "dinner") * 40;

/** Start of the week: the restaurant manager sets the team, prices and local marketing. */
export function manageRestaurant(s: GameState, r: Restaurant, say: Say = () => {}): void {
  const m = r.gm;
  if (!m) return;
  m.weeks = (m.weeks ?? 0) + 1;
  gmKeepsChef(s, r, say);
  if (r.status === "open") gmSetsHours(s, r);
  const need = recommendedStaff(r, expectedCovers(r, s));
  // Weaker managers keep a spare pair of hands on the floor.
  r.cooks = need.cooks;
  r.waiters = need.waiters + (m.skill < 0.45 ? 1 : 0);
  if (s.executives?.cmo) return;
  const last = r.history.at(-1);
  if (last) {
    r.priceLevel = round05(clamp(r.priceLevel + gmNudge(r, last) * (0.5 + m.skill), 0.8, 1.5));
  }
  const pct = r.awareness < 0.5 ? 0.04 : r.awareness < 0.75 ? 0.02 : 0.01;
  r.marketingPerWeek = Math.round((lastRev(r) * pct) / 1000) * 1000;
}

const round05 = (x: number) => Math.round(x * 20) / 20;
type Week = Pick<RestaurantKpis, "occupancy" | "lostCovers" | "covers">;
/** The part of the sales the CMO spends on telling people. */
const CMO_MARKETING = 0.025;
/** The price the CMO aims for: by the food, the stars and the reviews, and by how full it is. */
function cmoPrice(r: Restaurant, last?: Week): number {
  let target = 1 + 0.6 * (restaurantQuality(r) - 0.55) + 0.08 * r.guideStars + 0.1 * (r.rating - 4);
  if (last && (last.occupancy > 0.92 || last.lostCovers > last.covers * 0.1)) target += 0.05;
  if (last && last.occupancy < 0.4) target -= 0.05;
  return clamp(target, 0.85, 1.5);
}
/** A manager asks a little more when it is full, and a little less when it is quiet. */
const gmNudge = (r: Restaurant, last: Week): number => (last.occupancy > 0.9 || last.lostCovers > last.covers * 0.1 ? 0.05 : last.occupancy < 0.4 && r.awareness > 0.5 ? -0.05 : 0);

/** Weekly cash the restaurant company needs: rent, staff and loan payments. */
export function diningWeeklyCosts(s: GameState): Cents {
  const e = diningCo(s);
  if (!e) return 0;
  return restaurants(s).reduce((a, r) => a + (r.status === "closed" ? 0 : r.rentPerWeek + (r.status === "open" ? weeklyStaffCost(r) : 0)), 0)
    + e.loans.reduce((a, l) => a + l.weeklyPayment, 0);
}

/** Cash the restaurant company keeps before sending profit up. */
export const diningReserve = (s: GameState): Cents => Math.max(100_000_00, diningWeeklyCosts(s) * 8);

/**
 * Your C-suite runs the restaurants too, just as they run the cafés:
 *  - CHRO hires a manager for every restaurant (and before a new one opens) and a head chef where there is none;
 *  - CMO sets prices on quality and stars, and spreads a marketing budget;
 *  - COO puts in a bigger kitchen where guests are turned away.
 * They look at the balance of the whole group (see mayManagersSpend).
 */
export function runDiningExecs(s: GameState, e: Entity, pnl: Pnl, say: Say): void {
  const ex = s.executives ?? {};
  const live = restaurants(s).filter((r) => r.status !== "closed");
  const chro = ex.chro;
  if (chro) {
    for (const r of live) {
      if (!r.gm && (r.status === "open" || r.weeksUntilOpen <= 1)) {
        const floor = 0.5 + chro.skill * 0.15;
        const pool = gmsFor(s, r.city).filter((c) => c.skill >= floor).sort((a, b) => b.skill - a.skill);
        let c = pool[0];
        if (c) s.dining!.gms![r.city] = gmsFor(s, r.city).filter((x) => x !== c);
        else {
          const rng = Rng.fromSeed(s.seed, `chrogm:${r.id}:${s.week}`);
          const skill = Math.round(Math.min(0.95, floor + rng.range(0, 0.05)) * 100) / 100;
          c = { id: `gm${s.nextId++}`, name: personName(rng, r.city), skill, salaryWeek: Math.round(weekWage(r.city) * (1.55 + 1.4 * skill)) };
        }
        r.gm = { ...c, weeks: 0 };
        expense(e, "fees", c.salaryWeek * 3, pnl);
        say(`🤝 ${chro.name} (CHRO) hired ${c.name} (skill ${Math.round(c.skill * 100)}) to run ${r.name}.`, "good");
      }
      // A restaurant with a manager: the manager picks the chef (see gmKeepsChef).
      if (r.gm) continue;
      const weak = !r.chef || r.chef.skill < 0.4;
      if (weak && mayManagersSpend(s, 0)) {
        const want = r.concept === "fine" ? 0.65 : 0.45;
        const pick = findChef(s, r, Math.max(want, (r.chef?.skill ?? 0) + 0.15, r.chefLeftSkill ?? 0), r.chefLeftSkill !== undefined, "chrochef");
        if (pick) {
          r.chef = pick;
          delete r.chefLeftSkill;
          say(`👩‍🍳 ${chro.name} (CHRO) hired ${pick.name} as head chef at ${r.name}.`, "good");
        } else if (!r.chef && r.status === "open") {
          r.chef = { id: `chef${s.nextId++}`, name: nameFor(`${r.id}:${s.week}`, r.city), skill: 0.35, style: r.cuisine, salaryWeek: Math.round(weekWage(r.city) * 1.3), fame: 0 };
        }
      }
    }
  }
  const cmo = ex.cmo;
  if (cmo) {
    const open = live.filter((r) => r.status === "open");
    for (const r of open) {
      const last = r.history.at(-1);
      r.priceLevel = round05(r.priceLevel + (cmoPrice(r, last) - r.priceLevel) * (0.5 + 0.5 * cmo.skill));
    }
    for (const city of new Set(open.map((r) => r.city))) {
      const here = open.filter((r) => r.city === city);
      const budget = here.reduce((a, r) => a + lastRev(r), 0) * CMO_MARKETING;
      const w = here.map((r) => 1.3 - r.awareness);
      const tw = w.reduce((a, b) => a + b, 0);
      here.forEach((r, i) => { r.marketingPerWeek = Math.round((budget * w[i]!) / tw / 1000) * 1000; });
    }
  }
  const coo = ex.coo;
  if (coo) {
    for (const r of live) {
      const h = r.history.slice(-2);
      if (r.status !== "open" || r.kitchen >= 3 || h.length < 2 || !h.every((k) => k.lostCovers > k.covers * 0.12)) continue;
      const tier = (r.kitchen + 1) as Tier;
      const ci = CITIES[r.city].constructionIndex;
      const cost = cents((KITCHENS[tier].dollars - KITCHENS[r.kitchen].dollars) * ci);
      if (!managersPay(s, e, cost)) continue;
      post(e, [["fixed_assets", cost], ["cash", -cost]]);
      r.capex += cost;
      r.kitchen = tier;
      say(`⚙️ ${coo.name} (COO) put a ${KITCHENS[tier].label.toLowerCase()} into ${r.name} (${fmt(cost)}): guests were being turned away.`, "good");
    }
  }
}

/** Quarter end: profit above the reserve goes up to the coffee company as a dividend. */
export function diningUpstream(s: GameState): Cents {
  const d = diningCo(s);
  if (!d || d.bankrupt) return 0;
  const profit = Math.max(0, -d.ledger.retained_earnings);
  const x = Math.floor(Math.min(profit, d.ledger.cash - diningReserve(s)) / 1000_00) * 1000_00;
  if (x <= 0) return 0;
  const co = s.entities[s.mainCompanyId]!;
  post(d, [["retained_earnings", x], ["cash", -x]]);
  post(co, [["cash", x], ["retained_earnings", -x]]); // intra-group dividend: already taxed in the subsidiary
  return x;
}
