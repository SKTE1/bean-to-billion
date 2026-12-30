import { HAULED, oilyX } from "./links";
import { cents, mulRate, type Cents } from "./money";
import { CITIES } from "./data/cities";
import { BEAN_TIERS } from "./data/menu";
import { expense, post } from "./ledger";
import { PARTNER_KG, partnerCafes } from "./franchise";
import { modProduct } from "./mods";
import { researched } from "./research";
import { tasteLift } from "./shop";
import { FILLED, PACKS, PACK_COST, SHELF_PATIENCE, SUPERMARKETS, checkShelves, shelfFee, shelfGrown, shelfWantsKg, type PackId, type Shelf, type Shelves } from "./shelves";
import type { Say } from "./features";
import { FARM_SHIP, perBean } from "./farms";
import { ROAST_LOSS, SHIPPING_PER_KG, greenPrice } from "./supply";
import type { Account, BeanTier, CityId, Entity, GameState, Shop } from "./types";

/** Your roastery grows in three ways: how much it roasts, how good it tastes, how well the rest sells. */
export type RoastTrack = "size" | "taste" | "sales";
export type RoastLevels = Record<RoastTrack, number>;

interface Level { name: string; /** Dollars to get it, in Lisbon. */ cost: number; /** Dollars a week on top of the first drum, in Lisbon. */ week: number }
export const ROAST_SIZE: (Level & { kg: number; /** Energy, bags and work per kilo: less in a bigger machine. */ perKg: number })[] = [
  { name: "One drum", cost: 0, week: 0, kg: 400, perKg: 1.2 },
  { name: "Big drum", cost: 90_000, week: 900, kg: 1_000, perKg: 1.1 },
  { name: "Two big drums", cost: 200_000, week: 2_200, kg: 2_500, perKg: 1 },
  { name: "Roasting hall", cost: 420_000, week: 4_800, kg: 5_000, perKg: 0.9 },
  { name: "Coffee works", cost: 800_000, week: 9_000, kg: 10_000, perKg: 0.8 },
  { name: "Coffee factory", cost: 2_000_000, week: 18_000, kg: 25_000, perKg: 0.72 },
  { name: "Two factories", cost: 2_600_000, week: 22_000, kg: 40_000, perKg: 0.62 },
  { name: "Coffee campus", cost: 6_500_000, week: 34_000, kg: 75_000, perKg: 0.54 },
  { name: "Third factory", cost: 15_000_000, week: 58_000, kg: 120_000, perKg: 0.5 },
];
/** From this size on there are two factories. */
export const SECOND_FACTORY = 6;
export const ROAST_TASTE: (Level & { /** Added to the coffee quality (0..1) of a café that gets all its beans from you. */ quality: number })[] = [
  { name: "Standard roast", cost: 0, week: 0, quality: 0 },
  { name: "Master roaster", cost: 40_000, week: 1_100, quality: 0.015 },
  { name: "Tasting lab", cost: 140_000, week: 2_400, quality: 0.03 },
  { name: "Signature roast", cost: 380_000, week: 4_500, quality: 0.045 },
];
export const ROAST_SALES: (Level & { /** How many buyers you reach. */ reach: number; /** Share of the market price they pay. */ price: number })[] = [
  { name: "Plain sacks", cost: 0, week: 0, reach: 1, price: 0.72 },
  { name: "Packing line", cost: 50_000, week: 500, reach: 1.4, price: 0.76 },
  { name: "Your own label", cost: 160_000, week: 1_400, reach: 1.8, price: 0.8 },
  { name: "Delivery vans", cost: 360_000, week: 3_000, reach: 2.3, price: 0.84 },
];
const TRACK: Record<RoastTrack, Level[]> = { size: ROAST_SIZE, taste: ROAST_TASTE, sales: ROAST_SALES };
export const ROAST_TRACKS: RoastTrack[] = ["size", "taste", "sales"];
export const roastLevel = (t: RoastTrack, level: number): Level => TRACK[t][level]!;
export const roastTop = (t: RoastTrack): number => TRACK[t].length - 1;

/** What the roastery did in a week, or would do: kilos, and money it brings you. */
export interface RoasteryWeek {
  week: number;
  /** Kilos it can roast, and where they go. */
  canKg: number; bottlesKg: number; cafesKg: number; soldKg: number; shelfKg: number;
  /** Kilos your cafés use, and other cafés would buy. */
  needKg: number; buyersKg: number;
  /** Kilos supermarkets ask for, and what each of them got. */
  shelfWantsKg: number; shelves: Partial<Record<CityId, { kg: number; wants: number; net: Cents }>>;
  /** Kilos roasted of each kind of bean. */
  use: Record<BeanTier, number>;
  /** A kilo of specialty beans: from a supplier, and from yourself. */
  buyPerKg: number; roastPerKg: number;
  /** Cheaper beans for your cafés, extra guests for the taste (an estimate), sacks sold, cold brew sold, supermarkets, and what it costs to run. */
  beans: Cents; taste: Cents; sold: Cents; bottles: Cents; shelf: Cents; run: Cents;
  net: Cents;
}

export interface Roastery extends RoastLevels {
  city: CityId;
  builtWeek: number;
  /** Everything you put into it, and what it has brought since. */
  spent: Cents;
  earned: Cents;
  last?: RoasteryWeek;
  /** The latest upgrades (all of one week), and what it brought a week before them: so you can see if they helped. */
  step?: { week: number; before: Cents; tracks: RoastTrack[] };
  /** What it brought each week, up to a year. */
  history: { week: number; net: Cents }[];
}
type Plan = RoastLevels & { city: CityId };
export const FIRST_LEVELS: RoastLevels = { size: 0, taste: 0, sales: 0 };

// ───────────────────────── Prices ─────────────────────────

const ROASTERY_M2 = 150;
export const roasteryBuildCost = (city: CityId): Cents => cents(120_000 * Math.sqrt(CITIES[city].constructionIndex));
export const roastUpgradeCost = (city: CityId, t: RoastTrack, level: number): Cents => cents(roastLevel(t, level).cost * Math.sqrt(CITIES[city].constructionIndex));

const HOME_WAGE = CITIES.lisbon.baristaWageHourly * (1 + CITIES.lisbon.employerPayrollTax);
/** Rent, people and energy per week, for these levels. */
export function roasteryFixedWeek(city: CityId, lv: RoastLevels = FIRST_LEVELS): Cents {
  const c = CITIES[city], wage = c.baristaWageHourly * (1 + c.employerPayrollTax);
  const rent = (c.retailRentM2Month * 0.35 * ROASTERY_M2 * 12) / 52, staff = wage * 1.3 * 40;
  return cents(rent + staff + 250 + ROAST_TRACKS.reduce((a, t) => a + roastLevel(t, lv[t]).week, 0) * (wage / HOME_WAGE));
}

/** What a kilo of your own roast costs, for a café in this city. Beans of your own farms are free here: the farm is paid every week. */
function roastPerKg(s: GameState, p: Plan, tier: BeanTier, city: CityId, ownGreen: number): number {
  const green = greenPrice(s, tier) * (1 - ownGreen) + FARM_SHIP * ownGreen;
  return green * ROAST_LOSS + ROAST_SIZE[p.size]!.perKg + (city === p.city ? 0 : SHIPPING_PER_KG);
}
export function roastCostPerKg(s: GameState, tier: BeanTier, city: CityId): number {
  const r = s.supply?.roastery;
  return r ? roastPerKg(s, r, tier, city, s.supply.ownShare?.[tier] ?? 0) : Infinity;
}

/** Bean cost per gram for a café: your roastery covers what it can, the rest is bought. */
export function beanCostPerG(s: Pick<GameState, "modifiers"> & Partial<GameState>, tier: BeanTier, city: CityId, marketPerKg: number): number {
  const st = s as GameState;
  if (!st.supply?.roastery || !st.supply.coverage) return marketPerKg / 1000;
  const own = Math.min(marketPerKg, roastCostPerKg(st, tier, city));
  return ((1 - st.supply.coverage) * marketPerKg + st.supply.coverage * own) / 1000;
}

/** How much better the coffee of your cafés is because you roast it yourself. */
export const ownRoastQuality = (s: Partial<GameState> | undefined): number =>
  s?.supply?.roastery ? ROAST_TASTE[s.supply.roastery.taste]!.quality * (s.supply.coverage ?? 0) : 0;

// ───────────────────────── A week of work ─────────────────────────

const supplied = (s: GameState): Shop[] => Object.values(s.shops).filter((x) => x.status === "open" && x.ownerId === s.mainCompanyId);
const beansKg = (x: Shop) => (x.lastDailyUsage.beansG * 7) / 1000;
export const roasteryDemandKg = (s: GameState): number => supplied(s).reduce((a, x) => a + beansKg(x), 0);

export const BOTTLE_BASE = 2500; // weekly bottles revenue at full brand, in cappuccinos
const BOTTLES_PER_KG = 60; // dollars of cold brew from a kilo of coffee
const BOTTLE_COST = 0.45;
/** What people would buy in bottles of your cold brew. */
export function bottledRevenueWeek(s: GameState): Cents {
  if (!researched(s, "bottled_cold_brew")) return 0;
  return s.cities.reduce((a, c) => a + cents((s.brand?.[c] ?? 0) * CITIES[c].cappuccinoPrice * BOTTLE_BASE), 0);
}
/** Other cafés and restaurants that would buy your beans: more where people know you. */
const buyersKg = (s: GameState, sales: number) => s.cities.reduce((a, c) => a + 60 + 120 * (s.brand?.[c] ?? 0), 0) * ROAST_SALES[sales]!.reach + partnerCafes(s) * PARTNER_KG;

/**
 * One week of a roastery with these levels. The week itself and every promise on the page
 * ("a bigger drum brings $4,000 a week") come from here, so they can't tell different stories.
 */
export function roasteryWeek(s: GameState, p: Plan, shelves: Shelves = s.supply?.shelves ?? {}, /** As if every supermarket has known you for a while. */ grown = false): RoasteryWeek {
  const canKg = ROAST_SIZE[p.size]!.kg, needKg = roasteryDemandKg(s);
  // Cold brew earns most per kilo, then your own cafés, then selling sacks, then supermarkets.
  const bottlesKg = Math.min(canKg, bottledRevenueWeek(s) / 100 / BOTTLES_PER_KG);
  const cafesKg = Math.min(canKg - bottlesKg, needKg), cover = needKg > 0 ? cafesKg / needKg : 0;
  const buyers = buyersKg(s, p.sales), left = Math.min(canKg - bottlesKg - cafesKg, buyers);
  // Every cup needs its own kind of bean, and your farms only help with the kind they grow.
  const green = (t: BeanTier, kg: number) => (kg > 0 ? Math.min(1, (s.supply?.green?.[t] ?? 0) / ROAST_LOSS / kg) : 0);
  const use: Record<BeanTier, number> = { commodity: bottlesKg, specialty: 0, single_origin: 0 };
  for (const x of supplied(s)) use[x.beanTier] += beansKg(x) * cover;
  const sackPrice = BEAN_TIERS.specialty.costPerKg * ROAST_SALES[p.sales]!.price;
  const sells = sackPrice > roastPerKg(s, p, "specialty", p.city, green("specialty", use.specialty + left)), soldKg = sells ? left : 0;
  const asked = (Object.entries(shelves) as [CityId, Shelf][]).map(([city, x]) => ({ city, x, wants: shelfWantsKg(s, city, x, p.taste, grown ? 1 : shelfGrown(s, x)) }));
  const wantsKg = asked.reduce((a, x) => a + x.wants, 0);
  use.specialty += soldKg;
  // Best payers first: each gets enough to stay content, then what is left fills the shelves up. With too little, only the last ones run short, never all at once.
  const full = { ...use };
  for (const x of asked) full[PACKS[x.x.pack].tier] += x.wants;
  const pays = ({ city, x }: (typeof asked)[number]) => { const t = PACKS[x.pack].tier; return PACKS[x.pack].pays - PACK_COST - roastPerKg(s, p, t, city, green(t, full[t])); };
  let room = Math.max(0, canKg - bottlesKg - cafesKg - soldKg);
  const sent: Partial<Record<CityId, number>> = {};
  const order = asked.map((x) => ({ ...x, per: pays(x) })).sort((a, b) => b.per - a.per);
  for (const part of [FILLED + 0.02, 1]) for (const x of order) { const have = sent[x.city] ?? 0, kg = Math.min(room, Math.max(0, x.wants * part - have)); sent[x.city] = have + kg; room -= kg; use[PACKS[x.x.pack].tier] += kg; }
  const shelfKg = Object.values(sent).reduce((a, x) => a + x!, 0);
  const own = perBean((t) => green(t, use[t])), unit = roastPerKg(s, p, "specialty", p.city, own.specialty);
  let beans = 0, taste = 0;
  const bonus = ROAST_TASTE[p.taste]!.quality * cover;
  for (const x of supplied(s)) {
    const market = BEAN_TIERS[x.beanTier].costPerKg * oilyX(s, HAULED.beans) * CITIES[x.city].ingredientIndex * modProduct(s, x, "beanCost");
    beans += beansKg(x) * cover * Math.max(0, market - roastPerKg(s, p, x.beanTier, x.city, own[x.beanTier])) * 100;
    if (bonus > 0) taste += tasteLift(s, x, bonus);
  }
  const got: RoasteryWeek["shelves"] = {};
  for (const { city, x, wants } of asked) got[city] = { kg: sent[city]!, wants, net: cents(sent[city]! * (PACKS[x.pack].pays - PACK_COST - roastPerKg(s, p, PACKS[x.pack].tier, city, own[PACKS[x.pack].tier]))) };
  const bottleSales = cents(bottlesKg * BOTTLES_PER_KG), out = {
    shelf: Object.values(got).reduce((a, x) => a + x!.net, 0),
    beans: Math.round(beans), taste: Math.round(taste), sold: cents(soldKg * sackPrice) - cents(soldKg * unit), bottles: bottleSales - mulRate(bottleSales, BOTTLE_COST) + cents(bottlesKg * ROAST_LOSS * own.commodity * Math.max(0, greenPrice(s, "commodity") - FARM_SHIP)), run: roasteryFixedWeek(p.city, p),
  };
  return { week: s.week, canKg, bottlesKg, cafesKg, soldKg, shelfKg, needKg, buyersKg: buyers, shelfWantsKg: wantsKg, shelves: got, use, buyPerKg: BEAN_TIERS.specialty.costPerKg * CITIES[p.city].ingredientIndex, roastPerKg: unit, ...out, net: out.beans + out.taste + out.sold + out.shelf + out.bottles - out.run };
}

export interface RoastUpgrade { track: RoastTrack; level: number; cost: Cents; /** Extra money a week. */ gain: Cents; /** Weeks until it has paid for itself; null when it does not. */ payback: number | null; after: RoasteryWeek }
/** The next step on a track, with what it would bring you now. */
export function roastUpgrade(s: GameState, track: RoastTrack): RoastUpgrade | null {
  const r = s.supply?.roastery;
  if (!r || r[track] >= roastTop(track)) return null;
  const level = r[track] + 1, cost = roastUpgradeCost(r.city, track, level), after = roasteryWeek(s, { ...r, [track]: level }), gain = after.net - roasteryWeek(s, r).net;
  return { track, level, cost, gain, payback: gain > 0 ? Math.ceil(cost / gain) : null, after };
}
/** Longer than this is not worth doing now. */
export const ROAST_PATIENCE = 156;
/** The step that pays for itself soonest, if any does within three years. */
export const bestRoastUpgrade = (s: GameState): RoastUpgrade | null =>
  ROAST_TRACKS.map((t) => roastUpgrade(s, t)).filter((u): u is RoastUpgrade => !!u && u.payback !== null && u.payback <= ROAST_PATIENCE).sort((a, b) => a.payback! - b.payback!)[0] ?? null;

// ───────────────────────── Build, upgrade, run ─────────────────────────

export function buildRoastery(s: GameState, co: Entity, city: CityId): string | null {
  if (!researched(s, "roasting")) return "Research roasting first.";
  if (s.supply.roastery) return "You already have a roastery.";
  if (!s.cities.includes(city)) return "Pick a city you're in.";
  const cost = roasteryBuildCost(city);
  if (co.ledger.cash < cost) return "Not enough cash.";
  post(co, [["fixed_assets", cost], ["cash", -cost]]);
  s.supply.roastery = { ...FIRST_LEVELS, city, builtWeek: s.week, spent: cost, earned: 0, history: [] };
  return null;
}

export function upgradeRoastery(s: GameState, co: Entity, track: RoastTrack): string | null {
  const r = s.supply.roastery;
  if (!r) return "Build a roastery first.";
  if (r[track] >= roastTop(track)) return "This is as good as it gets.";
  const cost = roastUpgradeCost(r.city, track, r[track] + 1);
  if (co.ledger.cash < cost) return "Not enough cash.";
  post(co, [["fixed_assets", cost], ["cash", -cost]]);
  if (r.step?.week === s.week) r.step.tracks = [...new Set([...r.step.tracks, track])];
  else r.step = { week: s.week, before: r.last?.net ?? roasteryWeek(s, r).net, tracks: [track] };
  r[track] += 1;
  r.spent += cost;
  return null;
}

/** Week start: how much of your cafés' beans the roastery covers. */
export function planRoastery(s: GameState): void {
  const r = s.supply.roastery;
  if (!r) { s.supply.coverage = 0; return; }
  const w = roasteryWeek(s, r);
  s.supply.coverage = w.needKg > 0 ? w.cafesKg / w.needKg : 0;
  s.supply.ownShare = perBean((t) => (w.use[t] > 0 ? Math.min(1, s.supply.green[t] / ROAST_LOSS / w.use[t]) : 0));
}

/** Week end: running costs, cold brew, sacks sold. What your cafés save is already in their own bills. */
export function runRoastery(s: GameState, co: Entity, weekPnl: Partial<Record<Account, Cents>>, say: Say): void {
  const r = s.supply.roastery;
  if (!r) return;
  const w = roasteryWeek(s, r);
  expense(co, "rent", w.run, weekPnl);
  const bottles = cents(w.bottlesKg * BOTTLES_PER_KG);
  if (bottles > 0) {
    post(co, [["cash", bottles], ["revenue", -bottles]], weekPnl);
    expense(co, "cogs", bottles - w.bottles, weekPnl);
  }
  const sacks = cents(w.soldKg * BEAN_TIERS.specialty.costPerKg * ROAST_SALES[r.sales]!.price);
  if (sacks > 0) {
    post(co, [["cash", sacks], ["revenue", -sacks]], weekPnl);
    expense(co, "cogs", sacks - w.sold, weekPnl);
  }
  const packs = cents(Object.entries(w.shelves).reduce((a, [city, x]) => a + x!.kg * PACKS[s.supply.shelves![city as CityId]!.pack].pays, 0));
  if (packs > 0) {
    post(co, [["cash", packs], ["revenue", -packs]], weekPnl);
    expense(co, "cogs", packs - w.shelf, weekPnl);
  }
  checkShelves(s, w.shelves, say);
  // Own farm beans get used up first.
  s.supply.green = perBean((t) => Math.max(0, s.supply.green[t] - w.use[t] * ROAST_LOSS));
  r.last = w;
  r.earned += w.net;
  r.history = [...r.history, { week: w.week, net: w.net }].slice(-52);
}

/** The supermarkets that get too little coffee now, and the weeks until the first of them stops. */
export function shelvesShort(s: GameState): { cities: CityId[]; weeks: number } | null {
  const r = s.supply?.roastery, on = s.supply?.shelves ?? {};
  if (!r || !Object.keys(on).length) return null;
  const w = roasteryWeek(s, r), cities = (Object.keys(on) as CityId[]).filter((c) => w.shelves[c]!.kg < w.shelves[c]!.wants * FILLED);
  return cities.length ? { cities, weeks: SHELF_PATIENCE - Math.max(...cities.map((c) => on[c]!.short)) } : null;
}

/** With too little coffee: the supermarkets to leave, the worst payers first, so that the others stay full and you earn most. */
export function shelfPlan(s: GameState): { leave: CityId[]; /** Extra money a week, against now. */ gain: Cents } | null {
  if (!shelvesShort(s)) return null;
  const r = s.supply.roastery!, now = roasteryWeek(s, r), all = s.supply.shelves!, per = (c: CityId) => { const one = roasteryWeek(s, r, { [c]: all[c] }).shelves[c]!; return one.kg > 0 ? one.net / one.kg : 0; };
  const worst = (Object.keys(all) as CityId[]).map((c) => ({ c, per: per(c) })).sort((a, b) => a.per - b.per).map((x) => x.c);
  const plans = worst.map((_, i) => {
    const leave = worst.slice(0, i + 1), w = roasteryWeek(s, r, Object.fromEntries(worst.slice(i + 1).map((c) => [c, all[c]!])));
    return { leave, gain: w.net - now.net, fits: Object.values(w.shelves).every((x) => x!.kg >= x!.wants * FILLED) };
  }).filter((x) => x.fits);
  const best = plans.reduce((a, x) => (x.gain > a.gain ? x : a));
  return { leave: best.leave, gain: best.gain };
}

export interface ShelfOffer { fee: Cents; /** Kilos a week once people know it, and what you could send. */ wants: number; kg: number; /** Extra money a week then. */ gain: Cents; payback: number | null; /** Not enough coffee for everyone. */ short: boolean }
/** What this supermarket would bring with this coffee, once people have found it on the shelf. */
export function shelfOffer(s: GameState, city: CityId, pack: PackId): ShelfOffer | null {
  const r = s.supply?.roastery;
  if (!r || !SUPERMARKETS[city]) return null;
  const others = { ...s.supply.shelves };
  delete others[city];
  const fee = s.supply.shelves?.[city] ? 0 : shelfFee(city), w = roasteryWeek(s, r, { ...others, [city]: { since: s.week, pack, short: 0 } }, true), gain = w.net - roasteryWeek(s, r, others, true).net, mine = w.shelves[city]!;
  return { fee, wants: mine.wants, kg: mine.kg, gain, payback: gain > 0 ? Math.ceil(fee / gain) : null, short: w.shelfKg < w.shelfWantsKg * 0.7 };
}
/** The coffee that would bring most here. */
export const bestPack = (s: GameState, city: CityId): PackId =>
  (Object.keys(PACKS) as PackId[]).map((id) => ({ id, gain: Math.round(shelfOffer(s, city, id)?.gain ?? 0) })).sort((a, b) => b.gain - a.gain || Number(b.id === SUPERMARKETS[city].likes) - Number(a.id === SUPERMARKETS[city].likes))[0]!.id;

/** The last week of a roastery from before there were supermarkets: nothing went there. */
export function addShelfWeek(s: GameState): void {
  const r = s.supply?.roastery;
  if (r?.last && r.last.shelfKg === undefined) r.last = { ...r.last, shelfKg: 0, shelfWantsKg: 0, shelves: {}, shelf: 0 };
}

/** A roastery from before it could grow. It gets the size its cold brew already used, so nobody loses sales. */
export function growOldRoastery(s: GameState): void {
  const old = s.supply?.roastery as (Partial<Roastery> & { city: CityId; builtWeek: number }) | null | undefined;
  if (!old || old.size !== undefined) return;
  const bottles = bottledRevenueWeek(s) / 100 / BOTTLES_PER_KG, fits = ROAST_SIZE.findIndex((x) => x.kg >= bottles);
  s.supply.roastery = { ...FIRST_LEVELS, size: fits < 0 ? ROAST_SIZE.length - 1 : fits, city: old.city, builtWeek: old.builtWeek, spent: roasteryBuildCost(old.city), earned: 0, history: [] };
}
